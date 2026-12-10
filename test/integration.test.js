'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { io: connect } = require('socket.io-client');
const { createServer } = require('../server');

const silent = { info() {}, warn() {}, error() {} };

async function setup() {
  const instance = createServer({
    config: { placesProvider: 'demo', countdownMs: 50, reconnectGraceMs: 400, hostHandoffMs: 100, revealMs: 50, roundSize: 4 },
    logger: silent,
  });
  const { port } = await instance.listen(0, '127.0.0.1');
  const url = `http://127.0.0.1:${port}`;
  const clients = [];
  const client = () => {
    const socket = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    clients.push(socket);
    socket.states = [];
    socket.on('room:state', (s) => socket.states.push(s));
    return socket;
  };
  const teardown = async () => {
    clients.forEach((c) => c.close());
    await instance.close();
  };
  return { instance, url, client, teardown };
}

const emit = (socket, event, payload = {}) => socket.timeout(3000).emitWithAck(event, payload);

function waitFor(socket, predicate, ms = 3000) {
  return new Promise((resolve, reject) => {
    const found = socket.states.find(predicate);
    if (found) return resolve(found);
    const timer = setTimeout(() => reject(new Error('timeout esperando estado')), ms);
    const handler = (s) => {
      if (predicate(s)) {
        clearTimeout(timer);
        socket.off('room:state', handler);
        resolve(s);
      }
    };
    socket.on('room:state', handler);
  });
}

test('flujo completo: crear, unirse, cuenta atrás, tanda, resultados y torneo', async (t) => {
  const { client, teardown, url } = await setup();
  t.after(teardown);

  const host = client();
  const guest = client();

  const created = await emit(host, 'room:create', { name: 'Ana', prefs: { excluded: ['pizza', 'inventada'], diet: ['vegetariana'] } });
  assert.equal(created.ok, true);
  assert.match(created.code, /^[A-Z2-9]{5}$/);

  const info = await (await fetch(`${url}/api/rooms/${created.code}`)).json();
  assert.equal(info.host, 'Ana');
  assert.equal(info.players, 1);

  const bad = await emit(guest, 'room:join', { code: 'ZZZZZ', name: 'Luis' });
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'NOT_FOUND');

  const joined = await emit(guest, 'room:join', { code: created.code.toLowerCase(), name: 'Luis' });
  assert.equal(joined.ok, true);

  const notHost = await emit(guest, 'game:start');
  assert.equal(notHost.error, 'NOT_HOST');

  assert.equal((await emit(host, 'game:start')).ok, true);
  const swiping = await waitFor(guest, (s) => s.phase === 'swiping');
  assert.equal(swiping.deck.length, 4);
  assert.ok(swiping.deck.every((d) => d.category.id !== 'pizza'), 'las exclusiones se aplican');
  assert.ok(swiping.deck.every((d) => d.diet.includes('vegetariana') || d.diet.includes('vegana')), 'la dieta se respeta');
  assert.deepEqual(swiping.settings.prefs.diet, ['vegetariana']);

  // Todos completan la tanda: a ambos les gustan las dos primeras.
  for (const [sock, player] of [[host, 'host'], [guest, 'guest']]) {
    for (const [i, dish] of swiping.deck.entries()) {
      const r = await emit(sock, 'swipe', { itemId: dish.id, liked: i < 2 });
      assert.equal(r.ok, true, `${player} ${i}`);
    }
  }
  const results = await waitFor(host, (s) => s.phase === 'results');
  assert.equal(results.results[0].unanimous, true);
  assert.equal(results.results.filter((r) => r.votes > 0).length, 2);

  assert.equal((await emit(guest, 'tournament:start')).error, 'NOT_HOST');
  assert.equal((await emit(host, 'tournament:start')).ok, true);
  const duel = await waitFor(guest, (s) => s.phase === 'tournament');
  assert.equal(duel.tournament.rounds[0].label, 'Final');
  await emit(host, 'duel:vote', { side: 'b' });
  const last = await emit(guest, 'duel:vote', { side: 'b' });
  assert.equal(last.resolved, true);
  const won = await waitFor(host, (s) => s.phase === 'winner', 3000);
  assert.equal(won.winner.reason, 'tournament');
  assert.equal(won.winner.item.id, duel.tournament.rounds[0].matches[0].b.item.id);
});

test('reconexión con token y salida por inactividad', async (t) => {
  const { client, teardown } = await setup();
  t.after(teardown);

  const host = client();
  const created = await emit(host, 'room:create', { name: 'Ana' });
  const guest = client();
  const joined = await emit(guest, 'room:join', { code: created.code, name: 'Luis' });

  // El invitado se desconecta y vuelve con otro socket dentro del margen.
  guest.close();
  await waitFor(host, (s) => s.players.some((p) => p.name === 'Luis' && !p.connected));
  const back = client();
  const wrong = await emit(back, 'room:resume', { code: created.code, playerId: joined.playerId, token: 'falso' });
  assert.equal(wrong.error, 'SESSION_EXPIRED');
  const resumed = await emit(back, 'room:resume', { code: created.code, playerId: joined.playerId, token: joined.token });
  assert.equal(resumed.ok, true);
  await waitFor(host, (s) => s.players.find((p) => p.name === 'Luis')?.connected === true);

  // Se vuelve a ir y no regresa: pasado el margen sale de la sala.
  back.close();
  const after = await waitFor(host, (s) => s.players.length === 1, 2000);
  assert.equal(after.players[0].name, 'Ana');
});

