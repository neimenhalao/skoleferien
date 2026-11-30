// Lager det forenklede kommunekartet (data/kart/kommuner.json) fra Kartverkets kommunegrenser.
// Kilde: Geonorge kommuneinfo-API (https://ws.geonorge.no/kommuneinfo/v1/kommuner/<nr>/omrade?utkoordsys=4326),
// © Kartverket, CC BY 4.0. Rådataene (ca. 37 MB) ligger ikke i repoet; hent dem med tools/hent-grenser.ps1.
// Bruk: node tools/lag-kart.mjs <mappe med <kommunenr>.json>
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import mapshaper from 'mapshaper';

const dir = process.argv[2];
if (!dir) { console.error('Oppgi mappa med rå kommunegrenser'); process.exit(1); }
const features = [];
for (const f of (await readdir(dir)).filter((f) => f.endsWith('.json'))) {
  const j = JSON.parse(await readFile(path.join(dir, f), 'utf8'));
  features.push({ type: 'Feature', properties: { nr: j.kommunenummer }, geometry: j.omrade });
}
const input = { 'inn.json': { type: 'FeatureCollection', features } };
// UTM sone 33 (EPSG:25833) er Kartverkets vanlige projeksjon for hele landet.
const ut = await mapshaper.applyCommands(
  '-i inn.json -proj +proj=utm +zone=33 +ellps=GRS80 +units=m +no_defs -simplify 0.35% keep-shapes planar -filter-islands min-area=4000000 -clean -o ut.json precision=1 format=geojson',
  input,
);
const gj = JSON.parse(ut['ut.json']);
let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const f of gj.features) for (const poly of polys(f.geometry)) for (const ring of poly) for (const [x, y] of ring) {
  if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y;
}
const W = 1000, skala = W / (maxX - minX), H = Math.round((maxY - minY) * skala);
const px = ([x, y]) => [Math.round((x - minX) * skala * 10) / 10, Math.round((maxY - y) * skala * 10) / 10];
const kommuner = {};
for (const f of gj.features) {
  let d = '', ax = 0, ay = 0, aa = 0;
  for (const poly of polys(f.geometry)) for (const ring of poly) {
    const pts = ring.map(px);
    d += 'M' + pts.map((p) => p.join(',')).join('L') + 'Z';
    // areal-vektet tyngdepunkt (for nabokommuner og merkelapper)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], c = x0 * y1 - x1 * y0;
      aa += c; ax += (x0 + x1) * c; ay += (y0 + y1) * c;
    }
  }
  kommuner[f.properties.nr] = { d, c: aa ? [Math.round(ax / (3 * aa)), Math.round(ay / (3 * aa))] : null };
}
await mkdir('data/kart', { recursive: true });
await writeFile('data/kart/kommuner.json', JSON.stringify({ kilde: 'Kartverket (Geonorge), CC BY 4.0', bredde: W, hoyde: H, kommuner }));
console.log('Kart:', Object.keys(kommuner).length, 'kommuner,', W, '×', H, ',', Math.round(JSON.stringify(kommuner).length / 1024), 'kB');

function polys(g) { return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; }
