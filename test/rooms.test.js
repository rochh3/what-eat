'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Room, RoomManager, RoomError, PHASE } = require('../server/rooms');
const { DEMO_RESTAURANTS } = require('../server/places/demo');

function makeRoom(opts = {}) {
  return new Room({
    code: 'ABCDE',
    settings: { label: 'Test', radiusKm: 2 },
    items: DEMO_RESTAURANTS.slice(0, opts.count ?? 12),
    source: 'demo',
    roundSize: opts.roundSize ?? 4,
    maxPlayers: opts.maxPlayers ?? 8,
  });
}

function startedRoom(n = 2, opts) {
  const room = makeRoom(opts);
  const players = Array.from({ length: n }, (_, i) => room.addPlayer(`P${i + 1}`));
  room.start(players[0].id, 0);
  room.beginSwiping();
  return { room, players };
}

const swipeAll = (room, player, liked) => {
  for (const card of room.deck.slice(room.history.get(player.id).length)) {
    const res = room.swipe(player.id, card.id, typeof liked === 'function' ? liked(card) : liked);
    if (room.phase !== PHASE.SWIPING) return res;
  }
  return null;
};

const expectError = (fn, code) => assert.throws(fn, (err) => err instanceof RoomError && err.code === code);

test('el primer jugador es el anfitrión y los nombres repetidos se distinguen', () => {
  const room = makeRoom();
  const a = room.addPlayer('Ana');
  const b = room.addPlayer('ana');
  assert.equal(room.hostId, a.id);
  assert.equal(b.name, 'ana 2');
  assert.notEqual(a.color, b.color);
});

test('la sala respeta el máximo de jugadores', () => {
  const room = makeRoom({ maxPlayers: 2 });
  room.addPlayer('A');
  room.addPlayer('B');
  expectError(() => room.addPlayer('C'), 'ROOM_FULL');
});

test('sólo el anfitrión puede empezar y hacen falta 2 personas', () => {
  const room = makeRoom();
  const a = room.addPlayer('A');
  expectError(() => room.start(a.id), 'NOT_ENOUGH_PLAYERS');
  const b = room.addPlayer('B');
  expectError(() => room.start(b.id), 'NOT_HOST');
  room.start(a.id, 0);
  assert.equal(room.phase, PHASE.COUNTDOWN);
  assert.equal(room.deck.length, 4);
  assert.ok(room.beginSwiping());
  assert.equal(room.phase, PHASE.SWIPING);
});

test('autenticación por token', () => {
  const room = makeRoom();
  const a = room.addPlayer('A');
  assert.equal(room.authenticate(a.id, a.token), a);
  assert.equal(room.authenticate(a.id, 'nope'), null);
  assert.equal(room.authenticate('otro', a.token), null);
});

test('no se puede votar fuera de orden ni dos veces la misma carta', () => {
  const { room, players: [a] } = startedRoom();
  expectError(() => room.swipe(a.id, room.deck[1].id, true), 'OUT_OF_SYNC');
  room.swipe(a.id, room.deck[0].id, false);
  expectError(() => room.swipe(a.id, room.deck[0].id, false), 'OUT_OF_SYNC');
});

test('sin match, la ronda termina con resultados ordenados por votos', () => {
  const { room, players: [a, b] } = startedRoom();
  const [r0, r1] = room.deck;
  swipeAll(room, a, (c) => c.id === r0.id || c.id === r1.id);
  swipeAll(room, b, () => false);
  assert.equal(room.phase, PHASE.RESULTS);
  assert.equal(room.results.length, 4);
  assert.equal(room.results[0].votes, 1);
  assert.equal(room.results[3].votes, 0);
  assert.ok(room.results.every((r, i, arr) => i === 0 || arr[i - 1].votes >= r.votes));
});

test('deshacer devuelve la carta y borra el voto', () => {
  const { room, players: [a] } = startedRoom();
  const first = room.deck[0];
  room.swipe(a.id, first.id, true);
  room.undo(a.id);
  assert.equal(room.history.get(a.id).length, 0);
  assert.equal(room.votes.get(a.id).has(first.id), false);
  expectError(() => room.undo(a.id), 'NOTHING_TO_UNDO');
});

