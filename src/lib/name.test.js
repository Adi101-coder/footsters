import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, rudeName } from './name.js';

test('names are tidied, and keep any script', () => {
  assert.equal(cleanName('  Big   Baller_10 '), 'Big Baller_10');
  assert.equal(cleanName("N'Golo"), "N'Golo");
  assert.equal(cleanName('आदित्य'), 'आदित्य');
  assert.equal(cleanName('<b>x</b>'), 'bxb');
  assert.equal(cleanName('a\u202Eb\u200Bc'), 'abc');
  assert.equal([...cleanName('x'.repeat(50))].length, 16);
  for (const bad of ['', '   ', '---', '⚽️', null, 7, {}]) assert.equal(cleanName(bad), '');
});

test('rude names are caught without catching real ones', () => {
  for (const n of ['fuck you', 'F.u_c-k', 'n1gga', 'big dick', 'Chutiya', 'N4ZI']) assert.ok(rudeName(n), n);
  for (const n of ['Nazia', 'Siriporn', 'Dickson', 'Hancock', 'Kike', 'Adit', 'Baller 10', 'आदित्य']) assert.ok(!rudeName(n), n);
});
