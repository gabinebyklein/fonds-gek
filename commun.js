// Socle commun du Terminal GEK : barre du haut, menu des sections, bandeau de cours, barre de commande, bulles, outils de dessin.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const MOINS = '−';
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const SECTIONS = [
    { code: 'ACC', id: 'accueil', titre: 'Accueil', page: 'index.html' },
    { code: 'NAV', id: 'navires', titre: 'Navires', page: 'navires.html' },
    { code: 'ORB', id: 'orbite', titre: "Depuis l'orbite", page: 'orbite.html' },
    { code: 'JET', id: 'jets', titre: "Jets d'affaires", page: 'jets.html' },
    { code: 'ATT', id: 'attention', titre: 'Attention', page: 'attention.html' },
    { code: 'PRE', id: 'predictions', titre: 'Prédictions', page: 'predictions.html' },
    { code: 'POS', id: 'positionnement', titre: 'Positionnement', page: 'positionnement.html' },
    { code: 'INS', id: 'inities', titre: 'Dirigeants et contrats', page: 'inities.html' },
    { code: 'ELE', id: 'electricite', titre: 'Électricité et passagers', page: 'electricite.html' },
    { code: 'MAT', id: 'matin', titre: 'Ce matin', page: 'matin.html' },
    { code: 'SIG', id: 'signaux', titre: 'Signaux testés', page: 'signaux.html' },
    { code: 'AGT', id: 'agents', titre: 'Salle des agents', page: 'agents.html' },
  ];

  const signe = (v, d = 1) => v == null || isNaN(v) ? '–' : (v > 0 ? '+' : v < 0 ? MOINS : '') + Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const nombre = (v, d = 0) => v == null || isNaN(v) ? '–' : v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const compact = (v) => {
    if (v == null) return '–';
    const a = Math.abs(v), s = v < 0 ? MOINS : '';
    if (a >= 1e9) return s + nombre(a / 1e9, 1) + ' Md';
    if (a >= 1e6) return s + nombre(a / 1e6, 1) + ' M';
    if (a >= 1e4) return s + nombre(a / 1e3, 0) + ' k';
    return s + nombre(a, 0);
  };
  const sens = (v) => v > 0 ? 'haut' : v < 0 ? 'bas' : '';
  const dateFr = (d, court) => { if (!d) return '–'; const [y, m, j] = d.slice(0, 10).split('-').map(Number); return court ? `${j} ${MOIS[m - 1]}` : `${j} ${MOIS[m - 1]} ${y}`; };
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const C = { gris: '#6b707a', gris2: '#9aa0aa', trait: '#16181d', trait2: '#22252c', blanc: '#f4f5f7', vert: '#2fd18b', rouge: '#f2545b', cyan: '#3ee0ee', ambre: '#f5a524', orange: '#f08a4b' };
  const STOPS = [[0, [46, 230, 214]], [.25, [42, 143, 208]], [.5, [38, 42, 107]], [.75, [124, 79, 224]], [1, [227, 177, 255]]];
  const degrade = (stops, t) => {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], k = (t - a) / (b - a || 1);
      return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(',')})`;
    }
    return `rgb(${stops[stops.length - 1][1].join(',')})`;
  };
  const centile = (p) => p == null ? '#121418' : degrade(STOPS, p / 100);
  const VR = [[0, [242, 84, 91]], [.5, [26, 28, 33]], [1, [47, 209, 139]]];
  const rougeVert = (v, lim) => v == null ? '#121418' : degrade(VR, .5 + Math.max(-1, Math.min(1, v / lim)) / 2);

  function toile(cv) {
    const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
    g.font = '10px Inter, sans-serif'; g.textBaseline = 'middle';
    return { g, w: r.width, h: r.height };
  }
  const ligne = (g, pts, coul, larg = 1) => { if (pts.length < 2) return; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = coul; g.lineWidth = larg; g.stroke(); };
  function sparkline(cv, v, { coul, av, p = 1, zero = false } = {}) {
    const { g, w, h } = toile(cv);
    const vals = v.filter((x) => x != null).concat(av ? av.filter((x) => x != null) : []);
    if (!vals.length) return;
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (zero) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
    const X = (i, n) => (i / Math.max(1, n - 1)) * (w - 3) + 1, Y = (x) => h - 2 - ((x - mn) / (mx - mn || 1)) * (h - 4);
    if (zero) { g.setLineDash([2, 3]); ligne(g, [[0, Y(0)], [w, Y(0)]], C.trait2); g.setLineDash([]); }
    if (av) ligne(g, av.map((x, i) => x == null ? null : [X(i, av.length), Y(x)]).filter(Boolean), '#4a4f58', .9);
    const n = Math.max(2, Math.ceil(v.length * ease(p)));
    ligne(g, v.slice(0, n).map((x, i) => x == null ? null : [X(i, v.length), Y(x)]).filter(Boolean), coul || C.blanc, 1.1);
  }
  function barres(cv, v, { coul, p = 1 } = {}) {
    const { g, w, h } = toile(cv);
    const mx = Math.max(...v.map(Math.abs), 1), bw = w / v.length;
    v.forEach((x, i) => { const hh = Math.max(1, (Math.abs(x) / mx) * (h - 2) * ease(p * 1.3 - i * .03)); g.fillStyle = typeof coul === 'function' ? coul(x, i) : (coul || C.gris2); g.fillRect(i * bw + .5, h - hh, Math.max(1, bw - 1.5), hh); });
  }

  const bulle = document.createElement('div'); bulle.className = 'bulle'; bulle.hidden = true;
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(bulle));
  const montrer = (x, y, html) => { bulle.innerHTML = html; bulle.hidden = false; const r = bulle.getBoundingClientRect();
    bulle.style.left = Math.min(x + 14, innerWidth - r.width - 6) + 'px'; bulle.style.top = Math.min(y + 14, innerHeight - r.height - 6) + 'px'; };
  const cacher = () => { bulle.hidden = true; };

  const charger = (nom) => fetch('data/' + nom, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(nom); return r.json(); });

  let gestionnaire = null;
  function entete(id, { bascule } = {}) {
    const s = SECTIONS.find((x) => x.id === id);
    document.title = `${s.titre} · Fonds GEK`;
    const barre = $('#barre');
    barre.innerHTML = `<span class="marque" tabindex="0">FONDS GEK<span class="menu">${SECTIONS.map((x) => `<a href="${x.page}" class="${x.id === id ? 'ici' : ''}"><kbd>${x.code}</kbd>${x.titre}</a>`).join('')}</span></span>
      <span class="section">${s.titre}</span><span class="metas" id="metas"></span><span class="espace"></span>
      <label class="cmd" title="Tape un code (NAV, ORB, POS… ou un code de l'écran) puis Entrée. Raccourci : /"><span class="invite">›</span><input id="cmd" autocomplete="off" spellcheck="false" placeholder="NAV, POS, NQ…"><kbd>GO</kbd></label>
      <span class="horloge" id="horloge"></span>${bascule ? `<span class="bascule" id="bascule">${bascule.map((b, i) => `<button data-v="${b.v}" class="${i === 0 ? 'on' : ''}" ${b.off ? `disabled title="${b.off}"` : ''}>${b.t}</button>`).join('')}</span>` : ''}
      <span class="cloche" id="cloche" title="Annonces du terminal">ANNONCES <b id="clocheN"></b></span>
      <span class="lien" id="lienCx" title="Une entreprise ou un actif, toutes ses données croisées (ou tape CX NVIDIA)">CONNEXIONS</span>`;
    $('#lienCx').onclick = () => tiroir();
    $('#cloche').onclick = () => annonces(true);
    annonces(false);
    const tic = () => { const n = new Date(); $('#horloge').textContent = `${n.toLocaleTimeString('fr-FR')} PARIS · ${n.toISOString().slice(11, 16)} UTC`; };
    tic(); setInterval(tic, 1000);
    const cmd = $('#cmd');
    cmd.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const q = e.target.value.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); if (!q) return;
      const boite = e.target.closest('.cmd');
      if (q.startsWith('CX')) { tiroir(q.slice(2).trim()); e.target.value = ''; e.target.blur(); return; }
      if (gestionnaire && gestionnaire(q)) { e.target.value = ''; e.target.blur(); return; }
      const sec = SECTIONS.find((x) => x.code === q || x.id.toUpperCase() === q || x.titre.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().startsWith(q));
      if (sec) { location.href = sec.page; return; }
      boite.classList.remove('erreur'); void boite.offsetWidth; boite.classList.add('erreur');
    });
    addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); cmd.focus(); } });
    charger('bandeau.json').then((b) => {
      const items = b.cours.map((c) => `<span>${c.lib}<b>${nombre(c.dernier, c.dernier > 1000 ? 1 : c.dernier < 10 ? 4 : 2)}</b><i class="${sens(c.var)}">${signe(c.var, 2)} %</i></span>`).join('');
      $('#bandeau').innerHTML = `<span class="etiquette">COURS DIFFÉRÉS</span><div class="fenetre"><div class="piste">${items + items}</div></div>`;
    }).catch(() => { $('#bandeau').innerHTML = '<span class="etiquette">COURS INDISPONIBLES</span>'; });
  }
  /* ---------- Connexions : un tiroir qui croise toutes les données d'une entreprise ou d'un actif ---------- */
  let CX = null;
  function tiroir(recherche) {
    let el = $('#tiroirCx');
    if (!el) { el = document.createElement('aside'); el.id = 'tiroirCx'; el.className = 'tiroir-cx'; document.body.appendChild(el); }
    el.classList.add('ouvert');
    const rendre = () => {
      const q = (recherche || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      const e = q ? CX.entites.find((x) => x.nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().startsWith(q) || (x.sym || '').toUpperCase() === q) : null;
      if (!e) {
        el.innerHTML = `<div class="cx-tete"><div><div class="sur">Connexions</div><h3>Que sait le terminal sur…</h3></div><span class="x">×</span></div>
          <div class="cx-liste">${CX.entites.map((x) => `<button data-n="${x.nom}"><span>${x.nom}</span><em>${x.loin ? `${x.loin} loin de la normale` : ''}</em></button>`).join('')}</div>
          <div class="note">Seuils : lectures ≥ ${CX.seuils.attention}× la normale, spéculateurs au-dessus du ${CX.seuils.centile_haut}e ou sous le ${CX.seuils.centile_bas}e centile, pari qui bouge de ${CX.seuils.pari_pts} points, cours au-delà de ${CX.seuils.cours_sigma} écarts-types sur 5 jours.</div>`;
      } else {
        const blocs = {}; e.mesures.forEach((m) => (blocs[m.bloc] = blocs[m.bloc] || []).push(m));
        el.innerHTML = `<div class="cx-tete"><div><div class="sur">Connexions · ${e.sym || 'non coté'}</div><h3>${e.nom}</h3></div><span class="x">×</span></div>
          ${e.cours ? `<div class="cx-cours"><b>${nombre(e.cours.dernier, e.cours.dernier < 10 ? 3 : 2)}</b><span class="${sens(e.cours.var5j)}">${signe(e.cours.var5j, 2)} % sur 5 jours</span><canvas id="cxCourbe"></canvas></div>` : ''}
          <div class="cx-score"><b>${e.loin} sur ${e.total}</b> mesures loin de la normale</div>
          ${Object.entries(blocs).map(([b, ms]) => `<div class="cx-bloc"><div class="sur">${b}</div>${ms.map((m) => `<a class="cx-m ${m.loin ? 'loin' : ''}" href="${m.ecran}.html"><span>${m.titre}<small>${m.detail || ''}</small></span><b>${m.valeur}</b></a>`).join('')}</div>`).join('')}
          <button class="cx-retour">‹ Toutes les entités</button>`;
        if (e.cours) setTimeout(() => sparkline($('#cxCourbe'), e.cours.serie, { coul: e.cours.var5j >= 0 ? C.vert : C.rouge }), 50);
        el.querySelector('.cx-retour').onclick = () => { recherche = ''; rendre(); };
      }
      el.querySelector('.x').onclick = () => el.classList.remove('ouvert');
      el.querySelectorAll('.cx-liste button').forEach((b) => b.onclick = () => { recherche = b.dataset.n; rendre(); });
    };
    if (CX) rendre(); else charger('connexions.json').then((d) => { CX = d; rendre(); }).catch(() => { el.innerHTML = '<div class="vide">Connexions absentes : lance python3 collecte.py connexions</div>'; });
  }

  /* ---------- Annonces : la cloche, le panneau et la notification du jour ---------- */
  const TYPES_ANN = { note: 'NOTE', nuit: 'NUIT DU FONDS', agent: 'AGENT', verdict: 'VERDICT', alerte: 'ALERTE' };
  let ANN = null;
  function annonces(ouvrir) {
    const vu = localStorage.getItem('gek-annonces-vu') || '';
    const rendre = () => {
      const l = ANN.annonces, n = l.filter((a) => a.t > vu).length;
      $('#clocheN').textContent = n ? n : '';
      $('#cloche').classList.toggle('neuf', n > 0);
      if (!ouvrir) {
        const toast = l.find((a) => a.t > vu && a.niveau !== 'info' && !(localStorage.getItem('gek-toast-vu') || '').includes(a.id));
        if (toast && !document.querySelector('.toast-ann')) {
          const el = document.createElement('div'); el.className = `toast-ann ${toast.niveau}`;
          el.innerHTML = `<span class="sur">${TYPES_ANN[toast.type] || ''}</span><b>${toast.titre}</b><span class="x">×</span>`;
          document.body.appendChild(el);
          const fermer = () => { el.classList.add('sort'); setTimeout(() => el.remove(), 300); localStorage.setItem('gek-toast-vu', ((localStorage.getItem('gek-toast-vu') || '') + '|' + toast.id).slice(-4000)); };
          el.onclick = (e) => { fermer(); if (!e.target.classList.contains('x')) annonces(true); };
          setTimeout(fermer, 14000);
        }
        return;
      }
      let el = $('#tiroirAnn');
      if (!el) { el = document.createElement('aside'); el.id = 'tiroirAnn'; el.className = 'tiroir-cx'; document.body.appendChild(el); }
      let jour = '';
      el.innerHTML = `<div class="cx-tete"><div><div class="sur">Annonces</div><h3>Ce qui a bougé</h3></div><span class="x">×</span></div>
        ${l.length ? l.map((a) => { const j = a.t.slice(0, 10), tete = j !== jour ? `<div class="ann-jour">${dateFr(j)}</div>` : ''; jour = j;
          return `${tete}<a class="ann ${a.niveau} ${a.t > vu ? 'neuve' : ''}" href="${a.lien}"><span class="sur">${TYPES_ANN[a.type] || a.type}</span><b>${a.titre}</b><p>${a.texte.replace(/</g, '&lt;').slice(0, a.type === 'note' ? 900 : 260)}</p></a>`; }).join('') : '<div class="vide">Aucune annonce pour l\'instant.</div>'}
        <div class="note">Les alertes partent quand une donnée franchit un seuil (spéculateurs sous le ${ANN.seuils.centile[0]}e ou au-dessus du ${ANN.seuils.centile[1]}e centile, détroit à ${ANN.seuils.detroit_pct} %, pari qui bouge de ${ANN.seuils.pari_pts} points, lectures à ${String(ANN.seuils.attention).replace('.', ',')} fois la normale…), au plus 8 par jour et jamais deux fois la même en 7 jours.</div>`;
      el.classList.add('ouvert');
      el.querySelector('.x').onclick = () => el.classList.remove('ouvert');
      if (l[0]) localStorage.setItem('gek-annonces-vu', l[0].t);
      $('#clocheN').textContent = ''; $('#cloche').classList.remove('neuf');
    };
    if (ANN) rendre(); else charger('annonces.json').then((d) => { ANN = d; rendre(); }).catch(() => {});
  }

  const metas = (liste) => { $('#metas').innerHTML = liste.map(([k, v, point]) => `<span class="meta">${point ? '<i class="point"></i>' : ''}${k} <b>${v}</b></span>`).join(''); };
  const sources = (html) => { $('#sources').innerHTML = html; };
  const commande = (f) => { gestionnaire = f; };
  const bascule = (f) => document.querySelectorAll('#bascule button').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return; document.querySelectorAll('#bascule button').forEach((x) => x.classList.toggle('on', x === b)); f(b.dataset.v);
  }));
  const erreur = (msg) => document.body.insertAdjacentHTML('beforeend', `<p class="erreur-donnees">${msg}</p>`);

  window.GEK = { $, MOINS, MOIS, SECTIONS, signe, nombre, compact, sens, dateFr, ease, C, centile, rougeVert, degrade, toile, ligne, sparkline, barres,
    montrer, cacher, charger, entete, metas, sources, commande, bascule, erreur, tiroir, annonces };
})();
