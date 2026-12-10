'use strict';

const { BY_CUISINE, BY_ID, cuisineLabel, categoryFromName, pickPhoto, imageUrl, thumbUrl } = require('./cuisines');
const { haversineKm, sanitizeText } = require('../utils');

function buildQuery(lat, lng, radiusM) {
  return (
    '[out:json][timeout:20];' +
    `nwr["amenity"~"^(restaurant|fast_food)$"]["name"](around:${Math.round(radiusM)},${lat.toFixed(6)},${lng.toFixed(6)});` +
    'out center tags 500;'
  );
}

/**
 * Consulta Overpass con "hedging": lanza el primer espejo y, si tarda, va sumando los
 * siguientes de forma escalonada. Gana la primera respuesta válida y se cancelan las demás.
 * Las instancias públicas se saturan a menudo, así que esto marca la diferencia.
 */
async function fetchOverpass(
  { lat, lng, radiusKm },
  { urls, userAgent, timeoutMs = 20_000, hedgeDelayMs = 2500, fetchImpl = fetch },
) {
  if (!urls.length) throw new Error('Sin servidores Overpass configurados');
  const body = new URLSearchParams({ data: buildQuery(lat, lng, radiusKm * 1000) }).toString();
  const controllers = [];
  const timers = [];

  const attempt = (url, delay) =>
    new Promise((resolve, reject) => {
      timers.push(
        setTimeout(async () => {
          const controller = new AbortController();
          controllers.push(controller);
          try {
            const res = await fetchImpl(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': userAgent, Accept: 'application/json' },
              body,
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]),
            });
            if (!res.ok) throw new Error(`${url} respondió ${res.status}`);
            const json = await res.json();
            if (!Array.isArray(json.elements)) throw new Error(`${url} devolvió una respuesta inesperada`);
            resolve(json.elements);
          } catch (err) {
            reject(err);
          }
        }, delay),
      );
    });

  try {
    return await Promise.any(urls.map((url, i) => attempt(url, i * hedgeDelayMs)));
  } catch (err) {
    const reasons = err instanceof AggregateError ? err.errors.map((e) => e.message).join(' | ') : err.message;
    throw new Error(`Ningún servidor Overpass respondió: ${reasons}`);
  } finally {
    timers.forEach(clearTimeout);
    controllers.forEach((c) => c.abort());
  }
}

const isYes = (v) => v === 'yes' || v === 'only';

function safeUrl(value) {
  if (typeof value !== 'string') return null;
  let raw = value.split(';')[0].trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

function safePhone(value) {
  if (typeof value !== 'string') return null;
  const phone = value.split(';')[0].replace(/[^\d+()\s.-]/g, '').trim();
  return phone.replace(/\D/g, '').length >= 6 ? phone.slice(0, 32) : null;
}

/** Convierte un elemento de Overpass en el modelo de restaurante que usa la app. */
function normalizeElement(el, origin) {
  const tags = el && el.tags;
  if (!tags) return null;
  const name = sanitizeText(tags.name, 80);
  if (!name) return null;

  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const cuisines = String(tags.cuisine || '')
    .toLowerCase()
    .split(/[;,]/)
    .map((s) => s.trim().replace(/\s+/g, '_'))
    .filter(Boolean)
    .slice(0, 6);

  const categoryIds = new Set();
  for (const c of cuisines) {
    const cat = BY_CUISINE.get(c);
    if (cat) categoryIds.add(cat.id);
  }
  if (tags['diet:vegan'] === 'only' || tags['diet:vegetarian'] === 'only') categoryIds.add('vegetariana');
  if (categoryIds.size === 0) {
    const guessed = categoryFromName(name);
    categoryIds.add(guessed || 'otros');
  }

  const categories = [...categoryIds];
  const primary = BY_ID.get(categories[0]);
  const id = `${el.type}/${el.id}`;
  const photoId = pickPhoto(primary, id);

  const features = [];
  if (isYes(tags['diet:vegan'])) features.push('Opciones veganas');
  else if (isYes(tags['diet:vegetarian'])) features.push('Opciones vegetarianas');
  if (isYes(tags['diet:gluten_free'])) features.push('Sin gluten');
  if (tags.outdoor_seating === 'yes') features.push('Terraza');
  if (tags.takeaway === 'yes' || tags.takeaway === 'only') features.push('Para llevar');
  if (tags.delivery === 'yes') features.push('A domicilio');
  if (tags.wheelchair === 'yes') features.push('Accesible');
  if (tags.reservation === 'yes' || tags.reservation === 'recommended') features.push('Con reserva');

  const street = sanitizeText(tags['addr:street'], 80);
  const number = sanitizeText(tags['addr:housenumber'], 12);
  const city = sanitizeText(tags['addr:city'], 60);
  const address = street ? [street + (number ? ` ${number}` : ''), city].filter(Boolean).join(', ') : null;

  return {
    id,
    name,
    lat,
    lng,
    distanceKm: origin ? Math.round(haversineKm(origin.lat, origin.lng, lat, lng) * 100) / 100 : null,
    categories,
    category: { id: primary.id, label: primary.label, emoji: primary.emoji },
    cuisines: [...new Set(cuisines.map(cuisineLabel))].slice(0, 3),
    cuisineTags: cuisines,
    fastFood: tags.amenity === 'fast_food',
    delivery: tags.delivery === 'yes' || tags.delivery === 'only',
    takeaway: tags.takeaway === 'yes' || tags.takeaway === 'only',
    image: imageUrl(photoId),
    thumb: thumbUrl(photoId),
    address,
    openingHours: sanitizeText(tags.opening_hours, 120),
    website: safeUrl(tags.website || tags['contact:website']),
    phone: safePhone(tags.phone || tags['contact:phone']),
    features: features.slice(0, 4),
    rating: null,
    priceRange: null,
    description: null,
    source: 'osm',
    osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
  };
}

/**
 * Normaliza, elimina duplicados (cadenas con varios locales: se queda el más cercano)
 * y prioriza los que tienen más información.
 */
function normalizeElements(elements, origin, { max = 120 } = {}) {
  const byName = new Map();
  for (const el of elements) {
    const r = normalizeElement(el, origin);
    if (!r) continue;
    const key = r.name.toLowerCase();
    const prev = byName.get(key);
    if (!prev || (r.distanceKm ?? Infinity) < (prev.distanceKm ?? Infinity)) byName.set(key, r);
  }
  const score = (r) =>
    (r.categories[0] !== 'otros' ? 3 : 0) + (r.fastFood ? 0 : 1) + (r.openingHours ? 1 : 0) +
    (r.website ? 0.5 : 0) + r.features.length * 0.25;
  return [...byName.values()]
    .sort((a, b) => score(b) - score(a) || (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
    .slice(0, max);
}

module.exports = { buildQuery, fetchOverpass, normalizeElement, normalizeElements, safeUrl, safePhone };
