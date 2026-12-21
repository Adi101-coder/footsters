// Where votes live. On Vercel: a Redis database over Upstash's REST API (connect an "Upstash for Redis"
// store in the project's Storage tab; it sets KV_REST_API_URL and KV_REST_API_TOKEN). Anywhere else
// (local `npm run dev`): an in-memory stand-in that understands the few commands used here, so the
// leaderboard works while developing. It forgets everything when the server restarts.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function upstash(commands) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map(x => x.result);
}

const mem = new Map();
const zset = k => { if (!mem.has(k)) mem.set(k, new Map()); return mem.get(k); };
const list = k => { if (!mem.has(k)) mem.set(k, []); return mem.get(k); };
const hash = zset;
function zrange(k, start, stop, rev) {
  const all = [...zset(k)].sort((a, b) => (rev ? b[1] - a[1] : a[1] - b[1]) || (a[0] < b[0] ? -1 : 1));
  const end = stop < 0 ? all.length + stop + 1 : stop + 1;
  return all.slice(start, end).flatMap(([m, s]) => [m, String(s)]);
}
function memory(commands) {
  return commands.map(([cmd, k, ...a]) => {
    switch (cmd.toUpperCase()) {
      case 'INCR': { const v = (Number(mem.get(k)) || 0) + 1; mem.set(k, v); return v; }
      case 'GET': return mem.has(k) ? String(mem.get(k)) : null;
      case 'EXPIRE': return 1;
      case 'HINCRBY': { const h = hash(k), v = (Number(h.get(a[0])) || 0) + Number(a[1]); h.set(a[0], v); return v; }
      case 'HGET': { const v = hash(k).get(a[0]); return v == null ? null : String(v); }
      case 'ZINCRBY': { const z = zset(k), v = (z.get(a[1]) || 0) + Number(a[0]); z.set(a[1], v); return String(v); }
      case 'ZREVRANGE': return zrange(k, Number(a[0]), Number(a[1]), true);
      case 'ZRANGE': return zrange(k, Number(a[0]), Number(a[1]), false);
      case 'ZADD': { zset(k).set(a[1], Number(a[0])); return 1; }
      case 'ZREMRANGEBYSCORE': { const z = zset(k); let n = 0; for (const [m, v] of z) if (v >= Number(a[0]) && v <= Number(a[1])) { z.delete(m); n++; } return n; }
      case 'ZCOUNT': { let n = 0; for (const v of zset(k).values()) if (v >= Number(a[0]) && (a[1] === '+inf' || v <= Number(a[1]))) n++; return n; }
      case 'LPUSH': { const l = list(k); l.unshift(...a.reverse()); return l.length; }
      case 'LTRIM': { mem.set(k, list(k).slice(Number(a[0]), Number(a[1]) + 1)); return 'OK'; }
      case 'LRANGE': return list(k).slice(Number(a[0]), Number(a[1]) + 1);
      default: throw new Error('memory store: unsupported ' + cmd);
    }
  });
}

export const usingMemory = !(URL_ && TOKEN);
export const redis = commands => (usingMemory ? Promise.resolve(memory(commands)) : upstash(commands));
