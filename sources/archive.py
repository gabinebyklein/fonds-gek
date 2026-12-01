"""Archive : garde chaque jour une photo des séries qui n'ont PAS d'historique gratuit (paris Kalshi, jets d'affaires,
détections thermiques par région, lumières des connexions). Dans 6 à 12 mois, elles permettront de tester des hypothèses
impossibles à tester aujourd'hui. Un fichier par source et par jour : historique/<source>/<AAAA-MM-JJ>.json (réécrit si relancé le même jour)."""
import json, datetime as dt
from outils import DATA, RACINE

HIST = RACINE / "historique"


def lire_data(nom, cache=False):
    try:
        return json.loads(((DATA / "cache") if cache else DATA).joinpath(nom).read_text())
    except Exception:
        return None


def poser(source, obj):
    d = HIST / source
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{dt.date.today().isoformat()}.json").write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))


def main():
    faits = []
    k = lire_data("kalshi_tous.json", cache=True)
    p = lire_data("predictions.json")
    if k:
        # les 400 marchés les plus échangés : [événement, titre, catégorie, volume 24 h, issue en tête, probabilité, variation]
        poser("kalshi", {"releve": p["releve"] if p else None, "anticipe": p["anticipe"] if p else [], "marches": sorted(k, key=lambda x: -(x[3] or 0))[:400]})
        faits.append("kalshi")
    j = lire_data("jets.json")
    if j:
        poser("jets", {"releve": j["releve"], "n": j["n"], "en_vol": j["en_vol"], "long_en_vol": j["long_en_vol"], "tous_en_vol": j["tous_en_vol"],
                       "fabricants": j["fabricants"], "aerodromes": [[a["code"], a["n"], a["sol"]] for a in j["aerodromes"]],
                       "avions": [[a["hex"], a["type"], a["lat"], a["lon"], a["alt"], a["sol"]] for a in j["avions"]]})
        faits.append("jets")
    o = lire_data("orbite.json")
    if o:
        poser("orbite", {"releve": o["releve"], "periode": o["periode"], "n": o["n"], "frp": o["frp"], "regions": [[r["nom"], r["n"], r["frp"], r["nuit"]] for r in o["regions"]]})
        faits.append("orbite")
    c = lire_data("connexions.json")
    if c:
        poser("connexions", {"releve": c["releve"], "entites": [[e["nom"], e["loin"], e["total"]] for e in c["entites"]]})
        faits.append("connexions")
    jours = len(list((HIST / "kalshi").glob("*.json"))) if (HIST / "kalshi").exists() else 0
    print(f"archive : {', '.join(faits)} du {dt.date.today():%d/%m} ; {jours} jour(s) d'historique Kalshi")


if __name__ == "__main__":
    main()
