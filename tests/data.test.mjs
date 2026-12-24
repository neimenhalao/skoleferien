// Automatiske tester av skoleruta. Feiler en test, publiseres ingenting (se .github/workflows/deploy.yml).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { påskedag, helligdager, erHverdag, erHelligdag, isoUke, ukedag } from '../src/lib/kalender.js';
import { skoledager, hovedUke, FERIER, STATUSRANG } from '../src/lib/rute.js';
import { lagICS } from '../src/ics.js';
import { kildeLinje, kommuneSporsmal } from '../src/lib/sporsmal.js';

const D = JSON.parse(readFileSync(new URL('../data/skoleruter.json', import.meta.url), 'utf8'));
const ÅR = ['2026-27', '2027-28'];
const brukte = Object.values(D.ruter).filter((r) => r.kommuner.length);

// Kjente avvik mellom oppgitt og utregnet antall skoledager. Hver har en forklaring fra kilden.
const KJENTE_DAGAVVIK = {
  'vardo-2027-28': 'Kommunens nettside og Lovdata-forskriften er uenige; vi bruker Lovdata.',
  'kautokeino-2026-27': 'Fargekalender uten tekst; merket usikker.',
  'gamvik-2026-27': 'To elevfrie planleggingsdager uten fastsatt dato (november og april).',
  'tana-2026-27': 'Én elevfri dag i april uten navn i kilden; noen dager settes per skole.',
  'ringebu-2026-27': 'Obligatorisk skoledag lørdag 6.3.2027 (World Cup i Kvitfjell) teller med i kildens 190.',
  'bronnoy-2026-27': 'Kildens dagtall og «juleferie fra 18.12» er inkonsistente; tredje lesing ikke gjort.',
  'vevelstad-2026-27': 'Kilden teller 21 skoledager i april (22 hverdager) uten å nevne en fridag.',
  'eigersund-2027-28': 'Hver skole har egne planleggingsdager i tillegg.',
  'hjartdal-2026-27': 'En avspaseringsdag for et kveldsarrangement uten dato.',
  'nissedal-2026-27': 'Kildens 190 inkluderer en kveldsdag.',
  'royrvik-2026-27': 'Ruta er et lavoppløselig bilde; én dag avviker.',
  'skaun-2027-28': 'Forskriften nevner ikke fri 26.1.2028 (som fylket har), men oppgir 190.',
  'hitra-2027-28': 'Første skoledag etter jul er uavklart i kilden (4. eller 5. januar); merket usikker.',
};
// Vinterferie utenfor uke 7–10 som er riktig gjengitt fra kilden
const KJENTE_UKER = { 'narvik-2027-28': 'Narvik har vinterferie 3.–7. april 2028, rett før påske (vedtatt 29.10.2026).' };

test('helligdager beregnes riktig', () => {
  assert.equal(påskedag(2024), '2024-03-31');
  assert.equal(påskedag(2025), '2025-04-20');
  assert.equal(påskedag(2026), '2026-04-05');
  assert.equal(påskedag(2027), '2027-03-28');
  assert.equal(påskedag(2028), '2028-04-16');
  const h27 = Object.fromEntries(helligdager(2027).map(([d, n]) => [n, d]));
  assert.equal(h27['Kristi himmelfartsdag'], '2027-05-06');
  assert.equal(h27['2. pinsedag'], '2027-05-17');
  assert.equal(h27.Langfredag, '2027-03-26');
  assert.equal(isoUke('2027-02-22'), 8);
  assert.equal(isoUke('2026-12-28'), 53);
  assert.equal(isoUke('2028-01-03'), 1);
  assert.equal(ukedag('2027-02-22'), 0);
});

test('alle 357 kommuner med unike nummer og adresser', () => {
  assert.equal(D.kommuner.length, 357);
  assert.equal(new Set(D.kommuner.map((k) => k.nr)).size, 357);
  assert.equal(new Set(D.kommuner.map((k) => k.slug)).size, 357);
  for (const k of D.kommuner) assert.match(k.slug, /^[a-z0-9-]+$/, k.navn);
});

