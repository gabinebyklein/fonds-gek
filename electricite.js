// Écran Électricité et passagers : demande des réseaux américains (EIA-930) et passagers aériens (TSA), contre leur propre histoire.
(() => {
  const { $, nombre, signe, sens, dateFr, C, ease, compact } = GEK;
  let D, choisi, t0 = performance.now(), geoNuage = [];
  GEK.entete('electricite');
  const gw = (s, v) => s.id === 'TSA' ? compact(v) : nombre(v / 24000, 1) + ' GW';
  const pc = (v) => v == null ? '–' : signe(v, 1) + ' %';

  function kpis() {
    const us = D.series.find((s) => s.id === 'US48'), tsa = D.series.find((s) => s.id === 'TSA');
    const k = [['Demande US maintenant', `${nombre(D.gw_maintenant, 1)} GW`, `à ${D.heure.slice(11)} UTC le ${dateFr(D.heure, true)}`],
      ['Demande US, 7 jours', pc(us.j7), 'contre un an plus tôt'], ['Depuis janvier', pc(us.ytd), 'contre la même période'],
      ['Contre 3 ans', pc(us.vs3ans), 'même semaine, moyenne 2023-2025'],
      ['Passagers aériens, hier', compact(tsa.dernier), dateFr(tsa.date, true)], ['Passagers, 7 jours', pc(tsa.j7), 'contre un an plus tôt']];
    $('#kpis').innerHTML = k.map(([a, b, c], i) => `<div class="k" style="animation-delay:${i * 50}ms"><span>${a}</span><b class="${b.startsWith('+') ? 'haut' : b.startsWith('−') ? 'bas' : ''}">${b}</b><small>${c}</small></div>`).join('');
  }

  function table() {
    $('#table').innerHTML = `<table class="t"><thead><tr><th>Série</th><th>Dernier jour</th><th>90 jours</th><th>1 j</th><th>7 j</th><th>28 j</th><th>Depuis janv.</th><th>Contre 3 ans</th><th>52 semaines</th></tr></thead><tbody>
      ${D.series.map((s, i) => `<tr data-i="${i}" style="animation:entre .4s ${i * 30}ms both"><td>${s.nom}<small>${s.id === 'TSA' ? 'passagers / jour' : 'demande moyenne'}</small></td><td>${gw(s, s.dernier)}</td><td><canvas></canvas></td>
      ${['j1', 'j7', 'j28', 'ytd', 'vs3ans'].map((k) => `<td class="${sens(s[k])}">${pc(s[k])}</td>`).join('')}
      <td><span class="plage52" title="Plage sur 52 semaines"><i style="left:${((s.dernier - s.min52) / (s.max52 - s.min52 || 1)) * 100}%"></i></span></td></tr>`).join('')}</tbody></table>`;
    document.querySelectorAll('#table tr[data-i]').forEach((tr) => {
      const s = D.series[+tr.dataset.i];
      GEK.sparkline(tr.querySelector('canvas'), s.serie90, { av: s.serie90_av, coul: s.j7 >= 0 ? C.vert : C.rouge });
      tr.onclick = () => choisir(s);
    });
  }

  function choisir(s) {
    choisi = s;
    document.querySelectorAll('#table tr[data-i]').forEach((tr) => tr.classList.toggle('choisie', D.series[+tr.dataset.i] === s));
    $('#anTitre').textContent = `${s.nom} : cette année contre l'an dernier`;
    t0 = performance.now(); anime();
  }

  const lisse = (v, n = 7) => v.map((_, i) => { const f = v.slice(Math.max(0, i - n + 1), i + 1).filter((x) => x != null); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : null; });

  function an(p) {
    const { g, w, h } = GEK.toile($('#an'));
    const a = lisse(choisi.annee), b = lisse(choisi.annee_av), all = [...a, ...b].filter((x) => x != null);
    const mn = Math.min(...all), mx = Math.max(...all), G = 44, X = (i) => G + (i / (a.length - 1)) * (w - G - 4), Y = (v) => h - 14 - ((v - mn) / (mx - mn || 1)) * (h - 22);
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif'; g.textAlign = 'right';
    [mn, (mn + mx) / 2, mx].forEach((v) => { g.fillText(gw(choisi, v), G - 5, Y(v)); GEK.ligne(g, [[G, Y(v)], [w, Y(v)]], '#ffffff08'); });
    const n = Math.max(2, Math.ceil(a.length * ease(p)));
    GEK.ligne(g, b.slice(0, n).map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean), '#4a4f58', 1.2);
    GEK.ligne(g, a.slice(0, n).map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean), C.blanc, 1.4);
  }

  function chaleur(p) {
    const { g, w, h } = GEK.toile($('#chaleur'));
    const L = 112, n = 52, rh = (h - 12) / D.series.length, cw = (w - L) / n;
    D.series.forEach((s, r) => {
      g.fillStyle = s === choisi ? C.blanc : C.gris2; g.font = '9px Inter, sans-serif'; g.textAlign = 'left'; g.fillText(s.nom.slice(0, 20), 0, r * rh + rh / 2);
      s.semaines.forEach((x, i) => { if (i > n * ease(p * 1.2)) return; g.fillStyle = GEK.rougeVert(x.var, 8); g.fillRect(L + i * cw, r * rh + .5, cw - 1, rh - 1); });
    });
    let m = -1; g.fillStyle = C.gris; g.textAlign = 'center';
    D.series[0].semaines.forEach((x, i) => { const mm = +x.d.slice(5, 7); if (mm !== m) { if (m !== -1 && i % 1 === 0) g.fillText(GEK.MOIS[mm - 1], L + i * cw, h - 4); m = mm; } });
  }

  function nuage(p) {
    const { g, w, h } = GEK.toile($('#nuage'));
    const pts = D.series.filter((s) => s.ytd != null && s.j7 != null), lx = Math.max(4, ...pts.map((s) => Math.abs(s.ytd))) * 1.2, ly = Math.max(4, ...pts.map((s) => Math.abs(s.j7))) * 1.2;
    const X = (v) => 20 + ((v + lx) / (2 * lx)) * (w - 40), Y = (v) => h - 16 - ((v + ly) / (2 * ly)) * (h - 28);
    g.setLineDash([2, 3]); GEK.ligne(g, [[X(0), 4], [X(0), h - 16]], C.trait2); GEK.ligne(g, [[16, Y(0)], [w - 16, Y(0)]], C.trait2); g.setLineDash([]);
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('depuis janvier →', w / 2, h - 4);
    geoNuage = [];
    pts.forEach((s, i) => {
      const e = ease(p * 1.3 - i * .04); if (e <= 0) return;
      const x = X(s.ytd), y = Y(s.j7); geoNuage.push({ s, x, y });
      g.globalAlpha = e; g.fillStyle = s.j7 >= 0 ? C.vert : C.rouge; g.beginPath(); g.arc(x, y, s === choisi ? 4.5 : 3, 0, 7); g.fill();
      g.fillStyle = s === choisi ? C.blanc : C.gris2; g.textAlign = 'left'; g.fillText(s.id, x + 6, y - 5); g.globalAlpha = 1;
    });
  }

  function heure(p) {
    const { g, w, h } = GEK.toile($('#heure'));
    const v = D.horaire.valeurs, deb = new Date(D.horaire.debut.replace(' ', 'T') + ':00Z'), h0 = deb.getUTCHours();
    const jours = Math.ceil((v.length + h0) / 24), cw = (w - 26) / 24, rh = (h - 12) / jours, mn = Math.min(...v), mx = Math.max(...v);
    v.forEach((x, i) => {
      const k = i + h0, d = Math.floor(k / 24), hr = k % 24; if (d > jours * ease(p * 1.2)) return;
      const t = (x - mn) / (mx - mn || 1), c = Math.round(20 + t * 225);
      g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(26 + hr * cw, d * rh, cw - 1, rh - 1);
    });
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif'; g.textAlign = 'center';
    [0, 6, 12, 18].forEach((hr) => g.fillText(hr + ' h', 26 + hr * cw + cw / 2, h - 4));
  }

  function anime() { const pas = (t) => { const p = Math.min(1, (t - t0) / 1200); an(p); chaleur(p); nuage(p); heure(p); if (p < 1) requestAnimationFrame(pas); }; requestAnimationFrame(pas); }
  addEventListener('resize', () => { an(1); chaleur(1); nuage(1); heure(1); });
  $('#nuage').addEventListener('mousemove', (e) => {
    const r = e.target.getBoundingClientRect(), q = geoNuage.find((x) => Math.hypot(x.x - (e.clientX - r.left), x.y - (e.clientY - r.top)) < 9);
    if (q) GEK.montrer(e.clientX, e.clientY, `<b>${q.s.nom}</b><span>Depuis janvier</span> ${pc(q.s.ytd)} · <span>7 jours</span> ${pc(q.s.j7)}`); else GEK.cacher();
  });
  $('#nuage').addEventListener('click', (e) => { const r = e.target.getBoundingClientRect(), q = geoNuage.find((x) => Math.hypot(x.x - (e.clientX - r.left), x.y - (e.clientY - r.top)) < 9); if (q) choisir(q.s); });
  GEK.commande((q) => { const s = D && D.series.find((x) => x.id === q || x.nom.toUpperCase().startsWith(q)); if (s) choisir(s); return !!s; });

  GEK.charger('electricite.json').then((d) => {
    D = d; choisi = D.series[0];
    GEK.metas([['Demande US', `${nombre(D.gw_maintenant, 1)} GW à ${D.heure.slice(11)} UTC`, true], ['Séries', D.series.length], ['Données au', dateFr(D.series[0].date)]]);
    GEK.sources(`<span>Électricité : <b>EIA, formulaire 930</b> (demande des réseaux)</span><span>Passagers : <b>TSA</b> (contrôles de sécurité aux États-Unis)</span><span>${D.methode}</span><span>Relevé ${D.releve}</span>`);
    kpis(); table(); choisir(choisi);
  }).catch(() => GEK.erreur("Données d'électricité absentes : lance python3 collecte.py electricite"));
})();
