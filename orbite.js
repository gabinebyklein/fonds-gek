// Écran Depuis l'orbite : détections thermiques NASA FIRMS (24 h) sur fond NASA Black Marble. Clic sur une région : cadre en pointillés + fiche.
(() => {
  const { $, nombre, dateFr, C } = GEK;
  let D, map, mode = 'chaleur';
  GEK.entete('orbite', { bascule: [{ v: 'chaleur', t: 'Chaleur' }, { v: 'nuit', t: 'Lumières de nuit' }] });

  function liste() {
    const mx = Math.max(...D.regions.map((r) => r.frp), 1);
    $('#liste').innerHTML = mode === 'chaleur'
      ? `<div class="vide" style="padding-top:0">Feux, torchères et incendies vus par le satellite VIIRS ces dernières 24 heures. Les torchères trahissent la production de pétrole et de gaz ; les feux, l'agriculture et les catastrophes.</div>
        <div class="defile"><table class="t"><thead><tr><th>Région</th><th>Détections</th><th>Puissance</th></tr></thead><tbody>
        ${D.regions.map((r, i) => `<tr data-i="${i}" style="animation:entre .5s ${i * 30}ms both"><td>${r.nom}<small>${r.quoi}</small></td><td>${nombre(r.n)}</td><td>${nombre(r.frp)} MW<small><i style="display:inline-block;height:3px;width:${Math.max(2, (r.frp / mx) * 60)}px;background:#ff8a3d"></i></small></td></tr>`).join('')}
        </tbody></table></div>`
      : `<div class="vide" style="padding-top:0">Images des lumières de la Terre la nuit (NASA Black Marble). Elles montrent l'activité : villes, ports, champs pétroliers, zones de guerre plongées dans le noir.<br><br>
        Le chiffrage mois par mois (ex. « Dubaï +10,6 % ») demande un compte <b>NASA Earthdata</b> gratuit : ajoute <code>EARTHDATA_TOKEN=…</code> dans <code>~/.fonds-gek/cles.env</code>.</div>
        <div class="defile"><table class="t"><thead><tr><th>Aller à</th><th></th></tr></thead><tbody>
        ${D.regions.map((r, i) => `<tr data-i="${i}"><td>${r.nom}</td><td><small>${r.quoi}</small></td></tr>`).join('')}</tbody></table></div>`;
    document.querySelectorAll('#liste tbody tr').forEach((tr) => { tr.onclick = () => choisir(D.regions[+tr.dataset.i], tr); });
  }

  function couches() {
    const geo = { type: 'FeatureCollection', features: D.points.map(([la, lo, frp, nuit]) => ({ type: 'Feature', properties: { frp, nuit }, geometry: { type: 'Point', coordinates: [lo, la] } })) };
    map.addSource('feux', { type: 'geojson', data: geo });
    const rayon = (k) => ['interpolate', ['linear'], ['zoom'], 1, ['*', k, ['interpolate', ['linear'], ['get', 'frp'], 0, .6, 50, 1.6, 500, 3]], 8, ['*', k, ['interpolate', ['linear'], ['get', 'frp'], 0, 2.5, 50, 6, 500, 12]]];
    map.addLayer({ id: 'feux-halo', type: 'circle', source: 'feux', paint: { 'circle-radius': rayon(2.4), 'circle-color': '#ff7a1a', 'circle-opacity': .18, 'circle-blur': 1 } });
    map.addLayer({ id: 'feux', type: 'circle', source: 'feux', paint: { 'circle-radius': rayon(1), 'circle-opacity': .9,
      'circle-color': ['interpolate', ['linear'], ['get', 'frp'], 0, '#c2410c', 10, '#ff8a3d', 80, '#ffd27a', 400, '#fff7d6'] } });
    map.on('mousemove', 'feux', (e) => { const p = e.features[0].properties; GEK.montrer(e.originalEvent.clientX, e.originalEvent.clientY, `<b>${nombre(+p.frp, 1)} MW</b><span>puissance rayonnée · ${+p.nuit ? 'de nuit' : 'de jour'}</span>`); map.getCanvas().style.cursor = 'crosshair'; });
    map.on('mouseleave', 'feux', () => { GEK.cacher(); map.getCanvas().style.cursor = ''; });
  }

  function choisir(r, tr) {
    document.querySelectorAll('#liste tbody tr').forEach((x) => x.classList.toggle('choisie', x === tr));
    map.cadre(r.boite, mode === 'chaleur' ? `${r.nom} ${nombre(r.n)}` : r.nom);
    if (mode !== 'chaleur') { GEK.fiche(`<div class="sur">Lumières de nuit</div><h3>${r.nom}</h3><div class="note">Mesure mensuelle à brancher (compte NASA Earthdata). Aucune valeur n'est affichée tant qu'elle n'est pas mesurée.</div>`); return; }
    GEK.fiche(`<div class="sur">Chaleur, dernières 24 h</div><h3>${r.nom}</h3><div class="coordo">${r.quoi}</div>
      <div class="gros">${nombre(r.n)}</div><div class="legende-gros">détections thermiques</div>
      <div class="grille2"><div class="k"><span>Puissance rayonnée</span><b>${nombre(r.frp)} MW</b></div><div class="k"><span>Dont de nuit</span><b>${nombre(r.nuit)}</b></div>
      <div class="k"><span>Part du monde</span><b>${nombre((r.n / D.n) * 100, 1)} %</b></div><div class="k"><span>Moyenne</span><b>${nombre(r.frp / (r.n || 1), 1)} MW</b></div></div>
      <div class="sur">Plus puissantes, latitude et longitude</div>
      <table class="t" style="margin-top:4px">${r.top.map((p) => `<tr><td style="font-family:var(--mono);font-size:9.5px">${p[0].toFixed(2)}°, ${p[1].toFixed(2)}°</td><td style="color:#ffb46b">${nombre(p[2], 1)} MW</td></tr>`).join('')}</table>
      <div class="note">Une torchère ou un incendie émet de la chaleur que le satellite mesure en mégawatts (FRP). Rectangle de région défini par le fonds.</div>`);
  }

  GEK.commande((q) => {
    const i = D ? D.regions.findIndex((x) => x.nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().startsWith(q)) : -1;
    if (i >= 0) choisir(D.regions[i], document.querySelector(`#liste tbody tr[data-i="${i}"]`));
    return i >= 0;
  });

  GEK.charger('orbite.json').then((d) => {
    D = d;
    GEK.metas([['Chaleur', `${D.periode.replace('→', 'au')}`, true], ['Détections', nombre(D.n)], ['Puissance totale', `${nombre(D.frp)} MW`], ['1re région', D.regions[0].nom]]);
    GEK.sources(`<span>Chaleur : <b>${D.source}</b></span><span>Images : <b>NASA Black Marble, VIIRS (GIBS)</b></span><span>${D.nuit_note}</span><span>Relevé ${D.releve}</span>`);
    liste();
    map = GEK.carte({ fond: 'nuit', centre: [30, 15], zoom: 1.6 });
    map.on('load', couches);
    GEK.bascule((v) => {
      mode = v; liste(); $('#fiche').classList.remove('ouverte');
      ['feux', 'feux-halo'].forEach((id) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v === 'chaleur' ? 'visible' : 'none'));
      if (map.getLayer('cadre')) map.setPaintProperty('cadre', 'line-opacity', 0);
    });
  }).catch(() => GEK.erreur("Données de l'orbite absentes : lance python3 collecte.py orbite"));
})();
