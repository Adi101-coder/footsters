// GET /api/recent: the latest 100 picks, newest first, for the full Live votes list.
import { recentVotes } from './_lib/votes.js';

export default async function handler(req, res) {
  try {
    const votes = await recentVotes();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=5');  // everyone looking at once shares one database read
    return res.status(200).json({ votes });
  } catch (e) {
    console.error(e);  // shows in the Vercel function logs
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'vote store unavailable' });
  }
}
