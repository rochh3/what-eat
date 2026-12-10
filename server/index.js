'use strict';

const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const { loadConfig } = require('./config');
const { RoomManager } = require('./rooms');
const { createPlacesService } = require('./places');
const { createGeocoder } = require('./geocode');
const { registerSockets } = require('./sockets');
const { publicCategories } = require('./places/cuisines');
const { dishDetail, matchRestaurants, DISHES } = require('./dishes');
const { createMealDb } = require('./dishes/mealdb');
const { normalizeRoomCode, parseCoords, clamp } = require('./utils');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

/** Primera IPv4 privada de la máquina (192.168.x.x, 10.x.x.x, 172.16-31.x.x). */
function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return a.address;
    }
  }
  return null;
}

const isLoopbackHost = (host) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host || '');

/**
 * URL base para los enlaces de invitación y el QR. Si se abrió la app en localhost,
 * se usa la IP de la red local para que el enlace funcione desde el móvil.
 */
function shareBase(req, config) {
  if (config.publicUrl) return config.publicUrl;
  const host = req.get('host');
  if (isLoopbackHost(host)) {
    const ip = lanAddress();
    const port = host.split(':')[1] || '';
    if (ip) return `${req.protocol}://${ip}${port ? `:${port}` : ''}`;
  }
  return `${req.protocol}://${host}`;
}

/** Limitador por IP muy simple para las rutas /api (protege a Nominatim y al propio servidor). */
function ipRateLimit({ windowMs, max }) {
  const hits = new Map();
  setInterval(() => hits.clear(), windowMs).unref();
  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const n = (hits.get(key) || 0) + 1;
    hits.set(key, n);
    if (n > max) return res.status(429).json({ error: 'Demasiadas peticiones, espera un momento' });
    next();
  };
}

