// Terminal GEK · écran Positionnement. Toutes les valeurs viennent de data/positionnement.json (collecte.py).
(() => {
  const $ = (s) => document.querySelector(s);
  const MOINS = '−';
  const signe = (v, d = 1) => v == null ? '–' : (v > 0 ? '+' : v < 0 ? MOINS : '') + Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const nombre = (v, d = 2) => v == null ? '–' : v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sens = (v) => v > 0 ? 'haut' : v < 0 ? 'bas' : '';
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const dateFr = (d) => { const [y, m, j] = d.split('-').map(Number); return `${j} ${MOIS[m - 1]} ${y}`; };
  const C = { gris: '#6b707a', gris2: '#9aa0aa', trait: '#16181d', trait2: '#22252c', blanc: '#f4f5f7', vert: '#2fd18b', rouge: '#f2545b', cyan: '#3ee0ee' };
  const STOPS = [[0, [46, 230, 214]], [.25, [42, 143, 208]], [.5, [38, 42, 107]], [.75, [124, 79, 224]], [1, [227, 177, 255]]];
  const couleur = (p) => {
    if (p == null) return '#121418';
    const t = Math.max(0, Math.min(1, p / 100));
    for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) {
      const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], k = (t - a) / (b - a);
      return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(',')})`;
    }
  };
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  let D, contrats, choisi, survol = null, t0 = performance.now(), anime = true, detailAnim = null;
  const bulle = $('#bulle');
  const montrerBulle = (x, y, html) => { bulle.innerHTML = html; bulle.hidden = false; const r = bulle.getBoundingClientRect();
    bulle.style.left = Math.min(x + 14, innerWidth - r.width - 6) + 'px'; bulle.style.top = Math.min(y + 14, innerHeight - r.height - 6) + 'px'; };
  const cacherBulle = () => { bulle.hidden = true; };

  function toile(cv) {
    const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
    g.font = '10px Inter, sans-serif'; g.textBaseline = 'middle';
    return { g, w: r.width, h: r.height };
  }
  const ligne = (g, pts, coul, larg = 1) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = coul; g.lineWidth = larg; g.stroke(); };

  /* ---------- Barre du haut, bandeau, horloge, sources ---------- */
  function entete() {
    GEK.entete('positionnement', { bascule: [{ v: 'fut', t: 'Futures' }, { v: 'vad', t: 'Ventes à découvert', off: 'À venir : FINRA, ventes à découvert' }] });
    const ext = [...contrats].sort((a, b) => Math.abs(b.pct - 50) - Math.abs(a.pct - 50))[0];
    const mvt = [...contrats].sort((a, b) => Math.abs(b.var) - Math.abs(a.var))[0];
    GEK.metas([['Positions au', dateFr(D.positions_au), true], ['Contrats', contrats.length], ['Plus extrême', `${ext.nom} ${ext.pct}e`], ['Plus gros mouvement', `${mvt.nom} ${signe(mvt.var)} pts`]]);
    const [d, h] = D.releve.split(' ');
    GEK.sources(`<span>Positions : <b>${D.sources.positions}</b>, au ${dateFr(D.positions_au)}</span><span>Cours : <b>${D.sources.cours}</b>, relevés le ${dateFr(d)} à ${h}</span><span>${D.sources.methode}</span>`);
  }

  /* ---------- Tuiles ---------- */
  const TUILES = ['NQ', 'ES', 'ZN', 'DX', 'CL', 'GC'];
  function tuiles() {
    $('#tuiles').innerHTML = TUILES.map((k, i) => {
      const c = contrats.find((x) => x.court === k);
      return `<div class="tuile" data-k="${k}" style="animation-delay:${60 + i * 50}ms"><div class="lib"><span>${c.nom}</span><small>${c.pct}e centile</small></div>
        <div class="val" data-cible="${c.net}">0</div><canvas></canvas><div class="var ${sens(c.var)}">${signe(c.var)} pts sur la semaine</div><div class="plage"><i></i></div></div>`;
    }).join('');
    document.querySelectorAll('.tuile').forEach((el) => {
      const c = contrats.find((x) => x.court === el.dataset.k);
      el.onclick = () => choisir(c);
      const nets = c.semaines.map((s) => s.net), mn = Math.min(...nets), mx = Math.max(...nets);
      el.querySelector('.plage i').style.left = `calc(${((c.net - mn) / (mx - mn || 1)) * 100}% - 1px)`;
      el.title = `Plage sur 3 ans : ${signe(mn)} % à ${signe(mx)} %`;
    });
  }
  function dessinerTuiles(p) {
    document.querySelectorAll('.tuile').forEach((el) => {
      const c = contrats.find((x) => x.court === el.dataset.k);
      const v = el.querySelector('.val'); v.textContent = signe(c.net * ease(p)) + ' %';
      el.classList.toggle('choisie', c === choisi);
      const { g, w, h } = toile(el.querySelector('canvas'));
      const s = c.semaines.slice(-52), nets = s.map((x) => x.net), mn = Math.min(...nets, 0), mx = Math.max(...nets, 0);
      const n = Math.max(2, Math.ceil(s.length * ease(p)));
      const X = (i) => (i / (s.length - 1)) * (w - 3), Y = (v) => h - 2 - ((v - mn) / (mx - mn || 1)) * (h - 4);
      g.setLineDash([2, 3]); ligne(g, [[0, Y(0)], [w, Y(0)]], C.trait2); g.setLineDash([]);
      ligne(g, s.slice(0, n).map((x, i) => [X(i), Y(x.net)]), c.net >= 0 ? C.vert : C.rouge, 1.2);
      if (p >= 1) { g.fillStyle = C.blanc; g.beginPath(); g.arc(X(s.length - 1), Y(c.net), 2, 0, 7); g.fill(); }
    });
  }

  /* ---------- Carte de chaleur ---------- */
  let geoCarte = null;
  function dessinerCarte(p) {
    const cv = $('#carte'), { g, w, h } = toile(cv);
    const G = 92, Dr = 34, BAS = 14, ECART = 5, N = 52;
    const groupes = [...new Set(contrats.map((c) => c.groupe))];
    const hl = (h - BAS - ECART * (groupes.length - 1)) / contrats.length, cw = (w - G - Dr) / N;
    const lignes = []; let y = 0, gPrec = null;
    contrats.forEach((c) => { if (gPrec && c.groupe !== gPrec) y += ECART; gPrec = c.groupe; lignes.push({ c, y }); y += hl; });
    geoCarte = { G, Dr, cw, hl, lignes, N };
    const visibles = N * ease(p * 1.15);
    lignes.forEach(({ c, y }) => {
      const s = c.semaines.slice(-N), actif = survol && survol.c === c, sel = c === choisi;
      g.fillStyle = sel ? C.blanc : actif ? C.gris2 : C.gris; g.textAlign = 'left';
      g.font = `${sel ? 500 : 400} 9.5px Inter, sans-serif`; g.fillText(c.nom, 0, y + hl / 2);
      s.forEach((x, i) => {
        if (i > visibles) return;
        g.globalAlpha = Math.min(1, visibles - i);
        g.fillStyle = couleur(x.pct); g.fillRect(G + i * cw, y + .5, cw - 1, hl - 1);
      });
      g.globalAlpha = 1;
      g.textAlign = 'right'; g.fillStyle = sel ? C.blanc : C.gris2; g.font = '9.5px Inter, sans-serif';
      if (p > .6) g.fillText(c.pct ?? '–', w, y + hl / 2);
      if (sel) { g.strokeStyle = '#ffffff55'; g.lineWidth = 1; g.strokeRect(G - .5, y, N * cw, hl); }
    });
    if (survol && survol.zone === 'carte') {
      const L = lignes.find((l) => l.c === survol.c);
      g.strokeStyle = C.blanc; g.lineWidth = 1; g.strokeRect(G + survol.i * cw - .5, L.y, cw, hl);
      g.fillStyle = '#ffffff10'; g.fillRect(G + survol.i * cw, 0, cw - 1, h - BAS);
    }
    const s0 = contrats[0].semaines.slice(-N); g.fillStyle = C.gris; g.textAlign = 'left'; g.font = '9px Inter, sans-serif';
    let mPrec = -1;
    s0.forEach((x, i) => { const m = +x.d.slice(5, 7); if (m !== mPrec) { if (mPrec !== -1 && i < N - 2) g.fillText(MOIS[m - 1], G + i * cw, h - 6); mPrec = m; } });
  }
  $('#carte').addEventListener('mousemove', (e) => {
    if (!geoCarte) return;
    const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, { G, cw, hl, lignes, N } = geoCarte;
    const L = lignes.find((l) => y >= l.y && y < l.y + hl), i = Math.floor((x - G) / cw);
    if (!L || i < 0 || i >= N) { survol = null; cacherBulle(); return redessiner(); }
    const s = L.c.semaines.slice(-N)[i];
    survol = { zone: 'carte', c: L.c, i };
    montrerBulle(e.clientX, e.clientY, `<b>${L.c.nom} · ${dateFr(s.d)}</b><span>Net</span> ${signe(s.net)} % · <span>rang 3 ans</span> ${s.pct ?? '–'}e${s.prix ? ` · <span>cours</span> ${nombre(s.prix, s.prix < 10 ? 4 : 2)}` : ''}`);
    redessiner();
  });
  $('#carte').addEventListener('mouseleave', () => { survol = null; cacherBulle(); redessiner(); });
  $('#carte').addEventListener('click', () => survol && survol.zone === 'carte' && choisir(survol.c));

  /* ---------- Petits multiples ---------- */
  let geoMulti = null;
  function dessinerMulti(p) {
    const { g, w, h } = toile($('#multi'));
    const COL = 4, RANG = Math.ceil(contrats.length / COL), cw = w / COL, ch = h / RANG;
    geoMulti = { cw, ch, COL };
    contrats.forEach((c, k) => {
      const x0 = (k % COL) * cw, y0 = Math.floor(k / COL) * ch, sel = c === choisi, act = survol && survol.zone === 'multi' && survol.c === c;
      if (sel || act) { g.fillStyle = sel ? '#ffffff0d' : '#ffffff07'; g.fillRect(x0 + 1, y0 + 1, cw - 4, ch - 3); }
      g.textAlign = 'left'; g.fillStyle = sel ? C.blanc : C.gris2; g.font = '9px Inter, sans-serif'; g.fillText(c.nom, x0 + 4, y0 + 7);
      g.textAlign = 'right'; g.fillStyle = c.net >= 0 ? C.vert : C.rouge; g.fillText(signe(c.net) + ' %', x0 + cw - 8, y0 + 7);
      const s = c.semaines, nets = s.map((x) => x.net), mn = Math.min(...nets, 0), mx = Math.max(...nets, 0);
      const top = y0 + 14, bas = y0 + ch - 4, X = (i) => x0 + 4 + (i / (s.length - 1)) * (cw - 14), Y = (v) => bas - ((v - mn) / (mx - mn || 1)) * (bas - top);
      g.setLineDash([2, 3]); ligne(g, [[x0 + 4, Y(0)], [x0 + cw - 10, Y(0)]], C.trait2); g.setLineDash([]);
      const n = Math.max(2, Math.ceil(s.length * ease(p - k * .008)));
      ligne(g, s.slice(0, n).map((x, i) => [X(i), Y(x.net)]), sel ? C.blanc : '#b9bec7', sel ? 1.3 : .9);
    });
  }
  $('#multi').addEventListener('mousemove', (e) => {
    if (!geoMulti) return;
    const r = e.target.getBoundingClientRect(), { cw, ch, COL } = geoMulti;
    const k = Math.floor((e.clientY - r.top) / ch) * COL + Math.floor((e.clientX - r.left) / cw), c = contrats[k];
    survol = c ? { zone: 'multi', c } : null;
    e.target.style.cursor = c ? 'pointer' : 'default';
    if (c) montrerBulle(e.clientX, e.clientY, `<b>${c.nom}</b><span>Net</span> ${signe(c.net)} % · <span>rang</span> ${c.pct}e · <span>semaine</span> ${signe(c.var)} pts`); else cacherBulle();
    redessiner();
  });
  $('#multi').addEventListener('mouseleave', () => { survol = null; cacherBulle(); redessiner(); });
  $('#multi').addEventListener('click', () => survol && survol.zone === 'multi' && choisir(survol.c));

  /* ---------- Nuage : rang contre tendance ---------- */
  let geoNuage = [];
  function dessinerNuage(p, t) {
    const { g, w, h } = toile($('#nuage'));
    const pts = contrats.filter((c) => c.mom13 != null && c.pct != null);
    const abs = pts.map((c) => Math.abs(c.mom13)).sort((a, b) => a - b), lim = Math.max(10, abs[Math.floor(abs.length * .9)] * 1.15);
    const M = 16, X = (v) => M + ((Math.max(-lim, Math.min(lim, v)) + lim) / (2 * lim)) * (w - 2 * M), Y = (pc) => h - 14 - (pc / 100) * (h - 28);
    g.strokeStyle = C.trait2; g.lineWidth = 1; g.setLineDash([2, 3]);
    ligne(g, [[X(0), 6], [X(0), h - 14]], C.trait2); ligne(g, [[M, Y(50)], [w - M, Y(50)]], C.trait2); g.setLineDash([]);
    g.fillStyle = '#4a4f58'; g.font = '9px Inter, sans-serif';
    g.textAlign = 'left'; g.fillText('Chargés, cours en baisse', M, 10); g.fillText('Vendus, cours en baisse', M, h - 20);
    g.textAlign = 'right'; g.fillText('Chargés, cours en hausse', w - M, 10); g.fillText('Vendus, cours en hausse', w - M, h - 20);
    g.textAlign = 'center'; g.fillStyle = C.gris; g.fillText(`${MOINS}${lim.toFixed(0)} %`, M + 8, h - 5); g.fillText('0', X(0), h - 5); g.fillText(`+${lim.toFixed(0)} %`, w - M - 8, h - 5);
    geoNuage = [];
    pts.forEach((c, k) => {
      const e = ease(p * 1.3 - k * .02); if (e <= 0) return;
      const x = X(c.mom13), y = Y(c.pct), sel = c === choisi, act = survol && survol.zone === 'nuage' && survol.c === c;
      geoNuage.push({ c, x, y });
      g.fillStyle = couleur(c.pct); g.globalAlpha = e; g.beginPath(); g.arc(x, y, (sel || act ? 4 : 3) * e, 0, 7); g.fill();
      if (Math.abs(c.mom13) > lim) { g.fillStyle = C.gris2; g.textAlign = 'center'; g.fillText(c.mom13 > 0 ? '›' : '‹', x + (c.mom13 > 0 ? 7 : -7), y); }
      g.fillStyle = sel ? C.blanc : C.gris2; g.textAlign = 'left'; g.font = `${sel ? 500 : 400} 8.5px Inter, sans-serif`; g.fillText(c.court, x + 5, y - 5); g.font = '9px Inter, sans-serif';
      if (sel) { const r = 6 + 5 * ((t / 1400) % 1); g.globalAlpha = 1 - ((t / 1400) % 1); g.strokeStyle = C.blanc; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    });
  }
  $('#nuage').addEventListener('mousemove', (e) => {
    const r = e.target.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const pr = geoNuage.reduce((a, q) => { const d = Math.hypot(q.x - mx, q.y - my); return d < a.d ? { d, q } : a; }, { d: 12, q: null }).q;
    survol = pr ? { zone: 'nuage', c: pr.c } : null; e.target.style.cursor = pr ? 'pointer' : 'default';
    if (pr) montrerBulle(e.clientX, e.clientY, `<b>${pr.c.nom}</b><span>Rang 3 ans</span> ${pr.c.pct}e · <span>cours sur 13 semaines</span> ${signe(pr.c.mom13)} %`); else cacherBulle();
    redessiner();
  });
  $('#nuage').addEventListener('mouseleave', () => { survol = null; cacherBulle(); redessiner(); });
  $('#nuage').addEventListener('click', () => survol && survol.zone === 'nuage' && choisir(survol.c));

  /* ---------- Flux de la semaine ---------- */
  let geoFlux = null;
  function dessinerFlux(p) {
    const { g, w, h } = toile($('#flux'));
    const s = [...contrats].sort((a, b) => b.var - a.var), mx = Math.max(...s.map((c) => Math.abs(c.var)));
    const BAS = 22, bw = w / s.length, zero = (h - BAS) / 2, k = ((h - BAS) / 2 - 4) / mx;
    geoFlux = { s, bw };
    ligne(g, [[0, zero], [w, zero]], C.trait2);
    s.forEach((c, i) => {
      const e = ease(p * 1.2 - i * .015), v = c.var * k * e, sel = c === choisi, act = survol && survol.zone === 'flux' && survol.c === c;
      g.fillStyle = c.var >= 0 ? C.vert : C.rouge; g.globalAlpha = sel || act ? 1 : .55 + .45 * (Math.abs(c.var) / mx);
      g.fillRect(i * bw + 1, v >= 0 ? zero - v : zero, bw - 2, Math.abs(v) || 1); g.globalAlpha = 1;
      g.save(); g.translate(i * bw + bw / 2, h - 2); g.rotate(-Math.PI / 2); g.textAlign = 'left';
      g.fillStyle = sel ? C.blanc : C.gris; g.font = '8px Inter, sans-serif'; g.fillText(c.court, 0, 0); g.restore();
    });
    g.textAlign = 'left'; g.fillStyle = C.vert; g.font = '9px Inter, sans-serif'; g.fillText(`${signe(s[0].var)} pts`, 2, 8);
    g.textAlign = 'right'; g.fillStyle = C.rouge; g.fillText(`${signe(s[s.length - 1].var)} pts`, w - 2, h - BAS - 4);
  }
  $('#flux').addEventListener('mousemove', (e) => {
    if (!geoFlux) return;
    const r = e.target.getBoundingClientRect(), c = geoFlux.s[Math.floor((e.clientX - r.left) / geoFlux.bw)];
    survol = c ? { zone: 'flux', c } : null; e.target.style.cursor = c ? 'pointer' : 'default';
    if (c) montrerBulle(e.clientX, e.clientY, `<b>${c.nom}</b><span>Variation du net</span> ${signe(c.var)} pts · <span>net</span> ${signe(c.net)} %`); else cacherBulle();
    redessiner();
  });
  $('#flux').addEventListener('mouseleave', () => { survol = null; cacherBulle(); redessiner(); });
  $('#flux').addEventListener('click', () => survol && survol.zone === 'flux' && choisir(survol.c));

  /* ---------- Détail du contrat ---------- */
  let geoDetail = null, curseurDetail = null;
  function teteDetail() {
    const c = choisi, nets = c.semaines.map((s) => s.net);
    $('#dGroupe').textContent = `${c.groupe} · ${c.court}`;
    $('#dNom').textContent = c.nom;
    $('#dNet').textContent = signe(c.net, 2) + ' %'; $('#dNet').className = sens(c.net);
    $('#dPct').textContent = `${c.pct}e centile sur 3 ans`;
    const dern = c.semaines[c.semaines.length - 1];
    $('#dStats').innerHTML = `<span>Semaine <b class="${sens(c.var)}">${signe(c.var)} pts</b></span><span>Plus haut <b>${signe(Math.max(...nets))} %</b></span><span>Plus bas <b>${signe(Math.min(...nets))} %</b></span>${dern.prix ? `<span>Cours <b>${nombre(dern.prix, dern.prix < 10 ? 4 : 2)}</b></span>` : ''}<span>Cours 13 sem. <b class="${sens(c.mom13)}">${signe(c.mom13)} %</b></span>`;
  }
  function dessinerDetail(p) {
    const { g, w, h } = toile($('#detail'));
    const c = choisi, s = c.semaines, a = detailAnim ? ease((performance.now() - detailAnim.t) / 500) : 1;
    const valNet = (i) => detailAnim && a < 1 ? detailAnim.de[Math.min(i, detailAnim.de.length - 1)] * (1 - a) + s[i].net * a : s[i].net;
    const nets = s.map((x, i) => valNet(i)), prix = s.map((x) => x.prix).filter((v) => v != null);
    const mn = Math.min(...nets, 0), mx = Math.max(...nets, 0), pmn = Math.min(...prix), pmx = Math.max(...prix);
    const G = 34, Dr = 46, H = 12, B = h - 14;
    const X = (i) => G + (i / (s.length - 1)) * (w - G - Dr), Y = (v) => B - ((v - mn) / (mx - mn || 1)) * (B - H), YP = (v) => B - ((v - pmn) / (pmx - pmn || 1)) * (B - H);
    geoDetail = { X, G, Dr, w, n: s.length };
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif';
    [mn, (mn + mx) / 2, mx].forEach((v) => { g.textAlign = 'right'; g.fillText(signe(v, 0) + ' %', G - 6, Y(v)); ligne(g, [[G, Y(v)], [w - Dr, Y(v)]], '#ffffff08'); });
    g.setLineDash([2, 3]); ligne(g, [[G, Y(0)], [w - Dr, Y(0)]], C.trait2); g.setLineDash([]);
    if (prix.length) [pmn, pmx].forEach((v) => { g.textAlign = 'left'; g.fillStyle = '#3aa9b4'; g.fillText(nombre(v, v < 10 ? 4 : v > 1000 ? 0 : 1), w - Dr + 6, YP(v)); });
    let an = -1; g.fillStyle = C.gris; g.textAlign = 'center';
    s.forEach((x, i) => { const y = +x.d.slice(0, 4); if (y !== an) { if (an !== -1) { g.fillText(y, X(i), h - 4); ligne(g, [[X(i), H], [X(i), B]], '#ffffff08'); } an = y; } });
    const n = Math.max(2, Math.ceil(s.length * ease(p)));
    const pp = s.slice(0, n).map((x, i) => [X(i), x.prix == null ? null : YP(x.prix)]).filter((q) => q[1] != null);
    ligne(g, pp, '#3aa9b4', 1);
    const pn = nets.slice(0, n).map((v, i) => [X(i), Y(v)]);
    const grad = g.createLinearGradient(0, H, 0, B); grad.addColorStop(0, '#ffffff22'); grad.addColorStop(1, '#ffffff00');
    g.beginPath(); pn.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineTo(pn[pn.length - 1][0], Y(0)); g.lineTo(pn[0][0], Y(0)); g.fillStyle = grad; g.fill();
    ligne(g, pn, C.blanc, 1.4);
    g.textAlign = 'left'; g.fillStyle = C.blanc; g.fillText('— net des spéculateurs', G + 4, H - 2); g.fillStyle = '#3aa9b4'; g.fillText('— cours', G + 128, H - 2);
    if (curseurDetail != null && p >= 1) {
      const i = curseurDetail, x = X(i);
      ligne(g, [[x, H], [x, B]], '#ffffff55');
      g.fillStyle = C.blanc; g.beginPath(); g.arc(x, Y(nets[i]), 2.5, 0, 7); g.fill();
      if (s[i].prix != null) { g.fillStyle = '#3aa9b4'; g.beginPath(); g.arc(x, YP(s[i].prix), 2.5, 0, 7); g.fill(); }
    }
    if (detailAnim && a >= 1) detailAnim = null;
  }
  $('#detail').addEventListener('mousemove', (e) => {
    if (!geoDetail) return;
    const r = e.target.getBoundingClientRect(), { G, Dr, w, n } = geoDetail;
    const i = Math.round(((e.clientX - r.left - G) / (w - G - Dr)) * (n - 1));
    if (i < 0 || i >= n) { curseurDetail = null; cacherBulle(); return redessiner(); }
    curseurDetail = i; const s = choisi.semaines[i];
    montrerBulle(e.clientX, e.clientY, `<b>${dateFr(s.d)}</b><span>Net</span> ${signe(s.net)} % · <span>rang</span> ${s.pct ?? '–'}e${s.prix ? ` · <span>cours</span> ${nombre(s.prix, s.prix < 10 ? 4 : 2)}` : ''}`);
    redessiner();
  });
  $('#detail').addEventListener('mouseleave', () => { curseurDetail = null; cacherBulle(); redessiner(); });

  /* ---------- Sélection, barre de commande ---------- */
  function choisir(c) {
    if (!c || c === choisi) return;
    detailAnim = { t: performance.now(), de: choisi.semaines.map((s) => s.net) };
    choisi = c; teteDetail(); boucle();
  }
  const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  GEK.commande((q) => {
    const c = contrats.find((x) => x.court === q) || contrats.find((x) => sansAccent(x.nom).startsWith(q)) || contrats.find((x) => sansAccent(x.nom).includes(q));
    if (c) choisir(c);
    return !!c;
  });

  /* ---------- Boucle d'animation ---------- */
  let enCours = false;
  function redessiner() { if (!enCours) dessinerTout(performance.now()); }
  function dessinerTout(t) {
    const p = Math.min(1, (t - t0 - 250) / 1400);
    dessinerTuiles(p); dessinerCarte(p); dessinerMulti(p); dessinerNuage(p, t); dessinerFlux(p); dessinerDetail(p);
    return p;
  }
  function boucle() {
    if (enCours) return; enCours = true;
    const pas = (t) => { const p = dessinerTout(t); if (p < 1 || detailAnim || choisi) requestAnimationFrame(pas); else enCours = false; };
    requestAnimationFrame(pas);
  }
  addEventListener('resize', redessiner);

  fetch('data/positionnement.json').then((r) => r.json()).then((d) => {
    D = d; contrats = d.contrats; choisi = contrats.find((c) => c.court === 'NQ') || contrats[0];
    entete(); tuiles(); teteDetail(); t0 = performance.now(); boucle();
  }).catch(() => { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:auto 0 40% 0;text-align:center;color:#f2545b">Données introuvables : lance python3 collecte.py puis sers ce dossier.</p>'); });
})();
