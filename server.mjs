// Minimal static file server for the built game (dist/). No dependencies.
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from './leaderboard-store.mjs';
import { createApi } from './leaderboard-api.mjs';

const root = resolve(fileURLToPath(new URL('./dist', import.meta.url)));
const port = Number(process.env.PORT) || 3000;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm',
};

// Without DATABASE_URL the leaderboard lives in memory (or LEADERBOARD_FILE) so local runs work.
let api;
try {
  const store = await openStore();
  console.log(`Leaderboard store: ${store.kind}`);
  api = createApi(store);
} catch (error) {
  // Never take the game down because the database is unreachable: the client falls back to local scores.
  console.error('Leaderboard unavailable:', error.message);
  api = async (req, res, path) => path.startsWith('/api/') && (res.writeHead(503, { 'Content-Type': 'application/json' }).end('{"error":"leaderboard offline"}'), true);
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (await api(req, res, path)) return;
  if (path === '/health') { res.writeHead(200).end('ok'); return; }
  let file = join(root, normalize(path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html'); statSync(file); }
  catch { res.writeHead(404).end('Not found'); return; }
  const hashed = path.startsWith('/assets/');
  // Send the precompressed copy written at build time when the browser takes it.
  const accepts = String(req.headers['accept-encoding'] || '').split(',')
    .map(part => part.split(';')[0].trim().toLowerCase());
  const size = statSync(file).size;
  let body = file, encoding = null;
  for (const [token, ext] of [['br', '.br'], ['gzip', '.gz']]) {
    if (!accepts.includes(token)) continue;
    try { statSync(file + ext); body = file + ext; encoding = token; break; } catch {}
  }
  const headers = {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    'Content-Length': statSync(body).size,
    'Vary': 'Accept-Encoding',
    // Uncompressed size, so the loading bar can count decoded bytes.
    'X-Decoded-Length': size,
    'Access-Control-Expose-Headers': 'X-Decoded-Length',
  };
  if (encoding) headers['Content-Encoding'] = encoding;
  res.writeHead(200, headers);
  createReadStream(body).pipe(res);
}).listen(port, () => console.log(`Serving ${root} on ${port}`));
