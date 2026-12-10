'use strict';

const crypto = require('node:crypto');
const { shuffle, generateRoomCode, safeEqual } = require('./utils');
const { Tournament, MAX_ENTRANTS } = require('./tournament');

const PHASE = Object.freeze({
  LOBBY: 'lobby',
  COUNTDOWN: 'countdown',
  SWIPING: 'swiping',
  RESULTS: 'results',
  TOURNAMENT: 'tournament',
  WINNER: 'winner',
});

const COLORS = ['#FF6B4A', '#FFB020', '#22C55E', '#38BDF8', '#A78BFA', '#F472B6', '#2DD4BF', '#FACC15'];

class RoomError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * Una sala: jugadores, mazo de platos y estado de la votación.
 * Flujo: tanda de swipes (todos la completan) → resultados → torneo entre los ganadores → campeón.
 * El servidor es la única fuente de verdad; los clientes sólo reciben `stateFor()`.
 */
class Room {
  constructor({ code, settings, items, source, notice, roundSize = 10, maxPlayers = 8, now = Date.now }) {
    if (!items || items.length === 0) throw new RoomError('NO_ITEMS', 'No hay opciones para votar');
    this.code = code;
    this.settings = settings;
    this.source = source;
    this.notice = notice || null;
    this.roundSize = roundSize;
    this.maxPlayers = maxPlayers;
    this.now = now;

    this.pool = shuffle(items);
    this.poolCursor = 0;
    this.seen = 0;

    this.players = new Map();
    this.hostId = null;

    this.phase = PHASE.LOBBY;
    this.round = 0;
    this.roundType = null;
    this.deck = [];
    this.participants = new Set();
    this.votes = new Map(); // playerId -> Map<itemId, boolean>
    this.history = new Map(); // playerId -> itemId[] (orden de swipe, para deshacer)
    this.results = null;
    this.winner = null;
    this.countdownEndsAt = null;
    this.tournament = null;

    this.createdAt = now();
    this.updatedAt = this.createdAt;
  }

  touch() {
    this.updatedAt = this.now();
  }

  // ---------- Jugadores ----------

  addPlayer(name) {
    if (this.players.size >= this.maxPlayers) {
      throw new RoomError('ROOM_FULL', `La sala está llena (máximo ${this.maxPlayers} personas)`);
    }
    // Nombres repetidos → "Ana", "Ana 2"… para que los resultados no sean ambiguos.
    let finalName = name;
    let n = 2;
    const taken = () => [...this.players.values()].some((p) => p.name.toLowerCase() === finalName.toLowerCase());
    while (taken()) finalName = `${name} ${n++}`;

    const used = new Set([...this.players.values()].map((p) => p.color));
    const player = {
      id: crypto.randomUUID(),
      token: crypto.randomBytes(24).toString('base64url'),
      name: finalName,
      color: COLORS.find((c) => !used.has(c)) || COLORS[this.players.size % COLORS.length],
      connected: true,
      socketId: null,
      joinedAt: this.now(),
    };
    this.players.set(player.id, player);
    if (!this.hostId) this.hostId = player.id;
    this.touch();
    return player;
  }

  authenticate(playerId, token) {
    const player = typeof playerId === 'string' ? this.players.get(playerId) : null;
    return player && safeEqual(player.token, token) ? player : null;
  }

  removePlayer(playerId) {
    if (!this.players.delete(playerId)) return;
    this.participants.delete(playerId);
    this.votes.delete(playerId);
    this.history.delete(playerId);
    if (this.hostId === playerId) {
      const next = [...this.players.values()].find((p) => p.connected) || this.players.values().next().value;
      this.hostId = next ? next.id : null;
    }
    if (this.phase === PHASE.SWIPING) this.checkRoundComplete();
    if (this.phase === PHASE.TOURNAMENT) this.tournament.removeVoter(playerId);
    this.touch();
  }

  get isEmpty() {
    return this.players.size === 0;
  }

  assertHost(playerId) {
    if (playerId !== this.hostId) throw new RoomError('NOT_HOST', 'Sólo el anfitrión puede hacer eso');
  }

  assertPhase(...phases) {
    if (!phases.includes(this.phase)) throw new RoomError('BAD_PHASE', 'Ahora mismo no se puede hacer eso');
  }

  // ---------- Rondas ----------

  start(playerId, countdownMs = 3000) {
    this.assertHost(playerId);
    this.assertPhase(PHASE.LOBBY);
    const connected = [...this.players.values()].filter((p) => p.connected).length;
    if (connected < 2) throw new RoomError('NOT_ENOUGH_PLAYERS', 'Necesitáis ser al menos 2 para empezar');
    this.beginRound('explore', this.nextBatch());
    this.phase = PHASE.COUNTDOWN;
    this.countdownEndsAt = this.now() + countdownMs;
  }

