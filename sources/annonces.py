"""Annonces : le fil publié sur le site (cloche « Annonces » de chaque page). Aucune donnée nouvelle : on lit les autres fichiers.
Types : note (clôture du jour), nuit (verdict de la nuit du fonds), agent (nouvelle hypothèse du chercheur), verdict (test d'un signal),
alerte (une donnée franchit un seuil ; la même alerte n'est pas répétée avant 7 jours). Garde les 200 dernières."""
import json, datetime as dt
from outils import DATA, RACINE, ecrire, maintenant

SEUILS = {"centile": (5, 95), "detroit_pct": -50, "pari_pts": 20, "pari_vol24": 5000, "attention": 4.0, "connexions_loin": 3}
MAX_ALERTES_JOUR = 8


def lire(nom):
    try:
        return json.loads((DATA / nom).read_text())
    except Exception:
        return None


def fr(v, d=1):
    return f"{v:+.{d}f}".replace(".", ",").replace("-", "−") if isinstance(v, (int, float)) else str(v)


def main():
    prec = (lire("annonces.json") or {}).get("annonces", [])
    connus = {a["id"] for a in prec}
    maintenant_iso = dt.datetime.now().isoformat(timespec="seconds")
    il_y_a_7j = (dt.datetime.now() - dt.timedelta(days=7)).isoformat()
    neuves = []

    def ajouter(id_, type_, niveau, titre, texte, lien):
        if id_ not in connus:
            neuves.append({"id": id_, "t": maintenant_iso, "type": type_, "niveau": niveau, "titre": titre, "texte": texte, "lien": lien})
            connus.add(id_)

    m = lire("matin.json")
    if m and m.get("note"):
        ajouter(f"note:{m['releve'][:10]}", "note", "info", "La clôture, en clair", m["note"], "matin.html")
    ag = lire("agents.json")
    if ag and ag.get("nuits"):
        nuit = ag["nuits"][-1]["date"]
        for t in [x for x in ag["tests"] if x["date"] == nuit]:
            ajouter(f"nuit:{nuit}:{t['id']}", "nuit", "verdict", f"Nuit du fonds : {t['id']} {'rejetée' if t['verdict'] == 'rejetee' else t['verdict']}",
                    t["texte"], "agents.html")
    try:
        H = json.loads((RACINE / "signaux" / "hypotheses.json").read_text())
        for h in H["hypotheses"]:
            if str(h.get("auteur", "")).startswith("agent"):
                ajouter(f"agent:{h['id']}", "agent", "info", f"L'agent propose {h['id']} : {h['titre']}", h["mecanisme"], "signaux.html")
    except Exception:
        pass
    s = lire("signaux.json")
    if s:
        titres = {r["id"]: r["titre"] for r in s["resultats"]}
        for r in s["registre"]:
            ok = r["verdict"] == "retenue"
            ajouter(f"verdict:{r['id']}", "verdict", "succes" if ok else "verdict", f"{r['id']} {titres.get(r['id'], '')} : {'RETENUE' if ok else 'rejetée'}",
                    (r.get("motif") or "a passé les six portes") + (f" · p hasard {str(r['p_hasard']).replace('.', ',')}" if r.get("p_hasard") is not None else ""), "signaux.html")

    # alertes : seulement quand une donnée franchit un seuil, et pas deux fois la même en 7 jours
    recentes = {a["id"].rsplit(":", 1)[0] for a in prec if a["type"] == "alerte" and a["t"] >= il_y_a_7j}
    alertes = []
    p = lire("positionnement.json")
    if p:
        bas, haut = SEUILS["centile"]
        for c in p["contrats"]:
            if c["pct"] is not None and (c["pct"] >= haut or c["pct"] <= bas):
                alertes.append((abs(c["pct"] - 50), f"alerte:pos:{c['court']}", f"Spéculateurs au {c['pct']}{'er' if c['pct'] == 1 else 'e'} centile sur {c['nom']}",
                                f"Net {fr(c['net'])} % de l'intérêt ouvert, {fr(c['var'])} pts sur la semaine (positions au {p['positions_au']}).", "positionnement.html"))
    n = lire("navires.json")
    if n:
        for d in n["detroits"]:
            if d["ecart"] is not None and d["ecart"] <= SEUILS["detroit_pct"]:
                alertes.append((abs(d["ecart"]), f"alerte:nav:{d['id']}", f"Trafic {d['nom']} {fr(d['ecart'], 0)} %",
                                f"Passages sur 7 jours contre la moyenne d'un an : {str(d['m7']).replace('.', ',')} par jour contre {str(d['m365']).replace('.', ',')}.", "navires.html"))
    k = lire("predictions.json")
    if k:
        for x in k["mouvements"]:
            if abs(x["var"]) >= SEUILS["pari_pts"] and x["vol24"] >= SEUILS["pari_vol24"]:
                alertes.append((abs(x["var"]), f"alerte:pari:{x['t']}", f"Pari : {x['titre']}", f"{x['issue']} à {fr(x['p'], 0).lstrip('+')} %, {fr(x['var'], 0)} pts sur le jour.", "predictions.html"))
    a = lire("attention.json")
    if a:
        for x in a["articles"]:
            r = x["r"][-1]
            if r and r >= SEUILS["attention"]:
                alertes.append((r * 10, f"alerte:att:{x['t']}", f"{x['nom']} lu {str(round(r, 1)).replace('.', ',')} fois la normale", f"{x['v'][-1]:,} lecteurs Wikipédia le {a['fin']}.".replace(",", " "), "attention.html"))
    cx = lire("connexions.json")
    if cx:
        for e in cx["entites"]:
            if e["loin"] >= SEUILS["connexions_loin"]:
                alertes.append((e["loin"] * 20, f"alerte:cx:{e['nom']}", f"{e['nom']} : {e['loin']} mesures loin de la normale", f"Sur {e['total']} mesures croisées. Tape CX {e['nom'].upper()} pour le détail.", "matin.html"))
    jour = dt.date.today().isoformat()
    for _, cle, titre, texte, lien in sorted(alertes, key=lambda x: -x[0]):
        if cle in recentes:
            continue
        deja_aujourdhui = sum(1 for x in prec if x["type"] == "alerte" and x["t"][:10] == jour)
        if deja_aujourdhui + sum(1 for x in neuves if x["type"] == "alerte") >= MAX_ALERTES_JOUR:
            break
        ajouter(f"{cle}:{jour}", "alerte", "alerte", titre, texte, lien)

    tout = (neuves[::-1] + prec)[:200]
    ecrire("annonces.json", {"releve": maintenant(), "seuils": SEUILS, "annonces": tout})
    print(f"annonces : {len(neuves)} nouvelle(s) ({', '.join(sorted({x['type'] for x in neuves})) or 'aucune'}), {len(tout)} au total")


if __name__ == "__main__":
    main()
