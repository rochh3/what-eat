'use strict';

const { BY_ID, imageUrl, thumbUrl } = require('./cuisines');
const { haversineKm } = require('../utils');

/** Centro de referencia de los datos de demostración (Puerta del Sol, Madrid). */
const DEMO_CENTER = { lat: 40.4168, lng: -3.7038, label: 'Centro de Madrid' };

// Locales ficticios: sirven para probar la app sin conexión o sin ubicación.
const RAW = [
  ['La Trattoria Italiana', 'italiana', '1563379926898-05f4575a45d8', 4.5, '€€', 'Auténtica cocina italiana con ambiente acogedor', 40.4168, -3.7038, ['Italiana', 'Pasta'], ['Terraza']],
  ['Sushi Zen', 'japonesa', '1579584425555-c3ce17fd4351', 4.8, '€€€', 'Sushi fresco y sake premium', 40.42, -3.7, ['Japonesa', 'Sushi'], ['Con reserva']],
  ['Burger House', 'hamburguesas', '1568901346375-23c9450c58cd', 4.3, '€', 'Hamburguesas artesanales de carne madurada', 40.43, -3.68, ['Hamburguesas'], ['Para llevar']],
  ['Taco Fiesta', 'mexicana', '1565299585323-38d6b0865b47', 4.6, '€', 'Tacos auténticos y margaritas increíbles', 40.41, -3.71, ['Mexicana', 'Tacos'], ['Terraza']],
  ['Le Petit Bistro', 'francesa', '1559339352-11d035aa65de', 4.7, '€€€€', 'Cocina francesa contemporánea', 40.45, -3.69, ['Francesa'], ['Con reserva']],
  ['Wok Express', 'china', '1585032226651-759b368d7246', 4.4, '€', 'Comida china rápida y deliciosa', 40.4, -3.7, ['China', 'Wok'], ['A domicilio']],
  ['Steakhouse Prime', 'carnes', '1558030006-450675393462', 4.9, '€€€€', 'Cortes premium y vinos selectos', 40.46, -3.68, ['Asador'], ['Con reserva']],
  ['Pizza Napoli', 'pizza', '1513104890138-7c749659a591', 4.5, '€€', 'Pizza al horno de leña estilo napolitano', 40.425, -3.715, ['Pizza', 'Italiana'], ['Para llevar']],
  ['Veggie Paradise', 'vegetariana', '1498837167922-ddd27525d352', 4.6, '€€', 'Opciones veganas creativas y deliciosas', 40.415, -3.695, ['Vegana'], ['Opciones veganas']],
  ['Ramen Station', 'japonesa', '1569718212165-3a8278d5f624', 4.7, '€€', 'Ramen tradicional con caldo casero', 40.418, -3.705, ['Ramen'], []],
  ['La Parrilla Argentina', 'latina', '1544025162-d76694265947', 4.8, '€€€', 'Auténtico asado argentino y empanadas', 40.435, -3.695, ['Argentina', 'Parrilla'], ['Terraza']],
  ['Curry Express', 'india', '1565557623262-b51c2513a641', 4.5, '€', 'Sabores de la India directos a tu mesa', 40.395, -3.715, ['India'], ['Opciones vegetarianas']],
  ['El Rincón de las Tapas', 'espanola', '1515443961218-a51367888e4b', 4.6, '€€', 'Tapas, raciones y arroces de toda la vida', 40.412, -3.708, ['Española', 'Tapas'], ['Terraza']],
  ['Vegan Burger Club', 'vegetariana', '1520072959219-c595dc870360', 4.4, '€€', 'Hamburguesas 100 % vegetales', 40.422, -3.702, ['Vegana', 'Hamburguesas'], ['Opciones veganas']],
  ['Pizzería Roma', 'pizza', '1604382355076-af4b0eb60143', 4.3, '€', 'Pizza al corte al estilo romano', 40.445, -3.685, ['Pizza'], ['Para llevar']],
  ['Sushi Go', 'japonesa', '1611143669185-af224c5e3252', 4.5, '€', 'Sushi para llevar rápido y económico', 40.405, -3.705, ['Sushi'], ['Para llevar']],
  ['Bangkok Street', 'asiatica', '1559314809-0d155014e29e', 4.6, '€€', 'Pad thai y curris de puesto callejero', 40.428, -3.688, ['Tailandesa'], ['A domicilio']],
  ['Seúl Kitchen', 'asiatica', '1504674900247-0877df9cc836', 4.7, '€€', 'Barbacoa coreana y kimchi casero', 40.419, -3.699, ['Coreana'], []],
  ['The Green Bowl', 'saludable', '1546069901-ba9599a7e63c', 4.6, '€€', 'Bowls saludables y nutritivos a tu gusto', 40.432, -3.702, ['Saludable', 'Poke'], ['Opciones veganas']],
  ['Kebab Master', 'kebab', '1626700051175-6818013e1d4f', 4.2, '€', 'El clásico durum que nunca falla', 40.417, -3.704, ['Kebab'], ['Para llevar']],
  ['Mar de Fondo', 'marisco', '1625944525533-473f1a3d54e7', 4.7, '€€€', 'Producto del Cantábrico y tartar de atún', 40.424, -3.694, ['Marisco'], ['Con reserva']],
  ['Olivo & Feta', 'mediterranea', '1467003909585-2f8a72700288', 4.5, '€€', 'Cocina griega y libanesa para compartir', 40.414, -3.701, ['Griega', 'Libanesa'], ['Terraza']],
  ['Brunch & Co', 'cafe', '1484723091739-30a097e8f929', 4.6, '€€', 'Tortitas, huevos benedict y buen café', 40.426, -3.704, ['Brunch'], ['Opciones vegetarianas']],
  ['Pollos Brasa Lima', 'latina', '1599487488170-d11ec9c172f0', 4.4, '€', 'Pollo a la brasa peruano y anticuchos', 40.401, -3.709, ['Peruana'], ['Para llevar']],
];

const DEMO_RESTAURANTS = RAW.map(([name, cat, img, rating, price, description, lat, lng, cuisines, features], i) => {
  const category = BY_ID.get(cat);
  return {
    id: `demo/${i + 1}`,
    name,
    lat,
    lng,
    distanceKm: null,
    categories: [cat],
    category: { id: category.id, label: category.label, emoji: category.emoji },
    cuisines,
    cuisineTags: [],
    fastFood: false,
    delivery: features.includes('A domicilio'),
    takeaway: features.includes('Para llevar'),
    image: imageUrl(img),
    thumb: thumbUrl(img),
    address: null,
    openingHours: null,
    website: null,
    phone: null,
    features,
    rating,
    priceRange: price,
    description,
    source: 'demo',
    osmUrl: null,
  };
});

/** Devuelve copia de los datos demo con distancias calculadas si el origen está cerca de Madrid. */
function demoRestaurants(origin) {
  const near = origin && haversineKm(origin.lat, origin.lng, DEMO_CENTER.lat, DEMO_CENTER.lng) < 40;
  return DEMO_RESTAURANTS.map((r) => ({
    ...r,
    distanceKm: near ? Math.round(haversineKm(origin.lat, origin.lng, r.lat, r.lng) * 100) / 100 : null,
  }));
}

module.exports = { DEMO_CENTER, DEMO_RESTAURANTS, demoRestaurants };
