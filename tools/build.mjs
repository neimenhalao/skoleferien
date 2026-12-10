// Bygger dist/: forside med kart, én side per kommune, sider per ferie og år, fylkessider, felles ruter,
// sammenligning, kalenderfiler (ICS), sitemap, robots og 404.
// Miljø: SITE_DOMAIN (tom = neimenhalao.github.io/skoleferien), BASE_PATH, NOINDEX=1, GOATCOUNTER=<kode>
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { esc, skoleårTekst, STATUS, erEndelig } from '../src/lib/fmt.js';
import { periode, datoLang, datoKort, ukedagNavn, leggTil, erHverdag, erHelligdag, dager, helligdager, isoUke } from '../src/lib/kalender.js';
import { hovedUke, uker, ukeTekst, ukeSpenn, skoledager, FERIER } from '../src/lib/rute.js';
import { lagICS, hendelser, inniFerie } from '../src/ics.js';

const DOMAIN = process.env.SITE_DOMAIN || 'neimenhalao.github.io';
const BP = (process.env.BASE_PATH || (process.env.SITE_DOMAIN ? '' : '/skoleferien')).replace(/\/$/, '');
const NOINDEX = process.env.NOINDEX === '1';
const GOAT = process.env.GOATCOUNTER || '';
const BASE = `https://${DOMAIN}${BP}`;
const NAVN = 'Skoleferien';
const REPO = 'https://github.com/neimenhalao/skoleferien';
const ÅR = ['2026-27', '2027-28'];

const D = JSON.parse(await readFile('data/skoleruter.json', 'utf8'));
const KART = JSON.parse(await readFile('data/kart/kommuner.json', 'utf8'));
const { kommuner, ruter, fylker } = D;
const KONTROLLERT = D.generert;
const STEMPEL = KONTROLLERT.replace(/-/g, '') + 'T000000Z';
const versjon = Date.now().toString(36);

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('site', 'dist', { recursive: true });

