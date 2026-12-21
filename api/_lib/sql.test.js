// Runs the real migration in PGlite (Postgres in-process) and drives it through votes.js, so the SQL that
// will run in Supabase is tested, not just the in-memory stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { useRpc } from './db.js';
import { recordVote, leaderboard } from './votes.js';

const db = new PGlite();
// Supabase's roles, which the migration grants and revokes on.
await db.exec('create role anon; create role authenticated; create role service_role;');
const dir = new URL('../../supabase/migrations/', import.meta.url);
for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'));
await db.exec(readFileSync(new URL('20261221000000_votes.sql', dir), 'utf8')); // running it twice must be safe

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
  assert.deepEqual(b.players[0], { id: 'lionel-messi', w: 2, l: 1 });
  assert.deepEqual(b.countries, [{ code: 'IN', n: 2 }, { code: 'US', n: 1 }]);
  assert.equal(b.feed.length, 4);
  assert.equal(b.feed[0].w, 'team-barcelona-2009');
  assert.equal(b.feed[3].u, 'abc123');
  assert.ok(Math.abs(b.feed[0].t - Date.now()) < 60000);
  assert.equal(b.today, 4);
  assert.equal(b.total, 4);
  assert.equal(b.online, 1);
});

test('SQL: a flood from one IP stops being recorded after the limit', async () => {
  const before = (await leaderboard()).total;
  for (let i = 0; i < 95; i++) await recordVote({ w: 'neymar', l: 'kaka' }, '9.9.9.9', 'BR');
  const b = await leaderboard();
  assert.equal(b.total - before, 90);
  assert.equal(b.players.find(p => p.id === 'neymar').w, 90);
});

test('SQL: no raw IPs are stored, and the public roles cannot touch anything', async () => {
  const ips = await db.query(`select count(*)::int n from votes where ip_hash like '%.%'`);
  assert.equal(ips.rows[0].n, 0);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    await assert.rejects(db.query('select * from votes'));
    await assert.rejects(db.query(`select public.leaderboard()`));
    await assert.rejects(db.query(`select public.record_vote('a', 'b', '', '', 'x')`));
    await db.exec('reset role');
  }
});
