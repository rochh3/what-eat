'use strict';

/**
 * Catálogo de platos: lo que se vota en la sala.
 *
 * Cada plato trae:
 *  - cat:    categoría de cocina (ver places/cuisines.js) para buscar restaurantes que lo sirvan.
 *  - match:  valores `cuisine=*` de OpenStreetMap y palabras clave del nombre del local.
 *  - mood:   'sano' | 'equilibrado' | 'capricho'.
 *  - price:  1 (€) – 3 (€€€): coste orientativo, cocinando o fuera.
 *  - diet:   'vegetariana' | 'vegana' | 'sin-gluten' (cómo es la receta propuesta).
 *  - photo:  { unsplash } o { wiki, lang } (la foto se descarga con scripts/fetch-dish-photos.js).
 *  - mealdb: búsqueda para "más recetas" en TheMealDB.
 *  - recipe: receta propia. Ingredientes como [cantidad, unidad, ingrediente]; cantidad null = al gusto.
 */

const V = 'vegetariana';
const VG = 'vegana';
const GF = 'sin-gluten';

const DISHES = [
  {
    id: 'tortilla', name: 'Tortilla de patatas', emoji: '🥔', cat: 'espanola', mood: 'equilibrado', price: 1, diet: [V, GF],
    desc: 'Jugosa, con o sin cebolla: el debate eterno.', photo: { wiki: 'Spanish omelette' },
    match: { osm: ['spanish', 'tapas', 'regional'], kw: ['tortilla', 'tapas', 'taberna', 'mesón', 'meson'] }, mealdb: 'tortilla',
    recipe: { servings: 4, time: 40, difficulty: 'Media',
      ingredients: [[6, '', 'huevos'], [700, 'g', 'patatas'], [1, '', 'cebolla (opcional)'], [250, 'ml', 'aceite de oliva'], [null, '', 'sal']],
      steps: ['Pela y corta las patatas en láminas finas; la cebolla en juliana.', 'Fríe patata y cebolla a fuego medio en abundante aceite unos 20 min, sin que se doren.', 'Escúrrelas bien y mézclalas con los huevos batidos y sal. Deja reposar 5 min.', 'Cuaja en una sartén con una cucharada de aceite 2–3 min, dale la vuelta con un plato y cuaja 1–2 min más.'],
      tip: 'El reposo de la patata en el huevo es lo que la hace jugosa.' } },
  {
    id: 'paella', name: 'Paella de marisco', emoji: '🥘', cat: 'espanola', mood: 'equilibrado', price: 2, diet: [GF],
    desc: 'Socarrat, gambas y mejillones para compartir.', photo: { unsplash: '1515443961218-a51367888e4b' },
    match: { osm: ['paella', 'rice', 'seafood', 'spanish'], kw: ['paella', 'arroz', 'arrocería', 'arroceria'] }, mealdb: 'paella',
    recipe: { servings: 4, time: 60, difficulty: 'Elaborada',
      ingredients: [[320, 'g', 'arroz bomba'], [12, '', 'gambas o langostinos'], [500, 'g', 'mejillones'], [200, 'g', 'calamar en anillas'], [1, '', 'pimiento rojo'], [2, '', 'tomates rallados'], [2, '', 'dientes de ajo'], [1, 'l', 'caldo de pescado'], [null, '', 'azafrán o colorante, pimentón dulce, aceite y sal']],
      steps: ['Abre los mejillones al vapor y reserva su agua. Marca las gambas en la paella y apártalas.', 'Sofríe el calamar, el pimiento y el ajo; añade el tomate y el pimentón y deja que reduzca.', 'Incorpora el arroz, nácaralo 1 min y vierte el caldo caliente con el agua de los mejillones y el azafrán.', 'Cuece 10 min a fuego fuerte y 8 a fuego suave sin remover. Coloca gambas y mejillones encima.', 'Sube el fuego el último minuto para el socarrat y deja reposar 5 min tapada con un paño.'],
      tip: 'No remuevas el arroz una vez echado el caldo.' } },
  {
    id: 'croquetas', name: 'Croquetas caseras', emoji: '🧆', cat: 'espanola', mood: 'capricho', price: 1, diet: [],
    desc: 'Cremosas por dentro, crujientes por fuera.', photo: { wiki: 'Croquette' },
    match: { osm: ['spanish', 'tapas'], kw: ['croqueta', 'tapas', 'taberna', 'bar'] }, mealdb: 'croquettes',
    recipe: { servings: 4, time: 70, difficulty: 'Elaborada',
      ingredients: [[150, 'g', 'jamón serrano picado'], [80, 'g', 'mantequilla'], [80, 'g', 'harina'], [750, 'ml', 'leche entera'], [2, '', 'huevos'], [150, 'g', 'pan rallado'], [null, '', 'nuez moscada, sal y aceite para freír']],
      steps: ['Derrite la mantequilla, sofríe el jamón 1 min y añade la harina; cocina 2 min removiendo.', 'Agrega la leche caliente poco a poco sin dejar de remover hasta tener una bechamel espesa (15 min).', 'Sazona, pasa a una fuente, tapa a piel y enfría al menos 2 h (mejor de un día para otro).', 'Forma las croquetas, pásalas por huevo y pan rallado y fríe en aceite muy caliente.'],
      tip: 'Se congelan genial ya rebozadas: fríelas directamente congeladas.' } },
  {
    id: 'gazpacho', name: 'Gazpacho andaluz', emoji: '🍅', cat: 'espanola', mood: 'sano', price: 1, diet: [V, VG],
    desc: 'Fresquito, en vaso o en cuenco.', photo: { wiki: 'Gazpacho' },
    match: { osm: ['spanish', 'andalusian'], kw: ['gazpacho', 'salmorejo', 'andaluz'] }, mealdb: 'gazpacho',
    recipe: { servings: 4, time: 15, difficulty: 'Fácil',
      ingredients: [[1, 'kg', 'tomates maduros'], [1, '', 'pimiento verde italiano'], [0.5, '', 'pepino'], [1, '', 'diente de ajo'], [60, 'g', 'pan del día anterior (opcional)'], [80, 'ml', 'aceite de oliva virgen extra'], [2, 'cda', 'vinagre de Jerez'], [null, '', 'sal y agua fría']],
      steps: ['Trocea todas las verduras y remoja el pan si lo usas.', 'Tritura todo con el vinagre y la sal; añade el aceite en hilo al final para que emulsione.', 'Cuela si lo quieres fino, ajusta de agua y enfría al menos 1 hora.'],
      tip: 'Sin pan queda igual de rico y es apto sin gluten.' } },
  {
    id: 'lentejas', name: 'Lentejas estofadas', emoji: '🍲', cat: 'espanola', mood: 'sano', price: 1, diet: [V, VG, GF],
    desc: 'Cuchara de la abuela, versión vegetal.', photo: { wiki: 'Lentil soup', file: 'Catalan lentil soup.JPG' },
    match: { osm: ['spanish', 'regional', 'home_made'], kw: ['casa', 'menú', 'menu', 'comidas', 'mesón'] }, mealdb: 'lentil',
    recipe: { servings: 4, time: 45, difficulty: 'Fácil',
      ingredients: [[350, 'g', 'lentejas pardinas'], [1, '', 'cebolla'], [2, '', 'zanahorias'], [1, '', 'pimiento verde'], [2, '', 'dientes de ajo'], [2, '', 'patatas'], [1, 'cdta', 'pimentón dulce'], [1, '', 'hoja de laurel'], [null, '', 'aceite, sal y comino']],
      steps: ['Sofríe cebolla, pimiento, zanahoria y ajo picados 10 min.', 'Añade el pimentón y, sin que se queme, las lentejas lavadas, el laurel y agua que cubra dos dedos.', 'Cuece 20 min, incorpora las patatas chascadas y cuece 15 min más hasta que estén tiernas.', 'Rectifica de sal y deja reposar 5 min antes de servir.'],
      tip: 'Para la versión clásica, añade chorizo y morcilla al principio (ya no sería vegetariana).' } },
  {
    id: 'bravas', name: 'Tapeo: bravas y más', emoji: '🍢', cat: 'espanola', mood: 'capricho', price: 1, diet: [V, VG, GF],
    desc: 'Patatas bravas, pimientos de padrón y algo para picar.', photo: { wiki: 'Patatas bravas' },
    match: { osm: ['tapas', 'spanish'], kw: ['tapas', 'taberna', 'bar', 'cervecería', 'cerveceria', 'bodega'] }, mealdb: 'potatoes',
    recipe: { servings: 4, time: 35, difficulty: 'Fácil',
      ingredients: [[800, 'g', 'patatas'], [200, 'g', 'pimientos de padrón'], [1, 'cda', 'pimentón picante'], [1, 'cda', 'pimentón dulce'], [1, 'cda', 'harina de maíz (maicena)'], [250, 'ml', 'caldo de verduras'], [null, '', 'aceite de oliva, sal gruesa']],
      steps: ['Corta las patatas en dados, hiérvelas 5 min y sécalas bien.', 'Fríelas en aceite abundante hasta que estén doradas y crujientes.', 'Salsa brava: calienta 3 cdas de aceite, añade los pimentones fuera del fuego, la maicena y el caldo; cuece 3 min hasta espesar.', 'Fríe los pimientos de padrón vuelta y vuelta y espolvorea sal gruesa.'],
      tip: 'Hervir antes las patatas es el truco para que queden tiernas por dentro.' } },
  {
    id: 'huevos-rotos', name: 'Huevos rotos con jamón', emoji: '🍳', cat: 'espanola', mood: 'capricho', price: 1, diet: [GF],
    desc: 'Patatas fritas, huevo de yema líquida y jamón.', photo: { wiki: 'Huevos rotos', lang: 'es' },
    match: { osm: ['spanish', 'tapas'], kw: ['taberna', 'mesón', 'meson', 'tapas', 'casa lucio'] }, mealdb: 'eggs',
    recipe: { servings: 2, time: 25, difficulty: 'Fácil',
      ingredients: [[3, '', 'patatas medianas'], [4, '', 'huevos'], [80, 'g', 'jamón serrano'], [null, '', 'aceite de oliva y sal']],
      steps: ['Corta las patatas en bastones finos y fríelas hasta que estén doradas.', 'Fríe los huevos con puntilla dejando la yema líquida.', 'Pon las patatas en una fuente, los huevos encima y el jamón; rompe las yemas en la mesa.'],
      tip: 'Cambia el jamón por pimientos asados y queda vegetariano.' } },
  {
    id: 'pizza', name: 'Pizza', emoji: '🍕', cat: 'pizza', mood: 'capricho', price: 1, diet: [V],
    desc: 'Masa fina, mozzarella y albahaca. O lo que pidas.', photo: { unsplash: '1574071318508-1cdbab80d002' },
    match: { osm: ['pizza', 'italian', 'italian_pizza'], kw: ['pizz'] }, mealdb: 'pizza',
    recipe: { servings: 2, time: 30, difficulty: 'Media',
      ingredients: [[250, 'g', 'harina de fuerza'], [160, 'ml', 'agua tibia'], [5, 'g', 'levadura seca'], [1, 'cda', 'aceite de oliva'], [150, 'ml', 'tomate triturado'], [200, 'g', 'mozzarella'], [null, '', 'albahaca fresca, orégano y sal']],
      steps: ['Mezcla harina, levadura, sal, agua y aceite; amasa 10 min y deja levar 1 h tapada (no cuenta en el tiempo).', 'Precalienta el horno al máximo (250 °C) con la bandeja dentro.', 'Estira la masa fina, cubre con tomate sazonado y mozzarella troceada.', 'Hornea 8–10 min hasta que el borde esté dorado; termina con albahaca y un hilo de aceite.'],
      tip: 'Hornear sobre la bandeja ya caliente imita un horno de piedra.' } },
  {
    id: 'carbonara', name: 'Pasta carbonara', emoji: '🍝', cat: 'italiana', mood: 'capricho', price: 1, diet: [],
    desc: 'La de verdad: huevo, guanciale y pecorino. Sin nata.', photo: { wiki: 'Carbonara' },
    match: { osm: ['italian', 'pasta'], kw: ['trattoria', 'pasta', 'osteria', 'italia', 'ristorante'] }, mealdb: 'carbonara',
    recipe: { servings: 4, time: 20, difficulty: 'Media',
      ingredients: [[400, 'g', 'espaguetis'], [150, 'g', 'guanciale o panceta'], [4, '', 'yemas de huevo + 1 huevo'], [80, 'g', 'pecorino romano rallado'], [null, '', 'pimienta negra recién molida']],
      steps: ['Cuece la pasta en agua con sal; reserva un vaso del agua de cocción.', 'Dora el guanciale en tiras en su propia grasa, sin aceite.', 'Bate yemas, huevo, pecorino y mucha pimienta.', 'Fuera del fuego, mezcla la pasta con el guanciale y luego con el huevo, añadiendo agua de cocción hasta que quede cremosa.'],
      tip: 'Fuera del fuego: si la sartén está muy caliente, el huevo cuaja y se hace revuelto.' } },
  {
    id: 'lasana', name: 'Lasaña boloñesa', emoji: '🧀', cat: 'italiana', mood: 'capricho', price: 2, diet: [],
    desc: 'Capas de pasta, ragú y bechamel gratinada.', photo: { wiki: 'Lasagne' },
    match: { osm: ['italian', 'pasta'], kw: ['trattoria', 'pasta', 'lasagn', 'ristorante'] }, mealdb: 'lasagne',
    recipe: { servings: 6, time: 90, difficulty: 'Elaborada',
      ingredients: [[12, '', 'placas de lasaña'], [500, 'g', 'carne picada mixta'], [1, '', 'cebolla'], [1, '', 'zanahoria'], [400, 'g', 'tomate triturado'], [100, 'ml', 'vino tinto'], [60, 'g', 'mantequilla'], [60, 'g', 'harina'], [700, 'ml', 'leche'], [100, 'g', 'parmesano o queso para gratinar']],
      steps: ['Sofríe cebolla y zanahoria picadas, añade la carne y dórala. Moja con el vino y añade el tomate; cuece 30 min.', 'Haz la bechamel con mantequilla, harina y leche; sazona con sal y nuez moscada.', 'Monta capas: bechamel, placas, ragú, bechamel… y termina con bechamel y queso.', 'Hornea 30 min a 190 °C y deja reposar 10 min antes de cortar.'],
      tip: 'Mejor aún al día siguiente.' } },
  {
    id: 'risotto', name: 'Risotto de setas', emoji: '🍄', cat: 'italiana', mood: 'equilibrado', price: 2, diet: [V, GF],
    desc: 'Cremoso, con parmesano y setas de temporada.', photo: { wiki: 'Risotto' },
    match: { osm: ['italian'], kw: ['risotto', 'trattoria', 'italia'] }, mealdb: 'risotto',
    recipe: { servings: 4, time: 35, difficulty: 'Media',
      ingredients: [[320, 'g', 'arroz arborio o carnaroli'], [300, 'g', 'setas variadas'], [1, '', 'chalota o cebolla pequeña'], [100, 'ml', 'vino blanco'], [1.2, 'l', 'caldo de verduras caliente'], [50, 'g', 'mantequilla'], [60, 'g', 'parmesano rallado']],
      steps: ['Saltea las setas con un poco de mantequilla y reserva.', 'Pocha la chalota, añade el arroz y tuéstalo 1 min. Moja con el vino.', 'Añade el caldo cacillo a cacillo, removiendo, durante unos 18 min.', 'Fuera del fuego, incorpora setas, mantequilla fría y parmesano ("mantecatura"). Reposa 2 min.'],
      tip: 'El caldo siempre caliente; si no, el arroz se corta.' } },
  {
    id: 'sushi', name: 'Sushi y makis', emoji: '🍣', cat: 'japonesa', mood: 'sano', price: 2, diet: [],
    desc: 'Nigiris, makis y uramakis para compartir.', photo: { unsplash: '1617196034796-73dfa7b1fd56' },
    match: { osm: ['sushi', 'japanese'], kw: ['sushi', 'maki', 'japon', 'sakura', 'tokyo', 'nikkei', 'shushi'] }, mealdb: 'sushi',
    recipe: { servings: 4, time: 60, difficulty: 'Elaborada',
      ingredients: [[400, 'g', 'arroz para sushi'], [80, 'ml', 'vinagre de arroz'], [2, 'cda', 'azúcar'], [1, 'cdta', 'sal'], [4, '', 'hojas de alga nori'], [250, 'g', 'salmón fresco (congelado previamente)'], [1, '', 'aguacate'], [1, '', 'pepino'], [null, '', 'salsa de soja, wasabi y jengibre encurtido']],
      steps: ['Lava el arroz hasta que el agua salga clara y cuécelo con 1,1 veces su volumen de agua 12 min; reposa 10 min.', 'Aliña el arroz con vinagre, azúcar y sal disueltos y déjalo templar abanicándolo.', 'Corta el pescado y las verduras en tiras.', 'Sobre el nori, extiende arroz, coloca el relleno y enrolla con ayuda de una esterilla. Corta con cuchillo húmedo.'],
      tip: 'El pescado crudo debe haberse congelado al menos 5 días a -20 °C (anisakis).' } },
  {
    id: 'ramen', name: 'Ramen', emoji: '🍜', cat: 'japonesa', mood: 'capricho', price: 2, diet: [],
    desc: 'Caldo intenso, fideos, huevo marinado y cebolleta.', photo: { unsplash: '1569718212165-3a8278d5f624' },
    match: { osm: ['ramen', 'japanese', 'noodle'], kw: ['ramen', 'hakata', 'noodle', 'izakaya'] }, mealdb: 'ramen',
    recipe: { servings: 2, time: 40, difficulty: 'Media',
      ingredients: [[200, 'g', 'fideos ramen'], [1, 'l', 'caldo de pollo'], [3, 'cda', 'salsa de soja'], [1, 'cda', 'miso (opcional)'], [2, '', 'huevos'], [200, 'g', 'panceta o pollo'], [1, 'trozo', 'jengibre'], [2, '', 'dientes de ajo'], [null, '', 'cebolleta, alga nori, aceite de sésamo']],
      steps: ['Cuece los huevos 6 min 30 s, enfríalos en agua con hielo y márinalos en soja con agua (1:1).', 'Calienta el caldo con jengibre y ajo laminados 15 min; añade soja y miso.', 'Dora la carne en la sartén y córtala en lonchas.', 'Cuece los fideos, sírvelos en el bol con el caldo y coloca carne, huevo partido, cebolleta y nori.'],
      tip: 'Un chorrito de aceite de sésamo al final lo cambia todo.' } },
  {
    id: 'poke', name: 'Poke bowl', emoji: '🥗', cat: 'saludable', mood: 'sano', price: 2, diet: [],
    desc: 'Arroz, pescado marinado, aguacate y toppings.', photo: { wiki: 'Poke (dish)' },
    match: { osm: ['poke', 'hawaiian', 'healthy', 'salad'], kw: ['poke', 'bowl', 'healthy', 'aloha'] }, mealdb: 'salmon',
    recipe: { servings: 2, time: 25, difficulty: 'Fácil',
      ingredients: [[200, 'g', 'arroz (de sushi o basmati)'], [250, 'g', 'salmón o atún fresco (congelado previamente)'], [3, 'cda', 'salsa de soja'], [1, 'cda', 'aceite de sésamo'], [1, '', 'aguacate'], [100, 'g', 'edamame'], [1, '', 'mango'], [null, '', 'sésamo, cebolleta, alga wakame']],
      steps: ['Cuece el arroz y déjalo templar.', 'Corta el pescado en dados y marínalo 10 min con soja y sésamo.', 'Corta aguacate y mango en dados.', 'Monta el bol: arroz de base y los ingredientes por secciones. Termina con sésamo.'],
      tip: 'Con tofu marinado en vez de pescado queda vegano.' } },
  {
    id: 'padthai', name: 'Pad thai', emoji: '🥢', cat: 'asiatica', mood: 'equilibrado', price: 1, diet: [GF],
    desc: 'Fideos de arroz salteados, cacahuete y lima.', photo: { unsplash: '1559314809-0d155014e29e' },
    match: { osm: ['thai', 'asian'], kw: ['thai', 'bangkok', 'siam', 'wok'] }, mealdb: 'pad thai',
    recipe: { servings: 2, time: 25, difficulty: 'Fácil',
      ingredients: [[200, 'g', 'fideos de arroz'], [200, 'g', 'gambas o tofu'], [2, '', 'huevos'], [100, 'g', 'brotes de soja'], [3, 'cda', 'salsa de pescado (o tamari)'], [2, 'cda', 'azúcar moreno'], [1, '', 'lima'], [50, 'g', 'cacahuetes tostados'], [null, '', 'cebolleta, ajo, chile']],
      steps: ['Hidrata los fideos en agua caliente 8 min y escúrrelos.', 'Mezcla salsa de pescado, azúcar y zumo de media lima.', 'En el wok muy caliente saltea ajo y gambas; aparta, añade los huevos y revuelve.', 'Incorpora los fideos y la salsa, saltea 2 min y añade brotes y cebolleta. Sirve con cacahuete y lima.'],
      tip: 'Usa tamari en lugar de soja si necesitas sin gluten.' } },
  {
    id: 'curry-verde', name: 'Curry verde tailandés', emoji: '🍛', cat: 'asiatica', mood: 'equilibrado', price: 2, diet: [GF],
    desc: 'Leche de coco, pollo y verduras con arroz jazmín.', photo: { wiki: 'Green curry' },
    match: { osm: ['thai', 'asian', 'curry'], kw: ['thai', 'curry', 'bangkok', 'siam'] }, mealdb: 'thai green curry',
    recipe: { servings: 4, time: 30, difficulty: 'Fácil',
      ingredients: [[500, 'g', 'contramuslo de pollo'], [400, 'ml', 'leche de coco'], [2, 'cda', 'pasta de curry verde'], [1, '', 'calabacín'], [100, 'g', 'judías verdes'], [1, 'cda', 'salsa de pescado'], [1, 'cdta', 'azúcar'], [300, 'g', 'arroz jazmín'], [null, '', 'albahaca thai o cilantro']],
      steps: ['Cuece el arroz jazmín.', 'Fríe la pasta de curry con un poco de la parte espesa de la leche de coco 2 min.', 'Añade el pollo en trozos y dóralo; vierte el resto de leche de coco.', 'Incorpora las verduras, la salsa de pescado y el azúcar; cuece 10 min. Termina con albahaca.'],
      tip: 'Con tofu y salsa de soja en vez de pescado se hace vegano.' } },
  {
    id: 'arroz-frito', name: 'Arroz tres delicias y wok', emoji: '🥡', cat: 'china', mood: 'equilibrado', price: 1, diet: [GF],
    desc: 'El clásico del chino de confianza, en casa.', photo: { wiki: 'Yangzhou fried rice' },
    match: { osm: ['chinese', 'asian', 'wok'], kw: ['chino', 'china', 'wok', 'dragón', 'dragon', 'pekín', 'pekin', 'shanghai', 'gran muralla', 'nan king'] }, mealdb: 'fried rice',
    recipe: { servings: 4, time: 20, difficulty: 'Fácil',
      ingredients: [[300, 'g', 'arroz largo cocido del día anterior'], [3, '', 'huevos'], [150, 'g', 'jamón cocido en dados'], [150, 'g', 'gambas peladas'], [150, 'g', 'guisantes'], [1, '', 'zanahoria'], [3, 'cda', 'salsa de soja (tamari si sin gluten)'], [null, '', 'aceite de girasol, cebolleta']],
      steps: ['Haz una tortilla fina con los huevos y córtala en tiras.', 'Saltea en el wok muy caliente zanahoria, guisantes y gambas 3 min.', 'Añade el arroz frío y saltea a fuego fuerte hasta que esté suelto.', 'Incorpora jamón, tortilla y soja; saltea 1 min más y sirve con cebolleta.'],
      tip: 'El arroz del día anterior es el secreto para que no se apelmace.' } },
  {
    id: 'gyozas', name: 'Gyozas y dumplings', emoji: '🥟', cat: 'china', mood: 'capricho', price: 1, diet: [],
    desc: 'Empanadillas a la plancha con base crujiente.', photo: { wiki: 'Jiaozi' },
    match: { osm: ['dumpling', 'chinese', 'dim_sum', 'japanese'], kw: ['gyoza', 'dumpling', 'dim sum', 'bao'] }, mealdb: 'dumplings',
    recipe: { servings: 4, time: 45, difficulty: 'Media',
      ingredients: [[30, '', 'obleas para gyoza'], [300, 'g', 'carne picada de cerdo'], [150, 'g', 'col china picada'], [2, '', 'cebolletas'], [1, 'cda', 'jengibre rallado'], [2, 'cda', 'salsa de soja'], [1, 'cda', 'aceite de sésamo'], [null, '', 'vinagre de arroz para la salsa']],
      steps: ['Sala la col 10 min y escúrrela bien. Mezcla con la carne, cebolleta, jengibre, soja y sésamo.', 'Pon una cucharadita de relleno en cada oblea, moja el borde y ciérrala haciendo pliegues.', 'Dóralas en sartén con aceite 2 min, añade un dedo de agua y tapa 5 min.', 'Destapa y deja que se evapore el agua para que la base vuelva a quedar crujiente. Sirve con soja y vinagre.'],
      tip: 'Se congelan crudas en bandeja y luego en bolsa.' } },
  {
    id: 'tikka', name: 'Pollo tikka masala', emoji: '🍗', cat: 'india', mood: 'equilibrado', price: 2, diet: [GF],
    desc: 'Pollo marinado en salsa cremosa especiada, con naan.', photo: { unsplash: '1565557623262-b51c2513a641' },
    match: { osm: ['indian', 'pakistani', 'curry', 'nepalese'], kw: ['india', 'tandoori', 'masala', 'taj', 'tah mahal', 'curry', 'bombay', 'krsna', 'nepal'] }, mealdb: 'tikka masala',
    recipe: { servings: 4, time: 40, difficulty: 'Media',
      ingredients: [[600, 'g', 'pechuga o contramuslo de pollo'], [150, 'g', 'yogur natural'], [2, 'cda', 'garam masala'], [1, 'cdta', 'cúrcuma'], [1, '', 'cebolla'], [3, '', 'dientes de ajo'], [1, 'trozo', 'jengibre'], [400, 'g', 'tomate triturado'], [150, 'ml', 'nata o leche de coco'], [300, 'g', 'arroz basmati']],
      steps: ['Marina el pollo troceado con yogur, la mitad de las especias y sal (mínimo 15 min).', 'Dóralo a fuego fuerte y resérvalo.', 'Sofríe cebolla, ajo y jengibre; añade el resto de especias y el tomate. Cuece 10 min y tritura.', 'Vuelve a poner el pollo, añade la nata y cuece 5 min. Sirve con arroz basmati.'],
      tip: 'Cuanto más tiempo de marinado, más tierno.' } },
  {
    id: 'dal', name: 'Dal de lentejas rojas', emoji: '🫘', cat: 'india', mood: 'sano', price: 1, diet: [V, VG, GF],
    desc: 'Cremoso, especiado y reconfortante.', photo: { wiki: 'Dal', file: 'North Indian vegetarian meal with yellow dal tadka, butter naan, and green chutney in a restaurant in Paris, France.jpg' },
    match: { osm: ['indian', 'nepalese', 'vegetarian'], kw: ['india', 'curry', 'masala', 'nepal', 'taj'] }, mealdb: 'dal',
    recipe: { servings: 4, time: 30, difficulty: 'Fácil',
      ingredients: [[250, 'g', 'lentejas rojas'], [1, '', 'cebolla'], [2, '', 'dientes de ajo'], [1, 'trozo', 'jengibre'], [1, 'cdta', 'cúrcuma'], [1, 'cdta', 'comino en grano'], [400, 'ml', 'leche de coco'], [1, '', 'lima'], [null, '', 'cilantro fresco, sal']],
      steps: ['Sofríe el comino 30 s, añade cebolla, ajo y jengibre picados y pocha 5 min.', 'Incorpora la cúrcuma, las lentejas lavadas, la leche de coco y 500 ml de agua.', 'Cuece 20 min removiendo de vez en cuando hasta que estén deshechas.', 'Sazona, añade zumo de lima y cilantro.'],
      tip: 'Las lentejas rojas no necesitan remojo.' } },
  {
    id: 'tacos', name: 'Tacos', emoji: '🌮', cat: 'mexicana', mood: 'capricho', price: 1, diet: [GF],
    desc: 'Al pastor, de pollo o de lo que quieras.', photo: { unsplash: '1565299585323-38d6b0865b47' },
    match: { osm: ['mexican', 'tacos', 'tex-mex'], kw: ['taco', 'taquer', 'méxic', 'mexic', 'cantina', 'chingón', 'guacamole'] }, mealdb: 'tacos',
    recipe: { servings: 4, time: 30, difficulty: 'Fácil',
      ingredients: [[12, '', 'tortillas de maíz'], [600, 'g', 'contramuslo de pollo o cerdo'], [2, 'cda', 'achiote o pimentón'], [1, 'cdta', 'comino'], [1, '', 'piña (unas rodajas)'], [1, '', 'cebolla morada'], [1, '', 'lima'], [null, '', 'cilantro, salsa picante']],
      steps: ['Marina la carne en tiras con achiote, comino, zumo de lima y sal.', 'Dórala a fuego fuerte junto con la piña en dados.', 'Calienta las tortillas en la sartén sin aceite.', 'Rellena con carne y piña; termina con cebolla, cilantro, lima y salsa.'],
      tip: 'Dobla la tortilla (dos por taco) como en las taquerías.' } },
  {
    id: 'fajitas', name: 'Fajitas y burritos', emoji: '🌯', cat: 'mexicana', mood: 'equilibrado', price: 1, diet: [],
    desc: 'Pollo y pimientos salteados para montar a tu gusto.', photo: { wiki: 'Fajita' },
    match: { osm: ['mexican', 'tex-mex', 'burrito'], kw: ['burrito', 'fajita', 'mexic', 'tex mex', 'cantina'] }, mealdb: 'fajitas',
    recipe: { servings: 4, time: 25, difficulty: 'Fácil',
      ingredients: [[8, '', 'tortillas de trigo'], [500, 'g', 'pechuga de pollo'], [2, '', 'pimientos (rojo y verde)'], [1, '', 'cebolla'], [1, 'cda', 'especias para fajitas (comino, pimentón, ajo, orégano)'], [1, '', 'aguacate'], [150, 'g', 'nata agria o yogur'], [null, '', 'queso rallado, salsa']],
      steps: ['Corta pollo, pimientos y cebolla en tiras.', 'Saltea el pollo con las especias a fuego fuerte; añade las verduras y saltea 5 min más.', 'Calienta las tortillas y prepara guacamole rápido con el aguacate.', 'Monta cada fajita con el salteado, guacamole, nata y queso.'],
      tip: 'Para burritos, añade arroz y frijoles y enrolla cerrando los extremos.' } },
  {
    id: 'nachos', name: 'Nachos con guacamole', emoji: '🥑', cat: 'mexicana', mood: 'capricho', price: 1, diet: [V, GF],
    desc: 'Para picar: totopos, queso fundido y guacamole.', photo: { wiki: 'Nachos' },
    match: { osm: ['mexican', 'tex-mex'], kw: ['mexic', 'cantina', 'taco', 'tex mex'] }, mealdb: 'guacamole',
    recipe: { servings: 4, time: 15, difficulty: 'Fácil',
      ingredients: [[200, 'g', 'totopos de maíz'], [150, 'g', 'queso cheddar rallado'], [3, '', 'aguacates maduros'], [1, '', 'tomate'], [0.5, '', 'cebolla morada'], [1, '', 'lima'], [null, '', 'jalapeños, cilantro, sal']],
      steps: ['Machaca los aguacates con zumo de lima y sal; añade tomate, cebolla y cilantro picados.', 'Extiende los totopos en una bandeja de horno y cubre con el queso y jalapeños.', 'Gratina 5 min a 200 °C hasta que el queso se funda.', 'Sirve con el guacamole y, si quieres, frijoles o pico de gallo.'],
      tip: 'Deja el hueso del aguacate en el guacamole para que no se oscurezca.' } },
  {
    id: 'burger', name: 'Hamburguesa', emoji: '🍔', cat: 'hamburguesas', mood: 'capricho', price: 2, diet: [],
    desc: 'Smash burger jugosa con queso fundido.', photo: { unsplash: '1568901346375-23c9450c58cd' },
    match: { osm: ['burger', 'american'], kw: ['burger', 'hamburgues', 'smash', 'grill'] }, mealdb: 'burger',
    recipe: { servings: 4, time: 25, difficulty: 'Fácil',
      ingredients: [[600, 'g', 'carne picada de vacuno (20 % grasa)'], [4, '', 'panes de brioche'], [4, '', 'lonchas de queso cheddar'], [1, '', 'cebolla'], [1, '', 'tomate'], [null, '', 'lechuga, pepinillos, mostaza, kétchup, sal y pimienta']],
      steps: ['Haz 8 bolas de 75 g sin amasar mucho la carne.', 'En la plancha muy caliente, aplasta cada bola con una espátula y sazona. 2 min por cara.', 'Pon el queso encima al darles la vuelta y tapa unos segundos para que se funda.', 'Tuesta el pan y monta: salsa, lechuga, dos carnes con queso, cebolla y pepinillos.'],
      tip: 'Sala la carne justo al cocinarla, nunca antes.' } },
  {
    id: 'kebab', name: 'Kebab y shawarma', emoji: '🥙', cat: 'kebab', mood: 'capricho', price: 1, diet: [],
    desc: 'Pollo especiado, salsa de yogur y pan de pita.', photo: { unsplash: '1626700051175-6818013e1d4f' },
    match: { osm: ['kebab', 'turkish', 'doner', 'shawarma', 'middle_eastern'], kw: ['kebab', 'kebap', 'döner', 'doner', 'shawarma', 'durum'] }, mealdb: 'shawarma',
    recipe: { servings: 4, time: 30, difficulty: 'Fácil',
      ingredients: [[600, 'g', 'contramuslo de pollo'], [1, 'cda', 'especias shawarma (comino, cilantro, pimentón, canela)'], [2, '', 'dientes de ajo'], [1, '', 'limón'], [4, '', 'panes de pita o tortillas'], [200, 'g', 'yogur griego'], [null, '', 'lechuga, tomate, cebolla morada, pepino']],
      steps: ['Marina el pollo con especias, ajo, zumo de limón, aceite y sal al menos 15 min.', 'Dóralo a la plancha y córtalo en tiras finas.', 'Salsa: yogur, ajo rallado, limón y sal.', 'Calienta el pan y rellena con pollo, verduras y salsa.'],
      tip: 'Con falafel en vez de pollo tienes una versión vegetariana.' } },
  {
    id: 'falafel', name: 'Falafel con hummus', emoji: '🧆', cat: 'mediterranea', mood: 'sano', price: 1, diet: [V, VG],
    desc: 'Croquetas de garbanzo crujientes y hummus casero.', photo: { wiki: 'Falafel' },
    match: { osm: ['falafel', 'lebanese', 'middle_eastern', 'arab', 'mediterranean', 'israeli', 'syrian'], kw: ['falafel', 'hummus', 'líban', 'liban', 'beirut', 'shuk'] }, mealdb: 'falafel',
    recipe: { servings: 4, time: 40, difficulty: 'Media',
      ingredients: [[250, 'g', 'garbanzos secos (remojados 12 h)'], [1, '', 'cebolla pequeña'], [3, '', 'dientes de ajo'], [1, 'manojo', 'perejil y cilantro'], [1, 'cdta', 'comino'], [400, 'g', 'garbanzos cocidos (para el hummus)'], [2, 'cda', 'tahini'], [1, '', 'limón'], [null, '', 'aceite para freír, sal, pan de pita']],
      steps: ['Tritura los garbanzos remojados (crudos) con cebolla, ajo, hierbas, comino y sal hasta textura de arena.', 'Forma bolitas y fríelas en aceite caliente 3–4 min hasta que estén doradas.', 'Hummus: tritura garbanzos cocidos con tahini, limón, ajo, agua fría y sal.', 'Sirve con pan de pita, ensalada y salsa de yogur o tahini.'],
      tip: 'Los garbanzos deben ir crudos (solo remojados), si no el falafel se deshace.' } },
  {
    id: 'ensalada-griega', name: 'Ensalada mediterránea', emoji: '🫒', cat: 'mediterranea', mood: 'sano', price: 1, diet: [V, GF],
    desc: 'Tomate, pepino, feta, aceitunas y orégano.', photo: { unsplash: '1540189549336-e6e99c3679fe' },
    match: { osm: ['greek', 'mediterranean', 'salad'], kw: ['grieg', 'greek', 'mediterr', 'salad', 'ensalad'] }, mealdb: 'greek salad',
    recipe: { servings: 2, time: 10, difficulty: 'Fácil',
      ingredients: [[3, '', 'tomates'], [1, '', 'pepino'], [0.5, '', 'cebolla morada'], [1, '', 'pimiento verde'], [150, 'g', 'queso feta'], [80, 'g', 'aceitunas kalamata'], [null, '', 'orégano, aceite de oliva virgen extra, sal']],
      steps: ['Corta tomate y pepino en trozos grandes; cebolla y pimiento en aros.', 'Añade las aceitunas y el feta en un bloque o desmenuzado.', 'Aliña con aceite, sal y orégano justo antes de servir.'],
      tip: 'Sin feta y con garbanzos tostados queda vegana y más saciante.' } },
  {
    id: 'salmon', name: 'Salmón al horno con verduras', emoji: '🐟', cat: 'marisco', mood: 'sano', price: 3, diet: [GF],
    desc: 'Una bandeja, cero complicaciones.', photo: { unsplash: '1467003909585-2f8a72700288' },
    match: { osm: ['seafood', 'fish', 'mediterranean'], kw: ['marisc', 'pescad', 'mar ', 'puerto', 'lonja', 'fish'] }, mealdb: 'salmon',
    recipe: { servings: 2, time: 30, difficulty: 'Fácil',
      ingredients: [[2, '', 'lomos de salmón'], [1, '', 'calabacín'], [1, '', 'pimiento rojo'], [200, 'g', 'tomates cherry'], [1, '', 'limón'], [2, '', 'dientes de ajo'], [null, '', 'eneldo o perejil, aceite, sal y pimienta']],
      steps: ['Precalienta el horno a 200 °C. Corta las verduras y ásalas en una bandeja con aceite y sal 15 min.', 'Coloca el salmón encima, con ajo laminado, rodajas de limón y hierbas.', 'Hornea 10–12 min más hasta que el salmón esté justo hecho.'],
      tip: 'Saca el salmón cuando aún esté un poco rosado en el centro.' } },
  {
    id: 'gambas', name: 'Gambas al ajillo', emoji: '🦐', cat: 'marisco', mood: 'capricho', price: 2, diet: [GF],
    desc: 'En cazuela de barro, con pan para mojar.', photo: { wiki: 'Gambas al ajillo' },
    match: { osm: ['seafood', 'tapas', 'spanish'], kw: ['marisc', 'gamba', 'taberna', 'tapas', 'mar '] }, mealdb: 'garlic prawns',
    recipe: { servings: 4, time: 10, difficulty: 'Fácil',
      ingredients: [[400, 'g', 'gambas peladas'], [6, '', 'dientes de ajo'], [1, '', 'guindilla'], [150, 'ml', 'aceite de oliva'], [null, '', 'perejil, sal, pan']],
      steps: ['Lamina los ajos y calienta el aceite con ellos y la guindilla a fuego suave.', 'Cuando los ajos empiecen a dorarse, sube el fuego y añade las gambas con sal.', 'Cocina solo 1–2 min hasta que cambien de color, espolvorea perejil y sirve hirviendo.'],
      tip: 'Sirve con pan (o sin él si necesitas sin gluten).' } },
  {
    id: 'carne', name: 'Carne a la brasa', emoji: '🥩', cat: 'carnes', mood: 'capricho', price: 3, diet: [GF],
    desc: 'Entrecot, chimichurri y patatas.', photo: { unsplash: '1558030006-450675393462' },
    match: { osm: ['steak_house', 'grill', 'barbecue', 'argentinian', 'brazilian', 'meat'], kw: ['asador', 'parrilla', 'brasa', 'grill', 'steak', 'carne', 'churrasc'] }, mealdb: 'steak',
    recipe: { servings: 2, time: 20, difficulty: 'Fácil',
      ingredients: [[2, '', 'entrecots de 300 g'], [1, 'manojo', 'perejil'], [2, '', 'dientes de ajo'], [1, 'cdta', 'orégano'], [2, 'cda', 'vinagre'], [100, 'ml', 'aceite de oliva'], [null, '', 'sal en escamas, pimienta']],
      steps: ['Saca la carne de la nevera 30 min antes.', 'Chimichurri: pica perejil y ajo y mézclalos con orégano, vinagre, aceite, sal y una pizca de guindilla.', 'Marca la carne en plancha o parrilla muy caliente 3–4 min por lado.', 'Déjala reposar 5 min antes de cortar y sirve con sal en escamas y chimichurri.'],
      tip: 'El reposo hace que los jugos no se pierdan al cortar.' } },
  {
    id: 'pollo-asado', name: 'Pollo asado', emoji: '🍗', cat: 'carnes', mood: 'equilibrado', price: 1, diet: [GF],
    desc: 'Piel crujiente y patatas al horno.', photo: { wiki: 'Roast chicken' },
    match: { osm: ['chicken', 'rotisserie', 'grill', 'peruvian'], kw: ['pollo', 'pollastre', 'asador', 'brasa', 'chicken'] }, mealdb: 'roast chicken',
    recipe: { servings: 4, time: 80, difficulty: 'Fácil',
      ingredients: [[1, '', 'pollo entero (1,6 kg)'], [1, '', 'limón'], [1, '', 'cabeza de ajos'], [4, '', 'patatas'], [2, '', 'cebollas'], [150, 'ml', 'vino blanco'], [null, '', 'tomillo, romero, aceite, sal y pimienta']],
      steps: ['Precalienta el horno a 200 °C. Seca bien el pollo y úntalo de aceite, sal, pimienta y hierbas.', 'Rellénalo con medio limón y unos ajos; pon patatas y cebolla en rodajas en la base de la bandeja.', 'Hornea 1 h 10 min, regando con el vino y los jugos cada 20 min.', 'Comprueba que el jugo del muslo sale transparente y deja reposar 10 min.'],
      tip: 'Secar la piel con papel antes de hornear = piel crujiente.' } },
  {
    id: 'arepas', name: 'Arepas', emoji: '🫓', cat: 'latina', mood: 'equilibrado', price: 1, diet: [GF],
    desc: 'Rellenas de pabellón, reina pepiada o queso.', photo: { wiki: 'Arepa' },
    match: { osm: ['venezuelan', 'colombian', 'latin_american', 'arepa'], kw: ['arepa', 'venezol', 'colombi', 'latino', 'caracas'] }, mealdb: 'arepa',
    recipe: { servings: 4, time: 30, difficulty: 'Fácil',
      ingredients: [[300, 'g', 'harina de maíz precocida (tipo P.A.N.)'], [400, 'ml', 'agua tibia'], [1, 'cdta', 'sal'], [2, '', 'pechugas de pollo cocidas'], [2, '', 'aguacates'], [2, 'cda', 'mayonesa'], [null, '', 'queso blanco rallado']],
      steps: ['Mezcla agua y sal, añade la harina poco a poco y amasa hasta una masa suave. Reposa 5 min.', 'Forma 8 bolas, aplánalas a 1,5 cm y cocínalas en sartén 5–6 min por lado; termina 10 min en el horno a 180 °C.', 'Reina pepiada: desmenuza el pollo y mézclalo con el aguacate machacado y la mayonesa.', 'Abre las arepas y rellénalas con la reina pepiada o con queso.'],
      tip: 'Si al golpearlas suenan huecas, están hechas.' } },
  {
    id: 'ceviche', name: 'Ceviche', emoji: '🍋', cat: 'latina', mood: 'sano', price: 2, diet: [GF],
    desc: 'Pescado curado en lima con leche de tigre.', photo: { wiki: 'Ceviche' },
    match: { osm: ['peruvian', 'seafood', 'latin_american'], kw: ['ceviche', 'cebiche', 'perú', 'peru', 'nikkei', 'lima', 'inca'] }, mealdb: 'ceviche',
    recipe: { servings: 4, time: 25, difficulty: 'Media',
      ingredients: [[500, 'g', 'corvina o lubina muy fresca (congelada previamente)'], [8, '', 'limas'], [1, '', 'cebolla morada'], [1, '', 'ají o chile'], [1, 'manojo', 'cilantro'], [1, '', 'boniato'], [null, '', 'maíz cancha o tostado, sal']],
      steps: ['Cuece el boniato en rodajas y deja enfriar.', 'Corta el pescado en dados de 2 cm y sálalo.', 'Añade el zumo de lima recién exprimido, el ají picado y la mitad del cilantro; marina 2–5 min.', 'Sirve al momento con la cebolla en pluma, boniato, maíz y el resto de cilantro.'],
      tip: 'El marinado es corto: si lo dejas mucho, el pescado queda gomoso.' } },
  {
    id: 'tortitas', name: 'Tortitas y brunch', emoji: '🥞', cat: 'cafe', mood: 'capricho', price: 1, diet: [V],
    desc: 'Pancakes esponjosos con fruta y sirope.', photo: { unsplash: '1484723091739-30a097e8f929' },
    match: { osm: ['breakfast', 'brunch', 'coffee_shop', 'pancake', 'cafe'], kw: ['brunch', 'pancake', 'café', 'cafe', 'bakery', 'breakfast'] }, mealdb: 'pancakes',
    recipe: { servings: 4, time: 20, difficulty: 'Fácil',
      ingredients: [[200, 'g', 'harina'], [2, '', 'huevos'], [250, 'ml', 'leche'], [30, 'g', 'mantequilla derretida'], [2, 'cda', 'azúcar'], [1, 'sobre', 'levadura química (16 g)'], [null, '', 'fruta fresca, sirope de arce o miel']],
      steps: ['Mezcla los secos por un lado y los húmedos por otro; únelos sin batir demasiado (quedan grumitos, es normal).', 'Reposa la masa 5 min.', 'En sartén antiadherente a fuego medio, vierte un cucharón y dale la vuelta cuando salgan burbujas (1–2 min).', 'Sirve en torre con fruta y sirope.'],
      tip: 'No batir en exceso = tortitas más esponjosas.' } },
  {
    id: 'buddha-bowl', name: 'Buddha bowl', emoji: '🥙', cat: 'saludable', mood: 'sano', price: 1, diet: [V, VG, GF],
    desc: 'Quinoa, verduras asadas, garbanzos y tahini.', photo: { unsplash: '1546069901-ba9599a7e63c' },
    match: { osm: ['healthy', 'vegan', 'vegetarian', 'salad', 'bowl'], kw: ['healthy', 'green', 'bowl', 'veg', 'natural', 'bio'] }, mealdb: 'quinoa',
    recipe: { servings: 2, time: 30, difficulty: 'Fácil',
      ingredients: [[150, 'g', 'quinoa'], [400, 'g', 'garbanzos cocidos'], [1, '', 'boniato'], [100, 'g', 'espinacas o kale'], [1, '', 'aguacate'], [2, 'cda', 'tahini'], [1, '', 'limón'], [null, '', 'pimentón ahumado, semillas, aceite y sal']],
      steps: ['Cuece la quinoa 12 min en el doble de agua.', 'Asa el boniato en dados y los garbanzos con pimentón y aceite a 200 °C durante 20 min.', 'Salsa: tahini, limón, agua y sal.', 'Monta el bol con todo por secciones y riega con la salsa.'],
      tip: 'Lava bien la quinoa antes de cocerla para quitarle el amargor.' } },
  {
    id: 'crema-verduras', name: 'Crema de calabaza', emoji: '🎃', cat: 'saludable', mood: 'sano', price: 1, diet: [V, VG, GF],
    desc: 'Suave, de temporada y con semillas tostadas.', photo: { wiki: 'Pumpkin soup' },
    match: { osm: ['healthy', 'vegetarian', 'vegan'], kw: ['healthy', 'veg', 'natural', 'crema', 'bio'] }, mealdb: 'pumpkin soup',
    recipe: { servings: 4, time: 35, difficulty: 'Fácil',
      ingredients: [[800, 'g', 'calabaza'], [1, '', 'cebolla'], [1, '', 'patata'], [1, '', 'zanahoria'], [750, 'ml', 'caldo de verduras'], [100, 'ml', 'leche de coco (opcional)'], [null, '', 'pipas de calabaza, aceite, sal, nuez moscada']],
      steps: ['Pocha la cebolla picada 5 min.', 'Añade calabaza, patata y zanahoria en trozos y rehoga 3 min.', 'Cubre con el caldo y cuece 20 min.', 'Tritura con la leche de coco, ajusta de sal y sirve con pipas tostadas.'],
      tip: 'Asar la calabaza al horno antes le da un sabor más dulce.' } },
];

const DISH_BY_ID = new Map(DISHES.map((d) => [d.id, d]));

module.exports = { DISHES, DISH_BY_ID };
