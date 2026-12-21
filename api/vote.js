// POST /api/vote {w: winnerId, l: loserId}
// Records one pick and returns how often each of the two has been picked over the other: {w, l}.
// Storage is a Redis database over Upstash's REST API. On Vercel, connect an "Upstash for Redis"
// store to the project (Storage tab) and it sets KV_REST_API_URL and KV_REST_API_TOKEN for you.
// Without it the endpoint answers 503 and the game simply doesn't show the crowd line.
import { readFileSync } from 'node:fs';

const players = JSON.parse(readFileSync(new URL('../public/players.json', import.meta.url), 'utf8'));
const IDS = new Set(players.map(p => p.id));
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PER_MINUTE = 90; // picks one visitor can record in a minute

async function redis(commands) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map(x => x.result);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'votes are not set up' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const w = body && body.w, l = body && body.l;
  if (typeof w !== 'string' || typeof l !== 'string' || w === l || !IDS.has(w) || !IDS.has(l)) {
    return res.status(400).json({ error: 'unknown players' });
  }
  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const rk = 'rl:' + ip;
    const [count] = await redis([['INCR', rk], ['EXPIRE', rk, '60', 'NX']]);
    const key = 'v:' + (w < l ? w + '|' + l : l + '|' + w);
    let counts;
    if (count > PER_MINUTE) counts = await redis([['HGET', key, w], ['HGET', key, l]]);
    else counts = (await redis([['HINCRBY', key, w, '1'], ['HGET', key, l]]));
    return res.status(200).json({ w: Number(counts[0]) || 0, l: Number(counts[1]) || 0 });
  } catch {
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
