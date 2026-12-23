import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { recordVote, recordChampion, leaderboard, recentVotes } from './api/_lib/votes.js';

// In development, answer /api/vote, /api/champion, /api/leaderboard and /api/recent here (with the in-memory vote store), so the
// leaderboard works without Vercel. On Vercel the files in api/ handle them instead.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const path = req.url.split('?')[0];
      if (!['/api/vote', '/api/champion', '/api/leaderboard', '/api/recent'].includes(path)) return next();
      const send = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
      try {
        if (path === '/api/leaderboard') return send(200, await leaderboard(new URL(req.url, 'http://x').searchParams.get('u')));
        if (path === '/api/recent') return send(200, { votes: await recentVotes() });
        if (req.method !== 'POST') return send(405, { error: 'POST only' });
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const [status, body] = path === '/api/champion' ? await recordChampion(raw, req.socket.remoteAddress)
          : await recordVote(raw, req.socket.remoteAddress, process.env.DEV_COUNTRY || 'IN');
        send(status, body);
      } catch (e) {
        send(502, { error: String(e.message || e) });
      }
    });
  },
};

export default defineConfig({
  plugins: [react(), devApi],
  server: { port: 5190 },
});