// ---------- hjelpere ----------
const fylkeSlug = (n) => n.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-');
const kUrl = (k) => `/skolerute/${k.slug}/`;
const rute = (k, å) => (k.år[å].rute ? ruter[k.år[å].rute] : null);
const urls = [];
async function write(rel, innhold, { sitemap = true, prioritet = '0.6' } = {}) {
  const f = path.join('dist', rel);
  await mkdir(path.dirname(f), { recursive: true });
  if (rel.endsWith('.html')) {
    if (BP) innhold = innhold.replace(/(href|src|action|data-src)="\/(?!\/)/g, `$1="${BP}/`);
    if (sitemap) urls.push([('/' + rel.split(path.sep).join('/')).replace(/index\.html$/, ''), prioritet]);
  }
  await writeFile(f, innhold);
}
const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const smuler = (liste) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: liste.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: BASE + u })) });
const smuleHTML = (liste) => `<nav class="smuler" aria-label="Brødsmuler">${liste.map(([n, u], i) => (i < liste.length - 1 ? `<a href="${u}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`)).join('<span aria-hidden="true">›</span>')}</nav>`;
const statusMerke = (s) => `<span class="merke ${STATUS[s].klasse}">${esc(STATUS[s].kort)}</span>`;
const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" class="logo-ikon"><rect x="3" y="6" width="26" height="23" rx="4" fill="var(--flate)" stroke="currentColor" stroke-width="2.2"/><path d="M3 12h26" stroke="currentColor" stroke-width="2.2"/><path d="M10 3v6M22 3v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="21" cy="21" r="4.2" fill="var(--sol)"/></svg>`;

function layout({ title, description, canonical, body, ld = [], noindex = false, kart = false }) {
  return `<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${BASE}${canonical}">
${noindex || NOINDEX ? '<meta name="robots" content="noindex">\n' : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAVN}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${BASE}${canonical}">
<meta property="og:image" content="${BASE}/og.png">
<meta property="og:locale" content="nb_NO">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#16425b">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/stil.css?v=${versjon}">
${ld.map(jsonld).join('\n')}
${GOAT ? `<script data-goatcounter="https://${GOAT}.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>` : ''}
</head>
<body>
<a class="hopp" href="#innhold">Hopp til innholdet</a>
<header class="topp"><div class="indre">
<a class="logo" href="/" aria-label="Skoleferien – til forsiden">${LOGO}<span>skole<em>ferien</em></span></a>
<nav class="hovednav" aria-label="Hovedmeny"><a href="/skolerute/">Skolerute</a><a href="/vinterferie-2027/">Vinterferie</a><a href="/hostferie-2027/">Høstferie</a><a href="/sammenlign/">Sammenlign</a><a href="/#fylker">Fylker</a><a href="/om/">Om</a></nav>
</div></header>
<main id="innhold">
${body}
</main>
<footer class="bunn"><div class="indre">
<div class="bunn-kol"><p class="logo liten">${LOGO}<span>skole<em>ferien</em></span></p><p>Skoleruta for hver kommune i Norge: ferier, fridager og planleggingsdager, med kalender du kan abonnere på. Kommunens vedtak gjelder alltid. Skoleferien er ikke tilknyttet noen kommune.</p></div>
<div class="bunn-kol"><h2>Ferier</h2><ul><li><a href="/skolerute/">Skolerute for alle kommuner</a></li><li><a href="/vinterferie-2027/">Vinterferie 2027</a></li><li><a href="/hostferie-2027/">Høstferie 2027</a></li><li><a href="/paskeferie-2027/">Påskeferie 2027</a></li><li><a href="/sommerferie-2027/">Sommerferie 2027</a></li><li><a href="/skolestart-2027/">Skolestart 2027</a></li><li><a href="/juleferie-2026/">Juleferie 2026</a></li></ul></div>
<div class="bunn-kol"><h2>Verktøy</h2><ul><li><a href="/sammenlign/">Sammenlign kommuner</a></li><li><a href="/kalender/">Skoleruta i kalenderen</a></li><li><a href="/#fylker">Alle fylker</a></li></ul></div>
<div class="bunn-kol"><h2>Om</h2><ul><li><a href="/om/">Om Skoleferien</a></li><li><a href="/om/#kontroll">Slik kontrollerer vi datoene</a></li><li><a href="/om/#kilder">Kilder og lisenser</a></li><li><a href="/personvern/">Personvern</a></li><li><a href="${REPO}/issues/new?title=${encodeURIComponent('Feil på Skoleferien')}">Meld feil</a></li></ul></div>
</div><p class="indre kildelinje">Kommunegrenser: © Kartverket, CC BY 4.0. Datoene er hentet fra kommunenes vedtak og forskrifter og kontrollert ${datoLang(KONTROLLERT)}.</p></footer>
<script src="/js/app.js?v=${versjon}" defer></script>
</body>
</html>`;
}

// ---------- kart ----------
const FARGER = ['f1', 'f2', 'f3', 'f4'];
// grupper: [{nøkkel, navn, klasse}], tilordne(k) → {nøkkel, tekst, status}
function kartSVG({ id, tilordne, grupper, stor = false }) {
  const klasse = Object.fromEntries(grupper.map((g) => [g.nøkkel, g.klasse]));
  let s = `<svg class="kart${stor ? ' stor' : ''}" id="${id}" viewBox="0 0 ${KART.bredde} ${KART.hoyde}" role="img" aria-label="Kart over Norge med kommunene farget etter ${esc(grupper.map((g) => g.navn).join(', '))}">`;
  for (const k of kommuner) {
    const g = KART.kommuner[k.nr];
    if (!g) continue;
    const t = tilordne(k);
    const kl = t.nøkkel != null && klasse[t.nøkkel] ? klasse[t.nøkkel] : t.nøkkel != null ? 'f4' : 'fx';
    s += `<a href="${kUrl(k)}" data-k="${k.nr}"><path d="${g.d}" class="${kl}${t.status && !erEndelig(t.status) ? ' ikke-endelig' : ''}"><title>${esc(k.navn)}: ${esc(t.tekst)}</title></path></a>`;
  }
  return s + '</svg>';
}
function forklaring(grupper, tellinger) {
  return `<ul class="forklaring">${grupper.map((g) => `<li><span class="prikk ${g.klasse}"></span>${esc(g.navn)}${tellinger ? ` <span class="antall">${tellinger[g.nøkkel] || 0}</span>` : ''}</li>`).join('')}<li><span class="prikk fx"></span>Ikke funnet ennå${tellinger ? ` <span class="antall">${tellinger.__mangler || 0}</span>` : ''}</li><li><span class="prikk f2 ikke-endelig"></span>Lysere farge: forslag eller ikke bekreftet</li></ul>`;
}

// ---------- ferier per kommune ----------
const FERIESIDER = [
  { slug: 'vinterferie-2027', år: '2026-27', type: 'vinterferie', navn: 'Vinterferie 2027', uke: true },
  { slug: 'hostferie-2026', år: '2026-27', type: 'høstferie', navn: 'Høstferie 2026', uke: true },
  { slug: 'juleferie-2026', år: '2026-27', type: 'juleferie', navn: 'Juleferie 2026' },
  { slug: 'paskeferie-2027', år: '2026-27', type: 'påskeferie', navn: 'Påskeferie 2027' },
  { slug: 'sommerferie-2027', år: '2026-27', type: 'sommerferie', navn: 'Sommerferie 2027' },
  { slug: 'skolestart-2026', år: '2026-27', type: 'skolestart', navn: 'Skolestart 2026' },
  { slug: 'skolestart-2027', år: '2027-28', type: 'skolestart', navn: 'Skolestart 2027' },
  { slug: 'hostferie-2027', år: '2027-28', type: 'høstferie', navn: 'Høstferie 2027', uke: true },
  { slug: 'juleferie-2027', år: '2027-28', type: 'juleferie', navn: 'Juleferie 2027' },
  { slug: 'vinterferie-2028', år: '2027-28', type: 'vinterferie', navn: 'Vinterferie 2028', uke: true },
  { slug: 'paskeferie-2028', år: '2027-28', type: 'påskeferie', navn: 'Påskeferie 2028' },
  { slug: 'sommerferie-2028', år: '2027-28', type: 'sommerferie', navn: 'Sommerferie 2028' },
];
function verdi(k, side) {
  const r = rute(k, side.år);
  const status = k.år[side.år].status;
  if (!r || status === 'ikke_funnet') return { nøkkel: null, tekst: 'ikke funnet ennå', status };
  if (side.type === 'skolestart') return r.skolestart ? { nøkkel: r.skolestart, tekst: `${ukedagNavn(r.skolestart)} ${datoKort(r.skolestart)}`, status } : { nøkkel: null, tekst: 'dato mangler', status };
  if (side.type === 'sommerferie') return r.siste_skoledag ? { nøkkel: r.siste_skoledag, tekst: `siste skoledag ${ukedagNavn(r.siste_skoledag)} ${datoKort(r.siste_skoledag)}`, status } : { nøkkel: null, tekst: 'dato mangler', status };
  const f = r.ferier?.[side.type];
  if (!f?.fra) return { nøkkel: null, tekst: 'dato mangler', status };
  if (side.uke) { const u = hovedUke(f); return { nøkkel: u, tekst: `uke ${ukeSpenn(f)} (${periode(f.fra, f.til || f.fra)})`, status, periode: f }; }
  return { nøkkel: `${f.fra}|${f.til || ''}`, tekst: f.til ? periode(f.fra, f.til) : `fra ${datoKort(f.fra)}`, status, periode: f };
}
function grupperFor(side) {
  const t = {};
  for (const k of kommuner) { const v = verdi(k, side); if (v.nøkkel != null) t[v.nøkkel] = (t[v.nøkkel] || 0) + 1; }
  let nøkler = Object.keys(t);
  if (side.uke) {
    nøkler = nøkler.map(Number).sort((a, b) => a - b);
    const faste = side.type === 'vinterferie' ? [7, 8, 9] : [40, 41];
    return nøkler.map((u) => ({ nøkkel: u, navn: `Uke ${u}`, klasse: faste.includes(u) ? FARGER[faste.indexOf(u)] : 'f4', antall: t[u] }));
  }
  nøkler.sort((a, b) => t[b] - t[a] || a.localeCompare(b));
  return nøkler.map((n, i) => {
    const [fra, til] = n.split('|');
    const navn = side.type === 'skolestart' || side.type === 'sommerferie' ? `${ukedagNavn(fra)} ${datoKort(fra)}` : til ? periode(fra, til) : `fra ${datoKort(fra)}`;
    return { nøkkel: n, navn, klasse: i < 3 ? FARGER[i] : 'f4', antall: t[n] };
  });
}
function kartGrupper(side) {
  const g = grupperFor(side);
  if (side.uke) {
    const faste = g.filter((x) => x.klasse !== 'f4');
    const andre = g.filter((x) => x.klasse === 'f4');
    return andre.length ? [...faste, { nøkkel: '__andre', navn: `Andre uker (${andre.map((x) => x.nøkkel).join(', ')})`, klasse: 'f4' }] : faste;
  }
  const topp = g.slice(0, 3);
  return g.length > 3 ? [...topp, { nøkkel: '__andre', navn: 'Andre datoer', klasse: 'f4' }] : topp;
}
function tellinger(side) {
  const t = { __mangler: 0, __andre: 0 };
  const kg = kartGrupper(side);
  for (const k of kommuner) {
    const v = verdi(k, side);
    if (v.nøkkel == null) { t.__mangler++; continue; }
    if (kg.some((g) => g.nøkkel === v.nøkkel)) t[v.nøkkel] = (t[v.nøkkel] || 0) + 1; else t.__andre++;
  }
  return t;
}

// ---------- nabokommuner (nærmeste tyngdepunkt) ----------
const naboer = {};
for (const k of kommuner) {
  const c = KART.kommuner[k.nr]?.c;
  naboer[k.nr] = c ? kommuner.filter((x) => x.nr !== k.nr && KART.kommuner[x.nr]?.c).map((x) => [x, Math.hypot(KART.kommuner[x.nr].c[0] - c[0], KART.kommuner[x.nr].c[1] - c[1])]).sort((a, b) => a[1] - b[1]).slice(0, 8).map((x) => x[0]) : [];
}

// ---------- kommunesider ----------
function ferieRad(navn, f, ekstra = '') {
  if (!f?.fra) return `<tr><th scope="row">${navn}</th><td colspan="2" class="dempet">Ikke oppgitt i kilden</td></tr>`;
  const til = f.til || null;
  return `<tr><th scope="row">${navn}</th><td>${til ? esc(periode(f.fra, til, true)) : `fra ${esc(datoKort(f.fra, true))} (slutt uavklart)`}${ekstra}</td><td class="uke">${til ? 'uke ' + ukeSpenn(f) : ''}</td></tr>`;
}
function ruteTabell(r) {
  const rader = [];
  rader.push(r.skolestart ? `<tr><th scope="row">Skolestart</th><td>${ukedagNavn(r.skolestart)} ${esc(datoKort(r.skolestart, true))}</td><td class="uke">uke ${isoUke(r.skolestart)}</td></tr>` : `<tr><th scope="row">Skolestart</th><td colspan="2" class="dempet">Ikke oppgitt i kilden</td></tr>`);
  rader.push(ferieRad('Høstferie', r.ferier?.høstferie));
  rader.push(ferieRad('Juleferie', r.ferier?.juleferie));
  rader.push(ferieRad('Vinterferie', r.ferier?.vinterferie));
  rader.push(ferieRad('Påskeferie', r.ferier?.påskeferie));
  rader.push(r.siste_skoledag ? `<tr><th scope="row">Siste skoledag</th><td>${ukedagNavn(r.siste_skoledag)} ${esc(datoKort(r.siste_skoledag, true))} (sommerferien starter)</td><td class="uke">uke ${isoUke(r.siste_skoledag)}</td></tr>` : `<tr><th scope="row">Siste skoledag</th><td colspan="2" class="dempet">Ikke oppgitt i kilden</td></tr>`);
  return `<table class="rute"><caption class="sr">Ferier og viktige datoer</caption><tbody>${rader.join('')}</tbody></table>`;
}
function dagListe(liste, tom) {
  const l = (liste || []).filter((x) => x.dato).sort((a, b) => a.dato.localeCompare(b.dato));
  if (!l.length) return tom ? `<p class="dempet">${tom}</p>` : '';
  return `<ul class="dager">${l.map((x) => `<li><b>${ukedagNavn(x.dato)} ${esc(datoKort(x.dato, true))}</b>${x.beskrivelse ? ` <span class="dempet">${esc(x.beskrivelse)}</span>` : ''}</li>`).join('')}</ul>`;
}
function kildeListe(r, k, å) {
  const l = [...(r?.kilder || [])];
  const ki = k.år[å].kilde;
  if (ki && !l.some((x) => x.url === ki)) l.push({ url: ki, tittel: 'Kommunens omtale av skoleruta', type: 'nettside' });
  return `<ul class="kilder">${l.slice(0, 5).map((x) => `<li><a href="${esc(x.url)}" rel="nofollow noopener" target="_blank">${esc(x.tittel || x.url)}</a>${x.type === 'lovdata' || /lovdata/.test(x.url) ? ' <span class="merke ok">Lovdata</span>' : x.type === 'pdf' ? ' <span class="dempet">(PDF)</span>' : ''}</li>`).join('')}</ul>`;
}
function kontrollTekst(r) {
  if (!r) return '';
  const l = r.lesinger >= 3 ? 'Datoene er lest av to uavhengige lesere, og en tredje lesing avgjorde der de var uenige.' : r.lesinger === 2 ? 'Datoene er lest av to uavhengige lesere og sammenlignet maskinelt.' : 'Datoene er lest én gang.';
  return `${l} Sist kontrollert ${datoLang(KONTROLLERT)}.`;
}
function advarsler(r, status) {
  const a = [];
  if (status === 'forslag') a.push('<p class="varsel forslag"><b>Forslag.</b> Dette er et forslag eller høringsutkast. Datoene kan bli endret før kommunen vedtar ruta.</p>');
  if (status === 'uklart') a.push('<p class="varsel uklart"><b>Ikke bekreftet.</b> Kommunen publiserer ruta, men vi har ikke funnet et vedtak eller en tydelig bekreftelse på at den gjelder. Sjekk med skolen.</p>');
  if (r?.usikker) a.push(`<p class="varsel uklart"><b>Usikker dato.</b> ${esc(r.usikker)}</p>`);
  const b = skoledager(r || {}), o = r?.skoledager;
  if (r && b != null && o && b !== o && !r.planleggingsdager_per_skole) a.push(`<p class="varsel info">Kilden oppgir ${o} skoledager. Datoene vi har registrert gir ${b}. En fridag kan mangle eller være flyttet i kilden. Sjekk enkeltdager med skolen.</p>`);
  if (r?.planleggingsdager_per_skole) a.push('<p class="varsel info">Noen planleggingsdager legges av hver skole selv og står ikke her. Spør skolen eller se skolens nettside.</p>');
  return a.join('');
}
function nesteFerieData(k) {
  const l = [];
  for (const å of ÅR) {
    const r = rute(k, å); const s = k.år[å].status;
    if (!r || s === 'ikke_funnet') continue;
    for (const h of hendelser(r, s)) if (['høstferie', 'juleferie', 'vinterferie', 'påskeferie', 'fridag', 'siste'].includes(h.type)) l.push([h.start, h.slutt, h.tittel.replace(/^\(.+?\) /, '')]);
  }
  return l;
}
function delMelding(k) { return `Skoleruta for ${k.navn}: ferier og fridager, og du kan legge den rett inn i kalenderen. ${BASE}${kUrl(k)}`; }
function kalenderKnapper(k) {
  const httpsUrl = `${BASE}/ics/${k.slug}.ics`;
  const webcal = httpsUrl.replace(/^https:/, 'webcal:');
  const navn = `Skolerute ${k.navn}`;
  return `<div class="kalenderknapper">
<a class="knapp hoved" data-goatcounter-click="ics-google/${k.slug}" href="https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}" rel="nofollow noopener" target="_blank">Google Kalender</a>
<a class="knapp" data-goatcounter-click="ics-apple/${k.slug}" href="${webcal}">Apple / iPhone</a>
<a class="knapp" data-goatcounter-click="ics-outlook/${k.slug}" href="https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(httpsUrl)}&amp;name=${encodeURIComponent(navn)}" rel="nofollow noopener" target="_blank">Outlook.com</a>
<a class="knapp" data-goatcounter-click="ics-m365/${k.slug}" href="https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(httpsUrl)}&amp;name=${encodeURIComponent(navn)}" rel="nofollow noopener" target="_blank">Outlook (jobb/skole)</a>
<a class="knapp lys" data-goatcounter-click="ics-fil/${k.slug}" href="/ics/${k.slug}.ics" download>Last ned .ics</a>
</div>
<p class="liten dempet">Abonnementet inneholder alle skoleår vi har (nå ${ÅR.filter((å) => k.år[å].status !== 'ikke_funnet').map(skoleårTekst).join(' og ') || 'ingen'}), og neste års rute kommer inn av seg selv når den er vedtatt. Hver hendelse har en lenke tilbake hit. Forslag er merket «(Forslag)».</p>
<div class="kopier"><input type="text" readonly value="${esc(httpsUrl)}" aria-label="Kalenderadresse"><button type="button" class="knapp lys" data-kopier="${esc(httpsUrl)}">Kopier adressen</button></div>`;
}

function kommuneSide(k) {
  const fylkeU = `/fylke/${fylkeSlug(k.fylke)}/`;
  const år1 = k.år['2026-27'], år2 = k.år['2027-28'];
  const r1 = rute(k, '2026-27');
  const v27 = r1 && år1.status !== 'ikke_funnet' ? r1.ferier?.vinterferie : null;
  const h26 = r1 && år1.status !== 'ikke_funnet' ? r1.ferier?.høstferie : null;
  const j26 = r1 && år1.status !== 'ikke_funnet' ? r1.ferier?.juleferie : null;
  const harNoe = ÅR.some((å) => k.år[å].status !== 'ikke_funnet');
  const sammendrag = harNoe && r1 ? `<p class="ingress">${esc(k.navn)} har ${v27?.fra ? `<b>vinterferie i ${ukeTekst(v27)}</b> (${esc(periode(v27.fra, v27.til, true))})` : 'vinterferie (dato ikke oppgitt)'}${h26?.fra ? ` og <b>høstferie i ${ukeTekst(h26)}</b> (${esc(periode(h26.fra, h26.til))})` : ''} i skoleåret 2026/27.${j26?.fra && j26?.til ? ` Elevene har <b>juleferie</b> på hverdagene ${esc(periode(j26.fra, j26.til, true))}.` : ''}${r1.siste_skoledag ? ` Siste skoledag før sommerferien er ${ukedagNavn(r1.siste_skoledag)} ${esc(datoKort(r1.siste_skoledag, true))}.` : ''} ${erEndelig(år1.status) ? '' : `Merk: ruta er ${esc(STATUS[år1.status].tekst.toLowerCase())}.`}</p>` : `<p class="ingress">Vi har ikke funnet en sikker kilde for skoleruta i ${esc(k.navn)} ennå. Se kommunens egen side, eller meld fra hvis du vet hvor ruta ligger.</p>`;

  const seksjoner = ÅR.map((å) => {
    const ko = k.år[å]; const r = rute(k, å);
    const tittel = `Skolerute ${skoleårTekst(å)}`;
    if (!r || ko.status === 'ikke_funnet') {
      const fylkesRuter = [...new Set(kommuner.filter((x) => x.fylkenr === k.fylkenr && x.år[å].rute && ruter[x.år[å].rute]?.type === 'regional').map((x) => x.år[å].rute))];
      return `<section class="kort skoleår" id="${å}"><h2>${tittel} ${statusMerke(ko.status)}</h2>
<p>${ko.status === 'forslag' ? 'Det finnes et forslag, men vi har ikke datoene i en sikker form ennå.' : `Vi har ikke funnet en vedtatt eller foreslått skolerute for ${skoleårTekst(å)} for ${esc(k.navn)} ennå.`} ${å === '2027-28' ? 'De fleste kommuner vedtar neste års rute i løpet av vinteren og våren.' + (harNoe ? ' Abonnerer du på kalenderen, kommer datoene inn av seg selv når vi har lagt dem inn.' : '') : ''}</p>
${k.kilde_kommune ? `<p><a href="${esc(k.kilde_kommune)}" rel="nofollow noopener" target="_blank">Se ${esc(k.navn)} kommunes nettside</a></p>` : ''}
${fylkesRuter.length ? `<p class="dempet">Flere kommuner i ${esc(k.fylke)} følger ${fylkesRuter.map((id) => `<a href="/felles-skolerute/${regionBase(id)}/">${esc(regionNavn(ruter[id]))}</a>`).join(', ')}. Det er ikke bekreftet at den gjelder ${esc(k.navn)}.</p>` : ''}
${ko.merknad?.length ? `<details><summary>Merknader fra kontrollen</summary><p>${esc(ko.merknad[0])}</p></details>` : ''}
</section>`;
    }
    const regional = r.type === 'regional' && r.kommuner.length > 1;
    return `<section class="kort skoleår" id="${å}"><h2>${tittel} ${statusMerke(ko.status)}</h2>
${advarsler(r, ko.status)}
${ruteTabell(r)}
<h3>Andre fridager for elevene</h3>
${dagListe((r.andre_fridager || []).filter((a) => !inniFerie(r, a.dato)), 'Ingen andre fridager oppgitt utenom helligdagene.')}
${(r.planleggingsdager_sfo || []).length ? `<h3>SFO stengt (planleggingsdager)</h3>${dagListe(r.planleggingsdager_sfo)}` : ''}
${(r.planleggingsdager_barnehage || []).length ? `<h3>Barnehagene stengt (planleggingsdager)</h3>${dagListe(r.planleggingsdager_barnehage)}` : ''}
${r.planleggingsdager_sfo_usikre?.length || r.planleggingsdager_barnehage_usikre?.length ? `<p class="liten dempet">Noen planleggingsdager for SFO eller barnehage er bare funnet i én av to lesinger og er utelatt: ${[...(r.planleggingsdager_sfo_usikre || []), ...(r.planleggingsdager_barnehage_usikre || [])].map((d) => datoKort(d)).join(', ')}.</p>` : ''}
<p class="liten">${r.skoledager ? `${r.skoledager} skoledager oppgitt i kilden. ` : ''}Helligdager som 1. mai, 17. mai, Kristi himmelfartsdag og 2. pinsedag er alltid fri.</p>
${regional ? `<p>${esc(k.navn)} følger <a href="/felles-skolerute/${regionBase(r.id)}/">${esc(regionNavn(r))}</a>.</p>` : ''}
<div class="status"><p><b>Status:</b> ${esc(STATUS[ko.status].tekst)}${r.statusdato ? ` (${esc(datoLang(r.statusdato))})` : ''}. ${esc(kontrollTekst(r))}</p>
<p><b>Kilder:</b></p>${kildeListe(r, k, å)}
${r.merknad || ko.merknad?.length ? `<details><summary>Merknader fra kontrollen</summary>${r.merknad_coo ? `<p>${esc(r.merknad_coo)}</p>` : ''}${r.merknad ? `<p>${esc(r.merknad)}</p>` : ''}${ko.merknad?.[0] && ko.merknad[0] !== r.merknad ? `<p>${esc(ko.merknad[0])}</p>` : ''}</details>` : ''}</div>
</section>`;
  }).join('\n');

  const naboHTML = naboer[k.nr].map((n) => { const v = verdi(n, FERIESIDER[0]); const h = verdi(n, FERIESIDER[1]); return `<tr><th scope="row"><a href="${kUrl(n)}">${esc(n.navn)}</a></th><td>${v.nøkkel != null ? 'uke ' + v.nøkkel : '<span class="dempet">ikke funnet</span>'}${v.status && v.nøkkel != null && !erEndelig(v.status) ? ' *' : ''}</td><td>${h.nøkkel != null ? 'uke ' + h.nøkkel : '<span class="dempet">ikke funnet</span>'}</td><td><a href="/sammenlign/?k=${k.nr},${n.nr}">Sammenlign</a></td></tr>`; }).join('');

  const issue = `${REPO}/issues/new?title=${encodeURIComponent(`Feil i skoleruta for ${k.navn} (${k.nr})`)}&body=${encodeURIComponent(`Kommune: ${k.navn} (${k.nr})\nSide: ${BASE}${kUrl(k)}\n\nHva er feil?\n\nHva er riktig, og hvor står det (lenke til kommunens side eller vedtak)?\n\n(Ikke skriv personopplysninger her. Saken er offentlig.)`)}`;
  const har28 = k.år['2027-28'].status !== 'ikke_funnet' && !!rute(k, '2027-28');
  const vUke = v27?.fra && v27?.til && år1.status !== 'forslag' ? ukeTekst(v27) : '';
  let title = `Skolerute ${k.navn} 2026/2027 og 2027/2028 – ferier og fridager`;
  if (vUke) {
    title = `Skolerute ${k.navn} 2026/27: vinterferie ${vUke}, påske og sommer`;
    if (title.length > 68) title = `Skolerute ${k.navn} 2026/27: vinterferie ${vUke} og påske`;
  }
  const smuleListe = [['Skoleferien', '/'], ['Skolerute', '/skolerute/'], [k.fylke, fylkeU], [k.navn, kUrl(k)]];
  const description = harNoe && v27?.fra ? `Skoleruta for ${k.navn}: ${j26?.fra && j26?.til ? `juleferie ${periode(j26.fra, j26.til, true)}, ` : ''}vinterferie ${ukeTekst(v27)} 2027, høstferie, påske, siste skoledag og planleggingsdager. Legg ruta inn i Google-, Apple- eller Outlook-kalenderen.` : `Skoleruta for ${k.navn}: status, kilder og kalender. Vi viser bare datoer vi har funnet i kommunens vedtak.`;
  const body = `<div class="indre smal">
${smuleHTML(smuleListe)}
<h1>Skolerute for ${esc(k.navn)}${harNoe ? ` ${har28 ? '2026/27 og 2027/28' : '2026/27'}` : ''}</h1>
${k.navnFull !== k.navn ? `<p class="dempet">${esc(k.navnFull)}</p>` : ''}
${sammendrag}
<div class="neste" data-hendelser='${esc(JSON.stringify(nesteFerieData(k)))}' hidden></div>
<nav class="hopp-til" aria-label="Skoleår">${ÅR.map((å) => `<a href="#${å}">${skoleårTekst(å)} <small>${esc(STATUS[k.år[å].status].kort)}</small></a>`).join('')}${harNoe ? '<a href="#kalender">Kalender</a>' : ''}<a href="#naboer">Nabokommuner</a></nav>
${harNoe ? `<section class="kort fremhevet" id="kalender"><h2>Legg skoleruta i kalenderen</h2>${kalenderKnapper(k)}</section>` : ''}
${seksjoner}
${harNoe ? `<section class="kort" id="del"><h2>Send til besteforeldre</h2><p>Del ruta med dem som passer barna i ferien. De kan legge den inn i sin egen kalender med ett trykk.</p>
<div class="kalenderknapper"><button type="button" class="knapp" data-del="${esc(delMelding(k))}" data-del-url="${BASE}${kUrl(k)}" data-goatcounter-click="del/${k.slug}">Del lenke</button><a class="knapp lys" href="sms:?&amp;body=${encodeURIComponent(delMelding(k))}" data-goatcounter-click="sms/${k.slug}">Send som SMS</a><a class="knapp lys" href="mailto:?subject=${encodeURIComponent('Skoleruta for ' + k.navn)}&amp;body=${encodeURIComponent(delMelding(k))}">Send på e-post</a></div></section>` : ''}
<section class="kort" id="naboer"><h2>Ferieuker i nabokommunene</h2><p>Har barnebarna, hyttenaboene eller den andre forelderen en annen kommune? Se om dere har fri samtidig.</p>
<div class="rull"><table class="liste"><thead><tr><th scope="col">Kommune</th><th scope="col">Vinter 2027</th><th scope="col">Høst 2026</th><th scope="col"><span class="sr">Sammenlign</span></th></tr></thead><tbody>${naboHTML}</tbody></table></div>
<p class="liten dempet">* forslag eller ikke bekreftet. <a href="/sammenlign/?k=${k.nr}">Sammenlign ${esc(k.navn)} med en annen kommune</a></p></section>
<section class="kort merknad-boks"><h2>Kommunens vedtak gjelder alltid</h2><p>Vi henter datoene fra kommunens vedtak, forskrift eller nettside og kontrollerer dem to ganger, men vi kan ta feil, og kommunen kan endre ruta. Planleggingsdager og arrangementer kan variere mellom skolene. Sjekk alltid med skolen før du bestiller noe.</p>
<p><a class="knapp lys" href="${esc(issue)}" rel="nofollow noopener" target="_blank">Meld feil i ruta for ${esc(k.navn)}</a> <span class="liten dempet">(åpner et skjema på GitHub)</span></p></section>
<p class="lenker">Se også: <a href="/skolerute/">skolerute for alle kommuner</a> · <a href="${fylkeU}">alle kommuner i ${esc(k.fylke)}</a> · <a href="/vinterferie-2027/">vinterferie 2027 i hele landet</a> · <a href="/hostferie-2027/">høstferie 2027</a></p>
</div>`;
  return layout({ title, description, canonical: kUrl(k), body, ld: [smuler(smuleListe)] });
}

// ---------- felles (regionale) ruter ----------
const regionBase = (id) => id.replace(/-20\d\d-\d\d(-k)?$/, '');
const regionNavn = (r) => r.navn.replace(/\s*20\d\d\s*[/–-]\s*(20)?\d\d\b/g, '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
const regioner = {};
for (const r of Object.values(ruter)) if (r.type === 'regional' && r.kommuner.length > 1) (regioner[regionBase(r.id)] ||= []).push(r);

// ---------- skriv kommunesider + ICS ----------
for (const k of kommuner) {
  await write(`skolerute/${k.slug}/index.html`, kommuneSide(k), { prioritet: '0.8' });
  const år = ÅR.filter((å) => rute(k, å) && k.år[å].status !== 'ikke_funnet').map((å) => ({ år: å, rute: rute(k, å), status: k.år[å].status }));
  if (!år.length) continue;
  const url = `${BASE}${kUrl(k)}`;
  await write(`ics/${k.slug}.ics`, lagICS({ kommune: k, år, url, navnKalender: `Skolerute ${k.navn}`, stempel: STEMPEL }));
  for (const a of år) await write(`ics/${k.slug}-${a.år}.ics`, lagICS({ kommune: k, år: [a], url, navnKalender: `Skolerute ${k.navn} ${skoleårTekst(a.år)}`, stempel: STEMPEL }));
}

// ---------- feriesider ----------
const FERIETEKST = {
  vinterferie: (s, t) => `Vinterferien ligger i uke 7, 8 eller 9, avhengig av hvor du bor. Kommunene bestemmer selv, ofte sammen med fylkeskommunen på grunn av skoleskyssen. Kartet viser uka for hver kommune slik den står i kommunens vedtak.`,
  høstferie: () => `Høstferien ligger i uke 40 eller 41 i de fleste kommuner. Noen få har en annen uke eller bare noen dager fri.`,
  juleferie: () => `Juleferien starter dagen etter siste skoledag før jul og varer til første skoledag i januar. Datoene under er hverdagene elevene har fri.`,
  påskeferie: () => `Påskeferien går vanligvis fra mandag etter palmesøndag til og med 2. påskedag. Noen kommuner gir også fri dagen etter 2. påskedag.`,
  sommerferie: () => `Sommerferien starter dagen etter siste skoledag. Tabellen viser siste skoledag før sommeren i hver kommune.`,
  skolestart: () => `Skolestart er elevenes første skoledag etter sommerferien. Planleggingsdager for lærerne ligger ofte dagene før.`,
};
const ferieSideUrl = (s) => `/${s.slug}/`;
for (const side of FERIESIDER) {
  const grupper = grupperFor(side);
  const kg = kartGrupper(side);
  const t = tellinger(side);
  const kart = kartSVG({ id: 'kart-' + side.slug, grupper: kg, tilordne: (k) => { const v = verdi(k, side); return { ...v, nøkkel: v.nøkkel == null ? null : kg.some((g) => g.nøkkel === v.nøkkel) ? v.nøkkel : '__andre' }; }, stor: true });
  const totalt = kommuner.length;
  const funnet = totalt - t.__mangler;
  const listeHTML = grupper.map((g) => {
    const ks = kommuner.filter((k) => verdi(k, side).nøkkel === g.nøkkel);
    const perFylke = {};
    for (const k of ks) (perFylke[k.fylke] ||= []).push(k);
    const eks = ks[0] && side.uke ? rute(ks[0], side.år).ferier[side.type] : null;
    return `<section class="gruppe" id="${side.uke ? 'uke-' + g.nøkkel : 'g' + grupper.indexOf(g)}"><h2><span class="prikk ${kg.find((x) => x.nøkkel === g.nøkkel)?.klasse || 'f4'}"></span>${esc(g.navn)}${side.uke && eks ? ` <span class="dempet">(${esc(periode(eks.fra, eks.til))})</span>` : ''} <span class="antall">${g.antall} kommuner</span></h2>
${Object.entries(perFylke).sort().map(([f, l]) => `<p><b>${esc(f)}:</b> ${l.map((k) => { const v = verdi(k, side); return `<a href="${kUrl(k)}">${esc(k.navn)}</a>${!erEndelig(v.status) ? '<sup title="Forslag eller ikke bekreftet">*</sup>' : ''}${side.uke && v.periode && (v.periode.fra !== eks?.fra || v.periode.til !== eks?.til) ? ` <span class="dempet">(${esc(periode(v.periode.fra, v.periode.til))})</span>` : ''}`; }).join(', ')}</p>`).join('')}
</section>`;
  }).join('');
  const mangler = kommuner.filter((k) => verdi(k, side).nøkkel == null);
  const største = [...grupper].sort((a, b) => b.antall - a.antall)[0];
  const ingress = side.uke
    ? `${grupper.map((g) => `${g.antall} kommuner har ${side.type} i uke ${g.nøkkel}`).join(', ')}. ${mangler.length ? `For ${mangler.length} kommuner har vi ikke funnet datoene ennå.` : ''}`
    : `Den vanligste datoen er ${esc(største?.navn || '')} (${største?.antall || 0} kommuner). Vi har datoer for ${funnet} av ${totalt} kommuner.`;
  const body = `<div class="indre">
${smuleHTML([['Skoleferien', '/'], [side.navn, ferieSideUrl(side)]])}
<h1>${side.uke ? `${esc(side.navn)}: hvilken uke har kommunen din?` : `${esc(side.navn)} i alle kommuner`}</h1>
<p class="ingress">${ingress}</p>
<div class="kartramme">
<div class="kartkol">${kart}<div class="tips" hidden></div></div>
<div class="kartside">${forklaring(kg, t)}
<form class="sok" action="/" role="search" data-sok><label for="sok-${side.slug}">Finn kommunen din</label><div class="sokrad"><input id="sok-${side.slug}" list="kommuneliste" autocomplete="off" placeholder="Skriv kommunenavn"><button class="knapp hoved" type="submit">Vis</button></div></form>
<p>${FERIETEKST[side.type]()}</p>
<p class="liten dempet">Status per ${datoLang(KONTROLLERT)}. Kommunens vedtak gjelder alltid. * = forslag eller ikke bekreftet.</p>
</div></div>
${listeHTML}
${mangler.length ? `<section class="gruppe"><h2><span class="prikk fx"></span>Ikke funnet ennå <span class="antall">${mangler.length} kommuner</span></h2><p>${mangler.map((k) => `<a href="${kUrl(k)}">${esc(k.navn)}</a>`).join(', ')}</p><p class="liten dempet">${side.år === '2027-28' ? 'Mange kommuner vedtar ruta for 2027/28 i løpet av vinteren og våren 2027. Vi legger den inn når den er vedtatt.' : 'Vi fant ingen sikker kilde. Vet du hvor ruta ligger? Meld fra.'}</p></section>` : ''}
<p class="lenker">Andre ferier: ${FERIESIDER.filter((s) => s !== side).map((s) => `<a href="${ferieSideUrl(s)}">${esc(s.navn)}</a>`).join(' · ')}</p>
</div>${datalist()}`;
  await write(`${side.slug}/index.html`, layout({ title: side.uke ? `${side.navn}: uke 7, 8 eller 9? Kart over alle kommuner`.replace('uke 7, 8 eller 9', side.type === 'høstferie' ? 'uke 40 eller 41' : 'uke 7, 8 eller 9') : `${side.navn} – datoer for alle kommuner`, description: `${side.navn} for alle kommuner i Norge, med kart og liste. ${ingress}`.slice(0, 300), canonical: ferieSideUrl(side), body, ld: [smuler([['Skoleferien', '/'], [side.navn, ferieSideUrl(side)]])] }), { prioritet: '0.9' });
}
function datalist() {
  return `<datalist id="kommuneliste">${kommuner.map((k) => `<option value="${esc(k.navn)}${kommuner.filter((x) => x.navn === k.navn).length > 1 ? ` (${esc(k.fylke)})` : ''}"></option>`).join('')}</datalist>`;
}

// ---------- fylkessider ----------
const fylkeListe = Object.entries(fylker).sort((a, b) => a[0].localeCompare(b[0]));
for (const [fnr, fnavn] of fylkeListe) {
  const ks = kommuner.filter((k) => k.fylkenr === fnr);
  const u = `/fylke/${fylkeSlug(fnavn)}/`;
  const celle = (k, side) => { const v = verdi(k, side); return v.nøkkel == null ? '<td class="dempet">–</td>' : `<td>${side.uke ? 'uke ' + ukeSpenn(v.periode) : esc(v.tekst.replace('siste skoledag ', ''))}${!erEndelig(v.status) ? '*' : ''}</td>`; };
  const s = (slug) => FERIESIDER.find((x) => x.slug === slug);
  const regionHer = Object.entries(regioner).filter(([, rs]) => rs.some((r) => r.kommuner.some((nr) => nr.startsWith(fnr))));
  const body = `<div class="indre">
${smuleHTML([['Skoleferien', '/'], ['Skolerute', '/skolerute/'], [fnavn, u]])}
<h1>Skolerute for kommunene i ${esc(fnavn)}</h1>
<p class="ingress">Ferier og viktige datoer for alle ${ks.length} kommuner i ${esc(fnavn)}, skoleåret 2026/27 og 2027/28. Klikk på en kommune for hele ruta, planleggingsdager og kalender.</p>
${regionHer.length ? `<p>Felles ruter i fylket: ${regionHer.map(([b, rs]) => `<a href="/felles-skolerute/${b}/">${esc(regionNavn(rs[0]))}</a>`).join(', ')}.</p>` : ''}
<h2>2026/27</h2>
<div class="tabellramme"><table class="liste"><thead><tr><th scope="col">Kommune</th><th scope="col">Status</th><th scope="col">Høstferie</th><th scope="col">Vinterferie</th><th scope="col">Påske</th><th scope="col">Siste skoledag</th></tr></thead><tbody>
${ks.map((k) => `<tr><th scope="row"><a href="${kUrl(k)}">${esc(k.navn)}</a></th><td>${statusMerke(k.år['2026-27'].status)}</td>${celle(k, s('hostferie-2026'))}${celle(k, s('vinterferie-2027'))}${celle(k, s('paskeferie-2027'))}${celle(k, s('sommerferie-2027'))}</tr>`).join('')}
</tbody></table></div>
<h2>2027/28</h2>
<div class="tabellramme"><table class="liste"><thead><tr><th scope="col">Kommune</th><th scope="col">Status</th><th scope="col">Skolestart</th><th scope="col">Høstferie</th><th scope="col">Vinterferie</th><th scope="col">Påske</th></tr></thead><tbody>
${ks.map((k) => `<tr><th scope="row"><a href="${kUrl(k)}">${esc(k.navn)}</a></th><td>${statusMerke(k.år['2027-28'].status)}</td>${celle(k, s('skolestart-2027'))}${celle(k, s('hostferie-2027'))}${celle(k, s('vinterferie-2028'))}${celle(k, s('paskeferie-2028'))}</tr>`).join('')}
</tbody></table></div>
<p class="liten dempet">* forslag eller ikke bekreftet. Kommunens vedtak gjelder alltid.</p>
<p class="lenker">Andre fylker: ${fylkeListe.filter(([n]) => n !== fnr).map(([, n]) => `<a href="/fylke/${fylkeSlug(n)}/">${esc(n)}</a>`).join(' · ')}</p>
</div>`;
  await write(`fylke/${fylkeSlug(fnavn)}/index.html`, layout({ title: `Skolerute ${fnavn} 2026/2027 og 2027/2028 – alle kommuner`, description: `Høstferie, vinterferie, påske og siste skoledag for alle ${ks.length} kommuner i ${fnavn}. Med status og kilde for hver kommune.`, canonical: u, body, ld: [smuler([['Skoleferien', '/'], ['Skolerute', '/skolerute/'], [fnavn, u]])] }), { prioritet: '0.7' });
}

// ---------- hub: /skolerute/ ----------
{
  const u = '/skolerute/';
  const v27s = FERIESIDER[0];
  const h26s = FERIESIDER[1];
  const n28 = kommuner.filter((k) => k.år['2027-28'].status !== 'ikke_funnet').length;
  const n27 = kommuner.filter((k) => k.år['2026-27'].status !== 'ikke_funnet').length;
  const fylkeHTML = fylkeListe.map(([fnr, fnavn]) => {
    const ks = kommuner.filter((k) => k.fylkenr === fnr).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
    const li = ks.map((k) => {
      const v = verdi(k, v27s); const h = verdi(k, h26s);
      const info = [v.nøkkel != null ? `vinter uke ${ukeSpenn(v.periode)}` : '', h.nøkkel != null ? `høst uke ${ukeSpenn(h.periode)}` : ''].filter(Boolean).join(', ');
      return `<li><a href="${kUrl(k)}">${esc(k.navn)}</a>${info ? ` <span class="dempet">${info}${!erEndelig(v.status) && v.nøkkel != null ? '*' : ''}</span>` : ' <span class="dempet">ikke funnet ennå</span>'}</li>`;
    }).join('');
    return `<section class="gruppe" id="fylke-${fylkeSlug(fnavn)}"><h2><a href="/fylke/${fylkeSlug(fnavn)}/">${esc(fnavn)}</a> <span class="antall">${ks.length} kommuner</span></h2><ul class="kommunekol">${li}</ul></section>`;
  }).join('');
  const body = `<div class="indre">
${smuleHTML([['Skoleferien', '/'], ['Skolerute', u]])}
<h1>Skolerute 2026/2027 og 2027/2028 for alle ${kommuner.length} kommuner</h1>
<p class="ingress">Finn skoleruta for din kommune: skolestart, høstferie, juleferie, vinterferie, påskeferie, siste skoledag og planleggingsdager. Vi har datoer for ${n27} kommuner i 2026/27 og ${n28} i 2027/28, hentet fra kommunenes egne vedtak.</p>
<form class="sok stor" action="/" role="search" data-sok><label for="sok-hub">Finn kommunen din</label><div class="sokrad"><input id="sok-hub" list="kommuneliste" autocomplete="off" placeholder="F.eks. Bergen, Trondheim eller Stavanger"><button class="knapp hoved" type="submit">Vis skoleruta</button></div></form>
<section aria-labelledby="hub-ferier"><h2 id="hub-ferier">Ferier i hele landet</h2><ul class="rutenett">${FERIESIDER.map((s) => `<li><a href="${ferieSideUrl(s)}">${esc(s.navn)}</a></li>`).join('')}<li><a href="/sammenlign/">Sammenlign kommuner</a></li><li><a href="/kalender/">Skoleruta i kalenderen</a></li></ul></section>
<section aria-labelledby="hub-fylker"><h2 id="hub-fylker">Alle kommuner etter fylke</h2>
<p class="liten dempet">Uka for vinterferien 2027 og høstferien 2026 står bak hver kommune. * = forslag eller ikke bekreftet. Kommunens vedtak gjelder alltid. Status per ${datoLang(KONTROLLERT)}.</p>
<nav class="hopp-til" aria-label="Fylker">${fylkeListe.map(([, n]) => `<a href="#fylke-${fylkeSlug(n)}">${esc(n)}</a>`).join('')}</nav>
${fylkeHTML}
</section>
</div>${datalist()}`;
  await write('skolerute/index.html', layout({ title: `Skolerute 2026/2027 og 2027/2028 for alle ${kommuner.length} kommuner`, description: `Skoleruta for alle ${kommuner.length} kommuner i Norge: høstferie, juleferie, vinterferie, påske, sommerferie og planleggingsdager for 2026/27 og 2027/28, med kalender.`, canonical: u, body, ld: [smuler([['Skoleferien', '/'], ['Skolerute', u]])] }), { prioritet: '0.9' });
}

// ---------- felles ruter ----------
for (const [base, rs] of Object.entries(regioner)) {
  const u = `/felles-skolerute/${base}/`;
  const navn = regionNavn(rs[0]);
  const body = `<div class="indre smal">
${smuleHTML([['Skoleferien', '/'], [navn, u]])}
<h1>${esc(navn)}</h1>
<p class="ingress">Flere kommuner følger samme skolerute. Her er datoene, og hvilke kommuner som har bekreftet at de følger ruta.</p>
${rs.sort((a, b) => a.skoleår.localeCompare(b.skoleår)).map((r) => `<section class="kort"><h2>${skoleårTekst(r.skoleår)} ${statusMerke(r.status)}</h2>${ruteTabell(r)}
<h3>Andre fridager</h3>${dagListe((r.andre_fridager || []).filter((a) => !inniFerie(r, a.dato)), 'Ingen.')}
<p><b>Gjelder for:</b> ${r.kommuner.map((nr) => kommuner.find((k) => k.nr === nr)).map((k) => `<a href="${kUrl(k)}">${esc(k.navn)}</a>`).join(', ')}</p>
<p class="liten dempet">Kommuner som har egne planleggingsdager for SFO eller barnehage, eller egne avvik, står med egen rute på kommunesiden selv om skoledatoene er like.</p>
<p><b>Kilder:</b></p>${kildeListe(r, { år: { [r.skoleår]: {} } }, r.skoleår)}</section>`).join('')}
</div>`;
  await write(`felles-skolerute/${base}/index.html`, layout({ title: `${navn} – skolerute 2026/2027 og 2027/2028`, description: `Datoene i ${navn} og hvilke kommuner som følger den.`, canonical: u, body, ld: [smuler([['Skoleferien', '/'], [navn, u]])] }), { prioritet: '0.6' });
}

// ---------- data til nettleseren (søk og sammenligning) ----------
const kompakt = {};
for (const k of kommuner) {
  const y = {};
  for (const å of ÅR) {
    const r = rute(k, å); const st = k.år[å].status;
    if (!r || st === 'ikke_funnet') { y[å] = { st }; continue; }
    const fe = {};
    for (const f of FERIER) if (r.ferier?.[f]?.fra) fe[f[0]] = [r.ferier[f].fra, r.ferier[f].til || null];
    y[å] = { st, sk: r.skolestart || null, ss: r.siste_skoledag || null, fe, af: (r.andre_fridager || []).map((a) => a.dato).filter((d) => d && !inniFerie(r, d)) };
  }
  kompakt[k.nr] = { n: k.navn, s: k.slug, f: k.fylke, y };
}
await write('data/kommuner.json', JSON.stringify({ generert: KONTROLLERT, hd: [...helligdager(2026), ...helligdager(2027), ...helligdager(2028)].map((h) => h[0]), k: kompakt }));
await write('data/sok.json', JSON.stringify(kommuner.map((k) => [k.navn + (kommuner.filter((x) => x.navn === k.navn).length > 1 ? ` (${k.fylke})` : ''), k.slug])));

// ---------- forside ----------
{
  const sider = { v27: FERIESIDER[0], h27: FERIESIDER.find((s) => s.slug === 'hostferie-2027'), v28: FERIESIDER.find((s) => s.slug === 'vinterferie-2028'), h26: FERIESIDER[1] };
  const kartData = {};
  for (const [nøkkel, side] of Object.entries(sider)) {
    const kg = kartGrupper(side);
    kartData[nøkkel] = { grupper: kg, t: tellinger(side), k: Object.fromEntries(kommuner.map((k) => { const v = verdi(k, side); const kl = v.nøkkel == null ? 'fx' : (kg.find((g) => g.nøkkel === v.nøkkel)?.klasse || 'f4'); return [k.nr, [kl + (v.status && v.nøkkel != null && !erEndelig(v.status) ? ' ikke-endelig' : ''), v.tekst]]; })) };
  }
  const v27 = sider.v27;
  const kg = kartGrupper(v27);
  const kart = kartSVG({ id: 'hovedkart', grupper: kg, tilordne: (k) => { const v = verdi(k, v27); return { ...v, nøkkel: v.nøkkel == null ? null : kg.some((g) => g.nøkkel === v.nøkkel) ? v.nøkkel : '__andre' }; }, stor: true });
  const tell = (å) => { const t = { endelig: 0, forslag: 0, uklart: 0, ikke_funnet: 0 }; for (const k of kommuner) { const s = k.år[å].status; t[erEndelig(s) ? 'endelig' : s]++; } return t; };
  const t1 = tell('2026-27'), t2 = tell('2027-28');
  const forklaringer = Object.fromEntries(Object.entries(kartData).map(([n, d]) => [n, forklaring(d.grupper, d.t)]));
  // Sesongkort: tre neste ferier. Byttes når en ferie er over (se sesongkalenderen i DRIFT.md).
  const sesongkort = ['juleferie-2026', 'vinterferie-2027', 'paskeferie-2027'].map((slug) => {
    const side = FERIESIDER.find((s) => s.slug === slug);
    const g = grupperFor(side);
    const størst = [...g].sort((a, b) => b.antall - a.antall)[0];
    const tekst = side.uke
      ? `Antall kommuner: ${g.map((x) => `${x.antall} i ${x.navn.toLowerCase()}`).join(', ')}.`
      : `Vanligst: ${størst.navn} (${størst.antall} kommuner).`;
    return `<a class="kort lenkekort" href="${ferieSideUrl(side)}"><h2>${esc(side.navn)}</h2><p>${esc(tekst)} Se datoene i din kommune.</p></a>`;
  }).join('');
  const body = `<section class="helt"><div class="indre">
<h1>Skolerute for kommunen din: når er det ferie?</h1>
<p class="ingress">Skoleruta for alle ${kommuner.length} kommuner i Norge: vinterferie, høstferie, jul, påske, sommerferie og planleggingsdager. Legg den rett inn i kalenderen, og sammenlign med besteforeldrenes eller hyttenaboenes kommune.</p>
<form class="sok stor" action="/" role="search" data-sok id="sok"><label for="sok-forside">Finn kommunen din</label><div class="sokrad"><input id="sok-forside" list="kommuneliste" autocomplete="off" placeholder="F.eks. Bærum, Tromsø eller Voss"><button class="knapp hoved" type="submit">Vis skoleruta</button></div></form>
</div></section>
<div class="indre">
<section class="tre" aria-label="Neste ferier">
${sesongkort}
</section>
<section class="kartramme" aria-labelledby="kart-tittel">
<div class="kartkol">${kart}<div class="tips" hidden></div></div>
<div class="kartside">
<h2 id="kart-tittel">Hvilken uke har vinterferie?</h2>
<div class="faner" role="tablist" aria-label="Velg ferie">${[['v27', 'Vinterferie 2027'], ['h26', 'Høstferie 2026'], ['h27', 'Høstferie 2027'], ['v28', 'Vinterferie 2028']].map(([n, t], i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-kart="${n}" data-tittel="${t.startsWith('Vinter') ? 'Hvilken uke har vinterferie?' : 'Hvilken uke har høstferie?'}" data-side="/${FERIESIDER.find((s) => s.navn === t).slug}/">${t}</button>`).join('')}</div>
<div class="kartforklaring">${forklaringer.v27}</div>
<p><a class="kartlenke" href="/vinterferie-2027/">Se alle kommuner per uke</a></p>
<p class="liten dempet">Kartet viser datoene i kommunens vedtak, ikke fylkets. Lysere farge betyr forslag eller ikke bekreftet. Klikk på en kommune for hele ruta.</p>
</div></section>
<script type="application/json" id="kartdata">${JSON.stringify({ data: Object.fromEntries(Object.entries(kartData).map(([n, d]) => [n, d.k])), forklaring: forklaringer }).replace(/</g, '\\u003c')}</script>
<section class="tre">
<a class="kort lenkekort" href="/sammenlign/"><h2>Sammenlign kommuner</h2><p>Delt familie, besteforeldre i en annen kommune eller hyttenaboer? Se hvilke dager dere har fri samtidig.</p></a>
<a class="kort lenkekort" href="/kalender/"><h2>Skoleruta i kalenderen</h2><p>Abonner på ruta i Google, Apple eller Outlook. Neste skoleår kommer inn av seg selv.</p></a>
<a class="kort lenkekort" href="/om/#kontroll"><h2>Kontrollert to ganger</h2><p>Hver dato er lest av to uavhengige lesere fra kommunens vedtak. Status og kilde står på hver side.</p></a>
</section>
<section class="kort"><h2>Status for datoene</h2>
<div class="rull"><table class="liste"><thead><tr><th scope="col">Skoleår</th><th scope="col">Vedtatt</th><th scope="col">Ikke bekreftet</th><th scope="col">Forslag</th><th scope="col">Ikke funnet ennå</th></tr></thead><tbody>
<tr><th scope="row">2026/27</th><td>${t1.endelig}</td><td>${t1.uklart}</td><td>${t1.forslag}</td><td>${t1.ikke_funnet}</td></tr>
<tr><th scope="row">2027/28</th><td>${t2.endelig}</td><td>${t2.uklart}</td><td>${t2.forslag}</td><td>${t2.ikke_funnet}</td></tr>
</tbody></table></div><p class="liten dempet">Per ${datoLang(KONTROLLERT)}. De fleste kommuner vedtar ruta for 2027/28 i løpet av vinteren og våren 2027.</p></section>
<section id="ferier"><h2>Ferier og år</h2><ul class="rutenett">${FERIESIDER.map((s) => `<li><a href="${ferieSideUrl(s)}">${esc(s.navn)}</a></li>`).join('')}</ul></section>
<section id="fylker"><h2>Fylker</h2><ul class="rutenett">${fylkeListe.map(([, n]) => `<li><a href="/fylke/${fylkeSlug(n)}/">${esc(n)}</a></li>`).join('')}</ul></section>
</div>${datalist()}`;
  await write('index.html', layout({ title: 'Skolerute 2026/27 for alle kommuner – kart og kalender | Skoleferien', description: 'Når er vinterferien, høstferien og påskeferien i din kommune? Skoleruta for alle kommuner i Norge, med kart over ferieukene, sammenligning og kalender for Google, Apple og Outlook.', canonical: '/', body, ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: NAVN, url: BASE + '/', inLanguage: 'nb' }] }), { prioritet: '1.0' });
}

// ---------- sammenlign ----------
await write('sammenlign/index.html', layout({ title: 'Sammenlign skoleruta i to kommuner – når har vi fri samtidig?', description: 'Velg to til fire kommuner og se hvilke ferier og fridager som er like, og når barna har fri samtidig. For delte familier, besteforeldre og hyttenaboer.', canonical: '/sammenlign/', body: `<div class="indre smal">
${smuleHTML([['Skoleferien', '/'], ['Sammenlign', '/sammenlign/']])}
<h1>Sammenlign skoleruta i flere kommuner</h1>
<p class="ingress">For delte familier, besteforeldre og hyttenaboer: velg to til fire kommuner og se hvilke ferier som er like, og hvilke dager alle har fri samtidig.</p>
<form class="kort sammenlign-skjema" id="sammenlign">
<div class="velgere">${[1, 2, 3, 4].map((i) => `<label>Kommune ${i}${i > 2 ? ' (valgfri)' : ''}<input list="kommuneliste" autocomplete="off" data-velg="${i}" placeholder="${['Oslo', 'Bergen', '', ''][i - 1]}"></label>`).join('')}</div>
<fieldset class="årvalg"><legend>Skoleår</legend>${ÅR.map((å, i) => `<label><input type="radio" name="år" value="${å}"${i === 0 ? ' checked' : ''}> ${skoleårTekst(å)}</label>`).join('')}</fieldset>
<button class="knapp hoved" type="submit">Sammenlign</button>
</form>
<div id="resultat" aria-live="polite"></div>
<noscript><p class="varsel info">Sammenligningen trenger JavaScript. Du kan også åpne kommunesidene og se nabokommunene der.</p></noscript>
</div>${datalist()}` }), { prioritet: '0.8' });

// ---------- kalender, om, personvern, 404 ----------
await write('kalender/index.html', layout({ title: 'Skoleruta i kalenderen – Google, Apple og Outlook', description: 'Slik legger du skoleruta for kommunen din inn i Google Kalender, iPhone og Outlook som et abonnement som oppdateres av seg selv.', canonical: '/kalender/', body: `<div class="indre smal">
${smuleHTML([['Skoleferien', '/'], ['Kalender', '/kalender/']])}
<h1>Skoleruta i kalenderen</h1>
<p class="ingress">Hver kommune har et kalenderabonnement med ferier, fridager, skolestart, siste skoledag og planleggingsdager for SFO og barnehage der kommunen publiserer dem.</p>
<form class="sok" action="/" role="search" data-sok><label for="sok-kal">Finn kommunen din</label><div class="sokrad"><input id="sok-kal" list="kommuneliste" autocomplete="off" placeholder="Skriv kommunenavn"><button class="knapp hoved" type="submit">Vis</button></div></form>
<section class="kort"><h2>Google Kalender</h2><p>Trykk «Google Kalender» på kommunesiden og bekreft «Legg til». På mobil må du gjøre det i nettleseren én gang. Etterpå vises ruta i appen. Google oppdaterer abonnementer omtrent én gang i døgnet.</p></section>
<section class="kort"><h2>iPhone, iPad og Mac</h2><p>Trykk «Apple / iPhone» og velg «Abonner». Ruta legges inn som en egen kalender du kan skru av og på.</p></section>
<section class="kort"><h2>Outlook</h2><p>Velg «Outlook.com» for privat konto eller «Outlook (jobb/skole)» for Microsoft 365. Du kan også kopiere adressen og velge «Legg til kalender» → «Abonner fra nett».</p></section>
<section class="kort"><h2>Del med besteforeldrene</h2><p>Send lenken til kommunesiden. Der kan de legge ruta inn i sin egen kalender med ett trykk. Har barna to hjem i ulike kommuner, kan dere abonnere på begge.</p></section>
<p class="liten dempet">Forslag som ikke er vedtatt, er merket «(Forslag)» i kalenderen. Kommunens vedtak gjelder alltid.</p>
</div>${datalist()}` }), { prioritet: '0.5' });

{
  const t = (å) => { const o = {}; for (const k of kommuner) o[k.år[å].status] = (o[k.år[å].status] || 0) + 1; return o; };
  const a1 = t('2026-27'), a2 = t('2027-28');
  await write('om/index.html', layout({ title: 'Om Skoleferien – kilder, kontroll og lisenser', description: 'Hvordan Skoleferien samler skoleruta for alle kommuner, hvordan datoene kontrolleres to ganger, og hvilke kilder og lisenser vi bruker.', canonical: '/om/', body: `<div class="indre smal">
${smuleHTML([['Skoleferien', '/'], ['Om', '/om/']])}
<h1>Om Skoleferien</h1>
<p class="ingress">Skoleferien samler skoleruta for grunnskolen i alle kommuner i Norge på ett sted, med kart, sammenligning og kalender. Tjenesten er gratis og har ingen innlogging.</p>
<h2 id="kontroll">Slik kontrollerer vi datoene</h2>
<ol>
<li><b>Uttrekk.</b> Vi finner skoleruta i kommunens vedtak, lokale forskrift i Lovdata eller på kommunens nettside, og leser ut skolestart, ferier, fridager, siste skoledag og planleggingsdager.</li>
<li><b>Uavhengig ny lesing.</b> En annen leser går gjennom de samme kildene på nytt uten å se det første uttrekket.</li>
<li><b>Maskinell sammenligning.</b> Et program sammenligner de to lesingene dag for dag. Der de er uenige, leser en tredje leser kilden og avgjør, eller vi merker datoen som usikker.</li>
<li><b>Automatiske tester.</b> Vi regner ut helligdagene selv og sjekker at ingen fridag faller på en helg, at ferier ligger i rimelige uker, og at antall skoledager stemmer med det kilden oppgir (vanligvis 190).</li>
</ol>
<p>Hver kommune har en status: <b>vedtatt</b> (eller kunngjort i Lovdata), <b>ikke bekreftet</b> (publisert uten at vi har funnet vedtaket), <b>forslag</b> (høring) eller <b>ikke funnet ennå</b>. Bare vedtatte datoer vises som endelige. Vi gjetter aldri: finner vi ikke en sikker kilde, står kommunen som «ikke funnet ennå».</p>
<p>Status ${datoLang(KONTROLLERT)}: for 2026/27 er ${(a1.kunngjort || 0) + (a1.vedtatt || 0)} kommuner vedtatt, ${a1.uklart || 0} ikke bekreftet, ${a1.forslag || 0} forslag og ${a1.ikke_funnet || 0} ikke funnet. For 2027/28 er ${(a2.kunngjort || 0) + (a2.vedtatt || 0)} vedtatt, ${a2.uklart || 0} ikke bekreftet, ${a2.forslag || 0} forslag og ${a2.ikke_funnet || 0} ikke funnet ennå.</p>
<h2>Kommunens vedtak gjelder alltid</h2>
<p>Vi kan ta feil, og kommunene kan endre ruta. Enkelte skoler har egne planleggingsdager. Sjekk med skolen før du bestiller reiser. Ser du en feil, kan du <a href="${REPO}/issues/new?title=${encodeURIComponent('Feil på Skoleferien')}" rel="nofollow noopener">melde den på GitHub</a>. Saken blir offentlig, så ikke skriv personopplysninger.</p>
<h2 id="kilder">Kilder og lisenser</h2>
<ul>
<li>Skolerutene er hentet fra kommunenes vedtak, lokale forskrifter (Lovdata) og nettsider. Lover, forskrifter og vedtak er unntatt fra opphavsrett (åndsverkloven § 14), og datoene er fakta. Kilden står på hver kommuneside.</li>
<li>Kommunenummer, kommunenavn og kommunegrenser: © Kartverket (Geonorge), lisens <a href="https://creativecommons.org/licenses/by/4.0/deed.no" rel="nofollow noopener">CC BY 4.0</a>. Grensene er forenklet for kartet.</li>
<li>Helligdager er beregnet av oss etter lov om helligdager og helligdagsfred.</li>
</ul>
<p>Skoleferien er ikke tilknyttet noen kommune, fylkeskommune eller offentlig etat.</p>
</div>` }), { prioritet: '0.3' });
}
await write('personvern/index.html', layout({ title: 'Personvern – Skoleferien', description: 'Skoleferien bruker ingen sporingscookies og samler ingen personopplysninger.', canonical: '/personvern/', body: `<div class="indre smal">
${smuleHTML([['Skoleferien', '/'], ['Personvern', '/personvern/']])}
<h1>Personvern</h1>
<p>Skoleferien har ingen innlogging, ingen skjemaer og ingen sporingscookies. Kommunene du velger, lagres ikke hos oss.</p>
<p>Vi teller sidevisninger med GoatCounter, som ikke bruker cookies og ikke lagrer IP-adresser. Tallene er anonyme og brukes bare til å se hvilke sider som er nyttige.</p>
<p>Kalenderabonnementene er vanlige filer. Kalenderen din henter dem direkte, uten at vi vet hvem som abonnerer.</p>
<p>«Meld feil» åpner GitHub, som har egne vilkår. Saker der er offentlige.</p>
</div>` }), { prioritet: '0.2' });
await write('404.html', layout({ title: 'Fant ikke siden – Skoleferien', description: 'Siden finnes ikke.', canonical: '/404.html', noindex: true, body: `<div class="indre smal"><h1>Fant ikke siden</h1><p>Prøv å søke etter kommunen din.</p><form class="sok" action="/" role="search" data-sok><label for="sok-404">Kommune</label><div class="sokrad"><input id="sok-404" list="kommuneliste" autocomplete="off"><button class="knapp hoved" type="submit">Vis</button></div></form></div>${datalist()}` }), { sitemap: false });

// ---------- sitemap, robots, indexnow ----------
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p]) => `<url><loc>${BASE}${u}</loc><lastmod>${KONTROLLERT}</lastmod><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`;
await write('sitemap.xml', sitemap);
await write('robots.txt', NOINDEX ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
await write('indexnow.json', JSON.stringify(urls.map(([u]) => BASE + u)));
if (!BP) await write('CNAME', DOMAIN + '\n');
console.log(`Bygget ${urls.length} sider til dist/ (${BASE}${NOINDEX ? ', NOINDEX' : ''})`);
