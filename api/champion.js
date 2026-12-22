// POST /api/champion {id: championId}
// Records a finished run: its champion gets one more title. Returns {c: titles so far}.
import { recordChampion } from './_lib/votes.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const [status, body] = await recordChampion(req.body, ip);
    return res.status(status).json(body);
  } catch (e) {
    console.error(e);  // shows in the Vercel function logs
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
