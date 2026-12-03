// Tiny localhost helper for the FCL UI golden-master (no dependencies).
//   node scripts/fcl-harness/ui-receiver.mjs      (port 5299; started from .claude/launch.json "fcl-harness")
// GET  /harness.js              -> the in-page recorder (ui-harness.inject.mjs)
// GET  /snap/<phase>/<name>     -> snapshots/<phase>/<name>.json   (replay data for the page)
// POST /save/<phase>/<name>     -> writes snapshots/<phase>/<name>.json
// Only localhost may call it; phase is "before" or "after"; name is [a-z0-9-]+.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { HARNESS_DIR, SNAP_DIR } from './lib.mjs';

const PORT = Number(process.env.FCL_HARNESS_PORT || 5299);
const ORIGIN_OK = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

createServer((req, res) => {
  const origin = req.headers.origin || '';
  if (ORIGIN_OK.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const url = new URL(req.url, 'http://localhost');
  const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type }); res.end(body); };

  if (req.method === 'GET' && url.pathname === '/harness.js') {
    send(200, readFileSync(join(HARNESS_DIR, 'ui-harness.inject.mjs'), 'utf8'), 'text/javascript');
    return;
  }
  const m = url.pathname.match(/^\/(snap|save)\/(before|after)\/([a-z0-9-]+)$/);
  if (!m) { send(404, '{"error":"not found"}'); return; }
  const file = join(SNAP_DIR, m[2], `${m[3]}.json`);
  if (req.method === 'GET' && m[1] === 'snap') {
    if (!existsSync(file)) { send(404, '{"error":"no snapshot"}'); return; }
    send(200, readFileSync(file, 'utf8'));
    return;
  }
  if (req.method === 'POST' && m[1] === 'save') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        mkdirSync(join(SNAP_DIR, m[2]), { recursive: true });
        // { $files: { name: data } } = several files in one request (written together, before Vite reloads the page)
        const files = data && data.$files ? data.$files : { [m[3]]: data };
        const written = [];
        for (const [name, content] of Object.entries(files)) {
          if (!/^[a-z0-9-]+$/.test(name)) continue;
          const f = join(SNAP_DIR, m[2], `${name}.json`);
          writeFileSync(f, JSON.stringify(content, null, 2) + '\n', 'utf8');
          written.push(f);
          console.log(`saved ${m[2]}/${name}.json`);
        }
        send(200, JSON.stringify({ ok: true, files: written }));
      } catch (e) { send(400, JSON.stringify({ error: String(e.message) })); }
    });
    return;
  }
  send(405, '{"error":"method"}');
}).listen(PORT, '127.0.0.1', () => console.log(`fcl-harness receiver on http://localhost:${PORT}`));
