'use strict';

const { TtlCache, sanitizeText } = require('../utils');

/**
 * Cliente mínimo de TheMealDB (https://www.themealdb.com) para "más recetas".
 * Las recetas vienen en inglés. Se usa la clave pública de desarrollo "1" salvo que
 * se configure MEALDB_API_KEY (para una instancia pública, TheMealDB pide apoyarles).
 */
function createMealDb({ apiKey = '1', fetchImpl = fetch } = {}) {
  const base = `https://www.themealdb.com/api/json/v1/${encodeURIComponent(apiKey)}`;
  const cache = new TtlCache({ ttlMs: 24 * 60 * 60 * 1000, max: 500 });

  async function get(path) {
    const url = `${base}${path}`;
    const hit = cache.get(url);
    if (hit) return hit;
    const res = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`TheMealDB respondió ${res.status}`);
    const json = await res.json();
    cache.set(url, json);
    return json;
  }

  const safeImage = (url) =>
    typeof url === 'string' && url.startsWith('https://www.themealdb.com/images/') ? url : null;

  const safeLink = (url) => {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
    } catch {
      return null;
    }
  };

  async function search(query) {
    const q = sanitizeText(query, 60);
    if (!q) return [];
    const json = await get(`/search.php?s=${encodeURIComponent(q)}`);
    return (json.meals || []).slice(0, 8).map((m) => ({
      id: String(m.idMeal),
      name: sanitizeText(m.strMeal, 100),
      thumb: safeImage(m.strMealThumb) ? `${m.strMealThumb}/medium` : null,
      area: sanitizeText(m.strArea, 40),
      category: sanitizeText(m.strCategory, 40),
    }));
  }

  async function lookup(id) {
    if (!/^\d{1,8}$/.test(String(id))) return null;
    const json = await get(`/lookup.php?i=${id}`);
    const m = json.meals && json.meals[0];
    if (!m) return null;
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
      const item = sanitizeText(m[`strIngredient${i}`], 80);
      if (item) ingredients.push({ item, measure: sanitizeText(m[`strMeasure${i}`], 40) || '' });
    }
    const steps = String(m.strInstructions || '')
      .split(/\r?\n+/)
      .map((s) => s.replace(/^\s*(step\s*\d+[:.)-]?|\d+[.)])\s*/i, '').trim())
      .filter((s) => s.length > 2)
      .slice(0, 40)
      .map((s) => s.slice(0, 1200));
    return {
      id: String(m.idMeal),
      name: sanitizeText(m.strMeal, 100),
      image: safeImage(m.strMealThumb),
      area: sanitizeText(m.strArea, 40),
      category: sanitizeText(m.strCategory, 40),
      ingredients,
      steps,
      youtube: safeLink(m.strYoutube),
      source: safeLink(m.strSource),
      url: `https://www.themealdb.com/meal/${m.idMeal}`,
    };
  }

  return { search, lookup };
}

module.exports = { createMealDb };
