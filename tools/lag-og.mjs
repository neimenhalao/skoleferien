// Lager delingsbildet site/og.png (1200×630): vinterferiekartet 2027 og tittel. Kjør etter sammenstill.mjs.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { hovedUke } from '../src/lib/rute.js';

const D = JSON.parse(await readFile('data/skoleruter.json', 'utf8'));
const K = JSON.parse(await readFile('data/kart/kommuner.json', 'utf8'));
const F = { 7: '#2a78d6', 8: '#eb6834', 9: '#1baf7a' };
const tell = { 7: 0, 8: 0, 9: 0 };
let stier = '';
for (const k of D.kommuner) {
  const a = k.år['2026-27'];
  const r = a.rute ? D.ruter[a.rute] : null;
  const u = r && a.status !== 'ikke_funnet' ? hovedUke(r.ferier?.vinterferie) : null;
  if (u in tell) tell[u]++;
  const farge = F[u] || (u ? '#6f6a63' : '#d9dcdf');
  const op = a.status === 'kunngjort' || a.status === 'vedtatt' ? 1 : 0.45;
  stier += `<path d="${K.kommuner[k.nr]?.d || ''}" fill="${farge}" fill-opacity="${op}" stroke="#ffffff" stroke-width="0.8"/>`;
}
const h = 600, s = h / K.hoyde, w = K.bredde * s;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#f6f4ef"/>
<g transform="translate(${1170 - w},15) scale(${s})">${stier}</g>
<g font-family="Segoe UI, Arial, sans-serif" fill="#1b2329">
<text x="60" y="110" font-size="34" font-weight="700" fill="#16425b">skoleferien</text>
<text x="60" y="200" font-size="58" font-weight="800">Vinterferie 2027:</text>
<text x="60" y="270" font-size="58" font-weight="800">hvilken uke har</text>
<text x="60" y="340" font-size="58" font-weight="800">kommunen din?</text>
${[7, 8, 9].map((u, i) => `<rect x="60" y="${398 + i * 56}" width="32" height="32" rx="6" fill="${F[u]}"/><text x="108" y="${424 + i * 56}" font-size="30">Uke ${u}: ${tell[u]} kommuner</text>`).join('')}
<text x="60" y="590" font-size="22" fill="#4b565e">Skoleruta for alle kommuner, med kalender og sammenligning</text>
</g></svg>`;
await sharp(Buffer.from(svg)).png().toFile('site/og.png');
console.log('site/og.png', tell);