test('ya no hay match instantáneo: la tanda se completa y se marca la unanimidad', () => {
  const { room, players: [a, b] } = startedRoom();
  const target = room.deck[0];
  room.swipe(a.id, target.id, true);
  room.swipe(b.id, target.id, true);
  assert.equal(room.phase, PHASE.SWIPING, 'sigue la tanda');
  swipeAll(room, a, () => false);
  const res = swipeAll(room, b, () => false);
  assert.equal(res.roundDone, true);
  assert.equal(room.phase, PHASE.RESULTS);
  const top = room.results[0];
  assert.equal(top.item.id, target.id);
  assert.equal(top.unanimous, true);
  assert.equal(room.results[1].unanimous, false);
});

test('torneo: sólo el anfitrión lo empieza; sin "sí" da error; con uno solo gana directo', () => {
  const { room, players: [a, b] } = startedRoom();
  swipeAll(room, a, () => false);
  swipeAll(room, b, () => false);
  expectError(() => room.startTournament(b.id), 'NOT_HOST');
  expectError(() => room.startTournament(a.id), 'NO_VOTES');
  room.moreOptions(a.id);
  const only = room.deck[0].id;
  swipeAll(room, a, (c) => c.id === only);
  swipeAll(room, b, () => false);
  room.startTournament(a.id);
  assert.equal(room.phase, PHASE.WINNER);
  assert.equal(room.winner.reason, 'top');
});

test('torneo completo: duelos, revelado, avance de rondas y campeón', () => {
  const { room, players: [a, b] } = startedRoom(2, { roundSize: 4 });
  // a le gusta todo, b sólo los dos primeros → 4 candidatos con cabezas de serie
  const ids = room.deck.map((c) => c.id);
  swipeAll(room, a, () => true);
  swipeAll(room, b, (c) => c.id === ids[0] || c.id === ids[1]);
  room.startTournament(a.id);
  assert.equal(room.phase, PHASE.TOURNAMENT);
  let view = room.stateFor(a.id).tournament;
  assert.equal(view.rounds[0].label, 'Semifinales');
  assert.equal(view.rounds[0].matches.length, 2);
  // Semifinal 1: cabeza 1 vs 4
  assert.equal(view.rounds[0].matches[0].a.seed, 1);
  assert.equal(view.rounds[0].matches[0].b.seed, 4);

  expectError(() => room.duelVote(a.id, 'x'), 'BAD_REQUEST');
  assert.equal(room.duelVote(a.id, 'b').resolved, false);
  assert.equal(room.stateFor(b.id).tournament.myVote, null, 'no se ve el voto ajeno');
  assert.deepEqual(room.stateFor(b.id).tournament.voted, [a.id]);
  assert.equal(room.duelVote(b.id, 'b').resolved, true);
  expectError(() => room.duelVote(a.id, 'a'), 'BAD_PHASE');
  view = room.stateFor(a.id).tournament;
  assert.equal(view.revealing, true);
  assert.deepEqual(view.rounds[0].matches[0].tally, { a: 0, b: 2 });
  assert.equal(view.rounds[0].matches[0].winner, 'b');

  room.advanceTournament();
  // Semifinal 2 con empate: gana la mejor cabeza de serie (la 2)
  room.duelVote(a.id, 'a');
  room.duelVote(b.id, 'b');
  view = room.stateFor(a.id).tournament;
  const sf2 = view.rounds[0].matches[1];
  assert.equal(sf2.tiebreak, true);
  assert.equal(sf2[sf2.winner].seed, Math.min(sf2.a.seed, sf2.b.seed));
  room.advanceTournament();

  view = room.stateFor(a.id).tournament;
  assert.equal(view.rounds[1].label, 'Final');
  room.duelVote(a.id, 'a');
  room.duelVote(b.id, 'a');
  room.advanceTournament();
  assert.equal(room.phase, PHASE.WINNER);
  assert.equal(room.winner.reason, 'tournament');
  const sf1Winner = room.stateFor(a.id).tournament.rounds[0].matches[0].b.item.id;
  assert.equal(room.winner.item.id, sf1Winner, 'la cabeza 4 ganó la semifinal 1 y también la final');
});

