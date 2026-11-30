// Kalenderhjelpere: datoer som 'ÅÅÅÅ-MM-DD' (UTC), helligdager beregnet selv, ISO-uker.
export const DAG = 864e5;
export const tilDato = (s) => new Date(s + 'T00:00:00Z');
export const tilStr = (d) => d.toISOString().slice(0, 10);
export const leggTil = (s, n) => tilStr(new Date(tilDato(s).getTime() + n * DAG));
export const ukedag = (s) => (tilDato(s).getUTCDay() + 6) % 7; // 0 = mandag … 6 = søndag
export const erHverdag = (s) => ukedag(s) < 5;

export function påskedag(år) {
  const a = år % 19, b = Math.floor(år / 100), c = år % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mnd = Math.floor((h + l - 7 * m + 114) / 31), dag = ((h + l - 7 * m + 114) % 31) + 1;
  return `${år}-${String(mnd).padStart(2, '0')}-${String(dag).padStart(2, '0')}`;
}

// Lovbestemte helligdager og høytidsdager (lov om helligdager og helligdagsfred + 1. og 17. mai).
export function helligdager(år) {
  const p = påskedag(år);
  return [
    [`${år}-01-01`, '1. nyttårsdag'],
    [leggTil(p, -7), 'Palmesøndag'],
    [leggTil(p, -3), 'Skjærtorsdag'],
    [leggTil(p, -2), 'Langfredag'],
    [p, '1. påskedag'],
    [leggTil(p, 1), '2. påskedag'],
    [`${år}-05-01`, 'Offentlig høytidsdag (1. mai)'],
    [`${år}-05-17`, 'Grunnlovsdag (17. mai)'],
    [leggTil(p, 39), 'Kristi himmelfartsdag'],
    [leggTil(p, 49), '1. pinsedag'],
    [leggTil(p, 50), '2. pinsedag'],
    [`${år}-12-25`, '1. juledag'],
    [`${år}-12-26`, '2. juledag'],
  ].sort((a, b) => a[0].localeCompare(b[0]));
}
const hdCache = new Map();
export function erHelligdag(s) {
  const år = +s.slice(0, 4);
  if (!hdCache.has(år)) hdCache.set(år, new Map(helligdager(år)));
  return hdCache.get(år).get(s) || null;
}

export function* dager(fra, til) {
  for (let d = fra; d <= til; d = leggTil(d, 1)) yield d;
}

export function isoUke(s) {
  const d = tilDato(s);
  const t = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * DAG);
  const år = t.getUTCFullYear();
  const j4 = new Date(Date.UTC(år, 0, 4));
  return 1 + Math.round((t - j4) / DAG / 7 - (3 - ((j4.getUTCDay() + 6) % 7)) / 7);
}
export function mandagIUke(år, uke) {
  const j4 = new Date(Date.UTC(år, 0, 4));
  return tilStr(new Date(j4.getTime() - ((j4.getUTCDay() + 6) % 7) * DAG + (uke - 1) * 7 * DAG));
}

const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const MNDK = ['jan.', 'feb.', 'mars', 'april', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];
const UKEDAG = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];
export const ukedagNavn = (s) => UKEDAG[ukedag(s)];
export const datoLang = (s) => `${+s.slice(8, 10)}. ${MND[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
export const datoKort = (s, medÅr = false) => `${+s.slice(8, 10)}. ${MNDK[+s.slice(5, 7) - 1]}${medÅr ? ' ' + s.slice(0, 4) : ''}`;
export function periode(fra, til, medÅr = false) {
  if (!fra || !til) return '';
  if (fra === til) return `${ukedagNavn(fra)} ${datoKort(fra, medÅr)}`;
  if (fra.slice(0, 7) === til.slice(0, 7)) return `${+fra.slice(8, 10)}.–${datoKort(til, medÅr)}`;
  if (fra.slice(0, 4) === til.slice(0, 4)) return `${datoKort(fra)}–${datoKort(til, medÅr)}`;
  return `${datoKort(fra, true)}–${datoKort(til, true)}`;
}
export const månedNavn = (i) => MND[i];
