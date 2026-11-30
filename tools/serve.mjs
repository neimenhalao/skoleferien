// Enkel lokal server for dist/ på http://localhost:4370/skoleferien/ (samme sti som GitHub Pages).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const BP = process.env.SITE_DOMAIN ? '' : '/skoleferien';
const TYPER = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ics': 'text/calendar; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain' };
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (BP && p.startsWith(BP)) p = p.slice(BP.length) || '/';
  let f = path.join(DIST, p);
  try { if ((await stat(f)).isDirectory()) f = path.join(f, 'index.html'); } catch { f = path.join(DIST, '404.html'); res.statusCode = 404; }
  try { res.setHeader('Content-Type', TYPER[path.extname(f)] || 'application/octet-stream'); res.end(await readFile(f)); } catch { res.statusCode = 404; res.end('404'); }
}).listen(4370, () => console.log(`http://localhost:4370${BP}/`));