  /** Llamado por el temporizador cuando acaba la cuenta atrás. */
  beginSwiping() {
    if (this.phase !== PHASE.COUNTDOWN) return false;
    this.phase = PHASE.SWIPING;
    this.countdownEndsAt = null;
    this.touch();
    return true;
  }

  nextBatch() {
    if (this.poolCursor >= this.pool.length) {
      // Se han visto todos: se barajan de nuevo para seguir jugando.
      this.pool = shuffle(this.pool);
      this.poolCursor = 0;
    }
    const batch = this.pool.slice(this.poolCursor, this.poolCursor + this.roundSize);
    this.poolCursor += batch.length;
    this.seen = Math.min(this.pool.length, this.seen + batch.length);
    return batch;
  }

  beginRound(type, deck) {
    this.round += 1;
    this.roundType = type;
    this.deck = deck.slice();
    this.participants = new Set(this.players.keys());
    this.votes = new Map([...this.participants].map((id) => [id, new Map()]));
    this.history = new Map([...this.participants].map((id) => [id, []]));
    this.results = null;
    this.winner = null;
    this.tournament = null;
    this.phase = PHASE.SWIPING;
    this.touch();
  }

  swipe(playerId, itemId, liked) {
    this.assertPhase(PHASE.SWIPING);
    if (!this.participants.has(playerId)) {
      throw new RoomError('NOT_PARTICIPANT', 'Te unirás a la votación en la siguiente ronda');
    }
    const history = this.history.get(playerId);
    const card = this.deck[history.length];
    if (!card) throw new RoomError('ROUND_DONE', 'Ya has votado todas las opciones de esta ronda');
    if (card.id !== itemId) throw new RoomError('OUT_OF_SYNC', 'Tu mazo estaba desincronizado; lo hemos recargado');

    history.push(card.id);
    this.votes.get(playerId).set(card.id, liked === true);
    this.touch();
    // Ya no hay match instantáneo: todos completan la tanda y luego se ven los resultados.
    this.checkRoundComplete();
    return { roundDone: this.phase === PHASE.RESULTS };
  }

  undo(playerId) {
    this.assertPhase(PHASE.SWIPING);
    const history = this.history.get(playerId);
    if (!history || history.length === 0) throw new RoomError('NOTHING_TO_UNDO', 'No hay nada que deshacer');
    const last = history.pop();
    this.votes.get(playerId).delete(last);
    this.touch();
  }

  checkRoundComplete() {
    if (this.phase !== PHASE.SWIPING || this.participants.size === 0) return false;
    const done = [...this.participants].every((id) => (this.history.get(id)?.length ?? 0) >= this.deck.length);
    if (!done) return false;
    this.results = this.computeResults();
    this.phase = PHASE.RESULTS;
    this.touch();
    return true;
  }

  computeResults() {
    const total = this.participants.size;
    return this.deck
      .map((item) => {
        const likedBy = [...this.participants].filter((id) => this.votes.get(id)?.get(item.id) === true);
        return { item, votes: likedBy.length, total, likedBy, unanimous: total >= 2 && likedBy.length === total };
      })
      .sort(
        (a, b) =>
          b.votes - a.votes ||
          (b.item.rating ?? 0) - (a.item.rating ?? 0) ||
          (a.item.distanceKm ?? Infinity) - (b.item.distanceKm ?? Infinity),
      );
  }

  // ---------- Decisiones del anfitrión ----------

  /** Torneo entre los platos con algún "sí" (hasta 8). Con uno solo, gana directamente. */
  startTournament(playerId) {
    this.assertHost(playerId);
    this.assertPhase(PHASE.RESULTS);
    const candidates = this.results.filter((r) => r.votes > 0).slice(0, MAX_ENTRANTS);
    if (candidates.length === 0) {
      throw new RoomError('NO_VOTES', 'Nadie ha dado "sí" a nada. Pedid más platos.');
    }
    if (candidates.length === 1) {
      this.declareWinner(candidates[0].item, 'top');
      return;
    }
    const voters = [...this.players.keys()];
    this.tournament = new Tournament(candidates.map((r, i) => ({ item: r.item, seed: i + 1, votes: r.votes })), voters);
    this.phase = PHASE.TOURNAMENT;
    this.touch();
  }

  duelVote(playerId, side) {
    this.assertPhase(PHASE.TOURNAMENT);
    const t = this.tournament;
    if (!t.voters.has(playerId)) throw new RoomError('NOT_PARTICIPANT', 'Te unirás en la próxima votación');
    if (t.revealing) throw new RoomError('BAD_PHASE', 'Espera al siguiente duelo');
    if (side !== 'a' && side !== 'b') throw new RoomError('BAD_REQUEST', 'Voto no válido');
    const resolved = t.vote(playerId, side);
    this.touch();
    return { resolved };
  }