test('el anfitrión desconectado cede el control', async (t) => {
  const { client, teardown } = await setup();
  t.after(teardown);
  const host = client();
  const created = await emit(host, 'room:create', { name: 'Ana' });
  const guest = client();
  await emit(guest, 'room:join', { code: created.code, name: 'Luis' });
  host.close();
  // Al principio sigue siendo anfitrión (puede estar recargando)…
  const offline = await waitFor(guest, (st) => st.players.some((p) => p.name === 'Ana' && !p.connected));
  assert.equal(offline.you.isHost, false);
  // …y pasado el margen el control pasa a quien sigue conectado.
  const s = await waitFor(guest, (st) => st.you.isHost === true);
  assert.equal(s.players.find((p) => p.isHost).name, 'Luis');
});

test('validación de entrada y límite de peticiones', async (t) => {
  const { client, teardown } = await setup();
  t.after(teardown);
  const s = client();
  assert.equal((await emit(s, 'room:create', { name: '   ' })).error, 'INVALID_NAME');
  assert.equal((await emit(s, 'swipe', { itemId: 'x', liked: true })).error, 'NO_SESSION');
  assert.equal((await emit(s, 'room:create', 'basura')).error, 'INVALID_NAME');

  const results = await Promise.all(Array.from({ length: 40 }, () => emit(s, 'swipe', {})));
  assert.ok(results.some((r) => r.error === 'RATE_LIMIT'));
});

test('API HTTP: cabeceras de seguridad, categorías, QR y enlaces /r/:code', async (t) => {
  const { client, teardown, url } = await setup();
  t.after(teardown);

  const home = await fetch(url);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(home.headers.get('x-powered-by'), null);

  const cats = await (await fetch(`${url}/api/categories`)).json();
  assert.ok(cats.some((c) => c.id === 'japonesa'));

  const host = client();
  const { code } = await emit(host, 'room:create', { name: 'Ana' });
  const qr = await fetch(`${url}/api/rooms/${code}/qr.svg`);
  assert.equal(qr.status, 200);
  assert.match(qr.headers.get('content-type'), /svg/);
  assert.equal((await fetch(`${url}/api/rooms/NOPE1/qr.svg`)).status, 404);

  const page = await fetch(`${url}/r/${code}`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /what·eat/);

  assert.equal((await fetch(`${url}/api/reverse?lat=999&lng=0`)).status, 400);
});

test('los enlaces de invitación usan la IP de red si se abre en localhost', () => {
  const { shareBase } = require('../server');
  const req = (host) => ({ protocol: 'http', get: () => host });
  const lan = shareBase(req('localhost:3000'), { publicUrl: '' });
  assert.match(lan, /^http:\/\/(10|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+:3000$/);
  assert.equal(shareBase(req('192.168.1.50:3000'), { publicUrl: '' }), 'http://192.168.1.50:3000');
  assert.equal(shareBase(req('localhost:3000'), { publicUrl: 'https://eat.example' }), 'https://eat.example');
});

test('fijar la zona después y buscar restaurantes que sirven el plato', async (t) => {
  const { client, teardown, url } = await setup();
  t.after(teardown);
  const host = client();
  await emit(host, 'room:create', { name: 'Ana' });
  assert.equal(host.states.at(-1).settings.location, null);
  const bad = await emit(host, 'room:location', { location: { lat: 999, lng: 0 } });
  assert.equal(bad.error, 'BAD_LOCATION');
  await emit(host, 'room:location', { location: { lat: 40.42, lng: -3.70, label: 'Malasaña' }, radiusKm: 2 });
  const s = await waitFor(host, (st) => st.settings.location !== null);
  assert.equal(s.settings.location.label, 'Malasaña');

  const detail = await (await fetch(`${url}/api/dishes/ramen`)).json();
  assert.equal(detail.dish.name, 'Ramen');
  assert.ok(detail.recipe.steps.length > 2);
  assert.equal((await fetch(`${url}/api/dishes/nope`)).status, 404);

  const res = await (await fetch(`${url}/api/dishes/ramen/places?lat=40.42&lng=-3.70&radius=2`)).json();
  assert.equal(res.source, 'demo');
  assert.ok(res.places.length >= 1);
  assert.ok(res.places.every((p) => p.matchScore > 0));
  assert.equal((await fetch(`${url}/api/dishes/ramen/places`)).status, 400);
});

test('dietas imposibles dan un error claro', async (t) => {
  const { client, teardown } = await setup();
  t.after(teardown);
  const s = client();
  // vegana + capricho + €: casi no hay nada, pero se relaja el antojo y el presupuesto
  const ok = await emit(s, 'room:create', { name: 'Ana', prefs: { diet: ['vegana'], mood: 'capricho', budget: 1 } });
  assert.equal(ok.ok, true);
  const state = await waitFor(s, () => true);
  assert.match(state.notice, /flexibilizado/);
});
