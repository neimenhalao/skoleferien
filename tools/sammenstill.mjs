// Slår sammen de to uavhengige lesingene (data/uttrekk + data/kontroll) og tredje lesing
// (data/avgjorelser.json) til den publiserte datafila data/skoleruter.json.
// Regler (se også DRIFT.md, «Datakvalitet»):
//  - Datoer: like i begge lesinger → brukes. Ulike → avgjørelse fra tredje lesing eller COO-regel under, ellers merkes ruta usikker.
//  - Status: den mest forsiktige av de to lesingene (kunngjort > vedtatt > uklart > forslag > ikke_funnet),
//    men «kunngjort» beholdes når den ene lesingen har en Lovdata-kilde. Tredje lesing overstyrer.
//  - Planleggingsdager for SFO/barnehage: bare dager begge lesingene fant.
//  - Kommune → rute: lik i begge, eller ulike id-er med identiske datoer (da brukes uttrekkets id, ofte den regionale).
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { elevfrie, skoledager, STATUSRANG } from '../src/lib/rute.js';

const ÅR = ['2026-27', '2027-28'];
const KONTROLLERT = '2026-11-30';
const AVG = JSON.parse(await readFile('data/avgjorelser.json', 'utf8')).saker;
const geo = JSON.parse(await readFile('data/kilder/kommuner-geonorge.json', 'utf8'));
const fylkerGeo = JSON.parse(await readFile('data/kilder/fylker-geonorge.json', 'utf8'));
const fylkenavn = Object.fromEntries(fylkerGeo.map((f) => [f.fylkesnummer, f.fylkesnavn]));

// COO-avgjørelser for avvik som ikke gikk til tredje lesing (begrunnet i DRIFT.md)
const COO = {
  'bergen-2026-27': { bruk: 'uttrekk', merknad: 'Bergen kaller ruta veiledende. Hver skole legger fem planleggingsdager selv, så de er ikke regnet som fridager her.' },
  'bergen-2027-28': { bruk: 'uttrekk', merknad: 'Bergen kaller ruta veiledende. Hver skole legger fem planleggingsdager selv, så de er ikke regnet som fridager her.' },
  'karasjok-2026-27': { bruk: 'uttrekk', usikker: 'Ruta er en fargekalender uten tekst. De to lesingene er uenige om 25.–26. februar og 29.–30. april. Sjekk med skolen.' },
  'kautokeino-2026-27': { bruk: 'uttrekk', usikker: 'Ruta er en fargekalender uten tekst. De to lesingene er uenige om enkelte fridager i november, februar og mai. Sjekk med skolen.' },
  'grimstad-2027-28-forslag': { bruk: 'kontroll', merknad: 'Forslaget sier «Juleferie fra 21. desember». Det kan bety at 21.12 er første fridag.' },
  'hurdal-2026-27': { bruk: 'kontroll', usikker: 'Hurdal publiserer bare en interaktiv kalender. Skolestart og siste skoledag står ikke der.' },
  'beiarn-2026-27': { bruk: 'kontroll', merknad: 'Teksten sier siste skoledag 18. juni, men antall skoledager i juni gir 17. juni.' },
  'hamaroy-2026-27': { bruk: 'uttrekk', merknad: 'Skolestart er ulik per skole: 13.8 ved Oppeid, 17.8 ved Drag og Innhavet.' },
};

