'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeElement, normalizeElements, safeUrl, safePhone, fetchOverpass } = require('../server/places/osm');
const { createPlacesService } = require('../server/places');

const origin = { lat: 41.3874, lng: 2.1686 };

const el = (id, tags, extra = {}) => ({ type: 'node', id, lat: 41.388, lon: 2.169, tags: { amenity: 'restaurant', ...tags }, ...extra });

test('normaliza un restaurante de OSM con cocina, dirección y extras', () => {
  const r = normalizeElement(el(1, {
    name: 'Trattoria Test', cuisine: 'italian;pizza', 'addr:street': 'Carrer Major', 'addr:housenumber': '3',
    'addr:city': 'Barcelona', outdoor_seating: 'yes', 'diet:vegan': 'yes', website: 'trattoria.example',
    phone: '+34 600 000 000', opening_hours: 'Mo-Su 13:00-23:00',
  }), origin);
  assert.equal(r.id, 'node/1');
  assert.deepEqual(r.categories, ['italiana', 'pizza']);
  assert.equal(r.category.label, 'Italiana');
  assert.deepEqual(r.cuisines, ['Italiana', 'Pizza']);
  assert.equal(r.address, 'Carrer Major 3, Barcelona');
  assert.equal(r.website, 'https://trattoria.example/');
  assert.ok(r.features.includes('Terraza'));
  assert.ok(r.features.includes('Opciones veganas'));
  assert.ok(r.distanceKm > 0 && r.distanceKm < 0.2);
  assert.match(r.image, /^\/img\/food\/[\w-]+\.webp$/);
  assert.match(r.thumb, /-thumb\.webp$/);
});

test('usa el centro de las vías (ways) y descarta elementos sin nombre o coordenadas', () => {
  const way = { type: 'way', id: 9, center: { lat: 41.39, lon: 2.17 }, tags: { amenity: 'fast_food', name: 'Burger' , cuisine: 'burger' } };
  const r = normalizeElement(way, origin);
  assert.equal(r.id, 'way/9');
  assert.equal(r.fastFood, true);
  assert.equal(r.category.id, 'hamburguesas');
  assert.equal(normalizeElement(el(2, {}), origin), null);
  assert.equal(normalizeElement({ type: 'node', id: 3, tags: { name: 'X' } }, origin), null);
});

test('sin cocina reconocible cae en "otros" y limpia caracteres peligrosos del nombre', () => {
  const r = normalizeElement(el(4, { name: 'Casa‮ Pepe\u0000', cuisine: 'klingon' }), origin);
  assert.equal(r.name, 'Casa Pepe');
  assert.deepEqual(r.categories, ['otros']);
  assert.deepEqual(r.cuisines, ['Klingon']);
});

test('safeUrl sólo acepta http(s) y safePhone limpia el formato', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('https://ok.example/a'), 'https://ok.example/a');
  assert.equal(safeUrl('ok.example'), 'https://ok.example/');
  assert.equal(safePhone('<b>+34 911 22 33 44</b>'), '+34 911 22 33 44');
  assert.equal(safePhone('123'), null);
});

test('elimina duplicados de cadenas quedándose con el más cercano', () => {
  const list = normalizeElements([
    el(1, { name: 'McDonald\'s', cuisine: 'burger' }, { lat: 41.40, lon: 2.18 }),
    el(2, { name: 'McDonald\'s', cuisine: 'burger' }, { lat: 41.3875, lon: 2.1687 }),
    el(3, { name: 'Otro', cuisine: 'sushi' }),
  ], origin);
  assert.equal(list.length, 2);
  assert.equal(list.find((r) => r.name === "McDonald's").id, 'node/2');
});

test('fetchOverpass usa el siguiente espejo si el primero falla', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url === 'a') return { ok: false, status: 504 };
    return { ok: true, json: async () => ({ elements: [el(1, { name: 'X' })] }) };
  };
  const elements = await fetchOverpass({ lat: 1, lng: 1, radiusKm: 1 }, { urls: ['a', 'b'], userAgent: 't', fetchImpl, hedgeDelayMs: 10 });
  assert.equal(elements.length, 1);
  assert.deepEqual(calls, ['a', 'b']);
});

test('el servicio cae a datos demo si OSM no responde', async () => {
  const service = createPlacesService({
    config: { placesProvider: 'osm', overpassUrls: ['a'], userAgent: 't' },
    fetchImpl: async () => { throw new Error('caído'); },
    logger: { warn() {} },
  });
  const res = await service.find({ origin, radiusKm: 1, excluded: [] });
  assert.equal(res.source, 'demo');
  assert.match(res.notice, /OpenStreetMap/);
  assert.ok(res.restaurants.length > 10);
});

test('el servicio amplía el radio si hay pocos sitios y aplica exclusiones', async () => {
  const radii = [];
  const many = Array.from({ length: 12 }, (_, i) => el(i + 1, { name: `R${i}`, cuisine: i % 2 ? 'pizza' : 'sushi' }));
  const service = createPlacesService({
    config: { placesProvider: 'osm', overpassUrls: ['a'], userAgent: 't' },
    fetchImpl: async (_url, { body }) => {
      const radius = Number(/around:(\d+)/.exec(decodeURIComponent(body))[1]);
      radii.push(radius);
      return { ok: true, json: async () => ({ elements: radius <= 1000 ? many.slice(0, 2) : many }) };
    },
  });
  const res = await service.find({ origin, radiusKm: 1, excluded: ['pizza'] });
  assert.equal(res.source, 'osm');
  assert.deepEqual(radii, [1000, 3000]);
  assert.equal(res.radiusKm, 3);
  assert.ok(res.restaurants.every((r) => !r.categories.includes('pizza')));
  assert.match(res.notice, /ampliamos/);
});
