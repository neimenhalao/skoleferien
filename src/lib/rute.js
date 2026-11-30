// Beregninger på én skolerute (samme format som data/uttrekk og data/kontroll).
import { dager, erHverdag, erHelligdag, isoUke } from './kalender.js';

export const FERIER = ['høstferie', 'juleferie', 'vinterferie', 'påskeferie'];
export const STATUSRANG = { kunngjort: 4, vedtatt: 3, uklart: 2, forslag: 1, ikke_funnet: 0 };

// Hverdager uten undervisning (ferier + andre fridager), uten helligdager, innenfor skoleåret.
export function elevfrie(r) {
  const s = new Set();
  const legg = (d) => { if (erHverdag(d) && !erHelligdag(d)) s.add(d); };
  for (const f of Object.values(r.ferier || {})) if (f && f.fra && f.til && f.fra <= f.til) for (const d of dager(f.fra, f.til)) legg(d);
  for (const a of r.andre_fridager || []) if (a && a.dato) legg(a.dato);
  if (r.skolestart && r.siste_skoledag) for (const d of [...s]) if (d < r.skolestart || d > r.siste_skoledag) s.delete(d);
  return s;
}

// Antall elevdager regnet ut selv fra datoene (null hvis skolestart/siste skoledag mangler).
export function skoledager(r) {
  if (!r.skolestart || !r.siste_skoledag) return null;
  const fri = elevfrie(r);
  let n = 0;
  for (const d of dager(r.skolestart, r.siste_skoledag)) if (erHverdag(d) && !erHelligdag(d) && !fri.has(d)) n++;
  return n;
}

// Uke(r) for en ferie, f.eks. [8] eller [7, 8]
export function uker(f) {
  if (!f || !f.fra || !f.til) return [];
  const u = new Set();
  for (const d of dager(f.fra, f.til)) if (erHverdag(d)) u.add(isoUke(d));
  return [...u];
}
export const ukeSpenn = (f) => { const u = uker(f); return u.length > 2 ? `${u[0]}–${u[u.length - 1]}` : u.join(' og '); };
export const ukeTekst = (f) => { const u = ukeSpenn(f); return u ? 'uke ' + u : ''; };

// Hovedferieuke for vinter/høst: uka med flest fridager (for kart og sammenligning)
export function hovedUke(f) {
  if (!f || !f.fra || !f.til) return null;
  const t = new Map();
  for (const d of dager(f.fra, f.til)) if (erHverdag(d)) t.set(isoUke(d), (t.get(isoUke(d)) || 0) + 1);
  let best = null, n = 0;
  for (const [u, c] of t) if (c > n) { best = u; n = c; }
  return best;
}