const rang = (s) => STATUSRANG[s] ?? 0;
const minStatus = (a, b) => (rang(a) <= rang(b) ? a : b);
const harLovdata = (r) => (r?.kilder || []).some((k) => /lovdata\.no/.test(k.url || ''));
const datoSett = (l) => new Set((l || []).map((x) => x.dato));
const fp = (r) => (r ? [r.skolestart, r.siste_skoledag, [...elevfrie(r)].sort().join(',')].join('|') : null);
function slugify(s) {
  return s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function slåSammenStatus(u, k, ru, rk) {
  if (!u) return k; if (!k) return u;
  let s = minStatus(u, k);
  if (s === 'vedtatt' && (u === 'kunngjort' || k === 'kunngjort') && (harLovdata(ru) || harLovdata(rk))) s = 'kunngjort';
  return s;
}
function settInn(mål, endr) {
  for (const [k, v] of Object.entries(endr || {})) {
    if (k === 'ferier' && v && typeof v === 'object') mål.ferier = { ...mål.ferier, ...v };
    else mål[k] = v;
  }
}

const ruter = {};
const kommuner = [];
const logg = { løst_av_tredje: [], coo: [], usikre: [] };

for (const f of (await readdir('data/uttrekk')).filter((f) => f.endsWith('.json'))) {
  const U = JSON.parse(await readFile(`data/uttrekk/${f}`, 'utf8'));
  const K = JSON.parse(await readFile(`data/kontroll/${f}`, 'utf8'));
  const kr = new Map(K.ruter.map((r) => [r.id, r]));

  for (const u of U.ruter) {
    const k = kr.get(u.id);
    const r = structuredClone(u);
    r.lesinger = k ? 2 : 1;
    r.avvik = [];
    const coo = COO[u.id];
    if (coo?.bruk === 'kontroll' && k) Object.assign(r, { skolestart: k.skolestart, siste_skoledag: k.siste_skoledag, ferier: k.ferier, andre_fridager: k.andre_fridager });
    if (coo) { logg.coo.push(u.id); if (coo.merknad) r.merknad_coo = coo.merknad; if (coo.usikker) r.usikker = coo.usikker; }
    if (k) {
      r.status = slåSammenStatus(u.status, k.status, u, k);
      for (const pf of ['planleggingsdager_sfo', 'planleggingsdager_barnehage']) {
        const ks = datoSett(k[pf]);
        r[pf] = (u[pf] || []).filter((x) => x.dato && ks.has(x.dato));
        const kun = [...new Set([...(u[pf] || []).map((x) => x.dato), ...(k[pf] || []).map((x) => x.dato)])].filter((d) => d && !r[pf].some((x) => x.dato === d));
        if (kun.length) r[pf + '_usikre'] = kun.sort();
      }
      const kilder = [...(u.kilder || [])];
      for (const kk of k.kilder || []) if (!kilder.some((x) => x.url === kk.url)) kilder.push(kk);
      r.kilder = kilder;
      if (!coo && fp(u) !== fp(k)) r.avvik.push('Datoene i de to lesingene er ulike.');
    }
    for (const a of AVG.filter((a) => a.rute === u.id && a.endringer)) {
      settInn(r, a.endringer);
      if (a.status && a.status !== 'uavklart') r.status = a.status;
      r.avvik = [];
      r.lesinger = 3;
      r.tredje_lesing = a.avgjørelse;
      logg.løst_av_tredje.push(u.id);
    }
    if (u.id === 'hitra-2027-28') r.usikker = 'Kilden sier både at første skoledag etter jul er onsdag 5. januar og at uke 1 har fire skoledager (da er det tirsdag 4. januar).';
    if (u.id === 'berlevag-2026-27') r.status = 'kunngjort';
    if (r.avvik.length) { r.usikker = r.usikker || 'De to lesingene av kilden er uenige.'; }
    if (r.usikker) logg.usikre.push(u.id);
    ruter[u.id] = r;
  }
  for (const a of AVG.filter((a) => a.rute_data && !ruter[a.rute])) {
    const r = structuredClone(a.rute_data);
    r.id = a.rute; r.lesinger = 2; r.avvik = []; r.tredje_lesing = a.avgjørelse;
    if (a.status) r.status = a.status;
    ruter[a.rute] = r;
  }

  const kk = new Map(K.kommuner.map((x) => [x.kommunenummer, x]));
  for (const u of U.kommuner) {
    const k = kk.get(u.kommunenummer);
    const g = geo.find((x) => x.kommunenummer === u.kommunenummer);
    const fnr = u.kommunenummer.slice(0, 2);
    const ko = { nr: u.kommunenummer, navn: g.kommunenavnNorsk, navnFull: g.kommunenavn, fylkenr: fnr, fylke: fylkenavn[fnr], kilde_kommune: u.kilde_kommune || k?.kilde_kommune || null, år: {} };
    for (const år of ÅR) {
      const a = u[år] || {}, b = k?.[år] || {};
      let rute = null, status = 'ikke_funnet', kilde = a.kilde || b.kilde || null;
      const merknad = [a.merknad, b.merknad && b.merknad !== a.merknad ? b.merknad : null].filter(Boolean);
      const avg = AVG.find((x) => (x.kommune === u.kommunenummer && x.år === år) || (x.rute_data && x.rute === b.rute && b.rute && !a.rute));
      if (avg && avg.kommune) { rute = avg.rute; status = avg.status === 'uavklart' ? 'uklart' : avg.status; kilde = avg.kilde || kilde; }
      else if (avg && avg.rute_data) { rute = avg.rute; status = ruter[avg.rute]?.status || b.status; kilde = b.kilde || kilde; }
      else if ((a.rute || null) === (b.rute || null)) { rute = a.rute || null; status = slåSammenStatus(a.status, b.status, ruter[a.rute], ruter[a.rute]); }
      else if (a.rute && b.rute && fp(ruter[a.rute]) === fp(K.ruter.find((r) => r.id === b.rute))) { rute = a.rute; status = slåSammenStatus(a.status, b.status, ruter[a.rute], null); }
      else { rute = a.rute || b.rute || null; status = rute ? 'uklart' : 'ikke_funnet'; merknad.push('De to lesingene er uenige om hvilken rute som gjelder.'); }
      if (rute && !ruter[rute]) { rute = null; status = 'ikke_funnet'; }
      const aSak = rute && AVG.find((x) => x.rute === rute && x.endringer && x.status && x.status !== 'uavklart');
      if (aSak) status = aSak.status;
      if (!rute && status !== 'forslag') status = 'ikke_funnet';
      if (rute && ruter[rute].type !== "regional") status = minStatus(status, ruter[rute].status === "kunngjort" && status === "kunngjort" ? "kunngjort" : ruter[rute].status);
      ko.år[år] = { status, rute, kilde, merknad, kontrollert: KONTROLLERT };
    }
    kommuner.push(ko);
  }
}

// Kommunelister per rute, slugs (Våler og Herøy finnes i to fylker)
const navnTeller = {};
for (const k of kommuner) navnTeller[k.navn] = (navnTeller[k.navn] || 0) + 1;
for (const k of kommuner) k.slug = slugify(k.navn) + (navnTeller[k.navn] > 1 ? '-' + slugify(k.fylke) : '');
for (const r of Object.values(ruter)) {
  r.kommuner = kommuner.filter((k) => ÅR.some((å) => k.år[å].rute === r.id)).map((k) => k.nr);
  r.skoledager_beregnet = skoledager(r);
}
kommuner.sort((a, b) => a.nr.localeCompare(b.nr));
const tell = {};
for (const k of kommuner) for (const å of ÅR) tell[å + ' ' + k.år[å].status] = (tell[å + ' ' + k.år[å].status] || 0) + 1;
await writeFile('data/skoleruter.json', JSON.stringify({ generert: KONTROLLERT, fylker: fylkenavn, kommuner, ruter }, null, 1));
console.log(tell);
console.log('Løst av tredje lesing:', logg.løst_av_tredje.length, '| COO-regel:', logg.coo.length, '| usikre ruter:', logg.usikre.join(', '));
