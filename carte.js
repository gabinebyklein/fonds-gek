// Carte commune (MapLibre + images satellite NASA GIBS, sans clé) : fond de jour ou de nuit, coordonnées, cadre en pointillés, vol de caméra.
(() => {
  const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/';
  const FONDS = {
    jour: { tiles: [GIBS + 'BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg'], attribution: 'NASA Blue Marble (GIBS)' },
    nuit: { tiles: [GIBS + 'VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png'], attribution: 'NASA Black Marble, VIIRS (GIBS)' },
  };
  function carte({ fond = 'jour', centre = [20, 25], zoom = 1.6 } = {}) {
    const style = { version: 8, sources: {}, layers: [] };
    for (const [k, f] of Object.entries(FONDS)) {
      style.sources[k] = { type: 'raster', tiles: f.tiles, tileSize: 256, maxzoom: 8, attribution: f.attribution };
      style.layers.push({ id: 'fond-' + k, type: 'raster', source: k, layout: { visibility: k === fond ? 'visible' : 'none' },
        paint: { 'raster-brightness-max': k === 'jour' ? .6 : 1, 'raster-saturation': k === 'jour' ? -.15 : 0, 'raster-contrast': .08, 'raster-fade-duration': 300 } });
    }
    const map = new maplibregl.Map({ container: 'geo', style, center: centre, zoom, minZoom: 1, maxZoom: 11, attributionControl: { compact: true }, dragRotate: false, renderWorldCopies: true });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    const coord = document.getElementById('coord');
    const dms = (v, p, n) => `${Math.floor(Math.abs(v))}°${((Math.abs(v) % 1) * 60).toFixed(1)}'${v >= 0 ? p : n}`;
    const maj = (ll) => { coord.textContent = `${dms(ll.lat, 'N', 'S')}  ${dms(ll.lng, 'E', 'O')}   zoom ${map.getZoom().toFixed(1)}`; };
    map.on('mousemove', (e) => maj(e.lngLat)); map.on('zoom', () => maj(map.getCenter())); map.on('load', () => maj(map.getCenter()));
    map.fond = (k) => { for (const f of Object.keys(FONDS)) map.setLayoutProperty('fond-' + f, 'visibility', f === k ? 'visible' : 'none'); };
    map.voler = (lon, lat, z = 5.5) => map.flyTo({ center: [lon, lat], zoom: z, speed: 1.1, curve: 1.5, essential: true });
    // Cadre en pointillés qui se dessine autour d'une zone (comme dans la vidéo) : le pointillé avance en continu.
    map.cadre = (boite, label) => {
      const [a, b, c, d] = boite, geo = { type: 'Feature', geometry: { type: 'LineString', coordinates: [[b, a], [d, a], [d, c], [b, c], [b, a]] } };
      if (map.getSource('cadre')) map.getSource('cadre').setData(geo);
      else {
        map.addSource('cadre', { type: 'geojson', data: geo });
        map.addLayer({ id: 'cadre', type: 'line', source: 'cadre', paint: { 'line-color': '#f5a524', 'line-width': 1.2, 'line-dasharray': [3, 3], 'line-opacity': 0 } });
      }
      map.setPaintProperty('cadre', 'line-opacity', 0);
      let t0 = performance.now();
      const pas = (t) => { const k = Math.min(1, (t - t0) / 700); map.setPaintProperty('cadre', 'line-opacity', k * .95); if (k < 1) requestAnimationFrame(pas); };
      requestAnimationFrame(pas);
      if (map._etiquetteCadre) map._etiquetteCadre.remove();
      if (label) {
        const el = document.createElement('div'); el.className = 'losange'; el.innerHTML = `<span>${label}</span>`;
        map._etiquetteCadre = new maplibregl.Marker({ element: el, anchor: 'bottom-left' }).setLngLat([b, c]).addTo(map);
      }
      map.fitBounds([[b, a], [d, c]], { padding: { top: 60, bottom: 60, left: 60, right: 320 }, duration: 1600 });
    };
    return map;
  }
  function fiche(html) {
    const f = document.getElementById('fiche');
    f.innerHTML = `<span class="x" title="Fermer">×</span>${html}`;
    f.classList.remove('ouverte'); void f.offsetWidth; f.classList.add('ouverte');
    f.querySelector('.x').onclick = () => f.classList.remove('ouverte');
    return f;
  }
  Object.assign(window.GEK, { carte, fiche });
})();
