// Lager statiske kalenderfiler (iCalendar, RFC 5545) for én kommune.
import { leggTil } from './lib/kalender.js';
import { FERIER } from './lib/rute.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = (s) => s.replace(/-/g, '');
// Linjer lenger enn 75 oktetter brettes (RFC 5545 3.1)
function fold(linje) {
  const b = Buffer.from(linje, 'utf8');
  if (b.length <= 75) return linje;
  const deler = [];
  let start = 0, første = true;
  while (start < b.length) {
    let lengde = første ? 75 : 74;
    let slutt = Math.min(start + lengde, b.length);
    while (slutt < b.length && (b[slutt] & 0xc0) === 0x80) slutt--; // ikke del et UTF-8-tegn
    deler.push((første ? '' : ' ') + b.slice(start, slutt).toString('utf8'));
    start = slutt; første = false;
  }
  return deler.join('\r\n');
}

const FERIENAVN = { høstferie: 'Høstferie', juleferie: 'Juleferie', vinterferie: 'Vinterferie', påskeferie: 'Påskeferie' };
const FORBEHOLD = { forslag: '(Forslag) ', uklart: '(Ikke bekreftet) ' };

// hendelser: [{start, slutt (inkl.), tittel, type}]
export function hendelser(rute, status) {
  const h = [];
  const pre = FORBEHOLD[status] || '';
  if (rute.skolestart) h.push({ start: rute.skolestart, slutt: rute.skolestart, tittel: pre + 'Skolestart', type: 'skolestart' });
  for (const f of FERIER) {
    const p = rute.ferier?.[f];
    if (p?.fra && p?.til) h.push({ start: p.fra, slutt: p.til, tittel: pre + FERIENAVN[f], type: f });
  }
  for (const a of rute.andre_fridager || []) {
    if (!a.dato || inniFerie(rute, a.dato)) continue;
    h.push({ start: a.dato, slutt: a.dato, tittel: pre + (a.type === 'planleggingsdag' ? 'Planleggingsdag (elevene har fri)' : 'Fridag for elevene'), type: 'fridag' });
  }
  if (rute.siste_skoledag) h.push({ start: rute.siste_skoledag, slutt: rute.siste_skoledag, tittel: pre + 'Siste skoledag før sommerferien', type: 'siste' });
  for (const a of rute.planleggingsdager_sfo || []) if (a.dato) h.push({ start: a.dato, slutt: a.dato, tittel: pre + 'SFO stengt (planleggingsdag)', type: 'sfo' });
  for (const a of rute.planleggingsdager_barnehage || []) if (a.dato) h.push({ start: a.dato, slutt: a.dato, tittel: pre + 'Barnehagen stengt (planleggingsdag)', type: 'barnehage' });
  return h.sort((a, b) => a.start.localeCompare(b.start));
}
export function inniFerie(rute, dato) {
  return FERIER.some((f) => { const p = rute.ferier?.[f]; return p?.fra && p?.til && dato >= p.fra && dato <= p.til; });
}

// år: [{år:'2026-27', rute, status}]
export function lagICS({ kommune, år, url, navnKalender, stempel }) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Skoleferien//Skolerute//NB', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(navnKalender)}`, 'X-WR-TIMEZONE:Europe/Oslo', `X-WR-CALDESC:${esc(`Skoleruta for ${kommune.navn} fra Skoleferien. Kommunens vedtak gjelder alltid. ${url}`)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D'];
  for (const { år: sk, rute, status } of år) {
    for (const h of hendelser(rute, status)) {
      const lenke = `${url}?utm_source=kalender#${sk}`;
      L.push('BEGIN:VEVENT',
        `UID:${kommune.nr}-${sk}-${h.type.replace(/ø/g, 'o').replace(/å/g, 'a')}-${h.start}@skoleferien`,
        `DTSTAMP:${stempel}`,
        `DTSTART;VALUE=DATE:${d8(h.start)}`,
        `DTEND;VALUE=DATE:${d8(leggTil(h.slutt, 1))}`,
        `SUMMARY:${esc(h.tittel + ' – ' + kommune.navn)}`,
        `DESCRIPTION:${esc(`Skoleruta ${sk.replace('-', '/')} for ${kommune.navn}. Se hele ruta, planleggingsdagene og kilden: ${lenke}\nKommunens vedtak gjelder alltid.`)}`,
        `URL:${lenke}`,
        'TRANSP:TRANSPARENT',
        'END:VEVENT');
    }
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
