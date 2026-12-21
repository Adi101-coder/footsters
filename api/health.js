// GET /api/health: is the vote store connected? Says what to fix if not. Shows no secrets.
import { health } from './_lib/db.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const h = await health();
  return res.status(h.ok ? 200 : 503).json(h);
}
