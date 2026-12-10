<p align="center">
  <img src="public/assets/icon.svg" width="88" alt="what·eat">
</p>

<h1 align="center">what·eat</h1>

<p align="center">
  <b>¿Qué comemos hoy?</b><br>
  Como una app de citas, pero para decidir la comida: deslizad platos en grupo, enfrentad a los favoritos
  en un torneo y, con el campeón, elegid si cocinarlo, salir a comerlo o pedirlo.
</p>

<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-20%2B-5FA04E?logo=nodedotjs&logoColor=white">
  <img alt="Socket.IO" src="https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white">
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white">
  <img alt="PWA" src="https://img.shields.io/badge/PWA-instalable-5A0FC8?logo=pwa&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-53%20pasan-22c55e">
  <img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-ff7a45">
</p>

<p align="center">
  <img src="docs/img/swipe.png" width="250" alt="Tarjeta de un plato para deslizar: gambas al ajillo">
  &nbsp;&nbsp;
  <img src="docs/img/torneo.png" width="250" alt="Duelo del torneo: gambas al ajillo contra gyozas">
  &nbsp;&nbsp;
  <img src="docs/img/campeon.png" width="250" alt="Plato campeón con las opciones cocinar, salir o pedir">
</p>

---

## 🍽️ Cómo funciona

