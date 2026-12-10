'use strict';

const { fetchOverpass, normalizeElements } = require('./osm');
const { demoRestaurants } = require('./demo');
const { TtlCache } = require('../utils');

const MIN_RESULTS = 8;
const MIN_AFTER_FILTER = 4;
const MAX_RADIUS_KM = 10;

function applyExclusions(list, excluded) {
  if (!excluded.length) return list;
  const set = new Set(excluded);
  return list.filter((r) => !r.categories.some((c) => set.has(c)));
}

/**
 * Busca restaurantes reales en OpenStreetMap alrededor de un punto.
 * Si hay pocos amplía el radio; si OSM no responde, cae a los datos demo y lo avisa.
 */
function createPlacesService({ config, fetchImpl = fetch, logger = console }) {
  const cache = new TtlCache({ ttlMs: 15 * 60 * 1000, max: 200 });

  async function nearby(origin, radiusKm) {
    // Redondeo (~100 m) para reaprovechar caché entre salas cercanas.
    const key = `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)},${radiusKm}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const elements = await fetchOverpass(
      { lat: origin.lat, lng: origin.lng, radiusKm },
      { urls: config.overpassUrls, userAgent: config.userAgent, fetchImpl },
    );
    const list = normalizeElements(elements, origin);
    cache.set(key, list);
    return list;
  }

  function demo(origin, excluded, notice) {
    const all = demoRestaurants(origin);
    const filtered = applyExclusions(all, excluded);
    return {
      source: 'demo',
      restaurants: filtered.length >= MIN_AFTER_FILTER ? filtered : all,
      notice,
    };
  }

  async function find({ origin, radiusKm, excluded = [] }) {
    if (config.placesProvider === 'demo') {
      return demo(origin, excluded, 'Modo demostración: restaurantes de ejemplo en Madrid.');
    }
    if (!origin) {
      return demo(null, excluded, 'Sin ubicación: te enseñamos restaurantes de ejemplo en Madrid.');
    }

    let list;
    let usedRadius = radiusKm;
    try {
      list = await nearby(origin, radiusKm);
      if (list.length < MIN_RESULTS && radiusKm < MAX_RADIUS_KM) {
        usedRadius = Math.min(MAX_RADIUS_KM, Math.max(3, Math.ceil(radiusKm * 3)));
        list = await nearby(origin, usedRadius);
      }
    } catch (err) {
      logger.warn(`[places] OpenStreetMap no disponible: ${err.message}`);
      return demo(origin, excluded, 'No hemos podido conectar con OpenStreetMap. Mostramos restaurantes de ejemplo.');
    }

    if (list.length < 2) {
      return demo(origin, excluded, 'No hemos encontrado restaurantes en esta zona. Mostramos restaurantes de ejemplo.');
    }

    const notices = [];
    if (usedRadius !== radiusKm) notices.push(`Había pocos sitios cerca, así que ampliamos la búsqueda a ${usedRadius} km.`);
    let restaurants = applyExclusions(list, excluded);
    if (restaurants.length < MIN_AFTER_FILTER) {
      restaurants = list;
      notices.push('Con esas exclusiones no quedaba casi nada, así que las hemos ignorado.');
    }
    return { source: 'osm', restaurants, notice: notices.join(' ') || null, radiusKm: usedRadius };
  }

  /**
   * Lista cruda de restaurantes cercanos (para cruzarla con un plato).
   * Lanza error si OSM no responde; en modo demo devuelve los de ejemplo.
   */
  async function nearbyList(origin, radiusKm) {
    if (config.placesProvider === 'demo') return { source: 'demo', restaurants: demoRestaurants(origin) };
    return { source: 'osm', restaurants: await nearby(origin, radiusKm) };
  }

  return { find, nearbyList };
}

module.exports = { createPlacesService, applyExclusions };
