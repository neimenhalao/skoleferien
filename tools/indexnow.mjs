// Melder sider til IndexNow (Bing, Yandex, Seznam m.fl.). Gjør ingenting på forhåndsvisningen (github.io / NOINDEX=1).
//   node tools/indexnow.mjs diff  → i bygget, FØR publisering: sammenligner ny sitemap med den publiserte og skriver
//                                   dist/indexnow-endret.json (nye eller endrede adresser). Sender ingenting.
//   node tools/indexnow.mjs send  → ETTER publisering: henter /indexnow-endret.json fra nettstedet og sender den.
//   node tools/indexnow.mjs alle  → sender alle adressene i sitemapen (f.eks. første gang etter lansering).
import { readFile, readdir, writeFile } from 'node:fs/promises';

const modus = process.argv[2] || 'send';
const host = process.env.SITE_DOMAIN;
if (!host || process.env.NOINDEX === '1' || host.endsWith('github.io')) { console.log('Hopper over IndexNow (forhåndsvisning)'); process.exit(0); }
const parse = (xml) => new Map([...xml.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));

if (modus === 'diff') {
  const nye = parse(await readFile('dist/sitemap.xml', 'utf8'));
  let gamle = new Map();
  try { const r = await fetch(`https://${host}/sitemap.xml`); if (r.ok) gamle = parse(await r.text()); } catch {}
  const endret = [...nye.keys()].filter((u) => gamle.get(u) !== nye.get(u));
  await writeFile('dist/indexnow-endret.json', JSON.stringify(endret));
  console.log(`${endret.length} nye eller endrede adresser (av ${nye.size})`);
  process.exit(0);
}
const key = (await readdir('site')).find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, 32);
let urls = [];
if (modus === 'alle') urls = [...parse(await readFile('dist/sitemap.xml', 'utf8')).keys()];
else { const r = await fetch(`https://${host}/indexnow-endret.json`); urls = r.ok ? await r.json() : []; }
if (!key || !urls.length) { console.log('Ingenting å melde'); process.exit(0); }
for (let i = 0; i < urls.length; i += 10000) {
  const del = urls.slice(i, i + 10000);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList: del }),
  });
  console.log(`IndexNow: ${res.status} for ${del.length} adresser`);
}