1. **Crea una sala** y di qué os apetece: plan, dieta, antojo, presupuesto, tiempo y lo que hoy no queréis.
2. **Invita a tu gente** (de 2 a 8) con el código, el enlace o el QR.
3. **Deslizad una tanda de 10 platos**: ❤️ si te apetece, ✖️ si no. Nadie ve lo que vota el resto.
4. **Mirad los resultados**: los platos que gustan a todos llevan 💘 *Match*.
5. **Torneo**: los favoritos se enfrentan a duelos (cuartos, semis y final) hasta que queda un campeón.
6. **¿Cómo lo hacemos?**
   - 🍳 **Cocinar** → receta en español con ingredientes ajustados a las raciones, pasos y trucos
     (y más ideas de [TheMealDB](https://www.themealdb.com), en inglés).
   - 🍽️ **Salir** → restaurantes reales cercanos que sirven ese plato (OpenStreetMap).
   - 🛵 **Pedir** → los que tienen envío o para llevar, con teléfono, y accesos a Glovo, Uber Eats y Just Eat.

## 📸 Capturas

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/img/inicio.png"><br><sub><b>Inicio</b></sub></td>
    <td align="center" width="25%"><img src="docs/img/preferencias.png"><br><sub><b>Preferencias del grupo</b></sub></td>
    <td align="center" width="25%"><img src="docs/img/sala.png"><br><sub><b>Sala</b> · código, QR e invitación</sub></td>
    <td align="center" width="25%"><img src="docs/img/swipe.png"><br><sub><b>Swipe</b> · sí o no a cada plato</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/resultados.png"><br><sub><b>Resultados</b> · los 💘 gustan a todos</sub></td>
    <td align="center"><img src="docs/img/torneo.png"><br><sub><b>Torneo</b> · duelos 1 contra 1</sub></td>
    <td align="center"><img src="docs/img/receta.png"><br><sub><b>Cocinar</b> · receta por raciones</sub></td>
    <td align="center"><img src="docs/img/restaurantes.png"><br><sub><b>Salir</b> · sitios cercanos que lo sirven</sub></td>
  </tr>
</table>

<sub>Capturas en modo oscuro y en modo demo (<code>npm run demo</code>), con restaurantes de ejemplo.</sub>

## ✨ Lo que incluye

- **36 platos** con receta propia, foto, tipo de cocina, nivel sano/capricho, precio y etiquetas de dieta.
- **Preferencias de grupo**: plan (cocinar, salir, pedir o ya veremos), dieta (vegetariana, vegana, sin gluten),
  antojo, presupuesto, tiempo de cocina y cocinas que hoy no apetecen. **La dieta nunca se relaja**; el resto sí,
  si deja demasiado pocas opciones (y la app lo avisa).
- **De 2 a 8 personas** por sala, con código corto, enlace `/r/CÓDIGO` y QR.
- **Tanda completa + torneo**: todos deslizan los 10 platos de la tanda; se ven los resultados (con 💘 en los que
  gustan a todos) y los que tienen algún «sí» (hasta 8) juegan un **torneo de eliminación** con cabezas de serie:
  cuartos, semis y final a duelos 1 contra 1. Se ve quién ha votado (no qué) y, al votar todos, se revela el
  resultado. Empate → gana la mejor cabeza de serie. También: elegir directamente, **al azar** o **más platos**.
- **Restaurantes por plato**: se cruzan los locales cercanos de OSM con cada plato por nombre ("Hakata Ramen"),
  etiqueta de cocina y categoría. Si hay pocos, se amplía el radio solo.
- **Reconexión automática**, cesión de anfitrión si se va, deshacer el último voto, progreso del grupo en vivo.
- Mobile-first, gestos táctiles, teclado (← → Z), modo claro/oscuro, instalable (PWA).
- Seguridad: servidor autoritativo, validación de todo lo que llega, CSP estricta, nada de `innerHTML` con datos.

## 🚀 Puesta en marcha

Requisitos: **Node.js 20 o superior**.

```bash
npm install
npm start           # http://localhost:3000  (y la IP de tu red para el móvil)
```

```bash
npm run dev         # recarga automática al editar el servidor
npm run demo        # restaurantes de ejemplo (sin consultar OpenStreetMap)
npm test            # tests unitarios + integración (node:test)
npm run photos      # descarga fotos de platos nuevos desde Wikimedia Commons
```

### Probar con el móvil en casa

Al arrancar verás dos direcciones: `localhost` para el ordenador y la IP de tu red para el móvil
(mismo WiFi). Si creas la sala en el ordenador, el enlace y el QR ya usan la IP de la red.

- **Windows + WSL2:** el cortafuegos de Hyper-V bloquea las conexiones entrantes a WSL. Abre el puerto
  (PowerShell como administrador):

  ```powershell
  New-NetFirewallHyperVRule -Name "what-eat-3000" -DisplayName "what-eat (puerto 3000)" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 3000 -RemoteAddresses LocalSubnet
  New-NetFirewallRule -Name "what-eat-3000" -DisplayName "what-eat (puerto 3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet -Action Allow -Profile Any
  ```

- **Ubicación automática:** el navegador sólo la permite con HTTPS (o en `localhost`). Por la IP de la red,
  usa el buscador de zona.

## 🛠️ Arquitectura

```
server/
├── index.js         Express + Socket.IO, CSP (helmet), API HTTP
├── sockets.js       Protocolo en tiempo real (acks, rate limit, reconexión, cesión de anfitrión)
├── rooms.js         Lógica de votación pura y testeable (Room, RoomManager)
├── tournament.js    Cuadro de eliminación: cabezas de serie, pases directos, duelos, desempates
├── dishes/
│   ├── catalog.js   Los platos y sus recetas
│   ├── index.js     Preferencias → mazo; plato → restaurantes que lo sirven
│   ├── mealdb.js    Cliente de TheMealDB (más recetas)
│   └── photo-credits.json  Autor y licencia de cada foto de Wikimedia
├── places/          OpenStreetMap: consulta Overpass (varios espejos), normalización, categorías, demo
├── geocode.js       Buscador de zonas (Nominatim) con caché y 1 petición/s
├── config.js · utils.js
public/
├── index.html · css/styles.css
├── js/app.js        Estado y pantallas
├── js/swipe.js      Mazo con Pointer Events
├── js/dom.js · js/confetti.js
├── fonts/           Inter y Bricolage Grotesque (OFL), en local
└── img/             Fotos de platos (Unsplash y Wikimedia Commons) optimizadas a WebP
scripts/fetch-dish-photos.js
test/                node:test
```

**Añadir un plato:** añádelo a `server/dishes/catalog.js` (con su receta, `match` para restaurantes y
`photo: { wiki: 'Título del artículo en Wikipedia' }` o una foto de Unsplash ya incluida) y ejecuta
`npm run photos`. Los tests comprueban que el catálogo sea coherente.

### Eventos Socket.IO

Todos los eventos cliente → servidor usan *acknowledgement* `{ ok: true, … }` o `{ ok: false, error, message }`.

| Evento | Datos | Quién |
|---|---|---|
| `room:create` | `{ name, prefs, location?, radiusKm }` → `{ code, playerId, token }` | cualquiera |
| `room:join` | `{ code, name }` → `{ code, playerId, token }` | cualquiera |
| `room:resume` | `{ code, playerId, token }` | jugador |
| `room:location` | `{ location: {lat,lng,label}, radiusKm }` | jugador |
| `room:leave` | — | jugador |
| `game:start` | — | anfitrión |
| `swipe` | `{ itemId, liked }` → `{ roundDone }` | participante |
| `swipe:undo` | — | participante |
| `tournament:start` / `results:more` / `results:random` | — | anfitrión |
| `duel:vote` | `{ side: 'a' \| 'b' }` → `{ resolved }` | participante |
| `results:pick` | `{ itemId }` | anfitrión |

`prefs` = `{ plan: any|cook|eat-out|delivery, diet: [vegetariana|vegana|sin-gluten], mood: any|sano|equilibrado|capricho, budget: 0-3, time: 0|20|45, excluded: [categorías] }`.

### API HTTP

| Ruta | Descripción |
|---|---|
| `GET /api/dishes/:id` | Plato + receta |
| `GET /api/dishes/:id/places?lat=&lng=&radius=&mode=eat-out\|delivery` | Restaurantes cercanos que lo sirven |
| `GET /api/dishes/:id/more-recipes` | Recetas de TheMealDB |
| `GET /api/mealdb/:id` | Detalle de una receta de TheMealDB |
| `GET /api/categories` | Tipos de cocina |
| `GET /api/geocode?q=` · `GET /api/reverse?lat=&lng=` | Buscar zona / nombre de una zona |
| `GET /api/rooms/:code` · `GET /api/rooms/:code/qr.svg` | Info pública de una sala / QR |
| `GET /api/share-base` · `GET /api/health` | Base para enlaces de invitación / estado |

## ⚙️ Configuración

Todas opcionales (ver `.env.example`):

| Variable | Por defecto | Para qué |
|---|---|---|
| `PORT` | `3000` | Puerto |
| `PUBLIC_URL` | — | URL pública (enlaces y QR). Si no, la IP de la red en local o el `Host` de la petición |
| `TRUST_PROXY` | `false` | `1` detrás de un proxy/PaaS |
| `PLACES_PROVIDER` | `osm` | `demo` para usar sólo restaurantes de ejemplo |
| `OVERPASS_URLS` | 4 espejos públicos | Lista separada por comas (uno de ellos es de mail.ru: quítalo si prefieres) |
| `NOMINATIM_URL` | `https://nominatim.openstreetmap.org` | Geocodificación |
| `HTTP_USER_AGENT` | `what-eat/2.0 (…)` | Identifica tu instancia ante OSM (pon un contacto en producción) |
| `MEALDB_API_KEY` | `1` | Clave de TheMealDB (la `1` es la de desarrollo) |
| `ROUND_SIZE` · `MAX_PLAYERS` | `10` · `8` | Platos por ronda · personas por sala |
| `RECONNECT_GRACE_MS` · `HOST_HANDOFF_MS` · `ROOM_TTL_MS` | 90 s · 10 s · 3 h | Tiempos de reconexión, cesión de anfitrión y limpieza |
| `REVEAL_MS` | 2600 | Cuánto se enseña el resultado de cada duelo |

## 🌐 Despliegue

```bash
docker build -t what-eat .
docker run -p 3000:3000 -e TRUST_PROXY=1 -e PUBLIC_URL=https://tu-dominio what-eat
```

En Render / Railway / Fly.io: build `npm ci`, start `npm start`, con `TRUST_PROXY=1` y `PUBLIC_URL`
(necesita WebSockets). Las salas viven en memoria: una instancia sobra; para escalar haría falta Redis.

## 📄 Créditos y licencias

- Restaurantes © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL).
- Más recetas: [TheMealDB](https://www.themealdb.com).
- Fotos: [Unsplash](https://unsplash.com/license) y [Wikimedia Commons](https://commons.wikimedia.org)
  (autor y licencia de cada una en `server/dishes/photo-credits.json` y en la propia tarjeta).
- Tipografías [Inter](https://rsms.me/inter/) y [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL OFL).
- Código bajo licencia [MIT](LICENSE) © 2026 Alberto Rocha Sánchez.
