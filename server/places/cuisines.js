'use strict';

/**
 * Categorías que ve el usuario. Cada valor `cuisine=*` de OpenStreetMap se asigna a una.
 * Las fotos son de Unsplash (descargadas en public/img/food) y sirven de portada genérica por tipo de cocina,
 * porque OSM no aporta fotos de los locales.
 */
const CATEGORIES = [
  { id: 'italiana', label: 'Italiana', emoji: '🍝', cuisines: ['italian', 'pasta', 'italian_pizza', 'trattoria'],
    images: ['1563379926898-05f4575a45d8', '1555396273-367ea4eb4db5', '1534766555764-ce878a5e3a2b'] },
  { id: 'pizza', label: 'Pizza', emoji: '🍕', cuisines: ['pizza', 'pizzeria'],
    images: ['1513104890138-7c749659a591', '1604382355076-af4b0eb60143', '1574071318508-1cdbab80d002', '1590947132387-155cc02f3212'] },
  { id: 'japonesa', label: 'Japonesa', emoji: '🍣', cuisines: ['japanese', 'sushi', 'ramen', 'udon', 'izakaya', 'teppanyaki', 'yakitori', 'poke'],
    images: ['1579584425555-c3ce17fd4351', '1611143669185-af224c5e3252', '1617196034796-73dfa7b1fd56', '1569718212165-3a8278d5f624'] },
  { id: 'china', label: 'China', emoji: '🥡', cuisines: ['chinese', 'dim_sum', 'cantonese', 'sichuan', 'dumpling', 'hot_pot', 'noodle', 'noodles'],
    images: ['1585032226651-759b368d7246', '1600891964599-f61ba0e24092'] },
  { id: 'asiatica', label: 'Asiática', emoji: '🍜', cuisines: ['asian', 'thai', 'vietnamese', 'korean', 'indonesian', 'malaysian', 'filipino', 'pan_asian', 'wok', 'pho', 'bubble_tea', 'taiwanese'],
    images: ['1559314809-0d155014e29e', '1504674900247-0877df9cc836', '1569718212165-3a8278d5f624'] },
  { id: 'india', label: 'India', emoji: '🍛', cuisines: ['indian', 'pakistani', 'nepalese', 'bangladeshi', 'curry', 'sri_lankan', 'tandoori'],
    images: ['1565557623262-b51c2513a641', '1559847844-5315695dadae'] },
  { id: 'mexicana', label: 'Mexicana', emoji: '🌮', cuisines: ['mexican', 'tex-mex', 'tex_mex', 'tacos', 'taco', 'burrito'],
    images: ['1565299585323-38d6b0865b47', '1504544750208-dc0358e63f7f'] },
  { id: 'hamburguesas', label: 'Hamburguesas', emoji: '🍔', cuisines: ['burger', 'american', 'hot_dog', 'diner'],
    images: ['1568901346375-23c9450c58cd', '1520072959219-c595dc870360', '1550547660-d9450f859349', '1561758033-d89a9ad46330', '1466978913421-dad2ebd01d17'] },
  { id: 'espanola', label: 'Española', emoji: '🥘', cuisines: ['spanish', 'tapas', 'regional', 'basque', 'galician', 'catalan', 'andalusian', 'asturian', 'paella', 'pintxos', 'rice', 'local'],
    images: ['1515443961218-a51367888e4b'] },
  { id: 'mediterranea', label: 'Mediterránea', emoji: '🫒', cuisines: ['mediterranean', 'greek', 'lebanese', 'middle_eastern', 'arab', 'moroccan', 'persian', 'israeli', 'falafel', 'syrian', 'portuguese'],
    images: ['1467003909585-2f8a72700288', '1540189549336-e6e99c3679fe'] },
  { id: 'kebab', label: 'Kebab', emoji: '🥙', cuisines: ['kebab', 'doner', 'döner', 'shawarma', 'gyros', 'turkish'],
    images: ['1626700051175-6818013e1d4f', '1599487488170-d11ec9c172f0'] },
  { id: 'latina', label: 'Latina', emoji: '🫓', cuisines: ['peruvian', 'argentinian', 'argentine', 'venezuelan', 'colombian', 'brazilian', 'latin_american', 'cuban', 'arepa', 'empanada', 'ecuadorian', 'chilean'],
    images: ['1544025162-d76694265947', '1599487488170-d11ec9c172f0'] },
  { id: 'carnes', label: 'Carnes y brasa', emoji: '🥩', cuisines: ['steak_house', 'steakhouse', 'grill', 'barbecue', 'bbq', 'chicken', 'fried_chicken', 'rotisserie', 'churrasco', 'meat', 'wings'],
    images: ['1558030006-450675393462', '1544025162-d76694265947', '1599487488170-d11ec9c172f0'] },
  { id: 'marisco', label: 'Pescado y marisco', emoji: '🦐', cuisines: ['seafood', 'fish', 'fish_and_chips', 'oyster', 'marisqueria'],
    images: ['1625944525533-473f1a3d54e7', '1467003909585-2f8a72700288', '1515443961218-a51367888e4b'] },
  { id: 'vegetariana', label: 'Vegetariana', emoji: '🌱', cuisines: ['vegan', 'vegetarian', 'plant_based'],
    images: ['1498837167922-ddd27525d352', '1512621776951-a57141f2eefd'] },
  { id: 'saludable', label: 'Saludable', emoji: '🥗', cuisines: ['salad', 'healthy', 'juice', 'bowl', 'acai', 'organic'],
    images: ['1546069901-ba9599a7e63c', '1540189549336-e6e99c3679fe', '1512621776951-a57141f2eefd'] },
  { id: 'francesa', label: 'Francesa', emoji: '🥐', cuisines: ['french', 'bistro', 'brasserie', 'crepe', 'creperie'],
    images: ['1559339352-11d035aa65de', '1414235077428-338989a2e8c0'] },
  { id: 'cafe', label: 'Brunch y dulce', emoji: '☕', cuisines: ['coffee_shop', 'breakfast', 'brunch', 'bagel', 'sandwich', 'bakery', 'cake', 'dessert', 'ice_cream', 'donut', 'pancake', 'waffle', 'tea'],
    images: ['1484723091739-30a097e8f929', '1424847651672-bf20a4b0982b', '1495474472287-4d71bcdd2085', '1565958011703-44f9829ba187'] },
  { id: 'otros', label: 'Restaurante', emoji: '🍽️', cuisines: [],
    images: ['1517248135467-4c7edcad34c4', '1414235077428-338989a2e8c0', '1555396273-367ea4eb4db5', '1424847651672-bf20a4b0982b'] },
];

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
const BY_CUISINE = new Map();
for (const cat of CATEGORIES) for (const c of cat.cuisines) BY_CUISINE.set(c, cat);

