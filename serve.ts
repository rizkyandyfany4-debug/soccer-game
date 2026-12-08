// Neon Street Soccer 3v3 — a tiny static server for game/ on port 8080.
// Run `node serve.ts`, then open http://localhost:8080 in desktop Chrome.
// Node 22, standard library only; serves nothing but the files under game/.

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = fileURLToPath(new URL('game/', import.meta.url));
const port = Number.parseInt(process.env.PORT || '8080', 10) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    // Never serve a path that climbs out of game/.
    const file = join(gameDir, path);
    if (!file.startsWith(gameDir)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    const stat = statSync(file);
    if (!stat.isFile()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const ext = path.slice(path.lastIndexOf('.')).toLowerCase();
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  } catch (err) {
    res.writeHead(404);
    res.end('not found');
  }
});

server.listen(port, () => {
  console.log(`Neon Street Soccer 3v3 at http://localhost:${port}`);
});