  /** Lo llama el temporizador tras enseñar el resultado de un duelo. */
  advanceTournament() {
    if (this.phase !== PHASE.TOURNAMENT || !this.tournament.revealing) return false;
    this.tournament.advance();
    if (this.tournament.champion) this.declareWinner(this.tournament.champion.item, 'tournament');
    this.touch();
    return true;
  }

  moreOptions(playerId) {
    this.assertHost(playerId);
    this.assertPhase(PHASE.RESULTS, PHASE.WINNER);
    this.beginRound('explore', this.nextBatch());
  }

  pickWinner(playerId, itemId) {
    this.assertHost(playerId);
    this.assertPhase(PHASE.RESULTS);
    const entry = this.results.find((r) => r.item.id === itemId);
    if (!entry) throw new RoomError('NOT_FOUND', 'Esa opción no está en los resultados');
    this.declareWinner(entry.item, 'host');
  }

  randomWinner(playerId) {
    this.assertHost(playerId);
    this.assertPhase(PHASE.RESULTS);
    const max = this.results[0].votes;
    const pool = this.results.filter((r) => r.votes === max);
    const pick = pool[crypto.randomInt(pool.length)];
    this.declareWinner(pick.item, 'random');
  }

  declareWinner(item, reason) {
    if (!this.results) this.results = this.computeResults();
    this.phase = PHASE.WINNER;
    const entry = this.results.find((r) => r.item.id === item.id);
    this.winner = { item, reason, likedBy: entry ? entry.likedBy : [], at: this.now() };
    this.touch();
  }

  // ---------- Vista para cada cliente ----------

  stateFor(playerId) {
    const me = this.players.get(playerId);
    const nameOf = (id) => this.players.get(id)?.name ?? 'Alguien que se fue';
    const showDeck = this.phase === PHASE.SWIPING || this.phase === PHASE.COUNTDOWN;
    const withNames = (r) => ({ ...r, likedBy: r.likedBy.map(nameOf) });

    return {
      code: this.code,
      phase: this.phase,
      serverTime: this.now(),
      countdownEndsAt: this.countdownEndsAt,
      source: this.source,
      notice: this.notice,
      settings: {
        prefs: this.settings.prefs || null,
        location: this.settings.origin
          ? { lat: this.settings.origin.lat, lng: this.settings.origin.lng, label: this.settings.label, radiusKm: this.settings.radiusKm }
          : null,
      },
      poolSize: this.pool.length,
      seen: this.seen,
      round: this.round,
      roundType: this.roundType,
      you: me
        ? {
            id: me.id, name: me.name, color: me.color, isHost: me.id === this.hostId,
            isParticipant: this.phase === PHASE.TOURNAMENT ? this.tournament.voters.has(me.id) : this.participants.has(me.id),
          }
        : null,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        connected: p.connected,
        isHost: p.id === this.hostId,
        participating: this.participants.has(p.id),
        progress: this.history.get(p.id)?.length ?? 0,
      })),
      deck: showDeck ? this.deck : [],
      deckSize: this.deck.length,
      cursor: this.history.get(playerId)?.length ?? 0,
      results: [PHASE.RESULTS, PHASE.TOURNAMENT, PHASE.WINNER].includes(this.phase) ? (this.results || []).map(withNames) : null,
      tournament: this.tournament && (this.phase === PHASE.TOURNAMENT || this.phase === PHASE.WINNER) ? this.tournament.publicView(playerId) : null,
      winner: this.winner ? { ...this.winner, likedBy: this.winner.likedBy.map(nameOf) } : null,
    };
  }
}

class RoomManager {
  constructor({ roundSize, maxPlayers, roomTtlMs, now = Date.now } = {}) {
    this.rooms = new Map();
    this.roundSize = roundSize;
    this.maxPlayers = maxPlayers;
    this.roomTtlMs = roomTtlMs ?? 3 * 60 * 60 * 1000;
    this.now = now;
  }

  create({ settings, items, source, notice }) {
    const code = generateRoomCode(5, (c) => this.rooms.has(c));
    const room = new Room({
      code, settings, items, source, notice,
      roundSize: this.roundSize, maxPlayers: this.maxPlayers, now: this.now,
    });
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(code) || null;
  }

  delete(code) {
    const room = this.rooms.get(code);
    if (room) {
      clearTimeout(room.countdownTimer);
      clearTimeout(room.hostHandoffTimer);
      clearTimeout(room.revealTimer);
    }
    this.rooms.delete(code);
  }

  /** Elimina salas vacías o inactivas. Devuelve los códigos eliminados. */
  sweep() {
    const removed = [];
    const t = this.now();
    for (const [code, room] of this.rooms) {
      if (room.isEmpty || t - room.updatedAt > this.roomTtlMs) {
        this.delete(code);
        removed.push(code);
      }
    }
    return removed;
  }

  get size() {
    return this.rooms.size;
  }
}

module.exports = { Room, RoomManager, RoomError, PHASE };