/** Traducción de valores concretos de `cuisine=*` para mostrar en la tarjeta. */
const CUISINE_LABELS = {
  italian: 'Italiana', pasta: 'Pasta', pizza: 'Pizza', japanese: 'Japonesa', sushi: 'Sushi', ramen: 'Ramen',
  chinese: 'China', dim_sum: 'Dim sum', asian: 'Asiática', thai: 'Tailandesa', vietnamese: 'Vietnamita',
  korean: 'Coreana', indian: 'India', pakistani: 'Pakistaní', nepalese: 'Nepalí', mexican: 'Mexicana',
  'tex-mex': 'Tex-Mex', tacos: 'Tacos', burger: 'Hamburguesas', american: 'Americana', hot_dog: 'Perritos',
  spanish: 'Española', tapas: 'Tapas', regional: 'Regional', basque: 'Vasca', galician: 'Gallega',
  catalan: 'Catalana', andalusian: 'Andaluza', asturian: 'Asturiana', paella: 'Arroces', rice: 'Arroces',
  mediterranean: 'Mediterránea', greek: 'Griega', lebanese: 'Libanesa', turkish: 'Turca',
  middle_eastern: 'Oriente Medio', arab: 'Árabe', moroccan: 'Marroquí', persian: 'Persa', falafel: 'Falafel',
  kebab: 'Kebab', shawarma: 'Shawarma', peruvian: 'Peruana', argentinian: 'Argentina', argentine: 'Argentina',
  venezuelan: 'Venezolana', colombian: 'Colombiana', brazilian: 'Brasileña', cuban: 'Cubana',
  latin_american: 'Latinoamericana', steak_house: 'Asador', grill: 'Parrilla', barbecue: 'Barbacoa',
  bbq: 'Barbacoa', chicken: 'Pollo', fried_chicken: 'Pollo frito', seafood: 'Marisco', fish: 'Pescado',
  vegan: 'Vegana', vegetarian: 'Vegetariana', salad: 'Ensaladas', healthy: 'Saludable', poke: 'Poke',
  french: 'Francesa', crepe: 'Crepes', coffee_shop: 'Cafetería', breakfast: 'Desayunos', brunch: 'Brunch',
  sandwich: 'Bocadillos', bakery: 'Panadería', cake: 'Tartas', dessert: 'Postres', ice_cream: 'Helados',
  portuguese: 'Portuguesa', german: 'Alemana', british: 'Británica', international: 'Internacional',
  fusion: 'Fusión', local: 'Local', georgian: 'Georgiana', russian: 'Rusa', ukrainian: 'Ucraniana',
  african: 'Africana', ethiopian: 'Etíope', hawaiian: 'Hawaiana', bubble_tea: 'Bubble tea', wok: 'Wok',
  noodle: 'Noodles', donut: 'Dónuts', tea: 'Té', bistro: 'Bistró',
};

