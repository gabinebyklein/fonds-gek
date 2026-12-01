// Écran Jets d'affaires : positions ADS-B en direct (adsb.lol), avions colorés par constructeur, aérodromes d'affaires.
(() => {
  const { $, nombre, C } = GEK;
  const COUL = { Gulfstream: '#3ee0ee', Bombardier: '#f5a524', Dassault: '#c58cff', Embraer: '#2fd18b', 'Cessna Citation': '#f2545b', Autres: '#9aa0aa' };
  let D, map, filtre = null;
  GEK.entete('jets', { bascule: [{ v: 'carte', t: 'Satellite' }, { v: 'graph', t: 'Graphiques' }] });

  function icone() {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(16, 2); g.lineTo(18.5, 12); g.lineTo(29, 18); g.lineTo(29, 20.5); g.lineTo(18.5, 17.5); g.lineTo(18, 25); g.lineTo(22, 28); g.lineTo(22, 30);
    g.lineTo(16, 28.5); g.lineTo(10, 30); g.lineTo(10, 28); g.lineTo(14, 25); g.lineTo(13.5, 17.5); g.lineTo(3, 20.5); g.lineTo(3, 18); g.lineTo(13.5, 12); g.closePath(); g.fill();
    return { width: 32, height: 32, data: g.getImageData(0, 0, 32, 32).data };
  }

  function liste() {
    $('#liste').innerHTML = `<div class="puces">${D.fabricants.map(([f, n]) => `<button data-f="${f}"><i style="background:${COUL[f]}"></i>${f} ${n}</button>`).join('')}</div>
      <div class="vide" style="padding:2px 2px 6px">${D.methode}</div>
      <div class="defile"><table class="t"><thead><tr><th>Aérodrome</th><th>Jets</th><th>Au sol</th></tr></thead><tbody>
      ${D.aerodromes.map((a, i) => `<tr data-i="${i}" style="animation:entre .5s ${i * 30}ms both"><td>${a.nom}<small>${a.code}</small></td><td>${a.n}</td><td>${a.sol}</td></tr>`).join('')}
      </tbody></table></div>`;
    document.querySelectorAll('#liste .puces button').forEach((b) => b.onclick = () => {
      filtre = filtre === b.dataset.f ? null : b.dataset.f;
      document.querySelectorAll('#liste .puces button').forEach((x) => x.classList.toggle('on', x.dataset.f === filtre));
      map.setFilter('jets', filtre ? ['==', ['get', 'fab'], filtre] : null);
    });
    document.querySelectorAll('#liste tbody tr').forEach((tr) => tr.onclick = () => choisir(D.aerodromes[+tr.dataset.i], tr));
  }

  function choisir(a, tr) {
    document.querySelectorAll('#liste tbody tr').forEach((x) => x.classList.toggle('choisie', x === tr));
    map.voler(a.lon, a.lat, 8);
    const proches = D.avions.filter((x) => Math.hypot(x.lat - a.lat, (x.lon - a.lon) * Math.cos(a.lat * Math.PI / 180)) < .45);
    GEK.fiche(`<div class="sur">Aérodrome d'affaires</div><h3>${a.nom}</h3><div class="coordo">${a.code} · ${a.lat.toFixed(3)}°, ${a.lon.toFixed(3)}°</div>
      <div class="gros">${a.n}</div><div class="legende-gros">jets à 50 km ou moins, au sol ou sous 10 000 pieds</div>
      <table class="t">${proches.slice(0, 12).map((x) => `<tr><td><i style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${COUL[x.fab]};margin-right:5px"></i>${x.imm || x.hex}</td><td>${x.type}</td><td>${x.sol ? 'au sol' : nombre(x.alt) + ' ft'}</td></tr>`).join('') || '<tr><td>Aucun jet en ce moment</td></tr>'}</table>
      <div class="note">Les déplacements de dirigeants vers une même ville peuvent précéder une fusion ou une annonce : c'est un indice, jamais une preuve.</div>`);
  }

  function graphiques() {
    const parType = {};
    D.avions.forEach((a) => { parType[a.type] = parType[a.type] || { n: 0, vol: 0, fab: a.fab }; parType[a.type].n++; if (!a.sol) parType[a.type].vol++; });
    $('#graphiques').innerHTML = Object.entries(parType).sort((a, b) => b[1].n - a[1].n).map(([t, x]) =>
      `<div class="mini"><div><span>${t} · ${x.fab}</span><span>${x.n}</span></div><div style="height:6px;background:#15171c;margin-top:8px;border-radius:1px"><i style="display:block;height:6px;width:${(x.vol / x.n) * 100}%;background:${COUL[x.fab]}"></i></div><div style="margin-top:4px"><span>${x.vol} en vol</span><span>${x.n - x.vol} au sol</span></div></div>`).join('');
  }

  GEK.commande((q) => {
    const i = D ? D.aerodromes.findIndex((a) => a.code === q || a.nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().startsWith(q)) : -1;
    if (i >= 0) choisir(D.aerodromes[i], document.querySelector(`#liste tbody tr[data-i="${i}"]`));
    const av = i < 0 && D && D.avions.find((a) => a.imm.toUpperCase() === q || a.hex.toUpperCase() === q);
    if (av) map.voler(av.lon, av.lat, 8);
    return i >= 0 || !!av;
  });

  GEK.charger('jets.json').then((d) => {
    D = d;
    GEK.metas([['Positions à', D.releve.slice(11), true], ["Jets d'affaires", nombre(D.n)], ['En vol', nombre(D.en_vol)], ['Long-courriers en vol', nombre(D.long_en_vol)], ['Tous avions en vol', nombre(D.tous_en_vol)]]);
    GEK.sources(`<span>Positions : <b>${D.source}</b></span><span>Images : <b>NASA Blue Marble (GIBS)</b></span><span>Tape une immatriculation (ex. N1KE) ou un code d'aérodrome (KTEB) dans la barre.</span><span>Relevé ${D.releve}</span>`);
    liste(); graphiques();
    map = GEK.carte({ centre: [-40, 38], zoom: 2 });
    map.on('load', () => {
      map.addImage('jet', icone(), { sdf: true });
      map.addSource('jets', { type: 'geojson', data: { type: 'FeatureCollection', features: D.avions.map((a) => ({ type: 'Feature', properties: a, geometry: { type: 'Point', coordinates: [a.lon, a.lat] } })) } });
      map.addLayer({ id: 'jets', type: 'symbol', source: 'jets', layout: { 'icon-image': 'jet', 'icon-rotate': ['get', 'cap'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .32, 8, .7] },
        paint: { 'icon-color': ['match', ['get', 'fab'], ...Object.entries(COUL).flat(), '#9aa0aa'], 'icon-opacity': ['case', ['get', 'sol'], .45, .95] } });
      map.on('mousemove', 'jets', (e) => { const a = e.features[0].properties; map.getCanvas().style.cursor = 'pointer';
        GEK.montrer(e.originalEvent.clientX, e.originalEvent.clientY, `<b>${a.imm || a.hex} · ${a.type}</b><span>${a.fab}</span> · ${a.sol === 'true' || a.sol === true ? 'au sol' : `${nombre(+a.alt)} ft · ${a.vit} nœuds`}${a.vol ? ` · vol ${a.vol}` : ''}`); });
      map.on('mouseleave', 'jets', () => { GEK.cacher(); map.getCanvas().style.cursor = ''; });
    });
    GEK.bascule((v) => $('#graphiques').classList.toggle('vue', v === 'graph'));
  }).catch(() => GEK.erreur('Données des jets absentes : lance python3 collecte.py jets'));
})();
