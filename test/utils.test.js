'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const u = require('../server/utils');

test('sanitizeName recorta, limpia controles y limita longitud', () => {
  assert.equal(u.sanitizeName('  Ana   María  '), 'Ana María');
  assert.equal(u.sanitizeName('​‮'), null);
  assert.equal(u.sanitizeName(42), null);
  assert.equal(u.sanitizeName('x'.repeat(100)).length, 24);
  assert.equal(u.sanitizeName('<script>'), '<script>', 'el escape es responsabilidad del render (textContent)');
});

test('normalizeRoomCode acepta minúsculas y rechaza basura', () => {
  assert.equal(u.normalizeRoomCode(' abc23 '), 'ABC23');
  assert.equal(u.normalizeRoomCode('../etc'), null);
  assert.equal(u.normalizeRoomCode(null), null);
});

test('generateRoomCode evita códigos ocupados y caracteres ambiguos', () => {
  const taken = new Set();
  for (let i = 0; i < 200; i++) {
    const code = u.generateRoomCode(5, (c) => taken.has(c));
    assert.ok(!taken.has(code));
    assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
    taken.add(code);
  }
});

test('parseCoords valida rangos', () => {
  assert.deepEqual(u.parseCoords('40.4', '-3.7'), { lat: 40.4, lng: -3.7 });
  assert.equal(u.parseCoords(91, 0), null);
  assert.equal(u.parseCoords('x', 0), null);
});

test('haversineKm: Madrid–Barcelona ≈ 505 km', () => {
  const d = u.haversineKm(40.4168, -3.7038, 41.3874, 2.1686);
  assert.ok(d > 495 && d < 515, String(d));
});

test('rate limiter agota y recarga', () => {
  let t = 0;
  const allow = u.createRateLimiter({ capacity: 2, refillPerSec: 1, now: () => t });
  assert.equal(allow(), true);
  assert.equal(allow(), true);
  assert.equal(allow(), false);
  t += 1000;
  assert.equal(allow(), true);
});

test('shuffle conserva los elementos', () => {
  const arr = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(u.shuffle(arr).sort(), arr);
});
