// GET /api/leaderboard?u=<visitor id>: most-picked players, picks per country, the latest picks, today's
// count and how many people are online (u marks this visitor as online).
import { leaderboard } from './_lib/votes.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    return res.status(200).json(await leaderboard(req.query?.u));
  } catch (e) {
    console.error(e);  // shows in the Vercel function logs
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
