// Kilde og kontrolldato øverst på kommunesiden, og spørsmål og svar regnet ut fra kommunens egne data.
// Hvert svar må kunne stå alene (det brukes også i FAQPage), så forbeholdet for ruter som ikke er vedtatt, står i svaret.
import { esc, erEndelig } from './fmt.js';
import { ukedagNavn, datoLang, leggTil, erHverdag, erHelligdag, ukedag } from './kalender.js';
import { elevfrie, hovedUke, skoledager, ukeSpenn } from './rute.js';
import { inniFerie } from '../ics.js';

export const ogListe = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} og ${l[l.length - 1]}`);
const dagMnd = (d) => datoLang(d).replace(/ \d{4}$/, '');
const dagFull = (d) => `${ukedagNavn(d)} ${dagMnd(d)}`;
const vert = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const funnet = (k, å, ruter) => (k.år[å].status !== 'ikke_funnet' && k.år[å].rute ? ruter[k.år[å].rute] : null);

// Hvem som har publisert kilden: kommunen selv, Lovdata, eller dokumentets egen tittel når fila ligger et annet sted.
export function kildeNavn(k, å, ruter) {
  const url = k.år[å].kilde;
  const h = vert(url);
  if (h === 'lovdata.no') return 'lokal forskrift i Lovdata';
  if (h === vert(k.kilde_kommune) || h.endsWith('.kommune.no')) return `${k.navn} kommune`;
  return funnet(k, å, ruter)?.kilder?.find((x) => x.url === url)?.tittel || h;
}

export function kildeLinje(k, ruter) {
  const tid = (d) => `<time datetime="${d}">${datoLang(d)}</time>`;
  const linjer = [['2026-27', '2026/27'], ['2027-28', '2027/28']].map(([å, navn]) => {
    const o = k.år[å];
    if (!funnet(k, å, ruter)) return `<b>${navn}:</b> ingen sikker kilde funnet, sist kontrollert ${tid(o.kontrollert)}`;
    const s = o.status === 'forslag' ? ' (forslag, ikke vedtatt)' : o.status === 'uklart' ? ' (ikke bekreftet vedtatt)' : ruter[o.rute].usikker ? ' (noen datoer er usikre)' : '';
    return `<b>Kilde ${navn}:</b> <a href="${esc(o.kilde)}" rel="nofollow noopener" target="_blank">${esc(kildeNavn(k, å, ruter))}</a>${s}, kontrollert ${tid(o.kontrollert)}`;
  });
  return `<p class="kildetopp">${linjer.join('<br>')}</p>`;
}

function forbehold(r, status) {
  const a = [];
  if (status === 'forslag') a.push('Dette er et forslag som ikke er vedtatt, så datoene kan bli endret.');
  if (status === 'uklart') a.push('Vi har ikke fått bekreftet at ruta er vedtatt, så sjekk datoene med skolen.');
  if (r.usikker) a.push('Noen av datoene i ruta er usikre, så sjekk dem med skolen.');
  return a.length ? ' ' + a.join(' ') : '';
}
// Første dag med undervisning etter en ferie, slik ruta er registrert.
function tilbake(r, til) {
  const fri = elevfrie(r);
  let d = leggTil(til, 1);
  while (!erHverdag(d) || erHelligdag(d) || fri.has(d)) d = leggTil(d, 1);
  return d;
}
const fraTil = (f) => (f.fra === f.til ? dagFull(f.fra) : `fra ${dagFull(f.fra)} til ${dagFull(f.til)}`);

function naboSvar(k, naboer, ruter, uke) {
  const kjent = naboer.map((n) => { const r = funnet(n, '2026-27', ruter); return { n, u: hovedUke(r?.ferier?.vinterferie), merke: r?.usikker ? ' (usikre datoer)' : erEndelig(n.år['2026-27'].status) ? '' : ' (ikke bekreftet)' }; }).filter((x) => x.u != null);
  if (!kjent.length) return '';
  const navn = (l) => ogListe(l.map((x) => `<a href="/skolerute/${x.n.slug}/">${esc(x.n.navn)}</a>${x.merke}`));
  const uker = [...new Set(kjent.map((x) => x.u))].sort((a, b) => a - b);
  const perUke = (us) => ogListe(us.map((u) => `uke ${u} i ${navn(kjent.filter((x) => x.u === u))}`));
  if (uke == null) return ` I kommunene rundt er vinterferien i ${perUke(uker)}, men det sier ikke sikkert hva som gjelder i ${esc(k.navn)}.`;
  const andre = uker.filter((u) => u !== uke);
  if (!andre.length) return ` Kommunene rundt har ferie i samme uke: ${navn(kjent)}.`;
  const like = kjent.filter((x) => x.u === uke);
  return ` ${like.length ? `Samme uke har ${navn(like)}.` : 'Ingen av de nærmeste kommunene har ferie i samme uke.'} Andre uker i nærheten: ${perUke(andre)}.`;
}

// → [[spørsmål, svar som HTML]]
export function kommuneSporsmal(k, ruter, naboer) {
  const N = esc(k.navn);
  const s1 = k.år['2026-27'].status, s2 = k.år['2027-28'].status;
  const r1 = funnet(k, '2026-27', ruter), r2 = funnet(k, '2027-28', ruter);
  const ut = [];

  const v = r1?.ferier?.vinterferie;
  if (v?.fra && v.til) {
    const helg = ukedag(v.fra) === 0 && ukedag(v.til) === 4 ? ` Med helgene er det skolefri fra lørdag ${dagMnd(leggTil(v.fra, -2))} til søndag ${dagMnd(leggTil(v.til, 2))}.` : '';
    ut.push([`Når er vinterferien 2027 i ${k.navn}?`, `Vinterferien i ${N} er i uke ${ukeSpenn(v)}, ${fraTil(v)} 2027.${helg}${forbehold(r1, s1)}${naboSvar(k, naboer, ruter, hovedUke(v))}`]);
  } else {
    ut.push([`Når er vinterferien 2027 i ${k.navn}?`, `Det vet vi ikke sikkert. Vi har ikke funnet en sikker kilde for skoleruta 2026/27 i ${N}, og vi gjetter ikke.${naboSvar(k, naboer, ruter, null)}${k.kilde_kommune ? ` Sjekk <a href="${esc(k.kilde_kommune)}" rel="nofollow noopener" target="_blank">kommunens nettside</a> eller spør skolen.` : ' Spør skolen.'}`]);
  }

  const p = r1?.ferier?.påskeferie;
  if (p?.fra && p.til) {
    const t = r1.usikker ? '' : ` Første skoledag etter påske er ${dagFull(tilbake(r1, p.til))} etter ruta.`;
    ut.push([`Når er påskeferien 2027 i ${k.navn}?`, `Elevene i ${N} har påskeferie ${fraTil(p)} 2027.${t}${forbehold(r1, s1)}`]);
  }

  if (r1?.siste_skoledag) ut.push([`Når starter sommerferien 2027 i ${k.navn}?`, `Siste skoledag i ${N} er ${dagFull(r1.siste_skoledag)} 2027. Sommerferien starter dagen etter.${forbehold(r1, s1)}`]);

  const h = r2?.ferier?.høstferie;
  if (r2 && (r2.skolestart || (h?.fra && h.til))) {
    const start = r2.skolestart ? `Første skoledag etter sommeren er ${dagFull(r2.skolestart)} 2027.` : 'Kilden oppgir ikke første skoledag etter sommeren 2027.';
    const høst = h?.fra && h.til ? ` Høstferien er i uke ${ukeSpenn(h)}, ${fraTil(h)} 2027.` : '';
    ut.push([`Når er skolestart og høstferie i ${k.navn} i 2027?`, `${start}${høst}${forbehold(r2, s2)}`]);
  }

  if (r1) {
    const fri = [...new Set((r1.andre_fridager || []).map((a) => a.dato).filter((d) => d && !inniFerie(r1, d)))].sort();
    const sfo = [...new Set((r1.planleggingsdager_sfo || []).map((a) => a.dato).filter(Boolean))].sort();
    const medÅr = (l) => ['2026', '2027'].map((å) => [å, l.filter((d) => d.startsWith(å))]).filter(([, x]) => x.length).map(([å, x]) => `${ogListe(x.map(dagFull))} ${å}`).join(', og ');
    const a = [fri.length ? `Utenom feriene og helligdagene har elevene i ${N} fri ${medÅr(fri)}.` : `Vi har ikke registrert andre felles fridager i ${N} enn feriene og helligdagene.`];
    if (r1.planleggingsdager_per_skole) a.push('Skolene kan ha egne planleggingsdager i tillegg, så spør skolen.');
    if (sfo.length) a.push(`SFO er stengt på grunn av planlegging ${medÅr(sfo)}.`);
    if (r1.planleggingsdager_sfo_usikre?.length) a.push('Noen planleggingsdager for SFO er bare funnet i én av to lesinger og er utelatt her.');
    const n = skoledager(r1);
    if (n != null && r1.skoledager && n !== r1.skoledager && !r1.planleggingsdager_per_skole) a.push('Antall skoledager i kilden stemmer ikke helt med datoene, så en fridag kan mangle eller være flyttet.');
    ut.push([`Hvilke planleggingsdager og andre fridager har elevene i ${k.navn} i 2026/27?`, a.join(' ') + forbehold(r1, s1)]);
  }

  const status = (å, navn, r, s) => {
    const lenke = r ? ` Kilden er <a href="${esc(k.år[å].kilde)}" rel="nofollow noopener" target="_blank">${esc(kildeNavn(k, å, ruter))}</a>.` : '';
    const usikker = r?.usikker ? ` ${esc(r.usikker)}` : '';
    if (!r) return `For ${navn} har vi ikke funnet en sikker kilde.`;
    if (s === 'forslag') return `Ruta for ${navn} er et forslag. Vi har ikke funnet et vedtak.${lenke}${usikker}`;
    if (s === 'uklart') return `Ruta for ${navn} er ikke bekreftet. Vi har ikke funnet et vedtak eller en tydelig bekreftelse på at den gjelder.${lenke}${usikker}`;
    return `Ruta for ${navn} er vedtatt${s === 'kunngjort' ? ' og kunngjort i Lovdata' : ''}.${lenke}${usikker}`;
  };
  const d1 = k.år['2026-27'].kontrollert, d2 = k.år['2027-28'].kontrollert;
  ut.push([`Er skoleruta i ${k.navn} vedtatt?`, `${status('2026-27', '2026/27', r1, s1)} ${status('2027-28', '2027/28', r2, s2)} Vi kontrollerte dette ${d1 === d2 ? datoLang(d1) : `${datoLang(d1)} (2026/27) og ${datoLang(d2)} (2027/28)`}.`]);
  return ut;
}
