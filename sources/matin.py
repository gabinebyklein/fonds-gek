"""Ce matin : calendrier économique de la semaine (Forex Factory, flux public) + note de clôture écrite par Claude
à partir des SEULS chiffres des autres fichiers. Garde-fou : chaque nombre de la note doit figurer dans les faits fournis,
sinon la note est refusée et remplacée par une note sans phrase libre."""
import json, re, subprocess, datetime as dt
from outils import lire, ecrire, maintenant, DATA


def lire_data(nom):
    try:
        return json.loads((DATA / nom).read_text())
    except Exception:
        return None


def calendrier():
    ev = lire("https://nfs.faireconomy.media/ff_calendar_thisweek.json")
    out = []
    for e in ev:
        if e.get("impact") not in ("High", "Medium"):
            continue
        out.append({"date": e["date"], "pays": e["country"], "impact": "fort" if e["impact"] == "High" else "moyen", "titre": e["title"],
                    "prevu": e.get("forecast") or "", "avant": e.get("previous") or ""})
    return out


def faits():
    """Les chiffres du jour, tels qu'affichés dans les écrans (rien de recalculé ici)."""
    f = {}
    b = lire_data("bandeau.json")
    if b:
        f["cours"] = {c["lib"]: {"dernier": c["dernier"], "variation_pct": c["var"]} for c in b["cours"]}
    p = lire_data("positionnement.json")
    if p:
        f["positionnement"] = {"positions_au": p["positions_au"], **{c["nom"]: {"net_pct": c["net"], "centile_3ans": c["pct"], "variation_pts": c["var"]}
                                                                    for c in p["contrats"] if c["court"] in ("NQ", "ES", "ZN", "DX", "GC", "CL", "BTC", "6E")}}
    k = lire_data("predictions.json")
    if k:
        f["predictions"] = [{"theme": a["theme"], "marche": a["titre"], "issue": a["issue"], "probabilite_pct": a["p"], "variation_pts": a["var"]} for a in k["anticipe"][:6]]
    a = lire_data("attention.json")
    if a:
        top = sorted(a["articles"], key=lambda x: -(x["r"][-1] or 0))[:4]
        f["attention"] = {"jour": a["fin"], "plus_lus_vs_normale": [{"sujet": x["nom"], "fois_la_normale": x["r"][-1]} for x in top]}
    n = lire_data("navires.json")
    if n:
        f["navires"] = {"jusqu_au": n["jusqu_au"], "plus_fortes_baisses": [{"detroit": d["nom"], "ecart_7j_vs_1an_pct": d["ecart"]} for d in n["detroits"][:3]]}
    e = lire_data("electricite.json")
    if e:
        us = next((s for s in e["series"] if s["id"] == "US48"), None)
        if us:
            f["electricite_us"] = {"variation_7j_vs_an_dernier_pct": us["j7"], "depuis_janvier_pct": us["ytd"]}
    s = lire_data("signaux.json")
    if s:
        f["signaux_du_fonds"] = {"testes": len(s["resultats"]), "retenus": sum(r["verdict"] == "retenue" for r in s["resultats"])}
    return f


def nombres(t):
    return {x.replace(",", ".").rstrip(".").lstrip("+-−") for x in re.findall(r"[+\-−]?\d+(?:[.,]\d+)?", t)}


def note(f):
    texte_faits = json.dumps(f, ensure_ascii=False)
    consigne = ("Tu es l'analyste du Fonds GEK. Écris la note de clôture du jour, en français, 110 à 150 mots, ton sobre d'une lettre de fonds. "
                "Trois paragraphes courts : les marchés, ce que montrent les données (positionnement, paris, lectures, navires), puis une ligne « À surveiller : … ». "
                "Règles absolues : n'utilise QUE les chiffres présents dans les données ci-dessous, recopiés tels quels ; aucun autre chiffre, aucune date inventée ; "
                "aucune prévision ni conseil ; pas de tiret cadratin. Écris les nombres à la française, virgule décimale (3,02 %), et les dates en toutes lettres (24 novembre). Réponds avec la note seule.\n\nDONNÉES :\n" + texte_faits)
    try:
        r = subprocess.run(["claude", "-p", consigne, "--model", "sonnet", "--output-format", "text"], capture_output=True, text=True, timeout=240, stdin=subprocess.DEVNULL)
        t = r.stdout.strip()
    except Exception as e:
        return None, f"Claude indisponible ({e})"
    if not t:
        return None, "réponse vide"
    connus = nombres(texte_faits)
    inventes = [x for x in nombres(t) if x not in connus and not any(x in c for c in connus)]
    if inventes:
        return None, f"refusée : chiffres absents des données ({', '.join(sorted(inventes)[:5])})"
    return t, None


def main():
    out = {"releve": maintenant()}
    try:
        out["calendrier"] = calendrier()
    except Exception as e:
        out["calendrier"], out["calendrier_erreur"] = [], str(e)
    f = faits()
    out["faits"] = f
    t, err = note(f)
    out["note"] = t
    out["note_statut"] = "écrite par Claude (sonnet) à partir des seuls chiffres ci-dessous, chaque nombre vérifié" if t else f"pas de note : {err}"
    ecrire("matin.json", out)
    print(f"matin : {len(out['calendrier'])} événements au calendrier ; note : {'ok' if t else err}")


if __name__ == "__main__":
    main()