test('hver kommune har gyldig status, rute og kilde', () => {
  for (const k of D.kommuner) for (const å of ÅR) {
    const a = k.år[å];
    assert.ok(a.status in STATUSRANG, `${k.navn} ${å}: ukjent status ${a.status}`);
    if (a.status === 'ikke_funnet') { assert.equal(a.rute, null, `${k.navn} ${å}`); continue; }
    assert.ok(a.rute && D.ruter[a.rute], `${k.navn} ${å}: rute mangler`);
    assert.equal(D.ruter[a.rute].skoleår, å, `${k.navn} ${å}: rute for feil skoleår`);
    assert.ok((D.ruter[a.rute].kilder || []).length || a.kilde, `${k.navn} ${å}: ingen kilde`);
    assert.ok(a.kontrollert, `${k.navn}: mangler kontrolldato`);
  }
});

test('datoer ligger på hverdager, ikke på helligdager, og innenfor skoleåret', () => {
  for (const r of brukte) {
    const [a] = r.skoleår.split('-').map(Number);
    const inni = (d) => d >= `${a}-08-01` && d <= `${a + 1}-06-30`;
    for (const felt of ['skolestart', 'siste_skoledag']) if (r[felt]) {
      assert.ok(erHverdag(r[felt]) && !erHelligdag(r[felt]), `${r.id}: ${felt} ${r[felt]} er ikke en skoledag`);
      assert.ok(inni(r[felt]), `${r.id}: ${felt} utenfor skoleåret`);
    }
    if (r.skolestart) assert.ok(r.skolestart <= `${a}-08-31`, `${r.id}: skolestart etter august`);
    if (r.siste_skoledag) assert.ok(r.siste_skoledag >= `${a + 1}-06-10`, `${r.id}: siste skoledag før 10. juni`);
    for (const f of FERIER) {
      const p = r.ferier?.[f];
      if (!p?.fra) continue;
      assert.ok(erHverdag(p.fra), `${r.id}: ${f} starter på helg`);
      if (p.til) { assert.ok(p.fra <= p.til, `${r.id}: ${f} slutter før den starter`); assert.ok(erHverdag(p.til), `${r.id}: ${f} slutter på helg`); }
      assert.ok(inni(p.fra), `${r.id}: ${f} utenfor skoleåret`);
    }
    for (const x of r.andre_fridager || []) {
      assert.ok(erHverdag(x.dato), `${r.id}: fridag ${x.dato} er en helg`);
      assert.ok(inni(x.dato), `${r.id}: fridag ${x.dato} utenfor skoleåret`);
    }
  }
});

test('feriene ligger i riktige uker', () => {
  for (const r of brukte) {
    const [a] = r.skoleår.split('-').map(Number);
    const h = hovedUke(r.ferier?.høstferie);
    if (h != null) assert.ok(h >= 39 && h <= 42, `${r.id}: høstferie i uke ${h}`);
    const v = hovedUke(r.ferier?.vinterferie);
    if (v != null && !KJENTE_UKER[r.id]) assert.ok(v >= 7 && v <= 10, `${r.id}: vinterferie i uke ${v}`);
    const j = r.ferier?.juleferie;
    if (j?.fra) {
      assert.ok(j.fra >= `${a}-12-15` && j.fra <= `${a}-12-24`, `${r.id}: juleferien starter ${j.fra}`);
      if (j.til) assert.ok(j.til >= `${a}-12-31` && j.til <= `${a + 1}-01-07`, `${r.id}: juleferien slutter ${j.til}`);
    }
    const p = r.ferier?.påskeferie;
    if (p?.fra && p?.til) {
      const påske = påskedag(a + 1);
      assert.ok(p.fra <= påske && p.til >= påske, `${r.id}: påskeferien ${p.fra}–${p.til} omfatter ikke påskedag ${påske}`);
    }
  }
});

