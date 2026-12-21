// GET /api/leaderboard: most-picked players, picks per country, the latest picks and today's count.
import { leaderboard } from './_lib/votes.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=30');
  try {
    return res.status(200).json(await leaderboard());
  } catch {
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
