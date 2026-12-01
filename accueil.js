// Accueil façon Andra : ciel et nébuleuses, monde incliné en perspective (frontières + points), six agents satellites
// dont les faisceaux tombent sur les vraies coordonnées observées, nuages lumineux au sol, tuiles reliées par des pointillés.
(() => {
  const { $ } = GEK;
  GEK.entete('accueil');
  const scene = $('#scene'), ciel = $('#ciel'), monde = $('#monde');
  let A, traits, terres, points = [], W = 0, H = 0, fond = null, survol = null, t0 = performance.now(), poussiere = [];
  // Position des agents dans le ciel (fractions de l'écran), comme sur la page d'Andra
  const PLACE_MOB = { depots: [.18, .2], orbite: [.5, .19], ais: [.82, .21], foule: [.18, .32], vols: [.5, .31], reseau: [.82, .33] };  // téléphone : deux lignes de trois
  const PLACE = { ais: [.75, .25], orbite: [.6, .12], vols: [.49, .19], foule: [.3, .19], depots: [.41, .08], reseau: [.32, .3] };
  const COUL_TUILE = { navires: '#f4f6fb', orbite: '#f6dcb4', jets: '#e9b97a', attention: '#f2a0b4', predictions: '#f2a0b4', positionnement: '#b9a9ff', inities: '#b9a9ff', electricite: '#86dbe8' };

  // Plan du monde incliné : le nord s'éloigne (plus petit), le sud se rapproche (plus grand).
  const LON0 = 8;
  function proj(lon, lat) {
    // échelle unique pour garder les proportions : sur téléphone, le monde déborde un peu sur les côtés
    const base = W > 760 ? Math.min(W, H * 2.07) : W * 1.6, s = 1 / (1 + lat * .0046), kx = base * .00158, ky = kx * .825;
    return [W * .5 + (lon - LON0) * kx * s, H * (W > 760 ? .5 : .42) - lat * ky * s, s];
  }
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function dansPoly(lon, lat, poly) {
    let d = false;
    for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) d = !d; }
    return d;
  }

  /* ---------- Couche fixe : ciel, nébuleuses, grille, terres en points, côtes et frontières ---------- */
  function couchesFixes() {
    const dpr = devicePixelRatio || 1; fond = document.createElement('canvas'); fond.width = W * dpr; fond.height = H * dpr;
    const g = fond.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    let graine = 7; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 9; k++) { const x = alea() * W, y = alea() * H, r = 120 + alea() * 320, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(120,125,140,${.08 + alea() * .09})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(255,255,255,${.08 + alea() * .4})`; const r = alea() < .96 ? .7 : 1.4; g.fillRect(alea() * W, alea() * H, r, r); }
    // grille du plan
    g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = .7;
    for (let lon = -180; lon <= 180; lon += 20) { g.beginPath(); for (let lat = -60; lat <= 80; lat += 5) { const [x, y] = proj(lon, lat); lat === -60 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    for (let lat = -60; lat <= 80; lat += 20) { g.beginPath(); for (let lon = -180; lon <= 180; lon += 5) { const [x, y] = proj(lon, lat); lon === -180 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    // terres en points
    points.forEach(([lon, lat]) => { const [x, y, s] = proj(lon, lat); g.fillStyle = `rgba(225,230,240,${.38 + .35 * (s - .7)})`; const r = 1.25 * s; g.fillRect(x - r / 2, y - r / 2, r, r); });
    // côtes et frontières
    const tracer = (lignes, a, l) => { g.strokeStyle = `rgba(235,238,245,${a})`; g.lineWidth = l; lignes.forEach((ln) => { g.beginPath(); ln.forEach(([lon, lat], i) => { if (lat < -58) return; const [x, y] = proj(lon, lat); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }); };
    tracer(traits.cotes, .42, .7); tracer(traits.frontieres, .22, .5);
    // poussière lumineuse autour des cibles (petits carrés, comme sur la page d'Andra)
    poussiere = [];
    A.agents.forEach((ag) => {
      ag.cibles.forEach(([lon, lat, w]) => { for (let k = 0; k < 2 + Math.round(w * 4); k++) poussiere.push({ ag, lon: lon + (alea() - .5) * 6, lat: lat + (alea() - .5) * 4, r: alea() * 1.6 + .6, ph: alea() * 6 }); });
      const [clon, clat] = centre(ag);  // nuage dense autour de l'ancre, comme les amas colorés d'Andra
      for (let k = 0; k < 90; k++) { const a = alea() * 6.283, d = Math.sqrt(alea()); poussiere.push({ ag, lon: clon + Math.cos(a) * d * 10, lat: clat + Math.sin(a) * d * 5, r: alea() * 1.8 + .5, ph: alea() * 6 }); }
    });
  }

  // Ancre au sol : le groupe de cibles le plus dense (pas la moyenne, qui peut tomber en pleine mer)
  function centre(ag) {
    if (ag._c) return ag._c;
    let best = null, bs = -1;
    ag.cibles.forEach(([lon, lat]) => { let s = 0, sx = 0, sy = 0; ag.cibles.forEach(([l2, a2, w]) => { if (Math.hypot(l2 - lon, a2 - lat) < 14) { s += w; sx += l2 * w; sy += a2 * w; } }); if (s > bs) { bs = s; best = [sx / s, sy / s]; } });
    return (ag._c = best);
  }

  /* ---------- Couche animée ---------- */
  function image(t) {
    const g = monde.getContext('2d'), dpr = devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const p = Math.min(1, (t - t0) / 1800);
    const actifs = survol ? A.agents.filter((a) => a.tuiles.includes(survol)) : null;
    // étoiles qui scintillent (avec branches lumineuses)
    for (let k = 0; k < 26; k++) { const x = ((k * 389) % 997) / 997 * W, y = ((k * 211) % 613) / 613 * H * .9, a = .25 + .75 * Math.max(0, Math.sin(t / 1300 + k * 1.7));
      g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill();
      g.strokeStyle = `rgba(255,255,255,${a * .35})`; g.lineWidth = .6; g.beginPath(); g.moveTo(x - 6 * a, y); g.lineTo(x + 6 * a, y); g.moveTo(x, y - 6 * a); g.lineTo(x, y + 6 * a); g.stroke(); }
    // nuages lumineux au sol et poussière colorée
    A.agents.forEach((ag) => {
      const att = actifs && !actifs.includes(ag) ? .25 : 1, [clon, clat] = centre(ag), [cx, cy, s] = proj(clon, clat), puls = .85 + .15 * Math.sin(t / 900 + ag.num * 1);
      g.save(); g.translate(cx, cy); g.scale(1, .38); const r = 125 * s * puls, gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, rgba(ag.coul, .5 * att * p)); gr.addColorStop(.35, rgba(ag.coul, .2 * att * p)); gr.addColorStop(1, rgba(ag.coul, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
      [34, 20].forEach((rr, k) => { g.strokeStyle = rgba('#ffffff', (.55 - k * .2) * att * p); g.lineWidth = .9; g.beginPath(); g.ellipse(cx + k * 10 * s, cy + k * 4 * s, rr * s * (1 + .05 * Math.sin(t / 700 + k)), rr * s * .32, 0, 0, 7); g.stroke(); });
    });
    poussiere.forEach((d) => { const att = actifs && !actifs.includes(d.ag) ? .2 : 1, [x, y, s] = proj(d.lon, d.lat);
      g.fillStyle = rgba(d.ag.coul, (.35 + .45 * Math.abs(Math.sin(t / 1100 + d.ph))) * att * p); g.fillRect(x, y, d.r * s, d.r * s); });
    // faisceaux, particules, satellites
    A.agents.forEach((ag, ia) => {
      const mob = W <= 760, [fx, fy] = (mob ? PLACE_MOB : PLACE)[ag.id] || [.5, .2], sx = fx * W, sy = fy * H + Math.sin(t / 1600 + ia) * 3, att = actifs && !actifs.includes(ag) ? .18 : 1, fort = actifs && actifs.includes(ag);
      const [clon, clat] = centre(ag), [nx, ny] = proj(clon, clat);
      g.setLineDash([2, 4]); g.strokeStyle = rgba('#ffffff', .35 * att); g.lineWidth = .7; g.beginPath(); g.moveTo(sx, sy + 14); g.lineTo(nx, ny); g.stroke(); g.setLineDash([]);
      const e = GEK.ease(p * 1.3 - ia * .08);
      ag.cibles.forEach(([lon, lat, w], k) => {
        const [tx, ty] = proj(lon, lat), mx = sx + (tx - sx) * .25 + (k % 2 ? 1 : -1) * 18, my = sy + (ty - sy) * .7;
        const bx = (u) => (1 - u) ** 2 * sx + 2 * (1 - u) * u * mx + u * u * tx, by = (u) => (1 - u) ** 2 * (sy + 12) + 2 * (1 - u) * u * my + u * u * ty;
        g.strokeStyle = rgba(ag.coul, (fort ? .42 : .16 + .12 * w) * att); g.lineWidth = fort ? .9 : .6; g.beginPath(); g.moveTo(sx, sy + 12);
        for (let u = .05; u <= e + .001; u += .05) g.lineTo(bx(u), by(u)); g.stroke();
        if (e >= 1 && k % 2 === 0) { const u = ((t / (2600 + (k % 5) * 400)) + k * .137) % 1; g.fillStyle = rgba(ag.coul, .95 * att); g.beginPath(); g.arc(bx(u), by(u), fort ? 2 : 1.5, 0, 7); g.fill(); }
      });
      // le satellite : halo, orbites inclinées, anneau extérieur gradué, arc lumineux qui tourne
      g.save(); g.translate(sx, sy); if (mob) g.scale(.6, .6); g.globalAlpha = att;
      const halo = g.createRadialGradient(0, 0, 0, 0, 0, 48); halo.addColorStop(0, rgba(ag.coul, .35)); halo.addColorStop(1, rgba(ag.coul, 0)); g.fillStyle = halo; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = .7; g.beginPath(); g.ellipse(0, 0, 46, 13, 0, 0, 7); g.stroke();
      for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, x = Math.cos(a) * 46, y = Math.sin(a) * 13; g.beginPath(); g.moveTo(x, y); g.lineTo(x * 1.06, y * 1.06); g.stroke(); }
      const rot = t / 3000 + ia; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 46, 13, 0, rot, rot + .9); g.stroke();
      [[24, 9, .35], [24, 9, -.4], [10, 21, .3]].forEach(([rx, ry, r], k) => { g.strokeStyle = `rgba(255,255,255,${k === 2 ? .55 : .7})`; g.lineWidth = .8; g.beginPath(); g.ellipse(0, 0, rx, ry, r, 0, 7); g.stroke();
        const a = t / (900 + k * 300) + k * 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(a) * rx * Math.cos(r) - Math.sin(a) * ry * Math.sin(r), Math.cos(a) * rx * Math.sin(r) + Math.sin(a) * ry * Math.cos(r), 1.6, 0, 7); g.fill(); });
      const c = g.createRadialGradient(0, 0, 0, 0, 0, 8); c.addColorStop(0, '#fff'); c.addColorStop(.4, 'rgba(255,255,255,.9)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = .7; g.beginPath(); g.moveTo(52, 0); g.lineTo(60, 0); g.stroke();
      g.fillStyle = 'rgba(160,165,175,.9)'; g.font = '400 8.5px Inter, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      if (mob) { g.textAlign = 'center'; g.fillStyle = '#eef0f4'; g.font = '400 17px Inter, sans-serif'; g.fillText(ag.nom, 0, 34); }
      else { g.fillText(`A G E N T   ${ag.num.split('').join(' ')}`, 64, -9);
      g.fillStyle = fort ? '#fff' : '#eef0f4'; g.font = `${fort ? 500 : 400} 11.5px Inter, sans-serif`; g.fillText(ag.nom, 64, 5); }
      g.restore(); g.globalAlpha = 1;
      ag._x = sx; ag._y = sy;
    });
    // pointillés des tuiles vers leur lieu sur la carte
    document.querySelectorAll('#tuiles a').forEach((a) => {
      const tu = A.tuiles.find((x) => x.id === a.dataset.id); if (!tu) return;
      const r = a.getBoundingClientRect(), base = scene.getBoundingClientRect(), dx = r.left - base.left + r.width * .3, dy = r.top - base.top, [hx, hy] = proj(tu.lon, tu.lat);
      const act = survol === tu.id;
      g.setLineDash([1.5, 4]); g.strokeStyle = `rgba(255,255,255,${act ? .6 : .2})`; g.lineWidth = .7; g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx + (hx - dx) * GEK.ease(p), dy + (hy - dy) * GEK.ease(p)); g.stroke(); g.setLineDash([]);
      g.fillStyle = COUL_TUILE[tu.id] || '#fff'; g.beginPath(); g.arc(dx, dy, act ? 3 : 2.2, 0, 7); g.fill();
    });
    requestAnimationFrame(image);
  }

  function taille() {
    const r = scene.getBoundingClientRect(), dpr = devicePixelRatio || 1; W = r.width; H = r.height;
    [ciel, monde].forEach((c) => { c.width = W * dpr; c.height = H * dpr; });
    couchesFixes();
    const g = ciel.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fond, 0, 0);
  }

  function tuiles() {
    $('#tuiles').innerHTML = A.tuiles.map((t, i) => `<a href="${t.id}.html" data-id="${t.id}" style="animation-delay:${300 + i * 70}ms"><div class="t">${t.titre}</div><div class="v">${t.valeur}</div><div class="u">${t.unite}${t.sous ? ' · ' + t.sous : ''}</div><canvas></canvas></a>`).join('');
    document.querySelectorAll('#tuiles a').forEach((a) => {
      const t = A.tuiles.find((x) => x.id === a.dataset.id), c = a.querySelector('canvas'), coul = COUL_TUILE[t.id];
      setTimeout(() => {
        if (t.serie) {
          const { g, w, h } = GEK.toile(c), v = t.serie.filter((x) => x != null), mn = Math.min(...v), mx = Math.max(...v);
          const X = (i) => (i / (v.length - 1)) * (w - 4), Y = (x) => h - 2 - ((x - mn) / (mx - mn || 1)) * (h - 6);
          g.beginPath(); v.forEach((x, i) => i ? g.lineTo(X(i), Y(x)) : g.moveTo(X(i), Y(x))); g.lineTo(X(v.length - 1), h); g.lineTo(0, h); g.closePath(); g.fillStyle = rgba(coul, .12); g.fill();
          GEK.ligne(g, v.map((x, i) => [X(i), Y(x)]), coul, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(v.length - 1), Y(v[v.length - 1]), 2, 0, 7); g.fill();
        } else {
          const b = (t.barres || []).slice(0, 14), { g, w, h } = GEK.toile(c), mx = Math.max(...b.map(Math.abs), 1), bw = Math.min(14, w / Math.max(b.length, 1));
          b.forEach((x, i) => { const hh = Math.max(1, (Math.abs(x) / mx) * (h - 2)); g.fillStyle = rgba(coul, i === 0 ? .95 : .55); g.fillRect(i * (bw + 2), h - hh, bw, hh); });
        }
      }, 500);
      a.onmouseenter = () => { survol = t.id; a.classList.add('ici'); };
      a.onmouseleave = () => { survol = null; a.classList.remove('ici'); };
    });
  }

  monde.addEventListener('mousemove', (e) => {
    const r = monde.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const ag = A.agents.find((a) => Math.hypot(a._x - x, a._y - y) < 40);
    survol = ag ? ag.tuiles[0] : null; monde.style.cursor = ag ? 'pointer' : 'default';
    document.querySelectorAll('#tuiles a').forEach((a) => a.classList.toggle('ici', ag && ag.tuiles.includes(a.dataset.id)));
  });
  monde.addEventListener('click', () => { if (survol) location.href = survol + '.html'; });
  addEventListener('resize', () => { if (A) taille(); });

  Promise.all([GEK.charger('accueil.json'), GEK.charger('traits.json'), GEK.charger('terres.geojson')]).then(([a, tr, geo]) => {
    A = a; traits = tr;
    terres = [];
    geo.features.forEach((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach((p) => {
      const xs = p[0].map((c) => c[0]), ys = p[0].map((c) => c[1]); terres.push({ p, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }); }));
    for (let lat = 78; lat >= -56; lat -= 1.6) for (let lon = -180; lon < 180; lon += 1.6) if (terres.some((t) => lon >= t.b[0] && lon <= t.b[2] && lat >= t.b[1] && lat <= t.b[3] && dansPoly(lon, lat, t.p))) points.push([lon, lat]);
    GEK.metas([['Relevé', a.releve.replace(' ', ' à '), true], ['Agents', a.agents.length], ['Sections', a.tuiles.length]]);
    GEK.sources(`<span>Chaque faisceau tombe sur une vraie coordonnée observée par son agent (détroits, feux, jets en vol) ou sur le siège de sa source.</span><span>Carte : <b>${traits.source}</b></span>`);
    tuiles(); taille(); t0 = performance.now(); requestAnimationFrame(image);
  }).catch((e) => { console.error(e); GEK.erreur("Données de l'accueil absentes : lance python3 collecte.py"); });
})();
