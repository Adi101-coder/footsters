// Recording picks and building the leaderboard, for api/vote.js and api/leaderboard.js on Vercel and
// the dev server in vite.config.js. Checks the input here, then calls the database (db.js).
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { call } from './db.js';
import { cleanName, rudeName } from '../../src/lib/name.js';

const read = f => JSON.parse(readFileSync(new URL('../../public/' + f, import.meta.url), 'utf8'));
const IDS = new Set([...read('players.json'), ...read('teams.json')].map(p => p.id)); // players and peak teams
const PER_MINUTE = 240; // picks one IP can record in a minute: above a fast human (90 cut off real runs), below a script
const CHAMPS_PER_MINUTE = 6; // finished runs one IP can record in a minute
const VISITOR = /^[a-z0-9]{6,16}$/;

// IPs are never stored: only a salted hash, enough to rate-limit. Set IP_SALT in production.
const ipHash = ip => createHash('sha256').update((process.env.IP_SALT || 'footsters').trim() + '|' + (ip || 'unknown')).digest('base64url').slice(0, 22);

// Before the names migration has been run the database doesn't know p_name: keep the vote, drop the name.
async function voteWithName(args, name) {
  try { return await call('record_vote', { ...args, p_name: name }); }
  catch (e) { if (!/PGRST202/.test(e.message)) throw e; }
  return call('record_vote', args);
}

// Returns [status, body].
export async function recordVote(body, ip, country) {
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const w = body && body.w, l = body && body.l;
  if (typeof w !== 'string' || typeof l !== 'string' || w === l || !IDS.has(w) || !IDS.has(l)) return [400, { error: 'unknown players' }];
  const u = typeof body.u === 'string' && VISITOR.test(body.u) ? body.u : '';
  const c = /^[A-Z]{2}$/.test(country || '') ? country : '';
  const name = cleanName(body.n);
  const args = { p_w: w, p_l: l, p_country: c, p_visitor: u, p_ip_hash: ipHash(ip), p_limit: PER_MINUTE };
  const r = name && !rudeName(name) ? await voteWithName(args, name) : await call('record_vote', args);
  return [200, { w: Number(r.w) || 0, l: Number(r.l) || 0 }];
}

// A finished run: body {id: champion}. Returns [status, {c: titles so far}].
export async function recordChampion(body, ip) {
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const id = body && body.id;
  if (typeof id !== 'string' || !IDS.has(id)) return [400, { error: 'unknown champion' }];
  const r = await call('record_champion', { p_id: id, p_ip_hash: ipHash(ip), p_limit: CHAMPS_PER_MINUTE });
  return [200, { c: Number(r.c) || 0 }];
}

// Players come ranked by rating (r, Elo from 1500), with wins, losses and titles (c).
// u: the visitor's anonymous id, if their page is checking in. Players and teams no longer in the game
// (e.g. archived) are left out.
const feed = rows => (rows || []).filter(f => IDS.has(f.w) && IDS.has(f.l)).map(f => ({ ...f, t: Number(f.t) }));

// The latest 100 picks; only the 20 the leaderboard sends until the recent_votes migration has been run.
export async function recentVotes() {
  try { return feed(await call('recent_votes', { p_limit: 100 })); }
  catch (e) {
    if (!/PGRST202/.test(e.message)) throw e;
    return feed((await call('leaderboard', { p_visitor: null })).feed);
  }
}

export async function leaderboard(u) {
  const r = await call('leaderboard', { p_visitor: typeof u === 'string' && VISITOR.test(u) ? u : null });
  return {
    players: (r.players || []).filter(p => IDS.has(p.id))
      .map(p => ({ id: p.id, w: Number(p.w), l: Number(p.l), r: Math.round(Number(p.r ?? 1500) * 10) / 10, c: Number(p.c) || 0 })),
    countries: (r.countries || []).map(c => ({ code: c.code, n: Number(c.n) })),
    countryCount: Number(r.countryCount ?? (r.countries || []).length), // all of them; the list is the top 50 (no count before its migration)
    feed: feed(r.feed),
    today: Number(r.today) || 0,
    total: Number(r.total) || 0,
    online: Number(r.online) || 0,
  };
}

// One copy of the leaderboard for everyone this server instance is answering, so a crowd doesn't each send
// the database the same heavy question. u is passed on (which marks that visitor as online) once every
// SEEN_MS. If the database fails, the last good copy is served, and it's left alone for FRESH_MS.
const FRESH_MS = 5000, SEEN_MS = 100000;
let last = null, tried = -Infinity, asking = null;
const seen = new Map();
export const forgetBoard = () => { last = null; tried = -Infinity; asking = null; seen.clear(); }; // for tests

export async function sharedBoard(u, now = Date.now()) {
  const mark = typeof u === 'string' && VISITOR.test(u) && !(now - seen.get(u) < SEEN_MS) ? u : null;
  const resting = now - tried < FRESH_MS;
  if (last && resting && (!mark || last.failed)) return last.board;
  if (asking && !mark) return asking;
  if (mark) {
    if (seen.size > 5000) for (const [k, t] of seen) if (now - t >= SEEN_MS) seen.delete(k);
    seen.set(mark, now);
  }
  tried = now;
  const ask = leaderboard(mark).then(
    board => { last = { board, failed: false }; return board; },
    e => { if (mark) seen.delete(mark); if (!last) throw e; console.error(e); last = { ...last, failed: true }; return last.board; },
  ).finally(() => { if (asking === ask) asking = null; });
  asking = ask;
  return ask;
}
