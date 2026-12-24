import test from 'node:test';
import assert from 'node:assert/strict';
import { useRpc } from './db.js';
import { memoryRpc } from './memory.js';
import { recordVote, recordChampion, leaderboard, recentVotes, sharedBoard, forgetBoard } from './votes.js';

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

test('online counts visitors whose page checked in during the last 5 minutes', async () => {
  assert.equal((await leaderboard('visitor1')).online, 1);
  assert.equal((await leaderboard('visitor2')).online, 2);
  assert.equal((await leaderboard()).online, 2);
});

test('archived players (women, while archived) are not accepted', async () => {
  assert.equal((await recordVote({ w: 'marta', l: 'mia-hamm' }, '8.8.8.8', 'BR'))[0], 400);
});

test('names show in the feed; rude or missing ones are left out', async () => {
  const named = async n => { await recordVote({ w: 'pele', l: 'kaka', n }, '10.0.0.1', 'IN'); return (await leaderboard()).feed[0].name; };
  assert.equal(await named(' Big  Baller '), 'Big Baller');
  assert.equal(await named('fuck'), '');
  assert.equal(await named(undefined), '');
  assert.equal(await named({ a: 1 }), '');
});

test('before the names migration, a named vote is still recorded', async () => {
  const seen = [];
  useRpc(async (name, args) => {
    seen.push(args);
    if ('p_name' in args) throw new Error('supabase record_vote: 404 {"code":"PGRST202"}');
    return { w: 3, l: 1 };
  });
  try {
    assert.deepEqual(await recordVote({ w: 'pele', l: 'kaka', n: 'Adit' }, '11.0.0.1', 'IN'), [200, { w: 3, l: 1 }]);
    assert.equal(seen.length, 2);
  } finally { useRpc(memoryRpc); }
});

test('countries past the 50 listed are still counted', async () => {
  const before = (await leaderboard()).countryCount;
  const codes = Array.from({ length: 60 }, (_, i) => 'JKL'[Math.floor(i / 26)] + String.fromCharCode(65 + (i % 26)));
  for (const [i, c] of codes.entries()) await recordVote({ w: 'pele', l: 'kaka' }, '20.0.0.' + i, c);
  const b = await leaderboard();
  assert.equal(b.countries.length, 50);
  assert.ok(b.countryCount >= 60 && b.countryCount <= before + 60);
});

test('the latest 100 picks, newest first', async () => {
  for (let i = 0; i < 110; i++) await recordVote({ w: 'pele', l: 'kaka', n: 'V' + i }, '30.0.0.1', 'IN');
  const v = await recentVotes();
  assert.equal(v.length, 100);
  assert.equal(v[0].name, 'V109');
  assert.equal(v[99].name, 'V10');
  assert.deepEqual(v.slice(0, 20), (await leaderboard()).feed);
});

test('before the recent_votes migration, the full list falls back to the short feed', async () => {
  useRpc(async (name, args) => { if (name === 'recent_votes') throw new Error('supabase recent_votes: 404 {"code":"PGRST202"}'); return memoryRpc(name, args); });
  try { assert.equal((await recentVotes()).length, 20); } finally { useRpc(memoryRpc); }
});

test('a crowd shares one leaderboard, and each visitor is marked online once in a while', async () => {
  forgetBoard();
  const asked = [];
  useRpc(async (name, args) => { asked.push(args.p_visitor); return memoryRpc(name, args); });
  try {
    await Promise.all(Array.from({ length: 50 }, () => sharedBoard(undefined, 0)));
    await sharedBoard(undefined, 4000);
    assert.deepEqual(asked, [null]);
    for (const t of [4000, 14000, 24000, 60000]) { await sharedBoard('crowd01', t); await sharedBoard('crowd01', t + 1); }
    assert.deepEqual(asked, [null, 'crowd01', null, null, null]);
    await sharedBoard('crowd01', 104000);
    assert.equal(asked.at(-1), 'crowd01');
  } finally { useRpc(memoryRpc); forgetBoard(); }
});

test('while the database is down, the last leaderboard is served and the database gets a rest', async () => {
  forgetBoard();
  let calls = 0;
  const down = async () => { calls++; throw new Error('timeout'); };
  const quiet = console.error; console.error = () => {};
  try {
    useRpc(down);
    await assert.rejects(sharedBoard(undefined, 0));
    useRpc(memoryRpc);
    const good = await sharedBoard(undefined, 10000);
    useRpc(down); calls = 0;
    assert.deepEqual(await sharedBoard(undefined, 20000), good);
    assert.deepEqual(await sharedBoard('crowd02', 21000), good);
    assert.deepEqual(await sharedBoard(undefined, 22000), good);
    assert.equal(calls, 1);
    useRpc(memoryRpc);
    await sharedBoard(undefined, 26000);
    assert.equal(calls, 1);
  } finally { console.error = quiet; useRpc(memoryRpc); forgetBoard(); }
});
