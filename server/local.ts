import { createServer, type IncomingMessage } from 'node:http';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './rules.mjs';
import { handleTable } from './table.mjs';
import { openTableDatabase } from './sqlite.mjs';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const page = readFileSync(join(root, 'index.html'), 'utf8');
// Both the layout and the payout code use the same definitions. No saved game
// data is included in the HTML. Dynamic text stays inside the JSON script.
const layout = JSON.stringify(config).replaceAll('<', '\\u003c');
const html = Buffer.from(page.replace('__LAYOUT__', () => layout));
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8'
};

// Only files bundled in public/ can be served. A URL never becomes a filesystem path.
const assets = new Map<string, string>();
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !mime[extname(entry.name)]) continue;
  const path = join(entry.parentPath, entry.name);
  assets.set('/' + relative(root, path).split(sep).join('/'), path);
}

const policy = [
  "default-src 'self'", "connect-src 'self'", "img-src 'self' data:",
  "base-uri 'none'", "object-src 'none'", "form-action 'none'", "frame-ancestors 'none'"
].join('; ');

async function table(req: IncomingMessage, url: URL, db: ReturnType<typeof openTableDatabase>) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const { origin } = req.headers;
  if (origin && origin !== url.origin) return new Response(null, { status: 403 });
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 6000) return Response.json({ error: 'body' }, { status: 413 });
    chunks.push(chunk);
  }
  // Local sessions are always guests, regardless of client-supplied identity headers.
  const headers = new Headers();
  for (const key of ['content-type', 'cookie', 'sec-fetch-site']) {
    const value = req.headers[key];
    if (typeof value === 'string') headers.set(key, value);
  }
  const request = new Request(url, { method: 'POST', headers, body: Buffer.concat(chunks) });
  return handleTable(request, db);
}

export function createLocalServer(filename = ':memory:') {
  const db = openTableDatabase(filename);
  const server = createServer(async (req, res) => {
    try {
      const port = req.socket.localPort;
      const host = req.headers.host;
      if (host !== '127.0.0.1:' + port && host !== 'localhost:' + port) {
        return res.writeHead(403).end();
      }
      if (!req.url?.startsWith('/')) return res.writeHead(400).end();
      const url = new URL('http://' + host + req.url);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('Cache-Control', 'no-store');
      if (url.pathname === '/api/roulette') {
        const response = await table(req, url, db);
        const bytes = Buffer.from(await response.arrayBuffer());
        return res.writeHead(response.status, Object.fromEntries(response.headers)).end(bytes);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      }
      const key = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = assets.get(key);
      if (!file) return res.writeHead(404).end();
      const body = key === '/index.html' ? html : await readFile(file);
      res.setHeader('Content-Security-Policy', policy);
      res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Content-Length': body.length });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(500).end();
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = fileURLToPath(new URL('../.data/', import.meta.url));
  mkdirSync(data, { recursive: true });
  const port = Number(process.env.PORT || 3001);
  const server = createLocalServer(join(data, 'roulette.sqlite'));
  server.listen(port, '127.0.0.1', () => {
    console.log('Casino Lite Roulette is running at http://127.0.0.1:' + port);
  });
}
