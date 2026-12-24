// GET /api/leaderboard: players by rating, picks per country, the latest picks, today's count and how many
// people are online. Vercel's CDN shares one answer between everyone for a few seconds.
// GET /api/leaderboard?u=<visitor id>: the same, and marks this visitor as online. Pages ask this way every
// couple of minutes (src/lib/board.js); it isn't shared by the CDN.
import { sharedBoard } from './_lib/votes.js';

export default async function handler(req, res) {
  try {
    const u = req.query?.u, board = await sharedBoard(u);
    res.setHeader('Cache-Control', u ? 'no-store' : 'public, max-age=0, s-maxage=10, stale-while-revalidate=60');
    return res.status(200).json(board);
  } catch (e) {
    console.error(e);  // shows in the Vercel function logs
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