/**
 * Pistas por nombre para locales sin `cuisine=*` en OSM ("Hakata Ramen", "Kebab San Vicente"…).
 * El orden importa: la primera que coincide gana.
 */
const NAME_HINTS = [
  [['ramen', 'hakata', 'izakaya', 'sushi', 'maki', 'japo', 'tokyo', 'sakura', 'shushi'], 'japonesa'],
  [['kebab', 'kebap', 'döner', 'doner', 'durum', 'shawarma'], 'kebab'],
  [['pizz'], 'pizza'],
  [['burger', 'hamburgues'], 'hamburguesas'],
  [['restaurante chino', 'wok', 'pekín', 'pekin', 'dragón', 'dragon', 'gran muralla', 'nan king', 'shanghai'], 'china'],
  [['thai', 'bangkok', 'siam', 'vietnam', 'pho ', 'korea', 'corea'], 'asiatica'],
  [['india', 'tandoori', 'masala', 'curry', 'taj ', 'tah mahal', 'nepal', 'bombay'], 'india'],
  [['taco', 'taquer', 'méxic', 'mexic'], 'mexicana'],
  [['marisc', 'pescad', 'mariscos'], 'marisco'],
  [['asador', 'parrilla', 'brasa', 'steak', 'grill', 'churrasc'], 'carnes'],
  [['pollo', 'pollastre', 'chicken'], 'carnes'],
  [['arrocer', 'paella'], 'espanola'],
  [['trattoria', 'osteria', 'ristorante', 'pasta'], 'italiana'],
  [['vegan', 'veggie', 'vegetar'], 'vegetariana'],
  [['poke', 'healthy', 'bowl', 'salad'], 'saludable'],
  [['arepa', 'venezol', 'colombi', 'perú', 'peru', 'ceviche', 'cebiche'], 'latina'],
  [['falafel', 'líban', 'liban', 'hummus'], 'mediterranea'],
  [['brunch', 'pancake', 'creper', 'bakery', 'heladería', 'helader'], 'cafe'],
  [['taberna', 'mesón', 'meson', 'tasca', 'tapas', 'bodega'], 'espanola'],
];

function categoryFromName(name) {
  const n = ` ${String(name).toLowerCase()} `;
  for (const [words, cat] of NAME_HINTS) if (words.some((w) => n.includes(w))) return cat;
  return null;
}

function humanize(value) {
  const s = value.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function cuisineLabel(value) {
  return CUISINE_LABELS[value] || humanize(value);
}

/** Las fotos (de Unsplash) se sirven optimizadas desde /public/img/food: sin depender de terceros. */
function imageUrl(photoId) {
  return `/img/food/${photoId}.webp`;
}

function thumbUrl(photoId) {
  return `/img/food/${photoId}-thumb.webp`;
}

/** Hash estable (FNV-1a) para elegir siempre la misma foto para el mismo local. */
function stableHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function pickPhoto(category, seed) {
  const imgs = category.images;
  return imgs[stableHash(seed) % imgs.length];
}

/** Lista pública de categorías filtrables (para el selector "hoy no me apetece"). */
function publicCategories() {
  return CATEGORIES.filter((c) => c.id !== 'otros').map(({ id, label, emoji }) => ({ id, label, emoji }));
}

module.exports = {
  CATEGORIES,
  BY_ID,
  BY_CUISINE,
  cuisineLabel,
  categoryFromName,
  imageUrl,
  thumbUrl,
  pickPhoto,
  stableHash,
  publicCategories,
};
