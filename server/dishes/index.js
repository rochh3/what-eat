'use strict';

const { DISHES, DISH_BY_ID } = require('./catalog');
const { BY_ID: CATEGORY_BY_ID, imageUrl, thumbUrl } = require('../places/cuisines');

let CREDITS = {};
try {
  CREDITS = require('./photo-credits.json');
} catch {
  CREDITS = {};
}

const PLANS = ['any', 'cook', 'eat-out', 'delivery'];
const MOODS = ['any', 'sano', 'equilibrado', 'capricho'];
const DIETS = ['vegetariana', 'vegana', 'sin-gluten'];
const MIN_DECK = 6;

/** Normaliza las preferencias que llegan del cliente (nunca confiamos en su forma). */
function parsePrefs(raw = {}) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const budget = Number(p.budget);
  const time = Number(p.time);
  return {
    plan: PLANS.includes(p.plan) ? p.plan : 'any',
    mood: MOODS.includes(p.mood) ? p.mood : 'any',
    diet: Array.isArray(p.diet) ? [...new Set(p.diet.filter((d) => DIETS.includes(d)))] : [],
    budget: [1, 2, 3].includes(budget) ? budget : 0,
    time: [20, 45].includes(time) ? time : 0,
    excluded: Array.isArray(p.excluded)
      ? [...new Set(p.excluded.filter((id) => typeof id === 'string' && CATEGORY_BY_ID.has(id)))].slice(0, 30)
      : [],
  };
}

function fitsDiet(dish, diet) {
  return diet.every((d) => {
    if (d === 'vegetariana') return dish.diet.includes('vegetariana') || dish.diet.includes('vegana');
    return dish.diet.includes(d);
  });
}

/**
 * Platos que encajan con las preferencias. La dieta nunca se relaja (puede ser una alergia o
 * una convicción); el resto de filtros sí, si dejan menos de MIN_DECK opciones.
 */
function selectDishes(prefs) {
  const base = DISHES.filter((d) => fitsDiet(d, prefs.diet));
  const filters = [
    { key: 'time', label: 'el tiempo de cocina', active: prefs.time > 0 && prefs.plan === 'cook', test: (d) => d.recipe.time <= prefs.time },
    { key: 'budget', label: 'el presupuesto', active: prefs.budget > 0, test: (d) => d.price <= prefs.budget },
    { key: 'mood', label: 'el antojo', active: prefs.mood !== 'any', test: (d) => d.mood === prefs.mood },
    { key: 'excluded', label: 'las cocinas excluidas', active: prefs.excluded.length > 0, test: (d) => !prefs.excluded.includes(d.cat) },
  ].filter((f) => f.active);

  let active = filters.slice();
  const apply = () => base.filter((d) => active.every((f) => f.test(d)));
  let list = apply();
  const relaxed = [];
  // Se relajan en orden: primero lo menos importante.
  while (list.length < MIN_DECK && active.length) {
    const dropped = active.shift();
    relaxed.push(dropped.label);
    list = apply();
  }
  const notice = relaxed.length
    ? `Con todas las preferencias salían muy pocos platos, así que hemos flexibilizado ${relaxed.join(' y ')}.`
    : null;
  return { dishes: list, notice };
}

function photoFor(dish) {
  if (dish.photo.unsplash) {
    return { image: imageUrl(dish.photo.unsplash), thumb: thumbUrl(dish.photo.unsplash), credit: null };
  }
  const credit = CREDITS[dish.id] || null;
  if (!credit) {
    // Sin foto descargada: se usa la genérica de su categoría.
    const cat = CATEGORY_BY_ID.get(dish.cat);
    return { image: imageUrl(cat.images[0]), thumb: thumbUrl(cat.images[0]), credit: null };
  }
  return { image: `/img/dishes/${dish.id}.webp`, thumb: `/img/dishes/${dish.id}-thumb.webp`, credit };
}

/** Lo que viaja en la sala (ligero: sin la receta). */
function publicDish(dish) {
  const cat = CATEGORY_BY_ID.get(dish.cat);
  return {
    id: dish.id,
    kind: 'dish',
    name: dish.name,
    emoji: dish.emoji,
    desc: dish.desc,
    category: { id: cat.id, label: cat.label, emoji: cat.emoji },
    mood: dish.mood,
    price: dish.price,
    diet: dish.diet,
    time: dish.recipe.time,
    difficulty: dish.recipe.difficulty,
    ...photoFor(dish),
  };
}

function dishDetail(id) {
  const dish = DISH_BY_ID.get(id);
  if (!dish) return null;
  return { dish: publicDish(dish), recipe: dish.recipe };
}

const lower = (s) => String(s || '').toLowerCase();

/**
 * Puntúa restaurantes cercanos según encajen con el plato.
 *   +3 el nombre contiene una palabra clave ("ramen", "pizz", "taquería"…)
 *   +2 su etiqueta cuisine de OSM coincide
 *   +1 su categoría coincide
 * En modo "delivery" se priorizan los que tienen envío o para llevar.
 */
function matchRestaurants(dishId, restaurants, mode = 'eat-out') {
  const dish = DISH_BY_ID.get(dishId);
  if (!dish) return [];
  const osm = new Set(dish.match.osm);
  const scored = [];
  for (const r of restaurants) {
    const name = lower(r.name);
    let score = 0;
    if (dish.match.kw.some((k) => name.includes(k))) score += 3;
    if ((r.cuisineTags || []).some((c) => osm.has(c))) score += 2;
    if (r.categories.includes(dish.cat)) score += 1;
    if (score === 0) continue;
    if (mode === 'delivery') {
      if (r.delivery) score += 2;
      else if (r.takeaway) score += 1;
    } else if (r.fastFood) {
      score -= 0.5;
    }
    scored.push({ ...r, matchScore: score });
  }
  return scored.sort((a, b) => b.matchScore - a.matchScore || (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
}

module.exports = { DISHES, parsePrefs, selectDishes, publicDish, dishDetail, matchRestaurants, fitsDiet };
