'use strict';

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const list = (value, fallback) =>
  (value ? value.split(',') : fallback).map((s) => s.trim()).filter(Boolean);

function loadConfig(env = process.env) {
  return {
    port: num(env.PORT, 3000),
    host: env.HOST || '0.0.0.0',
    /** URL pública (p. ej. https://what-eat.example.com). Si no se define se usa la del navegador. */
    publicUrl: (env.PUBLIC_URL || env.APP_URL || '').replace(/\/+$/, ''),
    trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
    /** 'osm' = restaurantes reales de OpenStreetMap · 'demo' = datos de ejemplo sin red */
    placesProvider: env.PLACES_PROVIDER === 'demo' ? 'demo' : 'osm',
    overpassUrls: list(env.OVERPASS_URLS, [
      'https://overpass-api.de/api/interpreter',
      'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
      'https://overpass.private.coffee/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ]),
    nominatimUrl: (env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/+$/, ''),
    userAgent: env.HTTP_USER_AGENT || 'what-eat/2.0 (self-hosted group food picker)',
    /** Clave de TheMealDB. "1" es la pública de desarrollo. */
    mealdbKey: env.MEALDB_API_KEY || '1',
    roundSize: num(env.ROUND_SIZE, 10),
    maxPlayers: num(env.MAX_PLAYERS, 8),
    reconnectGraceMs: num(env.RECONNECT_GRACE_MS, 90_000),
    /** Tiempo antes de ceder el rol de anfitrión si se desconecta. */
    hostHandoffMs: num(env.HOST_HANDOFF_MS, 10_000),
    roomTtlMs: num(env.ROOM_TTL_MS, 3 * 60 * 60 * 1000),
    countdownMs: num(env.COUNTDOWN_MS, 3000),
    /** Cuánto se enseña el resultado de cada duelo del torneo. */
    revealMs: num(env.REVEAL_MS, 2600),
  };
}

module.exports = { loadConfig };
