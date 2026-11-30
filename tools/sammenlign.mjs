// Sammenligner uttrekket (data/uttrekk) med den uavhengige kontrollesingen (data/kontroll).
// Skriver data/avvik.json med alle avvik. Datoene sammenlignes i normalisert form: hvilke hverdager
// elevene har fri, slik at «planleggingsdag 4.1 lagt i juleferien» og «4.1 som egen fridag» regnes som likt.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { elevfrie, skoledager, hovedUke, FERIER } from '../src/lib/rute.js';

const grupper = (await readdir('data/uttrekk')).filter((f) => f.endsWith('.json'));
const avvik = [];
const stat = { ruter: 0, ruterLike: 0, kommuneår: 0, kommuneårLike: 0, felt: {} };
const ÅR = ['2026-27', '2027-28'];
const sett = (l) => new Set((l || []).map((x) => x.dato).filter(Boolean));
const diff = (a, b) => [[...a].filter((x) => !b.has(x)).sort(), [...b].filter((x) => !a.has(x)).sort()];

for (const f of grupper) {
  const U = JSON.parse(await readFile(`data/uttrekk/${f}`, 'utf8'));
  const K = JSON.parse(await readFile(`data/kontroll/${f}`, 'utf8'));
  const g = f.replace('.json', '');
  const kr = new Map(K.ruter.map((r) => [r.id, r]));
  const legg = (o) => { avvik.push({ gruppe: g, ...o }); stat.felt[o.felt] = (stat.felt[o.felt] || 0) + 1; };

  for (const u of U.ruter) {
    stat.ruter++;
    const k = kr.get(u.id);
    if (!k) { legg({ rute: u.id, felt: 'mangler i kontroll' }); continue; }
    const før = avvik.length;
    for (const felt of ['skolestart', 'siste_skoledag']) if ((u[felt] || null) !== (k[felt] || null)) legg({ rute: u.id, felt, uttrekk: u[felt] ?? null, kontroll: k[felt] ?? null });
    const [kunU, kunK] = diff(elevfrie(u), elevfrie(k));
    if (kunU.length || kunK.length) legg({ rute: u.id, felt: 'elevfrie dager', kun_uttrekk: kunU, kun_kontroll: kunK });
    for (const fe of ['vinterferie', 'høstferie']) {
      const a = hovedUke(u.ferier?.[fe]), b = hovedUke(k.ferier?.[fe]);
      if (a !== b) legg({ rute: u.id, felt: `${fe} uke`, uttrekk: a, kontroll: b });
    }
    for (const fe of FERIER) if (!!u.ferier?.[fe]?.fra !== !!k.ferier?.[fe]?.fra) legg({ rute: u.id, felt: `${fe} mangler hos én`, uttrekk: u.ferier?.[fe] ?? null, kontroll: k.ferier?.[fe] ?? null });
    if (u.status !== k.status) legg({ rute: u.id, felt: 'status', uttrekk: u.status, kontroll: k.status });
    for (const pf of ['planleggingsdager_sfo', 'planleggingsdager_barnehage']) {
      const [a, b] = diff(sett(u[pf]), sett(k[pf]));
      if (a.length || b.length) legg({ rute: u.id, felt: pf, kun_uttrekk: a, kun_kontroll: b });
    }
    const su = skoledager(u), sk = skoledager(k);
    if (su !== sk) legg({ rute: u.id, felt: 'beregnede skoledager', uttrekk: su, kontroll: sk });
    if (avvik.length === før) stat.ruterLike++;
  }
  for (const k of K.ruter) if (!U.ruter.some((u) => u.id === k.id)) legg({ rute: k.id, felt: 'ny rute i kontroll', kontroll: { status: k.status, skolestart: k.skolestart } });

  const kk = new Map(K.kommuner.map((x) => [x.kommunenummer, x]));
  for (const u of U.kommuner) {
    const k = kk.get(u.kommunenummer);
    for (const år of ÅR) {
      stat.kommuneår++;
      const a = u[år] || {}, b = k?.[år] || {};
      const før = avvik.length;
      if ((a.rute || null) !== (b.rute || null)) legg({ kommune: u.kommunenummer, navn: u.navn, år, felt: 'kommune rute', uttrekk: a.rute || null, kontroll: b.rute || null });
      if ((a.status || null) !== (b.status || null)) legg({ kommune: u.kommunenummer, navn: u.navn, år, felt: 'kommune status', uttrekk: a.status || null, kontroll: b.status || null });
      if (avvik.length === før) stat.kommuneårLike++;
    }
  }
}
await writeFile('data/avvik.json', JSON.stringify({ dato: new Date().toISOString().slice(0, 10), stat, avvik }, null, 1));
console.log(JSON.stringify(stat, null, 1));
console.log('Avvik totalt:', avvik.length);
