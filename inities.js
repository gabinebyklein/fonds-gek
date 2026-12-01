// Écran Dirigeants et contrats : contrats fédéraux (USAspending) et, si l'e-mail SEC est configuré, les formulaires 4 des dirigeants.
(() => {
  const { $, nombre, compact, dateFr, C, ease } = GEK;
  let D, choisi, t0 = performance.now();
  GEK.entete('inities', { bascule: [{ v: 'contrats', t: 'Contrats publics' }, { v: 'sec', t: 'Dirigeants' }] });
  const dollars = (v) => compact(v) + ' $';

  function kpis() {
    const l = D.contrats.liste, ag = {};
    l.forEach((c) => { ag[c.agence] = (ag[c.agence] || 0) + c.montant; });
    const topAg = Object.entries(ag).sort((a, b) => b[1] - a[1])[0];
    const tx = D.sec ? D.sec.transactions : null, net = tx ? tx.reduce((a, t) => a + t.montant, 0) : null;
    const k = [['Engagé, 100 plus grosses', dollars(D.contrats.total), D.contrats.periode], ['1er bénéficiaire', l[0] ? dollars(l[0].montant) : '–', l[0] ? l[0].benef : ''],
      ['1re agence', dollars(topAg[1]), topAg[0]], ['Dirigeants, solde net', tx ? dollars(net) : 'en attente', tx ? `${tx.length} transactions, ${D.sec.jours} jours ouvrés` : 'adresse SEC à ajouter'],
      ['Achats de dirigeants', tx ? nombre(tx.filter((t) => t.sens === 'achat').length) : '–', tx ? 'les achats sont rares : ils comptent plus que les ventes' : '']];
    $('#kpis').innerHTML = k.map(([a, b, c], i) => `<div class="k" style="animation-delay:${i * 60}ms"><span>${a}</span><b class="${a.includes('solde') && net != null ? (net < 0 ? 'bas' : 'haut') : ''}">${b}</b><small>${c}</small></div>`).join('');
  }

  function table() {
    const mx = Math.max(...D.contrats.liste.map((c) => c.montant));
    $('#table').innerHTML = `<table class="t"><thead><tr><th>Bénéficiaire</th><th>Montant</th><th></th><th>Date</th></tr></thead><tbody>${D.contrats.liste.map((c, i) =>
      `<tr data-i="${i}" style="animation:entre .4s ${i * 10}ms both"><td style="max-width:220px;overflow:hidden;text-overflow:ellipsis">${c.benef}<small>${c.sous || c.agence}</small></td><td>${dollars(c.montant)}</td><td><i style="display:inline-block;height:4px;width:${Math.max(2, (c.montant / mx) * 70)}px;background:#2fd18b"></i></td><td>${dateFr(c.debut, true)}</td></tr>`).join('')}</tbody></table>`;
    document.querySelectorAll('#table tr[data-i]').forEach((tr) => tr.onclick = () => choisir(D.contrats.liste[+tr.dataset.i]));
  }

  function choisir(c) {
    choisi = c;
    document.querySelectorAll('#table tr[data-i]').forEach((tr) => tr.classList.toggle('choisie', D.contrats.liste[+tr.dataset.i] === c));
    $('#oSous').textContent = `${c.id} · ${dateFr(c.debut)}`;
    $('#objet').innerHTML = `<b>${c.benef}</b><span style="color:var(--gris)">${c.agence}${c.sous && c.sous !== c.agence ? ' · ' + c.sous : ''}</span><div style="font-size:26px;font-weight:500;margin:8px 0;color:var(--blanc)">${nombre(c.montant)} $</div>${c.objet || ''}`;
    sankey(1);
  }

  function sankey(p) {
    const { g, w, h } = GEK.toile($('#sankey'));
    const l = D.contrats.liste, ag = {}, be = {}, liens = {};
    l.forEach((c) => { ag[c.agence] = (ag[c.agence] || 0) + c.montant; be[c.benef] = (be[c.benef] || 0) + c.montant; });
    const topB = Object.entries(be).sort((a, b) => b[1] - a[1]).slice(0, 14).map((x) => x[0]);
    l.forEach((c) => { const b = topB.includes(c.benef) ? c.benef : 'Autres bénéficiaires'; const k = c.agence + '|' + b; liens[k] = (liens[k] || 0) + c.montant; });
    const gauche = Object.entries(ag).sort((a, b) => b[1] - a[1]), droite = [...topB.map((b) => [b, be[b]]), ['Autres bénéficiaires', l.filter((c) => !topB.includes(c.benef)).reduce((a, c) => a + c.montant, 0)]].filter((x) => x[1] > 0);
    const tot = l.reduce((a, c) => a + c.montant, 0), gap = 3, LX = 150, RX = w - 150, NW = 6;
    const place = (arr) => { const dispo = h - gap * (arr.length - 1) - 4; let y = 2; return Object.fromEntries(arr.map(([k, v]) => { const hh = (v / tot) * dispo; const r = [k, { y, h: hh, off: 0 }]; y += hh + gap; return r; })); };
    const G = place(gauche), Dr = place(droite);
    const e = ease(p);
    Object.entries(liens).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => {
      const [a, b] = k.split('|'), s = G[a], t = Dr[b], th = (v / tot) * (h - gap * (gauche.length - 1) - 4), th2 = (v / tot) * (h - gap * (droite.length - 1) - 4);
      const y0 = s.y + s.off, y1 = t.y + t.off; s.off += th; t.off += th2;
      const xm = LX + NW + (RX - LX - NW) * e, sel = choisi && choisi.agence === a && (choisi.benef === b || (b === 'Autres bénéficiaires' && !topB.includes(choisi.benef)));
      g.beginPath(); g.moveTo(LX + NW, y0);
      g.bezierCurveTo((LX + RX) / 2, y0, (LX + RX) / 2, y1, xm, y1); g.lineTo(xm, y1 + th2);
      g.bezierCurveTo((LX + RX) / 2, y1 + th2, (LX + RX) / 2, y0 + th, LX + NW, y0 + th); g.closePath();
      g.fillStyle = sel ? '#2fd18bcc' : '#2fd18b30'; g.fill();
    });
    g.font = '9.5px Inter, sans-serif';
    gauche.forEach(([k]) => { const s = G[k]; g.fillStyle = '#2fd18b'; g.fillRect(LX, s.y, NW, Math.max(1, s.h)); g.fillStyle = C.gris2; g.textAlign = 'right'; if (s.h > 7) g.fillText(k.replace('Department of the ', '').replace('Department of ', '').slice(0, 26), LX - 5, s.y + s.h / 2); });
    droite.forEach(([k]) => { const s = Dr[k]; g.fillStyle = '#e9eaee'; g.fillRect(RX, s.y, NW, Math.max(1, s.h)); g.fillStyle = C.gris2; g.textAlign = 'left'; if (s.h > 7) g.fillText(k.slice(0, 24), RX + NW + 5, s.y + s.h / 2); });
  }

  function jours(p) {
    const { g, w, h } = GEK.toile($('#jours'));
    const par = {}; D.contrats.liste.forEach((c) => { par[c.debut] = (par[c.debut] || 0) + c.montant; });
    const ds = Object.keys(par).sort(), mx = Math.max(...Object.values(par)), bw = w / ds.length;
    ds.forEach((d, i) => { const hh = (par[d] / mx) * (h - 16) * ease(p * 1.3 - i * .02); g.fillStyle = '#2fd18b'; g.fillRect(i * bw + 1, h - 14 - hh, Math.max(1, bw - 2), hh); });
    g.fillStyle = C.gris; g.font = '9px Inter, sans-serif'; g.textAlign = 'left'; if (ds.length) { g.fillText(dateFr(ds[0], true), 0, h - 5); g.textAlign = 'right'; g.fillText(dateFr(ds[ds.length - 1], true), w, h - 5); }
  }

  function sec() {
    if (!D.sec) {
      $('#sec').innerHTML = `<div class="vide">La SEC publie chaque achat et chaque vente d'actions par les dirigeants (formulaire 4) : un PDG qui achète avec son propre argent est un signal rare.<br><br>
        Pour l'allumer, la SEC exige une adresse e-mail de contact dans chaque requête. Ajoute cette ligne dans <code>~/.fonds-gek/cles.env</code> :<br><code>SEC_EMAIL=ton.adresse@exemple.fr</code><br>puis lance <code>python3 collecte.py inities</code>.</div>`;
      return;
    }
    const par = {};
    D.sec.transactions.forEach((t) => { const k = t.sym || t.soc; par[k] = par[k] || { sym: k, soc: t.soc, net: 0, a: 0, v: 0, n: 0 }; par[k].net += t.montant; par[k].n++; t.montant > 0 ? par[k].a += t.montant : par[k].v += t.montant; });
    const l = Object.values(par).sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 60), mx = Math.max(...l.map((x) => Math.abs(x.net)), 1);
    $('#sec').innerHTML = `<table class="t"><thead><tr><th>Société</th><th>Solde net</th><th></th><th>Transactions</th></tr></thead><tbody>${l.map((x) =>
      `<tr><td>${x.sym}<small>${x.soc}</small></td><td class="${x.net < 0 ? 'bas' : 'haut'}">${dollars(x.net)}</td><td><i style="display:inline-block;height:4px;width:${Math.max(2, (Math.abs(x.net) / mx) * 60)}px;background:${x.net < 0 ? C.rouge : C.vert}"></i></td><td>${x.n}</td></tr>`).join('')}</tbody></table>`;
  }

  function anime() { const pas = (t) => { const p = Math.min(1, (t - t0) / 1200); sankey(p); jours(p); if (p < 1) requestAnimationFrame(pas); }; requestAnimationFrame(pas); }
  addEventListener('resize', () => { sankey(1); jours(1); });
  GEK.commande((q) => { const i = D ? D.contrats.liste.findIndex((c) => c.benef.toUpperCase().includes(q)) : -1; if (i >= 0) choisir(D.contrats.liste[i]); return i >= 0; });

  GEK.charger('inities.json').then((d) => {
    D = d;
    GEK.metas([['Contrats du', D.contrats.periode.replace('→', 'au'), true], ['Transactions', D.contrats.liste.length], ['Dirigeants', D.sec ? `${D.sec.transactions.length} transactions` : 'en attente (SEC)']]);
    GEK.sources(`<span>Contrats : <b>USAspending.gov</b> (transactions des 30 derniers jours, 100 plus grosses)</span><span>Dirigeants : <b>SEC EDGAR, formulaires 4</b>${D.sec ? '' : ' (non branché)'}</span><span>Relevé ${D.releve}</span>`);
    kpis(); table(); sec(); choisir(D.contrats.liste[0]); anime();
    GEK.bascule((v) => { const s = $('.p-sec'); s.style.gridArea = v === 'sec' ? 's' : 'd'; $('.p-sankey').style.gridArea = v === 'sec' ? 'd' : 's'; sankey(1); });
  }).catch(() => GEK.erreur('Données absentes : lance python3 collecte.py inities'));
})();
