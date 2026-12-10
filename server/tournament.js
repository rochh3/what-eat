'use strict';

/**
 * Torneo de eliminación directa entre los platos ganadores de la tanda.
 *
 * - Los participantes llegan ordenados (cabeza de serie 1 = más votado en la tanda).
 * - El cuadro se rellena hasta la siguiente potencia de 2; los huecos son "pases directos"
 *   para las mejores cabezas de serie (1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6…).
 * - En cada duelo vota todo el grupo; si hay empate gana la mejor cabeza de serie.
 */

const MAX_ENTRANTS = 8;

/** Orden clásico de cabezas de serie en un cuadro: 2 → [1,2], 4 → [1,4,2,3], 8 → [1,8,4,5,2,7,3,6]. */
function seedOrder(size) {
  if (size <= 1) return [1];
  return seedOrder(size / 2).flatMap((s) => [s, size + 1 - s]);
}

const nextPow2 = (n) => 2 ** Math.ceil(Math.log2(Math.max(2, n)));

function roundLabel(matchCount) {
  if (matchCount === 1) return 'Final';
  if (matchCount === 2) return 'Semifinales';
  if (matchCount === 4) return 'Cuartos de final';
  return `Ronda de ${matchCount * 2}`;
}

class Tournament {
  /**
   * @param {{ item: object, seed: number }[]} entrants ordenados por cabeza de serie
   * @param {Iterable<string>} voters ids de quienes votan
   */
  constructor(entrants, voters) {
    if (entrants.length < 2) throw new Error('Un torneo necesita al menos 2 participantes');
    this.entrants = entrants.slice(0, MAX_ENTRANTS);
    this.voters = new Set(voters);
    const size = nextPow2(this.entrants.length);
    const slots = seedOrder(size).map((seed) => this.entrants[seed - 1] || null);
    const first = [];
    for (let i = 0; i < slots.length; i += 2) first.push(this.makeMatch(slots[i], slots[i + 1]));
    this.rounds = [first];
    this.ballots = new Map();
    this.revealing = false;
    this.champion = null;
    this.pointer = null;
    this.moveToNextMatch();
  }

  makeMatch(a, b) {
    const match = { a, b, winner: null, tally: null, bye: false };
    // Pase directo: si falta un rival, avanza sin votar.
    if (a && !b) Object.assign(match, { winner: 'a', bye: true });
    else if (!a && b) Object.assign(match, { winner: 'b', bye: true });
    return match;
  }

  get current() {
    return this.pointer ? this.rounds[this.pointer.round][this.pointer.match] : null;
  }

  /** Coloca el puntero en el siguiente duelo sin resolver, generando rondas nuevas si hace falta. */
  moveToNextMatch() {
    for (;;) {
      const r = this.rounds.length - 1;
      const round = this.rounds[r];
      const idx = round.findIndex((m) => !m.winner);
      if (idx >= 0) {
        this.pointer = { round: r, match: idx };
        return;
      }
      const winners = round.map((m) => m[m.winner]);
      if (winners.length === 1) {
        this.champion = winners[0];
        this.pointer = null;
        return;
      }
      const next = [];
      for (let i = 0; i < winners.length; i += 2) next.push(this.makeMatch(winners[i], winners[i + 1]));
      this.rounds.push(next);
    }
  }

  vote(voterId, side) {
    if (this.revealing || !this.current) throw new Error('No hay ningún duelo abierto');
    if (!this.voters.has(voterId)) throw new Error('No participas en este torneo');
    if (side !== 'a' && side !== 'b') throw new Error('Voto no válido');
    this.ballots.set(voterId, side);
    return this.resolveIfComplete();
  }

  removeVoter(voterId) {
    this.voters.delete(voterId);
    this.ballots.delete(voterId);
    return this.resolveIfComplete();
  }

  /** Si ya han votado todos, cierra el duelo y pasa a modo "revelando". */
  resolveIfComplete() {
    const match = this.current;
    if (!match || this.revealing || this.voters.size === 0) return false;
    if (![...this.voters].every((id) => this.ballots.has(id))) return false;
    const tally = { a: 0, b: 0 };
    for (const id of this.voters) tally[this.ballots.get(id)] += 1;
    match.tally = tally;
    if (tally.a !== tally.b) match.winner = tally.a > tally.b ? 'a' : 'b';
    else match.winner = match.a.seed <= match.b.seed ? 'a' : 'b'; // desempate: mejor cabeza de serie
    match.tiebreak = tally.a === tally.b;
    this.revealing = true;
    return true;
  }

  /** Tras enseñar el resultado: siguiente duelo (o campeón). */
  advance() {
    if (!this.revealing) return false;
    this.revealing = false;
    this.ballots = new Map();
    this.moveToNextMatch();
    return true;
  }

  publicView(viewerId) {
    const side = (e) => (e ? { item: e.item, seed: e.seed } : null);
    return {
      rounds: this.rounds.map((round) => ({
        label: roundLabel(round.length),
        matches: round.map((m) => ({ a: side(m.a), b: side(m.b), winner: m.winner, tally: m.tally, bye: m.bye, tiebreak: Boolean(m.tiebreak) })),
      })),
      pointer: this.pointer,
      revealing: this.revealing,
      // Quién ha votado se ve; qué ha votado cada uno, no (hasta el resultado).
      voted: [...this.ballots.keys()],
      voters: [...this.voters],
      myVote: this.ballots.get(viewerId) || null,
      champion: this.champion ? side(this.champion) : null,
    };
  }
}

module.exports = { Tournament, seedOrder, roundLabel, MAX_ENTRANTS };
