// POST /api/vote {w: winnerId, l: loserId, u: anonymous visitor id, n: display name (optional)}
// Records one pick and returns how often each of the two has been picked over the other: {w, l}.
import { recordVote } from './_lib/votes.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const [status, body] = await recordVote(req.body, ip, req.headers['x-vercel-ip-country']);
    return res.status(status).json(body);
  } catch (e) {
    console.error(e);  // shows in the Vercel function logs
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
