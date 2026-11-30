// Serves dist/ under /sudoku/ (like a reverse proxy would), for the sub-path e2e test.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const PREFIX = '/sudoku/';
const ROOT = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PORT = Number(process.argv[2] ?? 4174);
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (path === PREFIX.slice(0, -1)) {
    res.writeHead(301, { Location: PREFIX }).end();
    return;
  }
  if (!path.startsWith(PREFIX)) {
    res.writeHead(404).end();
    return;
  }
  const relative = normalize(path.slice(PREFIX.length) || 'index.html');
  if (relative.startsWith('..')) {
    res.writeHead(400).end();
    return;
  }
  let file = join(ROOT, relative);
  try {
    if (!statSync(file).isFile()) throw new Error('not a file');
  } catch {
    file = join(ROOT, 'index.html'); // like nginx's try_files fallback
  }
  // 404 until the build exists, so Playwright keeps waiting for it.
  createReadStream(file)
    .on('error', () => res.writeHead(404).end())
    .on('open', () =>
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }),
    )
    .pipe(res);
}).listen(PORT);
