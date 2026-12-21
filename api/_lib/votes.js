// Recording picks and building the leaderboard. Used by api/vote.js and api/leaderboard.js on Vercel,
// and by the dev server in vite.config.js.
//   v:<a>|<b>   hash   head-to-head: how often each of the pair was picked over the other
//   lb:w lb:l   zsets  times each player was picked / passed over
//   lb:c        zset   picks per country (from Vercel's IP country header)
//   feed        list   the last 50 picks, newest first: {w, l, c, t, u}
//   day:<date>  count  picks today (UTC); total: all picks
//   online      zset   visitor id -> last time their game page checked in (for the "online" count)
import { readFileSync } from 'node:fs';
import { redis } from './store.js';

const read = f => JSON.parse(readFileSync(new URL('../../public/' + f, import.meta.url), 'utf8'));
const IDS = new Set([...read('players.json'), ...read('teams.json')].map(p => p.id)); // players and peak teams
const PER_MINUTE = 90; // picks one visitor can record in a minute
const day = () => new Date().toISOString().slice(0, 10);

// Returns [status, body].
export async function recordVote(body, ip, country) {
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const w = body && body.w, l = body && body.l;
  const u = body && typeof body.u === 'string' && /^[a-z0-9]{6,16}$/.test(body.u) ? body.u : '';
  if (typeof w !== 'string' || typeof l !== 'string' || w === l || !IDS.has(w) || !IDS.has(l)) return [400, { error: 'unknown players' }];
  const c = /^[A-Z]{2}$/.test(country || '') ? country : '';
  const rk = 'rl:' + (ip || 'unknown');
  const [count] = await redis([['INCR', rk], ['EXPIRE', rk, '60', 'NX']]);
  const key = 'v:' + (w < l ? w + '|' + l : l + '|' + w);
  if (count > PER_MINUTE) {  // too many: show the split, record nothing
    const [a, b] = await redis([['HGET', key, w], ['HGET', key, l]]);
    return [200, { w: Number(a) || 0, l: Number(b) || 0 }];
  }
  const dk = 'day:' + day();
  const cmds = [
    ['HINCRBY', key, w, '1'], ['HGET', key, l],
    ['ZINCRBY', 'lb:w', '1', w], ['ZINCRBY', 'lb:l', '1', l],
    ['LPUSH', 'feed', JSON.stringify({ w, l, c, t: Date.now(), u })], ['LTRIM', 'feed', '0', '49'],
    ['INCR', dk], ['EXPIRE', dk, String(3 * 86400)], ['INCR', 'total'],
  ];
  if (c) cmds.push(['ZINCRBY', 'lb:c', '1', c]);
  const r = await redis(cmds);
  return [200, { w: Number(r[0]) || 0, l: Number(r[1]) || 0 }];
}

const pairs = flat => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i], Number(flat[i + 1])]); return out; };

const ONLINE_MS = 60000; // seen in the last minute counts as online

// u: the visitor's anonymous id, if their page is checking in.
export async function leaderboard(u) {
  const now = Date.now(), seen = [];
  if (typeof u === 'string' && /^[a-z0-9]{6,16}$/.test(u)) seen.push(['ZADD', 'online', String(now), u]);
  const r = await redis([
    ['ZREVRANGE', 'lb:w', '0', '-1', 'WITHSCORES'], ['ZRANGE', 'lb:l', '0', '-1', 'WITHSCORES'],
    ['ZREVRANGE', 'lb:c', '0', '49', 'WITHSCORES'], ['LRANGE', 'feed', '0', '19'],
    ['GET', 'day:' + day()], ['GET', 'total'],
    ...seen, ['ZREMRANGEBYSCORE', 'online', '0', String(now - ONLINE_MS)], ['ZCOUNT', 'online', String(now - ONLINE_MS), '+inf'],
  ]);
  const [w, l, c, feed, today, total] = r, online = r[r.length - 1];
  const lost = Object.fromEntries(pairs(l || []));
  const ids = new Set([...pairs(w || []).map(x => x[0]), ...Object.keys(lost)]);
  const won = Object.fromEntries(pairs(w || []));
  const board = [...ids].filter(id => IDS.has(id)).map(id => ({ id, w: won[id] || 0, l: lost[id] || 0 }))
    .sort((a, b) => b.w - a.w || a.l - b.l);
  return {
    players: board,
    countries: pairs(c || []).map(([code, n]) => ({ code, n })),
    feed: (feed || []).map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(f => f && IDS.has(f.w) && IDS.has(f.l)),
    today: Number(today) || 0,
    total: Number(total) || 0,
    online: Number(online) || 0,
  };
}
