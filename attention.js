// Écran Attention : lectures Wikipédia de 78 sujets financiers, en « fois la normale » (jour / médiane des 28 jours précédents).
(() => {
  const { $, nombre, dateFr, C, ease } = GEK;
  let D, dates, groupe = 'Tous', jourI, fixe = false, choisi, survol = null, t0 = performance.now(), geo;
  GEK.entete('attention', { bascule: [{ v: 'ratio', t: 'Fois la normale' }, { v: 'brut', t: 'Lectures' }] });
  let vue = 'ratio';
  const COUL_G = { Tech: '#3ee0ee', 'Semi-conducteurs': '#5aa9ff', 'Non cotées': '#c58cff', Finance: '#2fd18b', 'Énergie': '#f5a524', Macro: '#f2545b', 'Géopolitique': '#ff7a59', Crypto: '#ffd27a', 'Matières': '#d6b25e', 'Santé': '#7fe0b4', Consommation: '#b9bec7' };
  const fois = (v) => v == null ? '–' : nombre(v, v < 10 ? 1 : 0) + '×';

  const visibles = () => D.articles.filter((a) => groupe === 'Tous' || a.g === groupe);

  function groupes() {
    const gs = ['Tous', ...new Set(D.articles.map((a) => a.g))];
    $('#groupes').innerHTML = gs.map((g) => `<button data-g="${g}" class="${g === groupe ? 'on' : ''}">${g !== 'Tous' ? `<i style="background:${COUL_G[g]}"></i>` : ''}${g}</button>`).join('');
    document.querySelectorAll('#groupes button').forEach((b) => b.onclick = () => { groupe = b.dataset.g; groupes(); classement(); t0 = performance.now(); anime(); });
  }

  function classement() {
    $('#jour').textContent = dateFr(dates[jourI]) + (fixe ? '  ·  fixé' : '');
    const l = visibles().map((a) => ({ a, r: a.r[jourI] })).filter((x) => x.r != null).sort((x, y) => y.r - x.r).slice(0, 40);
    const mx = Math.max(...l.map((x) => x.r), 1);
    $('#classement').innerHTML = l.map(({ a, r }, i) => `<div class="ligne-att ${a === choisi ? 'choisie' : ''}" data-t="${a.t}" style="animation:entre .4s ${i * 15}ms both">
      <span>${a.nom}<small>${a.g} · ${nombre(a.v[jourI])} lectures</small></span><i style="width:${Math.max(3, (Math.log(1 + r) / Math.log(1 + mx)) * 60)}px;background:${COUL_G[a.g]}"></i><b class="${r >= 2 ? 'haut' : r < .7 ? 'bas' : ''}">${fois(r)}</b></div>`).join('');
    document.querySelectorAll('.ligne-att').forEach((el) => el.onclick = () => { choisi = D.articles.find((a) => a.t === el.dataset.t); classement(); detail(); });
  }

  function courbes(p) {
    const { g, w, h } = GEK.toile($('#courbes'));
    const arts = visibles(), n = dates.length, G = 36, B = 16;
    const val = (a, i) => vue === 'ratio' ? a.r[i] : a.v[i];
    let mn, mx;
    if (vue === 'ratio') { mn = Math.log(.25); mx = Math.log(Math.max(4, ...arts.flatMap((a) => a.r.filter((x) => x != null)).map((x) => x))); }
    else { mn = Math.log(Math.max(10, Math.min(...arts.flatMap((a) => a.v).filter((x) => x > 0)))); mx = Math.log(Math.max(...arts.flatMap((a) => a.v))); }
    const X = (i) => G + (i / (n - 1)) * (w - G - 6), Y = (v) => h - B - ((Math.log(Math.max(v, Math.exp(mn))) - mn) / (mx - mn || 1)) * (h - B - 8);
    geo = { X, G, w, n, Y, arts, val };
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif'; g.textAlign = 'right';
    (vue === 'ratio' ? [.5, 1, 2, 5, 10, 20, 50] : [100, 1e3, 1e4, 1e5, 1e6]).forEach((v) => {
      if (Math.log(v) < mn || Math.log(v) > mx) return;
      GEK.ligne(g, [[G, Y(v)], [w - 6, Y(v)]], v === 1 ? '#ffffff30' : '#ffffff0a');
      g.fillText(vue === 'ratio' ? v + '×' : GEK.compact(v), G - 5, Y(v));
    });
    let m = -1; g.textAlign = 'center';
    dates.forEach((d, i) => { const mm = +d.slice(5, 7); if (mm !== m) { if (m !== -1) g.fillText(GEK.MOIS[mm - 1], X(i), h - 5); m = mm; } });
    const k = Math.max(2, Math.ceil(n * ease(p)));
    const top = new Set(arts.map((a) => ({ a, r: a.r[jourI] || 0 })).sort((x, y) => y.r - x.r).slice(0, 3).map((x) => x.a));
    arts.forEach((a) => {
      if (a === choisi || top.has(a)) return;
      GEK.ligne(g, a.r.slice(0, k).map((_, i) => val(a, i) == null ? null : [X(i), Y(val(a, i))]).filter(Boolean), groupe === 'Tous' ? '#ffffff1c' : COUL_G[a.g] + '55', .8);
    });
    top.forEach((a) => {
      if (a === choisi) return;
      GEK.ligne(g, a.r.slice(0, k).map((_, i) => val(a, i) == null ? null : [X(i), Y(val(a, i))]).filter(Boolean), '#ffffffb0', 1);
      if (p >= 1 && val(a, jourI) != null) { g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(a.nom, Math.min(X(jourI) + 6, w - 110), Y(val(a, jourI)) - 6); }
    });
    if (choisi) {
      GEK.ligne(g, choisi.r.slice(0, k).map((_, i) => val(choisi, i) == null ? null : [X(i), Y(val(choisi, i))]).filter(Boolean), '#f2545b', 1.6);
      if (p >= 1 && val(choisi, jourI) != null) { g.fillStyle = '#f2545b'; g.textAlign = 'left'; g.font = '500 10px Inter, sans-serif'; g.fillText(choisi.nom, Math.min(X(jourI) + 6, w - 110), Y(val(choisi, jourI)) + 10); }
    }
    if (p >= 1) {
      const x = X(jourI); GEK.ligne(g, [[x, 6], [x, h - B]], fixe ? '#f5a524' : '#ffffff60');
      g.fillStyle = fixe ? '#f5a524' : C.gris2; g.textAlign = 'center'; g.font = '9px Inter, sans-serif'; g.fillText(dateFr(dates[jourI], true), x, 4);
    }
  }

  function detail() {
    const a = choisi, r = a.r[jourI];
    $('#dTitre').textContent = a.nom;
    $('#dSous').innerHTML = `${a.g} · ${nombre(a.v[jourI])} lectures le ${dateFr(dates[jourI], true)}, soit ${fois(r)} la normale · record sur 400 jours : ${nombre(Math.max(...a.v))} lectures`;
    const { g, w, h } = GEK.toile($('#detail'));
    const n = a.v.length, mx = Math.max(...a.v), bw = w / n;
    a.v.forEach((v, i) => { const hh = (v / mx) * (h - 14); g.fillStyle = i === jourI ? '#f5a524' : (a.r[i] || 0) >= 2 ? '#f2545b' : '#3a3f48'; g.fillRect(i * bw, h - 12 - hh, Math.max(1, bw - .4), hh); });
    const med = a.v.map((_, i) => { const f = a.v.slice(Math.max(0, i - 28), i).filter((x) => x > 0).sort((x, y) => x - y); return f.length ? f[Math.floor(f.length / 2)] : null; });
    GEK.ligne(g, med.map((v, i) => v == null ? null : [i * bw, h - 12 - (v / mx) * (h - 14)]).filter(Boolean), '#ffffffaa', 1);
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif'; g.textAlign = 'left'; g.fillText('barres : lectures du jour (rouge = 2× la normale ou plus) · ligne : la normale', 2, h - 4);
  }

  function anime() { const pas = (t) => { const p = Math.min(1, (t - t0) / 1100); courbes(p); if (p < 1) requestAnimationFrame(pas); }; requestAnimationFrame(pas); }

  $('#courbes').addEventListener('mousemove', (e) => {
    if (!geo) return;
    const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const i = Math.max(0, Math.min(geo.n - 1, Math.round(((x - geo.G) / (geo.w - geo.G - 6)) * (geo.n - 1))));
    let best = null, bd = 10;
    geo.arts.forEach((a) => { const v = geo.val(a, i); if (v == null) return; const d = Math.abs(geo.Y(v) - y); if (d < bd) { bd = d; best = a; } });
    survol = best;
    if (best) GEK.montrer(e.clientX, e.clientY, `<b>${best.nom} · ${dateFr(dates[i], true)}</b><span>${nombre(best.v[i])} lectures</span> · ${fois(best.r[i])} la normale`); else GEK.cacher();
    if (!fixe && i !== jourI) { jourI = i; classement(); }
    courbes(1);
  });
  $('#courbes').addEventListener('mouseleave', () => GEK.cacher());
  $('#courbes').addEventListener('click', () => { if (survol) { choisi = survol; detail(); } fixe = !fixe; classement(); courbes(1); });
  addEventListener('resize', () => { courbes(1); detail(); });

  GEK.commande((q) => {
    const a = D && D.articles.find((x) => x.nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().startsWith(q));
    if (a) { choisi = a; groupe = 'Tous'; groupes(); classement(); detail(); courbes(1); }
    return !!a;
  });

  GEK.charger('attention.json').then((d) => {
    D = d;
    dates = []; for (let t = new Date(D.debut + 'T00:00:00Z'); dates.length < D.articles[0].v.length; t.setUTCDate(t.getUTCDate() + 1)) dates.push(t.toISOString().slice(0, 10));
    jourI = dates.length - 1;
    choisi = D.articles.reduce((a, b) => ((b.r[jourI] || 0) > (a.r[jourI] || 0) ? b : a));
    GEK.metas([['Jusqu\'au', dateFr(D.fin), true], ['Articles', D.articles.length], ['Plus au-dessus de la normale', `${choisi.nom} ${fois(choisi.r[jourI])}`]]);
    GEK.sources(`<span>Lectures : <b>${D.source}</b>, du ${dateFr(D.debut)} au ${dateFr(D.fin)}</span><span>${D.methode}</span><span>Relevé ${D.releve}</span>`);
    groupes(); classement(); detail(); anime();
    GEK.bascule((v) => { vue = v; t0 = performance.now(); anime(); });
  }).catch(() => GEK.erreur("Données d'attention absentes : lance python3 collecte.py attention"));
})();
