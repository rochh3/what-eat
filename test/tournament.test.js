'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Tournament, seedOrder, roundLabel } = require('../server/tournament');

const entrants = (n) => Array.from({ length: n }, (_, i) => ({ item: { id: `d${i + 1}` }, seed: i + 1 }));

test('orden de cabezas de serie', () => {
  assert.deepEqual(seedOrder(2), [1, 2]);
  assert.deepEqual(seedOrder(4), [1, 4, 2, 3]);
  assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  assert.equal(roundLabel(4), 'Cuartos de final');
});

test('cuadros de 2 a 8 terminan siempre con un campeón tras n-1 duelos', () => {
  for (let n = 2; n <= 8; n++) {
    const t = new Tournament(entrants(n), ['x']);
    let duels = 0;
    while (!t.champion) {
      t.vote('x', 'a');
      t.advance();
      duels++;
      assert.ok(duels < 20);
    }
    assert.equal(duels, n - 1, `n=${n}`);
    assert.equal(t.champion.seed, 1, 'votando siempre "a" gana la cabeza 1');
  }
});

test('con 5 platos, las cabezas 1, 2 y 3 pasan directas', () => {
  const t = new Tournament(entrants(5), ['x']);
  const first = t.publicView('x').rounds[0].matches;
  assert.equal(first.filter((m) => m.bye).length, 3);
  assert.deepEqual([first[1].a.seed, first[1].b.seed], [4, 5]);
});

test('más de 8 se recortan a 8', () => {
  const t = new Tournament(entrants(12), ['x']);
  assert.equal(t.entrants.length, 8);
});
