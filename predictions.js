// Écran Prédictions : marchés ouverts de Kalshi (hors sport et divertissement). Mosaïque, ce que le marché anticipe, contrat, mouvements.
(() => {
  const { $, nombre, signe, sens, compact, C } = GEK;
  const FR = { Elections: 'Élections', Politics: 'Politique', Economics: 'Économie', 'Science and Technology': 'Sciences et tech', Financials: 'Finance', Companies: 'Entreprises',
    'Climate and Weather': 'Climat', Crypto: 'Crypto', World: 'Monde', Health: 'Santé', Transportation: 'Transports', Autre: 'Autre' };
  let D, cat = 'Toutes', choisi;
  GEK.entete('predictions', { bascule: [{ v: 'kalshi', t: 'Kalshi' }, { v: 'poly', t: 'Polymarket', off: 'Bloqué depuis la France' }] });
  const evs = () => D.evenements.filter((e) => cat === 'Toutes' || e.cat === cat);
  const coul = (v) => GEK.rougeVert(v, 8);

  function cats() {
    $('#cats').innerHTML = ['Toutes', ...D.categories.slice(0, 8).map((c) => c[0])].map((c) => `<button data-c="${c}" class="${c === cat ? 'on' : ''}">${FR[c] || c}</button>`).join('');
    document.querySelectorAll('#cats button').forEach((b) => b.onclick = () => { cat = b.dataset.c; cats(); blotter(); mosaique(); });
  }

  function blotter() {
    $('#blotter').innerHTML = `<table class="t"><thead><tr><th>Marché</th><th>En tête</th><th>Jour</th></tr></thead><tbody>${evs().slice(0, 60).map((e, i) =>
      `<tr data-ev="${e.ev}" class="${e === choisi ? 'choisie' : ''}" style="animation:entre .4s ${i * 12}ms both"><td style="white-space:normal;max-width:150px">${e.titre}<small>${e.tete.issue} · ${compact(e.vol24)} en 24 h</small></td><td>${nombre(e.tete.p, 0)} %</td><td class="${sens(e.tete.var)}">${signe(e.tete.var, 0)}</td></tr>`).join('')}</tbody></table>`;
    document.querySelectorAll('#blotter tr[data-ev]').forEach((tr) => tr.onclick = () => choisir(D.evenements.find((e) => e.ev === tr.dataset.ev)));
  }

  function squarifier(items, x, y, w, h) {
    const out = [], tot = items.reduce((a, b) => a + b.v, 0) || 1;
    let reste = items.map((it) => ({ ...it, a: (it.v / tot) * w * h }));
    const pire = (ligne, c) => { const s = ligne.reduce((a, b) => a + b.a, 0), mx = Math.max(...ligne.map((r) => r.a)), mn = Math.min(...ligne.map((r) => r.a)); return Math.max((c * c * mx) / (s * s), (s * s) / (c * c * mn)); };
    while (reste.length) {
      const c = Math.min(w, h); let ligne = [reste[0]], i = 1;
      while (i < reste.length && pire([...ligne, reste[i]], c) <= pire(ligne, c)) { ligne.push(reste[i]); i++; }
      const s = ligne.reduce((a, b) => a + b.a, 0);
      if (w >= h) { const lw = s / h; let yy = y; ligne.forEach((r) => { const hh = r.a / lw; out.push({ ...r, x, y: yy, w: lw, h: hh }); yy += hh; }); x += lw; w -= lw; }
      else { const lh = s / w; let xx = x; ligne.forEach((r) => { const ww = r.a / lh; out.push({ ...r, x: xx, y, w: ww, h: lh }); xx += ww; }); y += lh; h -= lh; }
      reste = reste.slice(ligne.length);
    }
    return out;
  }

  function mosaique() {
    const el = $('#mosaique'), W = el.clientWidth, H = el.clientHeight;
    const items = evs().slice(0, 48).filter((e) => e.vol24 > 0).map((e) => ({ e, v: Math.sqrt(e.vol24) }));
    const cases = squarifier(items, 0, 0, W, H);
    el.innerHTML = cases.map((c, i) => `<div class="tuile-m ${c.e === choisi ? 'choisie' : ''}" data-ev="${c.e.ev}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;background:${coul(c.e.tete.var)};opacity:0;transform:scale(.96);transition-delay:${i * 18}ms">
      ${c.w > 60 && c.h > 28 ? `<span>${c.e.titre}</span><b>${nombre(c.e.tete.p, 0)} % ${c.w > 110 ? `<small style="font-weight:400;color:#ffffffaa">${c.e.tete.issue.slice(0, 26)}</small>` : ''}</b>` : ''}</div>`).join('');
    requestAnimationFrame(() => el.querySelectorAll('.tuile-m').forEach((t) => { t.style.opacity = 1; t.style.transform = 'none'; }));
    el.querySelectorAll('.tuile-m').forEach((t) => {
      const e = D.evenements.find((x) => x.ev === t.dataset.ev);
      t.onclick = () => choisir(e);
      t.onmousemove = (ev) => GEK.montrer(ev.clientX, ev.clientY, `<b>${e.titre}</b><span>${e.tete.issue}</span> ${nombre(e.tete.p, 0)} % (${signe(e.tete.var, 0)}) · <span>${compact(e.vol24)} contrats en 24 h</span>`);
      t.onmouseleave = GEK.cacher;
    });
  }

  function anticipe() {
    $('#anticipe').innerHTML = D.anticipe.map((a, i) => `<div class="k" style="animation:entre .5s ${i * 60}ms both" title="${a.titre}"><span>${a.theme}</span><b>${nombre(a.p, a.p < 10 ? 1 : 0)} %</b><small>${a.issue}</small><small class="${sens(a.var)}">${signe(a.var, 0)} pt · ${a.titre}</small></div>`).join('');
  }

  function choisir(e) {
    choisi = e;
    $('#cTitre').textContent = e.titre; $('#cP').textContent = nombre(e.tete.p, 0) + ' %';
    $('#cSous').textContent = `${FR[e.cat] || e.cat} · ${compact(e.vol24)} contrats en 24 h · ${compact(e.vol)} au total · fin ${e.tete.fin || '–'}`;
    $('#issues').innerHTML = `<div class="issue" style="color:var(--gris);font-size:9.5px"><span>Issue</span><span>Probabilité</span><b style="font-weight:400">Dernier</b><em>Jour</em></div>` +
      e.issues.map((x) => `<div class="issue"><span>${x.issue}</span><span><i style="width:0" data-w="${x.p}"></i></span><b>${nombre(x.p, x.p < 10 ? 1 : 0)} %</b><em class="${sens(x.var)}">${signe(x.var, 0)}</em></div>`).join('');
    requestAnimationFrame(() => document.querySelectorAll('#issues i').forEach((i) => { i.style.width = i.dataset.w + '%'; }));
    document.querySelectorAll('.tuile-m').forEach((t) => t.classList.toggle('choisie', t.dataset.ev === e.ev));
    document.querySelectorAll('#blotter tr[data-ev]').forEach((t) => t.classList.toggle('choisie', t.dataset.ev === e.ev));
  }

  function mouvements() {
    $('#mvts').innerHTML = `<table class="t"><tbody>${D.mouvements.map((m) => `<tr data-ev="${m.ev}"><td style="white-space:normal">${m.titre}<small>${m.issue}</small></td><td>${nombre(m.p, 0)} %</td><td class="${sens(m.var)}">${signe(m.var, 0)} pts</td></tr>`).join('')}</tbody></table>`;
    document.querySelectorAll('#mvts tr').forEach((tr) => tr.onclick = () => { const e = D.evenements.find((x) => x.ev === tr.dataset.ev); if (e) choisir(e); });
  }

  GEK.commande((q) => {
    const e = D && D.evenements.find((x) => x.titre.toUpperCase().includes(q));
    if (e) choisir(e);
    return !!e;
  });
  addEventListener('resize', () => D && mosaique());

  GEK.charger('predictions.json').then((d) => {
    D = d;
    GEK.metas([['Au', D.releve.slice(0, 16).replace(' ', ' à '), true], ['Marchés', nombre(D.nb_evenements)], ['Contrats échangés, 24 h', compact(D.vol24_total)], ['En hausse / en baisse', `${D.hausse} / ${D.baisse}`]]);
    GEK.sources(`<span>Marchés : <b>${D.source}</b></span><span>Écartés : sport, divertissement (${compact(D.vol24_exclu)} contrats en 24 h).</span><span>Une probabilité de marché n'est pas une prévision : c'est le prix auquel des parieurs s'échangent l'issue.</span>`);
    cats(); blotter(); anticipe(); mouvements(); choisir(D.evenements[0]); mosaique();
  }).catch(() => GEK.erreur('Données des prédictions absentes : lance python3 collecte.py predictions'));
})();
