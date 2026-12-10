'use strict';

const { TtlCache, sanitizeText } = require('./utils');

/**
 * Proxy mínimo a Nominatim (OpenStreetMap). Respeta su política de uso:
 * User-Agent identificable, como mucho 1 petición por segundo y caché de resultados.
 */
function createGeocoder({ config, fetchImpl = fetch }) {
  const cache = new TtlCache({ ttlMs: 24 * 60 * 60 * 1000, max: 1000 });
  let queue = Promise.resolve();
  let lastCall = 0;

  function throttled(fn) {
    const run = queue.then(async () => {
      const wait = lastCall + 1100 - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastCall = Date.now();
      return fn();
    });
    queue = run.catch(() => {});
    return run;
  }

  async function request(path, params) {
    const url = `${config.nominatimUrl}${path}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'es', ...params })}`;
    const cached = cache.get(url);
    if (cached) return cached;
    const data = await throttled(async () => {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': config.userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Nominatim respondió ${res.status}`);
      return res.json();
    });
    cache.set(url, data);
    return data;
  }

  function shortLabel(address, fallback) {
    if (!address) return fallback;
    const local =
      address.neighbourhood || address.suburb || address.quarter || address.city_district || address.road;
    const city = address.city || address.town || address.village || address.municipality || address.county;
    return [local, city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ') || fallback;
  }

  /** "Gràcia, Barcelona": el nombre del sitio encontrado + su ciudad (sin repetir). */
  function searchLabel(item) {
    const a = item.address || {};
    const city = a.city || a.town || a.village || a.municipality || a.county;
    const parts = [item.name || shortLabel(a, null), city].filter(Boolean);
    return [...new Set(parts)].join(', ') || item.display_name;
  }

  async function search(query) {
    const q = sanitizeText(query, 120);
    if (!q || q.length < 2) return [];
    const data = await request('/search', { q, limit: '6', addressdetails: '1' });
    return (Array.isArray(data) ? data : [])
      .map((item) => ({
        label: sanitizeText(searchLabel(item), 120),
        detail: sanitizeText(item.display_name, 200),
        lat: Number(item.lat),
        lng: Number(item.lon),
      }))
      .filter((r) => r.label && Number.isFinite(r.lat) && Number.isFinite(r.lng));
  }

  async function reverse(lat, lng) {
    const data = await request('/reverse', { lat: lat.toFixed(5), lon: lng.toFixed(5), zoom: '16', addressdetails: '1' });
    return { label: sanitizeText(shortLabel(data && data.address, 'Tu ubicación'), 120) };
  }

  return { search, reverse };
}

module.exports = { createGeocoder };