test('torneo con pases directos y alguien que se va a mitad de duelo', () => {
  const { room, players: [a, b, c] } = startedRoom(3, { roundSize: 4 });
  const ids = room.deck.map((x) => x.id);
  swipeAll(room, a, (x) => x.id !== ids[3]); // 3 candidatos
  swipeAll(room, b, () => false);
  swipeAll(room, c, () => false);
  room.startTournament(a.id);
  const view = room.stateFor(a.id).tournament;
  assert.equal(view.rounds[0].matches[0].bye, true, 'la cabeza 1 pasa directa');
  assert.deepEqual(view.pointer, { round: 0, match: 1 });
  room.duelVote(a.id, 'a');
  room.duelVote(b.id, 'a');
  room.removePlayer(c.id); // al irse, el duelo se cierra con los votos que hay
  assert.equal(room.tournament.revealing, true);
});

test('al azar elige entre los empatados con más votos', () => {
  const { room, players: [a, b] } = startedRoom();
  const ids = room.deck.map((c) => c.id);
  swipeAll(room, a, (c) => c.id === ids[0] || c.id === ids[1]);
  swipeAll(room, b, () => false);
  room.randomWinner(a.id);
  assert.ok([ids[0], ids[1]].includes(room.winner.item.id));
  assert.equal(room.winner.reason, 'random');
});

test('más opciones avanza por el mazo y recicla cuando se acaba', () => {
  const { room, players: [a, b] } = startedRoom(2, { count: 6, roundSize: 4 });
  const seen = new Set(room.deck.map((c) => c.id));
  swipeAll(room, a, () => false);
  swipeAll(room, b, () => false);
  room.moreOptions(a.id);
  assert.equal(room.deck.length, 2, 'la segunda ronda coge los 2 que quedan');
  room.deck.forEach((c) => assert.ok(!seen.has(c.id)));
  swipeAll(room, a, () => false);
  swipeAll(room, b, () => false);
  room.moreOptions(a.id);
  assert.equal(room.deck.length, 4, 'se vuelve a barajar todo');
});

test('si alguien se va a mitad de ronda, la ronda puede cerrarse', () => {
  const { room, players: [a, b, c] } = startedRoom(3);
  swipeAll(room, a, () => false);
  swipeAll(room, b, () => false);
  assert.equal(room.phase, PHASE.SWIPING);
  room.removePlayer(c.id);
  assert.equal(room.phase, PHASE.RESULTS);
});

test('si el anfitrión se va, otro jugador pasa a serlo', () => {
  const room = makeRoom();
  const a = room.addPlayer('A');
  const b = room.addPlayer('B');
  room.removePlayer(a.id);
  assert.equal(room.hostId, b.id);
  room.removePlayer(b.id);
  assert.equal(room.isEmpty, true);
});

test('quien entra a mitad de ronda participa en la siguiente', () => {
  const { room, players: [a, b] } = startedRoom();
  const late = room.addPlayer('Tarde');
  expectError(() => room.swipe(late.id, room.deck[0].id, true), 'NOT_PARTICIPANT');
  assert.equal(room.stateFor(late.id).you.isParticipant, false);
  swipeAll(room, a, () => false);
  swipeAll(room, b, () => false);
  room.moreOptions(a.id);
  assert.equal(room.stateFor(late.id).you.isParticipant, true);
});

test('stateFor no filtra votos ajenos durante la ronda ni tokens', () => {
  const { room, players: [a, b] } = startedRoom();
  room.swipe(a.id, room.deck[0].id, true);
  const state = room.stateFor(b.id);
  const json = JSON.stringify(state);
  assert.ok(!json.includes(a.token));
  assert.equal(state.results, null);
  assert.equal(state.players.find((p) => p.id === a.id).progress, 1);
  assert.equal(state.cursor, 0);
});

test('RoomManager genera códigos únicos y limpia salas inactivas', () => {
  let now = 1000;
  const mgr = new RoomManager({ roundSize: 4, maxPlayers: 8, roomTtlMs: 5000, now: () => now });
  const room = mgr.create({ settings: { label: 'x', radiusKm: 1 }, items: DEMO_RESTAURANTS, source: 'demo' });
  room.addPlayer('A');
  assert.match(room.code, /^[A-Z2-9]{5}$/);
  assert.equal(mgr.get(room.code), room);
  now += 6000;
  assert.deepEqual(mgr.sweep(), [room.code]);
  assert.equal(mgr.get(room.code), null);
});
