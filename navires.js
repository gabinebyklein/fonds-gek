// Écran Navires : passages quotidiens dans 28 détroits (IMF PortWatch). Clic sur un détroit : la caméra y vole et sa fiche s'ouvre.
(() => {
  const { $, signe, nombre, dateFr, sens, C } = GEK;
  const TYPES_COUL = { 'Pétroliers': '#f5a524', 'Porte-conteneurs': '#3ee0ee', 'Vraquiers': '#9b8cff', 'Cargos': '#2fd18b', 'Rouliers': '#f2545b' };
  let D, map, marqueurs = {}, choisi = null;
  GEK.entete('navires', { bascule: [{ v: 'carte', t: 'Satellite' }, { v: 'graph', t: 'Graphiques' }] });

  function liste() {
    const types = {};
    D.detroits.forEach((d) => Object.entries(d.types7).forEach(([k, v]) => { types[k] = (types[k] || 0) + v; }));
    $('#liste').innerHTML = `<div class="puces"><button class="on">Détroits</button><button disabled title="Positions en direct : clé aisstream.io à ajouter">Navires en vue</button></div>
      <div class="puces">${Object.entries(types).map(([k, v]) => `<button title="Passages sur 7 jours, tous détroits"><i style="background:${TYPES_COUL[k]}"></i>${k} ${nombre(v)}</button>`).join('')}</div>
      <div class="defile"><table class="t"><thead><tr><th>Détroit</th><th>Jour</th><th>7 j / 1 an</th><th>90 jours</th></tr></thead><tbody>
      ${D.detroits.map((d, i) => `<tr data-i="${i}" style="animation:entre .5s ${i * 25}ms both"><td>${d.nom}</td><td>${nombre(d.jour)}</td><td class="${sens(d.ecart)}">${signe(d.ecart, 0)} %</td><td><canvas></canvas></td></tr>`).join('')}
      </tbody></table></div>`;
    document.querySelectorAll('#liste tbody tr').forEach((tr) => {
      const d = D.detroits[+tr.dataset.i];
      GEK.sparkline(tr.querySelector('canvas'), d.serie, { coul: d.ecart < 0 ? C.rouge : C.vert });
      tr.onclick = () => choisir(d);
    });
  }

  function marquer() {
    D.detroits.forEach((d) => {
      const el = document.createElement('div'); el.className = 'losange';
      el.innerHTML = `<i></i><span>${d.nom}<em class="${sens(d.ecart)}">${signe(d.ecart, 0)} %</em></span>`;
      el.onclick = (e) => { e.stopPropagation(); choisir(d); };
      marqueurs[d.id] = { el, m: new maplibregl.Marker({ element: el, anchor: 'left', offset: [-4, 0] }).setLngLat([d.lon, d.lat]).addTo(map) };
    });
  }

  function choisir(d) {
    choisi = d;
    document.querySelectorAll('#liste tbody tr').forEach((tr) => tr.classList.toggle('choisie', D.detroits[+tr.dataset.i] === d));
    Object.entries(marqueurs).forEach(([id, x]) => x.el.classList.toggle('ici', id === d.id));
    $('#graphiques').classList.remove('vue'); document.querySelectorAll('#bascule button').forEach((b, i) => b.classList.toggle('on', i === 0));
    map.voler(d.lon, d.lat, 6);
    const tot = Object.values(d.types7).reduce((a, b) => a + b, 0) || 1;
    const f = GEK.fiche(`<div class="sur">Détroit</div><h3>${d.nom}</h3><div class="coordo">${d.lat.toFixed(2)}°, ${d.lon.toFixed(2)}° · ${d.nom_en}</div>
      <div class="gros ${sens(d.ecart)}">${signe(d.ecart, 0)} %</div><div class="legende-gros">passages par jour, 7 derniers jours contre le rythme d'un an</div>
      <div class="grille2"><div class="k"><span>Dernier jour, ${dateFr(d.date, true)}</span><b>${nombre(d.jour)}</b></div><div class="k"><span>Moyenne 7 jours</span><b>${nombre(d.m7, 1)}</b></div>
      <div class="k"><span>Moyenne 1 an</span><b>${nombre(d.m365, 1)}</b></div><div class="k"><span>Tonnage, 7 jours</span><b>${GEK.compact(d.tonnage7)} t</b></div></div>
      <div class="sur">Passages par jour, 1 an · moyenne 7 jours en blanc</div><canvas id="ficheCourbe"></canvas>
      <div class="sur">Par type, 7 derniers jours</div>
      ${Object.entries(d.types7).map(([k, v]) => `<div class="ligne-type"><span>${k}</span><i style="width:${(v / tot) * 100}%;background:${TYPES_COUL[k]}"></i><b>${Math.round((v / tot) * 100)} %</b></div>`).join('')}
      <div class="note">IMF PortWatch compte les passages par l'AIS des navires de commerce. Données jusqu'au ${dateFr(D.jusqu_au)}.</div>`);
    const s = d.serie_an, m7 = s.map((_, i) => i < 6 ? null : s.slice(i - 6, i + 1).reduce((a, b) => a + b, 0) / 7);
    const { g, w, h } = GEK.toile(f.querySelector('#ficheCourbe'));
    const mx = Math.max(...s), X = (i) => (i / (s.length - 1)) * w, Y = (v) => h - 2 - (v / (mx || 1)) * (h - 6);
    GEK.ligne(g, s.map((v, i) => [X(i), Y(v)]), '#3ee0ee66', 1);
    GEK.ligne(g, m7.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean), C.blanc, 1.3);
    g.setLineDash([2, 3]); GEK.ligne(g, [[0, Y(d.m365)], [w, Y(d.m365)]], '#f5a524aa'); g.setLineDash([]);
  }

  function graphiques() {
    const el = $('#graphiques');
    el.innerHTML = D.detroits.map((d, i) => `<div class="mini" data-i="${i}"><div><span>${d.nom}</span><span class="${sens(d.ecart)}">${signe(d.ecart, 0)} %</span></div><canvas></canvas></div>`).join('') + '<div class="vide" style="grid-column:1/-1">Passages par jour sur un an, en moyenne glissante sur 7 jours.</div>';
    el.querySelectorAll('.mini').forEach((m) => {
      const d = D.detroits[+m.dataset.i];
      const m7 = d.serie_an.map((_, i) => i < 6 ? null : d.serie_an.slice(i - 6, i + 1).reduce((x, y) => x + y, 0) / 7);  // moyenne 7 jours : le quotidien est trop bruité
      GEK.sparkline(m.querySelector('canvas'), m7, { coul: d.ecart < 0 ? C.rouge : C.vert });
      m.onclick = () => choisir(d);
    });
  }

  GEK.commande((q) => {
    const d = D && D.detroits.find((x) => x.nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().startsWith(q) || x.nom_en.toUpperCase().startsWith(q));
    if (d) choisir(d);
    return !!d;
  });

  GEK.charger('navires.json').then((d) => {
    D = d;
    const tot = D.detroits.reduce((a, x) => a + x.jour, 0), pire = D.detroits[0];
    GEK.metas([['Passages au', dateFr(D.jusqu_au), true], ['Détroits', D.detroits.length], ['Passages, dernier jour', nombre(tot)], ['Plus forte baisse', `${pire.nom} ${signe(pire.ecart, 0)} %`]]);
    GEK.sources(`<span>Passages : <b>${D.source}</b>, jusqu'au ${dateFr(D.jusqu_au)}</span><span>Images : <b>NASA Blue Marble (GIBS)</b></span><span>« 7 j / 1 an » = moyenne des 7 derniers jours contre la moyenne des 365 derniers jours.</span><span>Relevé ${D.releve}</span>`);
    liste();
    map = GEK.carte({ centre: [40, 22], zoom: 1.7 });
    map.on('load', marquer);
    GEK.bascule((v) => { $('#graphiques').classList.toggle('vue', v === 'graph'); if (v === 'graph') graphiques(); });  // dessinées une fois visibles
  }).catch(() => GEK.erreur('Données des navires absentes : lance python3 collecte.py navires'));
})();
