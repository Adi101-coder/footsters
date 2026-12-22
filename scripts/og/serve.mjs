// Serves og.html and saves what it draws as public/og.png. Local use only: listens on 127.0.0.1.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('.', import.meta.url), out = new URL('../../public/og.png', import.meta.url);
createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/save') {
    const parts = []; for await (const p of req) parts.push(p);
    writeFileSync(out, Buffer.concat(parts));
    console.log('saved public/og.png'); res.end('ok'); return;
  }
  res.setHeader('Content-Type', 'text/html'); res.end(readFileSync(new URL('og.html', here)));
}).listen(5199, '127.0.0.1', () => console.log('open http://127.0.0.1:5199/'));