function createApp({ config, rooms, geocoder, places, mealdb }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'style-src': ["'self'"],
          'font-src': ["'self'"],
          'img-src': ["'self'", 'data:', 'https://www.themealdb.com'],
          'connect-src': ["'self'"],
          'upgrade-insecure-requests': null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  const api = express.Router();
  api.use(ipRateLimit({ windowMs: 60_000, max: 60 }));

  api.get('/share-base', (req, res) => {
    res.set('Cache-Control', 'no-store').json({ base: shareBase(req, config) });
  });

  api.get('/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, provider: config.placesProvider });
  });

  api.get('/categories', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=3600').json(publicCategories());
  });

  api.get('/geocode', async (req, res) => {
    try {
      res.json(await geocoder.search(String(req.query.q || '')));
    } catch {
      res.status(502).json({ error: 'El buscador de lugares no responde ahora mismo' });
    }
  });

  api.get('/reverse', async (req, res) => {
    const coords = parseCoords(req.query.lat, req.query.lng);
    if (!coords) return res.status(400).json({ error: 'Coordenadas no válidas' });
    try {
      res.json(await geocoder.reverse(coords.lat, coords.lng));
    } catch {
      res.json({ label: 'Tu ubicación' });
    }
  });

  // ---------- Platos, recetas y restaurantes ----------

  const MEALDB_QUERY = new Map(DISHES.map((d) => [d.id, d.mealdb]));

  api.get('/dishes/:id', (req, res) => {
    const detail = dishDetail(req.params.id);
    if (!detail) return res.status(404).json({ error: 'Ese plato no existe' });
    res.set('Cache-Control', 'public, max-age=3600').json(detail);
  });

  api.get('/dishes/:id/places', async (req, res) => {
    if (!dishDetail(req.params.id)) return res.status(404).json({ error: 'Ese plato no existe' });
    const coords = parseCoords(req.query.lat, req.query.lng);
    if (!coords) return res.status(400).json({ error: 'Falta la ubicación' });
    const radius = clamp(Number(req.query.radius) || 2, 0.5, 10);
    const mode = req.query.mode === 'delivery' ? 'delivery' : 'eat-out';
    try {
      let { source, restaurants } = await places.nearbyList(coords, radius);
      let matches = matchRestaurants(req.params.id, restaurants, mode);
      let used = radius;
      if (matches.length < 4 && radius < 10 && source === 'osm') {
        used = Math.min(10, Math.max(3, Math.ceil(radius * 3)));
        ({ restaurants } = await places.nearbyList(coords, used));
        matches = matchRestaurants(req.params.id, restaurants, mode);
      }
      res.json({
        source,
        radiusKm: used,
        total: matches.length,
        places: matches.slice(0, 30),
        notice: used !== radius ? `Había pocos sitios así cerca, así que ampliamos la búsqueda a ${used} km.` : null,
      });
    } catch {
      res.status(502).json({ error: 'No hemos podido consultar los restaurantes ahora mismo. Inténtalo en un momento.' });
    }
  });

  api.get('/dishes/:id/more-recipes', async (req, res) => {
    const q = MEALDB_QUERY.get(req.params.id);
    if (!q) return res.status(404).json({ error: 'Ese plato no existe' });
    try {
      res.json(await mealdb.search(q));
    } catch {
      res.status(502).json({ error: 'TheMealDB no responde ahora mismo' });
    }
  });

  api.get('/mealdb/:id', async (req, res) => {
    try {
      const meal = await mealdb.lookup(req.params.id);
      if (!meal) return res.status(404).json({ error: 'Receta no encontrada' });
      res.json(meal);
    } catch {
      res.status(502).json({ error: 'TheMealDB no responde ahora mismo' });
    }
  });

  api.get('/rooms/:code', (req, res) => {
    const code = normalizeRoomCode(req.params.code);
    const room = code && rooms.get(code);
    if (!room) return res.status(404).json({ error: 'No existe ninguna sala con ese código' });
    res.json({
      code: room.code,
      phase: room.phase,
      players: room.players.size,
      maxPlayers: room.maxPlayers,
      host: room.players.get(room.hostId)?.name ?? null,
      label: room.settings.label,
      prefs: room.settings.prefs || null,
    });
  });

  api.get('/rooms/:code/qr.svg', async (req, res) => {
    const code = normalizeRoomCode(req.params.code);
    if (!code || !rooms.get(code)) return res.status(404).end();
    const base = shareBase(req, config);
    const svg = await QRCode.toString(`${base}/r/${code}`, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#ffffff' },
    });
    res.type('image/svg+xml').set('Cache-Control', 'private, max-age=600').send(svg);
  });

  api.use((_req, res) => res.status(404).json({ error: 'No encontrado' }));
  app.use('/api', api);

  app.use(
    express.static(PUBLIC_DIR, {
      extensions: ['html'],
      setHeaders(res, filePath) {
        if (/[\\/](img|fonts)[\\/]/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        else if (/\.(css|js|svg|webmanifest)$/.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );

  // Enlaces de invitación bonitos: /r/ABCDE
  app.get('/r/:code', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

  app.use((_req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html')));
  return app;
}

function createServer(overrides = {}) {
  const config = { ...loadConfig(), ...overrides.config };
  const logger = overrides.logger || console;
  const rooms = new RoomManager({
    roundSize: config.roundSize,
    maxPlayers: config.maxPlayers,
    roomTtlMs: config.roomTtlMs,
  });
  const places = overrides.places || createPlacesService({ config, logger });
  const geocoder = overrides.geocoder || createGeocoder({ config });
  const mealdb = overrides.mealdb || createMealDb({ apiKey: config.mealdbKey });

  const app = createApp({ config, rooms, geocoder, places, mealdb });
  const server = http.createServer(app);
  const io = new Server(server, { maxHttpBufferSize: 16 * 1024, pingInterval: 20_000, pingTimeout: 20_000 });
  registerSockets(io, { rooms, config, logger });

  const sweeper = setInterval(() => rooms.sweep(), 10 * 60 * 1000).unref();

  return {
    app,
    server,
    io,
    rooms,
    config,
    listen(port = config.port, host = config.host) {
      return new Promise((resolve) => server.listen(port, host, () => resolve(server.address())));
    },
    async close() {
      clearInterval(sweeper);
      for (const code of [...rooms.rooms.keys()]) rooms.delete(code);
      await new Promise((resolve) => io.close(() => resolve()));
    },
  };
}

if (require.main === module) {
  const instance = createServer();
  instance.listen().then(({ port }) => {
    const mode = instance.config.placesProvider === 'demo' ? 'demo (datos de ejemplo)' : 'OpenStreetMap (restaurantes reales)';
    const ip = lanAddress();
    console.log(`\n  🍽️  what-eat listo\n     En este equipo:  http://localhost:${port}` +
      (ip ? `\n     En tu red (móvil): http://${ip}:${port}` : '') +
      `\n     Restaurantes: ${mode}\n`);
  });
  const shutdown = () => instance.close().then(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createServer, createApp, shareBase };
