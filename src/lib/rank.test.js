import test from 'node:test';
import assert from 'node:assert/strict';
import { rankBy, SORTS } from './rank.js';

const rows = [
  { id: 'maldini', w: 3539, l: 114, r: 2274, c: 2 },
  { id: 'messi', w: 70, l: 42, r: 1845.8, c: 40 },
  { id: 'zidane', w: 1769, l: 84, r: 2197.5, c: 2 },
  { id: 'newbie', w: 3, l: 0, r: 1530 },
];
const ids = sort => rankBy(rows, sort).map(r => r.id);

test('each sort orders by its own number, ties going to the higher rating', () => {
  assert.deepEqual(ids('titles'), ['messi', 'maldini', 'zidane', 'newbie']);
  assert.deepEqual(ids('rating'), ['maldini', 'zidane', 'messi', 'newbie']);
  assert.deepEqual(ids('wins'), ['maldini', 'zidane', 'messi', 'newbie']);
});

test('win rate puts players with only a few match-ups last, even at 100%', () => {
  assert.deepEqual(ids('rate'), ['maldini', 'zidane', 'messi', 'newbie']);
});

test('sorting leaves the board itself alone', () => {
  const before = rows.map(r => r.id);
  for (const [k] of SORTS) rankBy(rows, k);
  assert.deepEqual(rows.map(r => r.id), before);
});
