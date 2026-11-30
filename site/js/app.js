// Skoleferien – søk, kart, nedtelling, deling og sammenligning. Ingen cookies, ingen lagring.
(function () {
  'use strict';
  var css = document.querySelector('link[rel="stylesheet"][href*="/css/stil.css"]');
  var BP = css ? css.getAttribute('href').split('/css/stil.css')[0] : '';
  var cache = {};
  function hent(sti) {
    if (!cache[sti]) cache[sti] = fetch(BP + sti).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[sti];
  }
  function norm(s) { return (s || '').toLowerCase().trim().replace(/\s+/g, ' '); }
  function slugFra(liste, tekst) {
    var t = norm(tekst);
    if (!t) return null;
    var treff = liste.filter(function (x) { return norm(x[0]) === t; });
    if (!treff.length) treff = liste.filter(function (x) { return norm(x[0]).indexOf(t) === 0; });
    return treff.length ? treff[0][1] : null;
  }

  // ---------- søk ----------
  document.querySelectorAll('form[data-sok]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = f.querySelector('input');
      hent('/data/sok.json').then(function (liste) {
        var s = slugFra(liste, inp.value);
        var feil = f.querySelector('.sokfeil');
        if (s) { location.href = BP + '/skolerute/' + s + '/'; return; }
        if (!feil) { feil = document.createElement('p'); feil.className = 'sokfeil'; feil.setAttribute('role', 'status'); f.appendChild(feil); }
        feil.textContent = 'Fant ingen kommune med det navnet. Prøv å skrive starten på navnet.';
      });
    });
  });

  // ---------- kart: verktøytips ----------
  document.querySelectorAll('.kartkol').forEach(function (kol) {
    var tips = kol.querySelector('.tips');
    if (!tips) return;
    kol.addEventListener('mousemove', function (e) {
      var p = e.target.closest && e.target.closest('path');
      if (!p) { tips.hidden = true; return; }
      var t = p.querySelector('title');
      tips.textContent = t ? t.textContent : '';
      var r = kol.getBoundingClientRect();
      var x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
      if (x > r.width - 200) x = e.clientX - r.left - 200;
      tips.style.left = x + 'px'; tips.style.top = y + 'px';
      tips.hidden = false;
    });
    kol.addEventListener('mouseleave', function () { tips.hidden = true; });
  });

  // ---------- forsidekart: bytt ferie ----------
  var kd = document.getElementById('kartdata');
  if (kd) {
    var data = JSON.parse(kd.textContent);
    var kart = document.getElementById('hovedkart');
    var tittel = document.getElementById('kart-tittel');
    var forkl = document.querySelector('.kartforklaring');
    var lenke = document.querySelector('.kartlenke');
    document.querySelectorAll('[data-kart]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = b.getAttribute('data-kart');
        document.querySelectorAll('[data-kart]').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        var d = data.data[n];
        kart.querySelectorAll('a[data-k]').forEach(function (a) {
          var v = d[a.getAttribute('data-k')];
          var p = a.querySelector('path');
          if (!v) return;
          p.setAttribute('class', v[0]);
          var t = p.querySelector('title');
          if (t) t.textContent = t.textContent.split(':')[0] + ': ' + v[1];
        });
        tittel.textContent = b.getAttribute('data-tittel');
        forkl.innerHTML = data.forklaring[n];
        lenke.setAttribute('href', BP + b.getAttribute('data-side'));
        lenke.textContent = 'Se alle kommuner: ' + b.textContent.toLowerCase();
      });
    });
  }

  // ---------- nedtelling til neste fri ----------
  var neste = document.querySelector('.neste[data-hendelser]');
  if (neste) {
    var h = JSON.parse(neste.getAttribute('data-hendelser'));
    var idag = new Date(); var iso = new Date(idag.getTime() - idag.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    var nå = h.filter(function (x) { return x[0] <= iso && x[1] >= iso; })[0];
    var kom = h.filter(function (x) { return x[0] > iso; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; })[0];
    var dagerTil = function (d) { return Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(iso + 'T00:00:00Z')) / 864e5); };
    var fmt = function (d) { var m = ['jan.', 'feb.', 'mars', 'april', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.']; return (+d.slice(8, 10)) + '. ' + m[+d.slice(5, 7) - 1]; };
    if (nå) { neste.innerHTML = 'Nå: <b>' + nå[2] + '</b> til og med ' + fmt(nå[1]) + '.'; neste.hidden = false; }
    else if (kom) { var n = dagerTil(kom[0]); neste.innerHTML = 'Neste: <b>' + kom[2] + '</b> ' + fmt(kom[0]) + (kom[1] !== kom[0] ? '–' + fmt(kom[1]) : '') + ' (om ' + n + (n === 1 ? ' dag' : ' dager') + ').'; neste.hidden = false; }
  }

  // ---------- kopier og del ----------
  document.querySelectorAll('[data-kopier]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-kopier');
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Kopiert!'; }, function () { var i = b.parentNode.querySelector('input'); if (i) { i.select(); } });
    });
  });
  document.querySelectorAll('[data-del]').forEach(function (b) {
    b.addEventListener('click', function () {
      var tekst = b.getAttribute('data-del'), url = b.getAttribute('data-del-url');
      if (navigator.share) { navigator.share({ title: document.title, text: tekst, url: url }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(tekst) : Promise.reject()).then(function () { b.textContent = 'Lenke kopiert!'; }, function () { prompt('Kopier lenken:', url); });
    });
  });

  // ---------- sammenlign ----------
  var skjema = document.getElementById('sammenlign');
  if (skjema) {
    var NAVN = { h: 'Høstferie', j: 'Juleferie', v: 'Vinterferie', p: 'Påskeferie' };
    var M = ['jan.', 'feb.', 'mars', 'april', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];
    var dk = function (d) { return (+d.slice(8, 10)) + '. ' + M[+d.slice(5, 7) - 1]; };
    var per = function (p) { return p && p[0] ? (p[1] && p[1] !== p[0] ? dk(p[0]) + '–' + dk(p[1]) : dk(p[0])) : '–'; };
    var plus = function (d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); };
    var hverdag = function (d) { var w = new Date(d + 'T00:00:00Z').getUTCDay(); return w > 0 && w < 6; };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var STATUS = { kunngjort: 'vedtatt', vedtatt: 'vedtatt', uklart: 'ikke bekreftet', forslag: 'forslag', ikke_funnet: 'ikke funnet ennå' };
    function fri(y, hd) {
      var s = {};
      Object.keys(y.fe || {}).forEach(function (f) { var p = y.fe[f]; if (!p[0] || !p[1]) return; for (var d = p[0]; d <= p[1]; d = plus(d, 1)) if (hverdag(d) && !hd[d]) s[d] = NAVN[f]; });
      (y.af || []).forEach(function (d) { if (!hd[d]) s[d] = 'fridag'; });
      return s;
    }
    // Slår sammen påfølgende fridager (helger og helligdager hoppes over) med samme nøkkel
    function perioder(dager, hd, nøkkel) {
      var l = dager.slice().sort(), ut = [], start = null, forr = null, nk = null;
      nøkkel = nøkkel || function () { return ''; };
      l.forEach(function (d) {
        if (forr) {
          var neste = plus(forr, 1);
          while ((!hverdag(neste) || hd[neste]) && neste < d) neste = plus(neste, 1);
          if (neste === d && nøkkel(d) === nk) { forr = d; return; }
          ut.push([start, forr]);
        }
        start = d; forr = d; nk = nøkkel(d);
      });
      if (start) ut.push([start, forr]);
      return ut;
    }
    function vis(alle) {
      var hd = {}; alle.hd.forEach(function (d) { hd[d] = 1; });
      var valgt = [].slice.call(skjema.querySelectorAll('[data-velg]')).map(function (i) { return i.value; });
      hent('/data/sok.json').then(function (liste) {
        var slugs = valgt.map(function (v) { return slugFra(liste, v); }).filter(Boolean);
        var nr = slugs.map(function (s) { return Object.keys(alle.k).filter(function (n) { return alle.k[n].s === s; })[0]; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
        var res = document.getElementById('resultat');
        if (nr.length < 2) { res.innerHTML = '<p class="varsel info">Velg minst to kommuner.</p>'; return; }
        var år = skjema.querySelector('input[name="år"]:checked').value;
        history.replaceState(null, '', '?k=' + nr.join(',') + '&ar=' + år);
        var ys = nr.map(function (n) { return alle.k[n].y[år] || { st: 'ikke_funnet' }; });
        var html = '<div class="kort"><h2>Skoleåret ' + år.replace('-', '/') + '</h2><div class="tabellramme"><table class="sammen"><thead><tr><th scope="col"></th>' + nr.map(function (n, i) { return '<th scope="col"><a href="' + BP + '/skolerute/' + alle.k[n].s + '/">' + esc(alle.k[n].n) + '</a><br><small class="dempet">' + STATUS[ys[i].st] + '</small></th>'; }).join('') + '</tr></thead><tbody>';
        var rad = function (navn, verdier) { var like = verdier.every(function (v) { return v === verdier[0]; }) && verdier[0] !== '–'; return '<tr><th scope="row">' + navn + '</th>' + verdier.map(function (v) { return '<td class="' + (v === '–' ? '' : like ? 'lik' : 'ulik') + '">' + esc(v) + '</td>'; }).join('') + '</tr>'; };
        html += rad('Skolestart', ys.map(function (y) { return y.sk ? dk(y.sk) : '–'; }));
        ['h', 'j', 'v', 'p'].forEach(function (f) { html += rad(NAVN[f], ys.map(function (y) { return y.fe && y.fe[f] ? per(y.fe[f]) : '–'; })); });
        html += rad('Siste skoledag', ys.map(function (y) { return y.ss ? dk(y.ss) : '–'; }));
        html += '</tbody></table></div><p class="liten dempet">Grønn: likt i alle. Gul: ulikt.</p>';
        var sett = ys.map(function (y) { return y.st === 'ikke_funnet' ? null : fri(y, hd); });
        if (sett.some(function (s) { return !s; })) { html += '<p class="varsel info">Vi mangler ruta for minst én av kommunene dette skoleåret.</p></div>'; res.innerHTML = html; return; }
        var alleDager = {}; sett.forEach(function (s) { Object.keys(s).forEach(function (d) { alleDager[d] = 1; }); });
        var felles = Object.keys(alleDager).filter(function (d) { return sett.every(function (s) { return s[d]; }); });
        var bareNoen = Object.keys(alleDager).filter(function (d) { return !sett.every(function (s) { return s[d]; }); });
        html += '<h3>Fri samtidig (hverdager)</h3><p><b>' + felles.length + ' hverdager</b> der alle har fri, i tillegg til helger og helligdager.</p><ul class="dager">' + perioder(felles, hd).map(function (p) { return '<li>' + per(p) + '</li>'; }).join('') + '</ul>';
        html += '<h3>Bare noen har fri</h3><ul class="dager">' + perioder(bareNoen, hd, function (d) { return sett.map(function (s) { return s[d] ? 1 : 0; }).join(''); }).map(function (p) { var hvem = nr.filter(function (n, i) { return sett[i][p[0]]; }).map(function (n) { return alle.k[n].n; }); return '<li>' + per(p) + ': ' + esc(hvem.join(', ')) + '</li>'; }).join('') + '</ul>';
        if (ys.some(function (y) { return y.st !== 'kunngjort' && y.st !== 'vedtatt'; })) html += '<p class="varsel uklart">Minst én av rutene er et forslag eller ikke bekreftet.</p>';
        html += '<p class="liten dempet">Planleggingsdager som hver skole legger selv, er ikke med. Kommunens vedtak gjelder alltid.</p></div>';
        res.innerHTML = html;
      });
    }
    skjema.addEventListener('submit', function (e) { e.preventDefault(); hent('/data/kommuner.json').then(vis); });
    var q = new URLSearchParams(location.search);
    if (q.get('k')) {
      hent('/data/kommuner.json').then(function (alle) {
        q.get('k').split(',').slice(0, 4).forEach(function (n, i) { var k = alle.k[n]; var inp = skjema.querySelector('[data-velg="' + (i + 1) + '"]'); if (k && inp) inp.value = k.n; });
        if (q.get('ar')) { var r = skjema.querySelector('input[name="år"][value="' + q.get('ar') + '"]'); if (r) r.checked = true; }
        if (q.get('k').split(',').length > 1) vis(alle);
      });
    }
  }
})();