test('antall skoledager er rimelig og stemmer med kilden', () => {
  for (const r of brukte) {
    const n = skoledager(r);
    if (n == null || r.usikker) continue;
    if (!r.planleggingsdager_per_skole) assert.ok(n >= 183 && n <= 193, `${r.id}: ${n} skoledager`);
    if (r.skoledager && n !== r.skoledager && !KJENTE_DAGAVVIK[r.id] && !r.planleggingsdager_per_skole) assert.fail(`${r.id}: kilden sier ${r.skoledager}, datoene gir ${n}`);
  }
});

test('alle endelige ruter er lest minst to ganger', () => {
  for (const k of D.kommuner) for (const å of ÅR) {
    const a = k.år[å];
    if (a.status === 'ikke_funnet') continue;
    assert.ok(D.ruter[a.rute].lesinger >= 2, `${k.navn} ${å}: bare lest én gang`);
  }
});

test('ICS-filen er gyldig', () => {
  const k = D.kommuner.find((x) => x.nr === '0301');
  const r = D.ruter[k.år['2026-27'].rute];
  const ics = lagICS({ kommune: k, år: [{ år: '2026-27', rute: r, status: 'vedtatt' }], url: 'https://eksempel.no/skolerute/oslo/', navnKalender: 'Skolerute Oslo', stempel: '20261130T000000Z' });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, (ics.match(/END:VEVENT/g) || []).length);
  for (const linje of ics.split('\r\n')) assert.ok(Buffer.byteLength(linje) <= 75, 'for lang linje: ' + linje);
  assert.match(ics, /SUMMARY:Vinterferie – Oslo/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270222\r\nDTEND;VALUE=DATE:20270227/);
  assert.match(ics, /eksempel\.no\/skolerute\/oslo\//);
});

test('spørsmål, svar og kildelinje på kommunesidene er ærlige om status', () => {
  const FORBEHOLD = { forslag: /forslag/, uklart: /ikke (fått )?bekreftet/ };
  for (const k of D.kommuner) {
    const linje = kildeLinje(k, D.ruter);
    const spm = kommuneSporsmal(k, D.ruter, D.kommuner.filter((x) => x.fylkenr === k.fylkenr && x !== k).slice(0, 8));
    assert.ok(spm.length >= 2 && spm.length <= 6, `${k.navn}: ${spm.length} spørsmål`);
    for (const [q, a] of [...spm, ['kilde', linje]]) assert.doesNotMatch(q + a, /undefined|null|NaN|\[object/, `${k.navn}: ${q}`);
    const finn = (re) => spm.find(([q]) => re.test(q))?.[1];
    const status = finn(/vedtatt\?$/);
    for (const [å, navn] of [['2026-27', '2026/27'], ['2027-28', '2027/28']]) {
      const { status: s, kontrollert } = k.år[å];
      assert.ok(linje.includes(`datetime="${kontrollert}"`), `${k.navn}: kontrolldato`);
      assert.equal(status.includes(`Ruta for ${navn} er vedtatt`), s === 'vedtatt' || s === 'kunngjort', `${k.navn} ${å}: status`);
      assert.equal(status.includes(`For ${navn} har vi ikke funnet`), s === 'ikke_funnet', `${k.navn} ${å}: ikke funnet`);
      if (FORBEHOLD[s]) for (const [q, a] of spm.filter(([q]) => (å === '2027-28') === /skolestart og høstferie/.test(q))) assert.match(a, FORBEHOLD[s], `${k.navn}: «${q}» mangler forbehold`);
    }
    if (k.år['2026-27'].status === 'ikke_funnet') {
      assert.match(finn(/vinterferien/), /vet vi ikke sikkert/, k.navn);
      assert.equal(finn(/påskeferien|sommerferien|planleggingsdager/), undefined, k.navn);
    }
    if (k.år['2027-28'].status === 'ikke_funnet') assert.equal(finn(/skolestart/), undefined, k.navn);
  }
  const oslo = kommuneSporsmal(D.kommuner.find((k) => k.nr === '0301'), D.ruter, []);
  assert.match(oslo[0][1], /uke 8, fra mandag 22\. februar til fredag 26\. februar 2027/);
  assert.match(oslo[1][1], /Første skoledag etter påske er onsdag 31\. mars/);
});
