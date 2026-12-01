"""Accueil : un chiffre et une petite série par section, lus dans les fichiers des autres collecteurs (aucune nouvelle donnée)."""
import json
from outils import DATA, ecrire, maintenant


def lire_data(nom):
    try:
        return json.loads((DATA / nom).read_text())
    except Exception:
        return None


def main():
    t = []
    n = lire_data("navires.json")
    if n:
        pire = n["detroits"][0]
        serie = [sum(d["serie"][i] for d in n["detroits"] if len(d["serie"]) > i) for i in range(90)]
        t.append({"id": "navires", "code": "NAV", "titre": "Navires", "valeur": f"{sum(d['jour'] for d in n['detroits']):,}".replace(",", " "),
                  "unite": "passages / jour", "sous": f"{pire['nom']} {pire['ecart']:+d} %".replace("-", "\u2212"), "serie": serie, "lat": pire["lat"], "lon": pire["lon"], "lieu": pire["nom"]})
    o = lire_data("orbite.json")
    if o:
        r = o["regions"][0]
        t.append({"id": "orbite", "code": "ORB", "titre": "Depuis l'orbite", "valeur": f"{o['n']:,}".replace(",", " "), "unite": "détections, 24 h",
                  "sous": f"{r['nom']} {r['n']:,}".replace(",", " "), "barres": [x["frp"] for x in o["regions"][:10]],
                  "lat": (r["boite"][0] + r["boite"][2]) / 2, "lon": (r["boite"][1] + r["boite"][3]) / 2, "lieu": r["nom"]})
    j = lire_data("jets.json")
    if j:
        a = j["aerodromes"][0]
        t.append({"id": "jets", "code": "JET", "titre": "Jets d'affaires", "valeur": str(j["n"]), "unite": "suivis", "sous": f"{j['en_vol']} en vol · {a['nom']} {a['n']}",
                  "barres": [x[1] for x in j["fabricants"]], "lat": a["lat"], "lon": a["lon"], "lieu": a["nom"]})
    at = lire_data("attention.json")
    if at:
        der = max(at["articles"], key=lambda x: x["r"][-1] or 0)
        t.append({"id": "attention", "code": "ATT", "titre": "Attention", "valeur": f"{der['r'][-1]:.1f}×".replace(".", ","), "unite": "la normale",
                  "sous": der["nom"], "serie": der["v"][-90:], "lat": 37.79, "lon": -122.40, "lieu": "Wikimédia"})
    p = lire_data("predictions.json")
    if p and p["anticipe"]:
        a = p["anticipe"][0]
        t.append({"id": "predictions", "code": "PRE", "titre": "Prédictions", "valeur": f"{a['p']:.0f} %", "unite": a["issue"], "sous": a["titre"],
                  "barres": [abs(m["var"]) for m in p["mouvements"][:12]], "lat": 40.71, "lon": -74.01, "lieu": "Kalshi, New York"})
    po = lire_data("positionnement.json")
    if po:
        c = sorted(po["contrats"], key=lambda c: -abs((c["pct"] or 50) - 50))[0]
        t.append({"id": "positionnement", "code": "POS", "titre": "Positionnement", "valeur": f"{c['pct']}e", "unite": "centile, 3 ans", "sous": c["nom"],
                  "serie": [s["net"] for s in c["semaines"][-52:]], "lat": 41.88, "lon": -87.63, "lieu": "CFTC, Chicago"})
    i = lire_data("inities.json")
    if i:
        tot = i["contrats"]["total"]
        t.append({"id": "inities", "code": "INS", "titre": "Dirigeants et contrats", "valeur": f"{tot / 1e9:.1f} Md$".replace(".", ","), "unite": "contrats, 30 j",
                  "sous": i["contrats"]["liste"][0]["benef"][:28] if i["contrats"]["liste"] else "", "barres": [c["montant"] for c in i["contrats"]["liste"][:12]],
                  "lat": 38.90, "lon": -77.04, "lieu": "Washington"})
    e = lire_data("electricite.json")
    if e:
        t.append({"id": "electricite", "code": "ELE", "titre": "Électricité et passagers", "valeur": f"{e['gw_maintenant']:.1f} GW".replace(".", ","),
                  "unite": "demande US", "sous": f"à {e['heure'][11:]} UTC", "serie": e["horaire"]["valeurs"][-24 * 7:], "lat": 39.0, "lon": -95.0, "lieu": "États-Unis"})
    # Faisceaux des agents : les vraies coordonnées de ce que chaque collecteur observe (rien d'inventé).
    # Réseaux électriques et sièges des sources : positions géographiques des institutions, pas des données.
    ag = []
    if n:
        ag.append({"id": "ais", "num": "01", "nom": "AIS", "coul": "#f4f6fb", "tuiles": ["navires"],
                   "cibles": [[d["lon"], d["lat"], min(1, abs(d["ecart"] or 0) / 60 + .2)] for d in n["detroits"]]})
    if o:
        ag.append({"id": "orbite", "num": "02", "nom": "Orbite", "coul": "#f6dcb4", "tuiles": ["orbite"],
                   "cibles": [[p[1], p[0], min(1, p[2] / 300 + .2)] for p in o["points"][:70]]})
    if j:
        vol = [a for a in j["avions"] if not a["sol"]][:70]
        ag.append({"id": "vols", "num": "03", "nom": "Vols", "coul": "#e9b97a", "tuiles": ["jets"],
                   "cibles": [[a["lon"], a["lat"], .5] for a in vol] + [[x["lon"], x["lat"], 1] for x in j["aerodromes"][:6]]})
    ag.append({"id": "foule", "num": "04", "nom": "Foule", "coul": "#f2a0b4", "tuiles": ["attention", "predictions"],
               "cibles": [[-122.40, 37.79, 1], [-74.01, 40.71, 1]]})
    ag.append({"id": "depots", "num": "05", "nom": "Dépôts", "coul": "#b9a9ff", "tuiles": ["positionnement", "inities"],
               "cibles": [[-87.63, 41.88, 1], [-77.04, 38.90, 1], [-74.01, 40.71, .8]]})
    if e:
        ag.append({"id": "reseau", "num": "06", "nom": "Réseau", "coul": "#86dbe8", "tuiles": ["electricite"],
                   "cibles": [[-77.5, 39.9, 1], [-99.0, 31.0, .9], [-90.5, 41.5, .9], [-120.0, 37.0, .8], [-98.0, 37.5, .7], [-75.0, 42.5, .6],
                              [-71.5, 42.5, .5], [-85.5, 33.0, .6], [-86.5, 35.8, .5], [-81.0, 27.0, .5], [-120.5, 46.5, .4]]})
    ecrire("accueil.json", {"releve": maintenant(), "tuiles": t, "agents": ag})
    print(f"accueil : {len(t)} tuiles")


if __name__ == "__main__":
    main()
