// Salle des agents : rejoue les VRAIES nuits du Fonds GEK dans une ville de blocs isométrique (animations façon vidéo @sburttt).
// Chaque déplacement, durée, modèle, nombre de tokens et verdict vient de reunions/, registre.jsonl et journal/ (collecteur agents.py).
(() => {
  const { $, nombre, dateFr, C } = GEK;
  GEK.entete('agents');
  let D, nuit, script = [], pas = 0, tPas = 0, lecture = true, agents = {}, particules = [], tampons = {}, ideeNuit = null, verdictNuit = null;

  const BLOCS = {
    donnees: { n: 'DONNÉES', i: 0, j: 0.6, z: 2.2 }, pea: { n: 'PEA', i: 0.2, j: 3.6, z: 3 }, recherche: { n: 'RECHERCHE', i: 2.4, j: 1.8, z: 4.2 },
    hasard: { n: 'HASARD', i: 3, j: -.6, z: 2 }, validation: { n: 'VALIDATION', i: 5, j: .6, z: 3 }, risque: { n: 'RISQUE', i: 4.6, j: 3.2, z: 2.2 },
    directeur: { n: 'DÉCISION', i: 2.4, j: 5.2, z: 4 }, registre: { n: 'REGISTRE', i: 5.4, j: 5.6, z: 2 }, lettre: { n: 'LETTRE', i: 6.8, j: 3, z: 1.6 },
    obsidian: { n: 'OBSIDIAN', i: 4.2, j: 7.4, z: 1.2 }, enligne: { n: 'EN LIGNE', i: 7.4, j: 6.6, z: 1 },
  };
  const ROLES = { 'gestion-pea': '#2fd18b', 'pole-pea': '#3ee0ee', pole: '#3ee0ee', risque: '#f2545b', directeur: '#ffb27a', conformite: '#c58cff', ir: '#ffd27a' };
  const ETIQ = { 'gestion-pea': 'PEA', risque: 'RISQUE', directeur: 'DÉCISION', conformite: 'REGISTRE', ir: 'LETTRE' };
  const SPRITE = ['...aa...', '..aaaa..', '.bbbbbb.', '.bebbeb.', '.bbbbbb.', '..bbbb..', '.b.bb.b.', '..b..b..'];
  const SPRITE2 = ['...aa...', '..aaaa..', '.bbbbbb.', '.bebbeb.', '.bbbbbb.', '..bbbb..', 'b..bb..b', '.b....b.'];
  const titreRole = (id) => (D.roles.find((r) => r.id === id) || {}).titre || id;

  /* ---------- Script d'une nuit : une suite d'actions réelles ---------- */
  function construire(n) {
    const s = [];
    n.etapes.forEach((e, k) => {
      const base = { role: e.role, quoi: e.quoi, texte: e.texte, minutes: e.minutes, tokens: e.tokens, modele: e.modele, etape: k };
      const d = (m) => Math.min(9, 2.6 + (m || 0) / 30);
      if ((e.role || '').startsWith('pole')) {
        s.push({ ...base, bloc: 'donnees', sous: 'lit les données', duree: 2.2 });
        s.push({ ...base, bloc: 'recherche', sous: e.quoi, duree: d(e.minutes) });
        s.push({ ...base, bloc: 'hasard', sous: 'contre le hasard', duree: 2.4 });
        s.push({ ...base, bloc: 'validation', sous: 'hors échantillon', duree: 2.4 });
      } else if (e.role === 'conformite') {
        s.push({ ...base, bloc: 'registre', sous: e.quoi, duree: 2.8 });
        s.push({ ...base, bloc: 'obsidian', sous: 'coffre Obsidian', duree: 2 });
        s.push({ ...base, bloc: 'enligne', sous: 'mise en ligne', duree: 2 });
      } else s.push({ ...base, bloc: { 'gestion-pea': 'pea', risque: 'risque', directeur: 'directeur', ir: 'lettre' }[e.role] || 'registre', sous: e.quoi, duree: d(e.minutes) });
    });
    return s;
  }

  function choisirNuit(date) {
    nuit = D.nuits.find((n) => n.date === date) || D.nuits[D.nuits.length - 1];
    script = construire(nuit); pas = -1; tPas = performance.now(); tampons = {}; particules = [];
    const m = nuit.etapes.map((e) => (e.quoi || '').match(/H\d+/)).find(Boolean);
    ideeNuit = m ? m[0] : null;
    const t = D.tests.find((x) => x.id === ideeNuit && x.date === nuit.date) || D.tests.find((x) => x.id === ideeNuit);
    verdictNuit = t ? t.verdict : null;
    agents = {};
    nuit.etapes.forEach((e, k) => { const b = BLOCS[{ 'gestion-pea': 'pea', risque: 'risque', directeur: 'directeur', ir: 'lettre', conformite: 'registre' }[e.role] || 'recherche'];
      if (!agents[e.role]) agents[e.role] = { role: e.role, i: b.i + 1.6, j: b.j + 1.6, de: null, vers: null, t0: 0 }; });
    $('#journal').innerHTML = ''; $('#jSous').textContent = `nuit du ${dateFr(nuit.date)}`;
    const lignes = D.journal.filter((l) => l.startsWith(nuit.date));
    if (lignes[0]) journal(lignes[0], 'h');
    etapes(); pile(); matrice(); suivant();
  }

  function suivant() {
    pas++;
    if (pas >= script.length) { journal(`${nuit.date} fin de la nuit · ${script.length} actions rejouées`, 'h'); setTimeout(() => lecture && choisirNuit(nuit.date), 5000); return; }
    const a = script[pas], ag = agents[a.role], b = BLOCS[a.bloc];
    ag.de = [ag.i, ag.j]; ag.vers = [b.i + 1.55, b.j + 1.55]; ag.t0 = performance.now();
    tPas = performance.now();
    const premier = !script.slice(0, pas).some((x) => x.etape === a.etape);
    if (premier) {
      const lj = D.journal.find((l) => l.startsWith(nuit.date) && ((a.role.startsWith('pole') && l.includes('tache')) || (a.role === 'conformite' && l.includes('export'))));
      if (lj) journal(lj, 'h');
      journal(`› ${titreRole(a.role)} · ${a.quoi}${a.minutes ? ` · ${nombre(a.minutes, 1)} min` : ''}${a.tokens ? ` · ${nombre(a.tokens)} tokens` : ''}${a.modele ? ` · ${a.modele}` : ''}`, 'r');
      if (a.texte) taper(a.texte.replace(/\*\*/g, '').split('\n')[0].slice(0, 230), /REJET|refus/i.test(a.texte + a.quoi) ? 'ko' : '');
    }
    if (a.role === 'directeur' && ideeNuit) { tampons[ideeNuit] = verdictNuit; pile(true); }
    if (a.bloc === 'enligne') { const l = D.journal.find((x) => x.startsWith(nuit.date) && x.includes('en ligne')); if (l) journal(l, 'ok'); }
    entete(a); etapes();
  }

  /* ---------- Panneaux DOM ---------- */
  function kpis() {
    const der = D.couts[D.couts.length - 1] || {}, retenues = D.tests.filter((t) => t.verdict !== 'rejetee').length;
    const h = new Date(), mins = h.getHours() * 60 + h.getMinutes(), aujourd = h.toISOString().slice(0, 10);
    const enSession = mins >= 175 && mins < 480 && !D.journal.some((l) => l.startsWith(aujourd) && l.includes('en ligne'));
    const k = [['Agents IA', D.roles.filter((r) => r.type === 'claude').length, `sur ${D.roles.length} rôles`], ['Nuits enregistrées', D.nuits.length, 'rejouables ici'],
      ['Idées', D.idees.length, Object.entries(D.statuts).map(([s, n]) => `${n} ${s}`).join(' · ')], ['Tests', D.tests.length, `seuil p hasard ${String(D.p_max).replace('.', ',')}`],
      ['Retenues', retenues, `sur ${D.tests.length} testées`], ['Tokens, dernière nuit', nombre(der.tokens), dateFr(der.date, true)], ['État', enSession ? 'EN SESSION' : 'EN VEILLE', enSession ? 'la nuit tourne' : 'prochaine nuit à 02:55']];
    $('#kpis').innerHTML = k.map(([a, b, c], i) => `<div style="animation-delay:${i * 50}ms"><div class="k"><span>${a}</span><b class="${a === 'État' ? 'etat' : ''}">${b}</b><small>${c}</small></div><canvas></canvas></div>`).join('');
    const cs = document.querySelectorAll('#kpis canvas'), tok = D.couts.slice(-14).map((c) => c.tokens);
    cs.forEach((c, i) => setTimeout(() => GEK.barres(c, i === 3 || i === 4 ? D.tests.map((t) => t.variantes || 1) : tok, { coul: (x, k) => k === tok.length - 1 ? '#ffb27a' : '#f08a4b88' }), 300 + i * 80));
  }

  function entete(a) {
    const nEtapes = nuit.etapes.length;
    const cases = [['Nuit', dateFr(nuit.date, true)], ['Étape', `${a.etape + 1}/${nEtapes}`], ['Agent', titreRole(a.role)], ['Action', a.sous],
      ['Durée réelle', a.minutes ? `${nombre(a.minutes, 1)} min` : '–'], ['Tokens', a.tokens ? nombre(a.tokens) : '–']];
    $('#entete').innerHTML = cases.map(([k, v], i) => `<div class="${i === 3 ? 'chaud' : ''}">${k}<b>${v}</b></div>`).join('');
  }

  function etapes() {
    const cur = script[pas];
    $('#etapes').innerHTML = `<select id="nuits">${D.nuits.map((n) => `<option ${n === nuit ? 'selected' : ''} value="${n.date}">${dateFr(n.date, true)}</option>`).join('')}</select>
      <button class="lecture" id="lecture">${lecture ? '❚❚' : '▶'}</button>
      ${nuit.etapes.map((e, k) => `<button class="e ${cur && cur.etape === k ? 'on' : cur && cur.etape > k ? 'fait' : ''}" data-k="${k}">${ETIQ[e.role] || ((e.role || '').startsWith('pole') ? 'RECHERCHE' : e.role)}</button>`).join('')}`;
    $('#nuits').onchange = (e) => choisirNuit(e.target.value);
    $('#lecture').onclick = () => { lecture = !lecture; if (lecture) { tPas = performance.now(); } etapes(); };
    document.querySelectorAll('#etapes button.e').forEach((b) => b.onclick = () => { const k = +b.dataset.k; pas = script.findIndex((x) => x.etape === k) - 1; suivant(); });
  }

  function pile(frappe) {
    const ids = [...new Set(D.tests.map((t) => t.id))].slice(-9);
    if (ideeNuit && !ids.includes(ideeNuit)) ids.push(ideeNuit);
    const el = $('#pile'), W = el.clientWidth;
    el.innerHTML = ids.map((id, k) => {
      const i = D.idees.find((x) => x.id === id) || {}, t = [...D.tests].reverse().find((x) => x.id === id) || {}, vedette = id === ideeNuit;
      const st = tampons[id] !== undefined ? tampons[id] : (vedette ? null : t.verdict);
      const pos = vedette ? `translateX(${W / 2 - 75}px) translateZ(120px) rotateY(0deg)` : `translateX(${k * ((W - 170) / Math.max(1, ids.length - 1))}px) translateZ(${-k * 8}px) rotateY(-28deg)`;
      return `<div class="carte-idee ${vedette ? 'vedette' : ''}" style="transform:${pos};opacity:${vedette ? 1 : .55};z-index:${vedette ? 50 : k}"><b>${id}</b><span>${(i.pole || t.par || '').replace('pole-', 'pôle ')} · ${dateFr(t.date || i.date, true)}</span>
        <div class="ti">${i.titre || ''}</div>${st ? `<span class="tampon ${st} ${frappe && vedette ? 'frappe' : ''}">${st === 'rejetee' ? 'REJETÉE' : st.toUpperCase()}</span>` : ''}</div>`;
    }).join('');
  }

  function matrice() {
    const l = [...D.tests].reverse().slice(0, 16);
    $('#matrice').innerHTML = `<div class="lm" style="color:var(--gris);font-size:9px"><span>Idée</span><span>Pôle</span><span>Variantes</span><span>p hasard (seuil ${String(D.p_max).replace('.', ',')})</span><span>Verdict</span></div>` +
      l.map((t, r) => `<div class="lm" style="${t.id === ideeNuit ? 'background:#1a120c' : ''}"><span style="color:var(--blanc)">${t.id}</span><span>${(t.par || '').replace('pole-', '')}</span>
      <span class="seg">${Array.from({ length: 8 }, (_, k) => `<i data-r="${r}" data-k="${k}" data-plein="${k < Math.min(8, t.variantes || 1) ? 1 : 0}"></i>`).join('')}</span>
      <span class="p" title="p hasard ${t.p ?? '–'}"><i style="width:0" data-w="${t.p == null ? 0 : Math.min(1, t.p / 0.2) * 100}"></i><em style="left:${(D.p_max / 0.2) * 100}%"></em></span>
      <span class="v ${t.verdict}">${t.verdict === 'rejetee' ? 'REJETÉE' : (t.verdict || '').toUpperCase()}</span></div>`).join('');
    document.querySelectorAll('#matrice .seg i').forEach((i) => setTimeout(() => i.dataset.plein === '1' && i.classList.add('plein'), 200 + (+i.dataset.r) * 70 + (+i.dataset.k) * 40));
    setTimeout(() => document.querySelectorAll('#matrice .p i').forEach((i) => { i.style.width = i.dataset.w + '%'; }), 250);
  }

  function journal(texte, cls) {
    const j = $('#journal');
    j.insertAdjacentHTML('beforeend', `<div class="l ${cls || ''}">${texte.replace(/</g, '&lt;')}</div>`);
    while (j.children.length > 60) j.firstChild.remove();
    j.scrollTop = j.scrollHeight;
  }
  let frappeEnCours = null;
  function taper(texte, cls) {
    if (frappeEnCours) clearInterval(frappeEnCours.id);
    const j = $('#journal'); j.insertAdjacentHTML('beforeend', `<div class="l ${cls}"><span></span><i class="curseur"></i></div>`);
    const span = j.lastElementChild.firstElementChild, cur = j.lastElementChild.lastElementChild; let k = 0;
    const id = setInterval(() => { k += 3; span.textContent = texte.slice(0, k); j.scrollTop = j.scrollHeight; if (k >= texte.length) { clearInterval(id); cur.remove(); } }, 18);
    frappeEnCours = { id };
  }

  /* ---------- La ville isométrique ---------- */
  function dessiner(t) {
    const { g, w, h } = GEK.toile($('#ville'));
    const TW = Math.min(w / 10.2, (h - 150) / 5.4), TH = TW / 2, TZ = TH * .6, ox = w / 2 + TW * .1, oy = 96 + TH * 1.6;
    const iso = (i, j, z = 0) => [ox + (i - j) * TW / 2, oy + (i + j) * TH / 2 - z * TZ];
    const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = .8; g.stroke(); } };
    // sol
    poly([iso(-1, -1.4), iso(9.2, -1.4), iso(9.2, 9.4), iso(-1, 9.4)], '#0c0907', '#f08a4b22');
    g.strokeStyle = '#f08a4b10'; g.lineWidth = .6;
    for (let k = -1; k <= 9; k++) { GEK.ligne(g, [iso(k, -1.4), iso(k, 9.4)], '#f08a4b0f'); GEK.ligne(g, [iso(-1, k), iso(9.2, k)], '#f08a4b0f'); }
    const a = script[pas], actif = a && a.bloc;
    // liens entre blocs du parcours
    for (let k = 1; k < script.length; k++) {
      const p = BLOCS[script[k - 1].bloc], q = BLOCS[script[k].bloc];
      g.setLineDash([3, 4]); GEK.ligne(g, [iso(p.i + .65, p.j + .65), iso(q.i + .65, q.j + .65)], k <= pas ? '#f08a4b66' : '#f08a4b18', 1); g.setLineDash([]);
    }
    // blocs, de l'arrière vers l'avant
    Object.entries(BLOCS).sort((x, y) => (x[1].i + x[1].j) - (y[1].i + y[1].j)).forEach(([id, b]) => {
      const f = 1.3, z = b.z, on = id === actif, puls = on ? .5 + .5 * Math.sin(t / 220) : 0;
      if (on) { const [cx, cy] = iso(b.i + f / 2, b.j + f / 2, 0); const gr = g.createRadialGradient(cx, cy, 0, cx, cy, TW * 1.6); gr.addColorStop(0, '#f08a4b44'); gr.addColorStop(1, '#f08a4b00'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, TW * 1.6, 0, 7); g.fill(); }
      poly([iso(b.i, b.j + f, 0), iso(b.i + f, b.j + f, 0), iso(b.i + f, b.j + f, z), iso(b.i, b.j + f, z)], on ? '#e8874e' : '#c76a36', '#00000055');
      poly([iso(b.i + f, b.j, 0), iso(b.i + f, b.j + f, 0), iso(b.i + f, b.j + f, z), iso(b.i + f, b.j, z)], on ? '#c96a35' : '#9c4f26', '#00000055');
      poly([iso(b.i, b.j, z), iso(b.i + f, b.j, z), iso(b.i + f, b.j + f, z), iso(b.i, b.j + f, z)], on ? `rgb(255,${200 + 30 * puls},${160 + 40 * puls})` : '#f2a172', '#00000044');
      for (let k = 1; k < z; k++) { GEK.ligne(g, [iso(b.i, b.j + f, k), iso(b.i + f, b.j + f, k), iso(b.i + f, b.j, k)], '#0000001f', .6); }
      const [lx, ly] = iso(b.i + f / 2, b.j + f / 2, z);
      g.font = '600 9px "JetBrains Mono", monospace'; const tw = g.measureText(b.n).width + 10;
      g.fillStyle = '#0b0b0b'; g.fillRect(lx - tw / 2, ly - 8, tw, 14); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(b.n, lx, ly);
      const fini = script.slice(0, pas).some((x) => x.bloc === id);
      if (fini || on) { g.font = '8.5px "JetBrains Mono", monospace'; g.fillStyle = on ? '#ffd9bd' : '#000000aa'; g.fillText(on ? 'en cours' : id === 'directeur' && verdictNuit ? (verdictNuit === 'rejetee' ? 'rejetée' : verdictNuit) : 'ok', lx, ly + 13); }
    });
    // particules : les données circulent vers l'agent qui travaille
    if (a && lecture && Math.random() < .35) {
      const src = BLOCS[a.bloc === 'donnees' ? 'pea' : 'donnees'], ag = agents[a.role];
      particules.push({ de: iso(src.i + .65, src.j + .65, src.z), vers: iso(ag.i, ag.j, 1.6), t0: t, d: 700 + Math.random() * 500 });
    }
    particules = particules.filter((p) => t - p.t0 < p.d);
    particules.forEach((p) => { const u = (t - p.t0) / p.d, x = p.de[0] + (p.vers[0] - p.de[0]) * u, y = p.de[1] + (p.vers[1] - p.de[1]) * u - Math.sin(u * Math.PI) * 30;
      g.fillStyle = `rgba(255,190,140,${1 - u})`; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); });
    // agents
    Object.values(agents).sort((x, y) => (x.i + x.j) - (y.i + y.j)).forEach((ag) => {
      let marche = false;
      if (ag.vers) { const u = Math.min(1, (t - ag.t0) / 1100), e = GEK.ease(u); ag.i = ag.de[0] + (ag.vers[0] - ag.de[0]) * e; ag.j = ag.de[1] + (ag.vers[1] - ag.de[1]) * e; marche = u < 1; }
      const [x, y] = iso(ag.i, ag.j, 0), px = Math.max(2.4, TW / 26), saut = marche ? Math.abs(Math.sin(t / 90)) * 4 : Math.sin(t / 500) * 1.2;
      g.fillStyle = '#00000066'; g.beginPath(); g.ellipse(x, y, px * 4, px * 1.6, 0, 0, 7); g.fill();
      const sp = marche && Math.floor(t / 140) % 2 ? SPRITE2 : SPRITE, coul = ROLES[ag.role] || '#fff';
      sp.forEach((ligne, r) => [...ligne].forEach((c, k) => { if (c === '.') return; g.fillStyle = c === 'a' ? '#ffffff' : c === 'e' ? '#0b0b0b' : coul; g.fillRect(x - 4 * px + k * px, y - 8 * px - saut + r * px, px, px); }));
      const enCours = a && a.role === ag.role;
      if (enCours && !marche) {
        const txt = a.sous.length > 30 ? a.sous.slice(0, 29) + '…' : a.sous; g.font = '500 10px "JetBrains Mono", monospace';
        const bw = g.measureText(txt).width + 14, bx = x - bw / 2, by = y - 8 * px - 30;
        g.fillStyle = '#0b0b0bdd'; g.strokeStyle = coul; g.lineWidth = 1; g.beginPath(); g.roundRect(bx, by, bw, 18, 3); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(txt, x, by + 9);
        for (let k = 0; k < 3; k++) { g.fillStyle = coul; g.globalAlpha = .3 + .7 * ((Math.floor(t / 250) % 3) === k); g.fillRect(x - 6 + k * 5, by - 7, 3, 3); } g.globalAlpha = 1;
      }
      g.font = '8.5px Inter, sans-serif'; g.fillStyle = enCours ? '#fff' : '#9aa0aa'; g.textAlign = 'center'; g.fillText(titreRole(ag.role), x, y + 9);
    });
    if (lecture && a && t - tPas > a.duree * 1000) suivant();
    requestAnimationFrame(dessiner);
  }

  /* ---------- Généalogie : un arbre en constellation, un chemin lumineux vers l'idée de la nuit ---------- */
  function arbre(t) {
    const { g, w, h } = GEK.toile($('#arbre'));
    const poles = [...new Set(D.idees.map((i) => i.pole))], racine = [w / 2, h - 12];
    const pp = {}; poles.forEach((p, k) => { const a = Math.PI * (1.15 + (k + .5) / poles.length * .7); pp[p] = [w / 2 + Math.cos(a) * w * .34, h - 12 + Math.sin(a) * (h * .48)]; });
    const feuilles = {};
    poles.forEach((p) => { const ids = D.idees.filter((i) => i.pole === p); const [px, py] = pp[p];
      ids.forEach((i, k) => { const a = -Math.PI / 2 + ((k + .5) / ids.length - .5) * 1.6; feuilles[i.id] = [px + Math.cos(a) * h * .3, py + Math.sin(a) * h * .3, i]; }); });
    for (let k = 0; k < 40; k++) { g.fillStyle = '#ffffff22'; g.fillRect((k * 97) % w, (k * 53) % h, 1, 1); }
    const courbe = (a, b, c, l) => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 10, b[0], b[1]); g.strokeStyle = c; g.lineWidth = l; g.stroke(); };
    poles.forEach((p) => courbe(racine, pp[p], '#ffffff22', 1));
    Object.values(feuilles).forEach(([x, y, i]) => courbe(pp[i.pole], [x, y], '#ffffff14', .7));
    const cible = feuilles[ideeNuit];
    if (cible) {
      courbe(racine, pp[cible[2].pole], '#ffb27a', 1.4); courbe(pp[cible[2].pole], [cible[0], cible[1]], '#ffb27a', 1.4);
      const u = (t / 2200) % 1, P = u < .5 ? [racine, pp[cible[2].pole], u * 2] : [pp[cible[2].pole], [cible[0], cible[1]], (u - .5) * 2];
      const [a, b, v] = P, cx = (a[0] + b[0]) / 2, cy = Math.min(a[1], b[1]) - 10, x = (1 - v) ** 2 * a[0] + 2 * (1 - v) * v * cx + v * v * b[0], y = (1 - v) ** 2 * a[1] + 2 * (1 - v) * v * cy + v * v * b[1];
      const gr = g.createRadialGradient(x, y, 0, x, y, 10); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#ffb27a00'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();
    }
    Object.entries(feuilles).forEach(([id, [x, y, i]]) => { g.fillStyle = id === ideeNuit ? '#fff' : i.statut === 'rejetee' ? '#f2545b99' : i.statut === 'demo' ? '#2fd18b' : '#9aa0aa'; g.beginPath(); g.arc(x, y, id === ideeNuit ? 3.5 : 2, 0, 7); g.fill(); });
    g.font = '9px Inter, sans-serif'; g.textAlign = 'center';
    poles.forEach((p) => { const [x, y] = pp[p]; g.fillStyle = '#e9eaee'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = C.gris2; g.fillText('pôle ' + p, x, y + 12); });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(racine[0], racine[1], 4, 0, 7); g.fill(); g.fillStyle = C.gris2; g.fillText('Fonds GEK', racine[0] + 34, racine[1]);
    if (cible) { g.fillStyle = '#ffb27a'; g.font = '500 10px "JetBrains Mono", monospace'; g.fillText(ideeNuit, cible[0], cible[1] - 10); }
    arbre.geo = feuilles;
    requestAnimationFrame(arbre);
  }
  $('#arbre').addEventListener('mousemove', (e) => {
    if (!arbre.geo) return; const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const f = Object.entries(arbre.geo).find(([, [fx, fy]]) => Math.hypot(fx - x, fy - y) < 6);
    if (f) GEK.montrer(e.clientX, e.clientY, `<b>${f[0]} · ${f[1][2].statut}</b><span>${f[1][2].titre}</span>`); else GEK.cacher();
  });
  addEventListener('resize', () => nuit && pile());
  GEK.commande((q) => { const n = D && D.nuits.find((x) => x.date.endsWith(q) || x.date === q); if (n) choisirNuit(n.date); return !!n; });

  GEK.charger('agents.json').then((d) => {
    D = d;
    GEK.metas([['Nuits', `${dateFr(D.nuits[0].date, true)} → ${dateFr(D.nuits[D.nuits.length - 1].date, true)}`, true], ['Rôles', D.roles.length], ['Tests', `${D.tests.length}, ${D.tests.filter((t) => t.verdict === 'rejetee').length} rejetés`]]);
    GEK.sources(`<span>Rejoué depuis : <b>${D.source}</b></span><span>Les durées sont accélérées à l'écran ; la durée réelle de chaque étape est affichée en haut.</span><span>« ${D.devise} »</span>`);
    kpis(); choisirNuit(D.nuits[D.nuits.length - 1].date); requestAnimationFrame(dessiner); requestAnimationFrame(arbre);
  }).catch((e) => { console.error(e); GEK.erreur('Données des agents absentes : lance python3 collecte.py agents'); });
})();
