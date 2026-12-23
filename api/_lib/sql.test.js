// Runs the real migration in PGlite (Postgres in-process) and drives it through votes.js, so the SQL that
// will run in Supabase is tested, not just the in-memory stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { useRpc } from './db.js';
import { recordVote, recordChampion, leaderboard, recentVotes } from './votes.js';

const db = new PGlite();
// Supabase's roles, which the migration grants and revokes on.
await db.exec('create role anon; create role authenticated; create role service_role;');
const dir = new URL('../../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).sort();
// The first migration alone, with a pick in it, so the ratings one has stored votes to replay.
await db.exec(readFileSync(new URL(files[0], dir), 'utf8'));
await db.query(`select public.record_vote('pele', 'diego-maradona', 'BR', '', 'seed')`);
for (const f of files) await db.exec(readFileSync(new URL(f, dir), 'utf8'));
for (const f of files) await db.exec(readFileSync(new URL(f, dir), 'utf8')); // running them again must be safe

// Call a function the way PostgREST does: named arguments, one JSON result.
useRpc(async (name, args) => {
  const keys = Object.keys(args);
  const r = await db.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`, keys.map(k => args[k]));
  return r.rows[0].r;
});

test('SQL: picks build the leaderboard, head to head, feed and countries', async () => {
  assert.deepEqual(await recordVote({ w: 'lionel-messi', l: 'cristiano-ronaldo', u: 'abc123' }, '1.1.1.1', 'IN'), [200, { w: 1, l: 0 }]);
  await recordVote(JSON.stringify({ w: 'lionel-messi', l: 'pele' }), '1.1.1.1', 'US');
  assert.deepEqual(await recordVote({ w: 'cristiano-ronaldo', l: 'lionel-messi' }, '2.2.2.2', 'IN'), [200, { w: 1, l: 1 }]);
  assert.deepEqual(await recordVote({ w: 'team-barcelona-2009', l: 'team-arsenal-2004' }, '2.2.2.2', ''), [200, { w: 1, l: 0 }]);
  const b = await leaderboard('abc123');
  assert.deepEqual(b.players.find(p => p.id === 'lionel-messi'), { id: 'lionel-messi', w: 2, l: 1, r: 1510.8, c: 0 });
  assert.deepEqual(b.countries.slice(0, 2), [{ code: 'IN', n: 2 }, { code: 'BR', n: 1 }]);
  assert.equal(b.feed.length, 5);
  assert.equal(b.feed[0].w, 'team-barcelona-2009');
  assert.equal(b.feed[3].u, 'abc123');
  assert.ok(Math.abs(b.feed[0].t - Date.now()) < 60000);
  assert.equal(b.today, 5);
  assert.equal(b.total, 5);
  assert.equal(b.online, 1);
});

test('SQL: ratings were replayed from the pick stored before the migration', async () => {
  const b = await leaderboard();
  assert.equal(b.players.find(p => p.id === 'pele').r, 1500); // won the seed pick (+12), then lost to Messi at level ratings (-12)
  assert.equal(b.players.find(p => p.id === 'diego-maradona').r, 1488);
});

test('SQL: beating a highly rated player earns more than beating a weak one', async () => {
  const gain = async (w, l) => { const r0 = (await leaderboard()).players.find(p => p.id === w)?.r ?? 1500; await recordVote({ w, l }, '3.3.3.3', 'IN'); return (await leaderboard()).players.find(p => p.id === w).r - r0; };
  const strong = await gain('kylian-mbappe', 'lionel-messi');   // Messi is above 1500
  const weak = await gain('erling-haaland', 'diego-maradona');  // Maradona is below 1500
  assert.ok(strong > weak, `${strong} > ${weak}`);
});

test('SQL: champions are counted, and floods of them are not', async () => {
  assert.deepEqual(await recordChampion({ id: 'lionel-messi' }, '4.4.4.4'), [200, { c: 1 }]);
  assert.equal((await recordChampion({ id: 'nobody' }, '4.4.4.4'))[0], 400);
  for (let i = 0; i < 10; i++) await recordChampion(JSON.stringify({ id: 'lionel-messi' }), '5.5.5.5');
  assert.equal((await leaderboard()).players.find(p => p.id === 'lionel-messi').c, 7);
});

test('SQL: a flood from one IP stops being recorded after the limit', async () => {
  const before = (await leaderboard()).total;
  for (let i = 0; i < 250; i++) await recordVote({ w: 'neymar', l: 'kaka' }, '9.9.9.9', 'BR');
  const b = await leaderboard();
  assert.equal(b.total - before, 240);
  assert.equal(b.players.find(p => p.id === 'neymar').w, 240);
});

test('SQL: no raw IPs are stored, and the public roles cannot touch anything', async () => {
  const ips = await db.query(`select count(*)::int n from votes where ip_hash like '%.%'`);
  assert.equal(ips.rows[0].n, 0);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    await assert.rejects(db.query('select * from votes'));
    await assert.rejects(db.query(`select public.leaderboard()`));
    await assert.rejects(db.query(`select public.record_vote('a', 'b', '', '', 'x')`));
    await assert.rejects(db.query(`select public.record_champion('a', 'x')`));
    await assert.rejects(db.query('select * from champion_log'));
    await db.exec('reset role');
  }
});

test('SQL: names show in the feed; rude or missing ones are left out', async () => {
  const named = async n => { await recordVote({ w: 'pele', l: 'kaka', n }, '10.0.0.1', 'IN'); return (await leaderboard()).feed[0].name; };
  assert.equal(await named(' Big  Baller '), 'Big Baller');
  assert.equal(await named('fuck'), '');
  assert.equal(await named(undefined), '');
  assert.equal(await named({ a: 1 }), '');
});

test('SQL: countries past the 50 listed are still counted', async () => {
  const before = (await leaderboard()).countryCount;
  const codes = Array.from({ length: 60 }, (_, i) => 'JKL'[Math.floor(i / 26)] + String.fromCharCode(65 + (i % 26)));
  for (const [i, c] of codes.entries()) await recordVote({ w: 'pele', l: 'kaka' }, '20.0.0.' + i, c);
  const b = await leaderboard();
  assert.equal(b.countries.length, 50);
  assert.ok(b.countryCount >= 60 && b.countryCount <= before + 60);
});

test('SQL: the latest 100 picks, newest first', async () => {
  for (let i = 0; i < 110; i++) await recordVote({ w: 'pele', l: 'kaka', n: 'V' + i }, '30.0.0.1', 'IN');
  const v = await recentVotes();
  assert.equal(v.length, 100);
  assert.equal(v[0].name, 'V109');
  assert.equal(v[99].name, 'V10');
  assert.deepEqual(v.slice(0, 20), (await leaderboard()).feed);
});

test('SQL: online counts visitors seen in the last 5 minutes', async () => {
  await db.exec(`delete from presence; insert into presence values ('recent1', now() - interval '4 minutes'), ('gone123', now() - interval '6 minutes')`);
  assert.equal((await leaderboard('visitor1')).online, 2);
});
