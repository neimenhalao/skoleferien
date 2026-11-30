export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const skoleårTekst = (å) => å.replace('-', '/20').replace(/^(\d{4})\/20(\d{2})$/, '$1/$2'); // '2026-27' → '2026/27'
export const STATUS = {
  kunngjort: { tekst: 'Vedtatt og kunngjort i Lovdata', kort: 'Vedtatt', klasse: 'ok' },
  vedtatt: { tekst: 'Vedtatt', kort: 'Vedtatt', klasse: 'ok' },
  uklart: { tekst: 'Ikke bekreftet vedtatt', kort: 'Ikke bekreftet', klasse: 'uklart' },
  forslag: { tekst: 'Forslag, ikke vedtatt', kort: 'Forslag', klasse: 'forslag' },
  ikke_funnet: { tekst: 'Ikke funnet ennå', kort: 'Ikke funnet', klasse: 'mangler' },
};
export const erEndelig = (s) => s === 'kunngjort' || s === 'vedtatt';
