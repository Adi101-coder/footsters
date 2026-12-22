import test from 'node:test';
import assert from 'node:assert/strict';
import { recordVote, recordChampion, leaderboard } from './votes.js';

test('picks build the leaderboard, feed and country counts', async () => {
  assert.deepEqual(await recordVote({ w: 'lionel-messi', l: 'cristiano-ronaldo', u: 'abc123' }, '1.1.1.1', 'IN'), [200, { w: 1, l: 0 }]);
  await recordVote(JSON.stringify({ w: 'lionel-messi', l: 'pele' }), '1.1.1.1', 'US');
  assert.deepEqual(await recordVote({ w: 'cristiano-ronaldo', l: 'lionel-messi' }, '2.2.2.2', 'IN'), [200, { w: 1, l: 1 }]);
  const b = await leaderboard();
  assert.deepEqual(b.players[0], { id: 'lionel-messi', w: 2, l: 1, r: 1510.4, c: 0 });
  assert.deepEqual(b.countries[0], { code: 'IN', n: 2 });
  assert.equal(b.feed.length, 3);
  assert.equal(b.feed[0].w, 'cristiano-ronaldo');
  assert.equal(b.feed[2].u, 'abc123');
  assert.equal(b.today, 3);
});

test('the board is ranked by rating, not by wins', async () => {
  // Rodri wins 4 and loses 4; Zidane wins only 2 but never loses. Ranking by wins put Rodri first.
  for (const l of ['phil-foden', 'jude-bellingham', 'david-beckham', 'martin-degaard']) await recordVote({ w: 'rodri', l }, '6.6.6.6', 'IN');
  for (const w of ['luka-modric', 'kevin-de-bruyne', 'toni-kroos', 'andrea-pirlo']) await recordVote({ w, l: 'rodri' }, '6.6.6.6', 'IN');
  for (const l of ['xavi', 'andres-iniesta']) await recordVote({ w: 'zinedine-zidane', l }, '6.6.6.6', 'IN');
  const ps = (await leaderboard()).players, at = id => ps.findIndex(p => p.id === id);
  assert.ok(ps[at('rodri')].w > ps[at('zinedine-zidane')].w);
  assert.ok(at('zinedine-zidane') < at('rodri'));
  for (let i = 1; i < ps.length; i++) assert.ok(ps[i - 1].r >= ps[i].r);
});

test('champions are counted', async () => {
  assert.deepEqual(await recordChampion({ id: 'lionel-messi' }, '7.7.7.7'), [200, { c: 1 }]);
  assert.deepEqual(await recordChampion('{"id":"lionel-messi"}', '7.7.7.7'), [200, { c: 2 }]);
  assert.equal((await recordChampion({ id: 'nobody' }, '7.7.7.7'))[0], 400);
  assert.equal((await leaderboard()).players.find(p => p.id === 'lionel-messi').c, 2);
});

test('bad picks are refused and floods are not recorded', async () => {
  assert.equal((await recordVote({ w: 'nobody', l: 'pele' }, 'x', 'IN'))[0], 400);
  assert.equal((await recordVote({ w: 'pele', l: 'pele' }, 'x', 'IN'))[0], 400);
  assert.equal((await recordVote('not json', 'x', 'IN'))[0], 400);
  for (let i = 0; i < 250; i++) await recordVote({ w: 'neymar', l: 'kaka' }, '9.9.9.9', 'BR');
  const b = await leaderboard();
  assert.equal(b.players.find(p => p.id === 'neymar').w, 240);
});

test('online counts visitors whose page checked in during the last minute', async () => {
  assert.equal((await leaderboard('visitor1')).online, 1);
  assert.equal((await leaderboard('visitor2')).online, 2);
  assert.equal((await leaderboard()).online, 2);
});

test('archived players (women, while archived) are not accepted', async () => {
  assert.equal((await recordVote({ w: 'marta', l: 'mia-hamm' }, '8.8.8.8', 'BR'))[0], 400);
});
