import test from 'node:test';
import assert from 'node:assert/strict';
import { recordVote, leaderboard } from './votes.js';

test('picks build the leaderboard, feed and country counts', async () => {
  assert.deepEqual(await recordVote({ w: 'lionel-messi', l: 'cristiano-ronaldo', u: 'abc123' }, '1.1.1.1', 'IN'), [200, { w: 1, l: 0 }]);
  await recordVote(JSON.stringify({ w: 'lionel-messi', l: 'pele' }), '1.1.1.1', 'US');
  assert.deepEqual(await recordVote({ w: 'cristiano-ronaldo', l: 'lionel-messi' }, '2.2.2.2', 'IN'), [200, { w: 1, l: 1 }]);
  const b = await leaderboard();
  assert.deepEqual(b.players[0], { id: 'lionel-messi', w: 2, l: 1 });
  assert.deepEqual(b.countries[0], { code: 'IN', n: 2 });
  assert.equal(b.feed.length, 3);
  assert.equal(b.feed[0].w, 'cristiano-ronaldo');
  assert.equal(b.feed[2].u, 'abc123');
  assert.equal(b.today, 3);
});

test('bad picks are refused and floods are not recorded', async () => {
  assert.equal((await recordVote({ w: 'nobody', l: 'pele' }, 'x', 'IN'))[0], 400);
  assert.equal((await recordVote({ w: 'pele', l: 'pele' }, 'x', 'IN'))[0], 400);
  assert.equal((await recordVote('not json', 'x', 'IN'))[0], 400);
  for (let i = 0; i < 95; i++) await recordVote({ w: 'neymar', l: 'kaka' }, '9.9.9.9', 'BR');
  const b = await leaderboard();
  assert.equal(b.players.find(p => p.id === 'neymar').w, 90);
});

test('online counts visitors whose page checked in during the last minute', async () => {
  assert.equal((await leaderboard('visitor1')).online, 1);
  assert.equal((await leaderboard('visitor2')).online, 2);
  assert.equal((await leaderboard()).online, 2);
});

test('archived players (women, while archived) are not accepted', async () => {
  assert.equal((await recordVote({ w: 'marta', l: 'mia-hamm' }, '8.8.8.8', 'BR'))[0], 400);
});
