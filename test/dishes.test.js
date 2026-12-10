'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DISHES, parsePrefs, selectDishes, publicDish, matchRestaurants, fitsDiet } = require('../server/dishes');
const { BY_ID } = require('../server/places/cuisines');
const { normalizeElement } = require('../server/places/osm');
const { createMealDb } = require('../server/dishes/mealdb');

test('el catálogo es coherente: ids únicos, categorías válidas y recetas completas', () => {
  const ids = new Set();
  for (const d of DISHES) {
    assert.ok(!ids.has(d.id), `id repetido ${d.id}`);
    ids.add(d.id);
    assert.ok(BY_ID.has(d.cat), `${d.id}: categoría ${d.cat}`);
    assert.ok(['sano', 'equilibrado', 'capricho'].includes(d.mood), d.id);
    assert.ok([1, 2, 3].includes(d.price), d.id);
    assert.ok(d.recipe.servings > 0 && d.recipe.time > 0, d.id);
    assert.ok(d.recipe.ingredients.length >= 3 && d.recipe.steps.length >= 3, d.id);
    if (d.diet.includes('vegana')) assert.ok(d.diet.includes('vegetariana'), `${d.id}: vegana implica vegetariana`);
    assert.ok(d.match.kw.length && d.match.osm.length, d.id);
  }
  assert.ok(DISHES.length >= 30);
});

test('parsePrefs descarta valores no válidos', () => {
  const p = parsePrefs({ plan: 'hack', diet: ['vegana', 'x', 'vegana'], budget: 9, time: 20, mood: 'sano', excluded: ['pizza', '<b>'] });
  assert.deepEqual(p, { plan: 'any', mood: 'sano', diet: ['vegana'], budget: 0, time: 20, excluded: ['pizza'] });
  assert.equal(parsePrefs(null).plan, 'any');
});

test('la dieta nunca se relaja', () => {
  for (const diet of [['vegana'], ['sin-gluten'], ['vegetariana', 'sin-gluten']]) {
    const { dishes } = selectDishes(parsePrefs({ diet, mood: 'capricho', budget: 1, time: 20, plan: 'cook' }));
    assert.ok(dishes.length > 0);
    assert.ok(dishes.every((d) => fitsDiet(d, diet)), diet.join());
  }
});

test('el tiempo sólo filtra si el plan es cocinar', () => {
  const cook = selectDishes(parsePrefs({ plan: 'cook', time: 20 })).dishes;
  assert.ok(cook.every((d) => d.recipe.time <= 20));
  const out = selectDishes(parsePrefs({ plan: 'eat-out', time: 20 })).dishes;
  assert.equal(out.length, DISHES.length);
});

test('las exclusiones quitan cocinas y se relajan si no queda casi nada', () => {
  const { dishes, notice } = selectDishes(parsePrefs({ excluded: ['japonesa', 'pizza'] }));
  assert.ok(dishes.every((d) => !['japonesa', 'pizza'].includes(d.cat)));
  assert.equal(notice, null);
  const all = [...BY_ID.keys()];
  const relaxed = selectDishes(parsePrefs({ excluded: all }));
  assert.ok(relaxed.dishes.length >= 6);
  assert.match(relaxed.notice, /cocinas excluidas/);
});

test('publicDish no incluye la receta y siempre tiene imagen', () => {
  for (const d of DISHES) {
    const p = publicDish(d);
    assert.equal(p.recipe, undefined);
    assert.match(p.image, /^\/img\/(food|dishes)\/[\w-]+\.webp$/);
  }
});

test('emparejar restaurantes con un plato por nombre, cocina y categoría', () => {
  const origin = { lat: 38.396, lng: -0.525 };
  const mk = (id, tags) => normalizeElement({ type: 'node', id, lat: 38.397, lon: -0.524, tags: { amenity: 'restaurant', ...tags } }, origin);
  const list = [
    mk(1, { name: 'Hakata Ramen' }), // sin cuisine: se deduce por el nombre
    mk(2, { name: 'Sakura', cuisine: 'japanese' }),
    mk(3, { name: 'Pizzería Homer', cuisine: 'pizza' }),
    mk(4, { name: 'Noodle Bar', cuisine: 'ramen', delivery: 'yes' }),
  ];
  assert.equal(list[0].category.id, 'japonesa', 'categoría deducida del nombre');
  const ramen = matchRestaurants('ramen', list);
  assert.deepEqual(ramen.map((r) => r.name), ['Noodle Bar', 'Hakata Ramen', 'Sakura']);
  const delivery = matchRestaurants('ramen', list, 'delivery');
  assert.equal(delivery[0].name, 'Noodle Bar');
  assert.deepEqual(matchRestaurants('no-existe', list), []);
});

test('TheMealDB: normaliza recetas y rechaza ids raros', async () => {
  const fetchImpl = async (url) => ({
    ok: true,
    json: async () => (url.includes('search')
      ? { meals: [{ idMeal: '1', strMeal: 'Ramen', strMealThumb: 'https://www.themealdb.com/images/media/meals/x.jpg', strArea: 'Japanese' }] }
      : { meals: [{ idMeal: '1', strMeal: 'Ramen', strMealThumb: 'https://evil.example/x.jpg', strInstructions: 'Step 1: Boil.\\r\\n2. Serve hot', strIngredient1: 'Noodles', strMeasure1: '200g', strIngredient2: '', strYoutube: 'javascript:alert(1)' }] }),
  });
  const db = createMealDb({ fetchImpl });
  const found = await db.search('ramen');
  assert.equal(found[0].thumb, 'https://www.themealdb.com/images/media/meals/x.jpg/medium');
  const meal = await db.lookup('1');
  assert.equal(meal.image, null, 'sólo imágenes de themealdb.com');
  assert.equal(meal.youtube, null, 'enlaces no http se descartan');
  assert.deepEqual(meal.ingredients, [{ item: 'Noodles', measure: '200g' }]);
  assert.equal(await db.lookup('../etc'), null);
});
