"""Agent chercheur : propose AU PLUS UNE hypothèse par semaine, écrite et horodatée AVANT son test.
Claude (claude -p, ton abonnement) choisit un des quatre modèles de règles du moteur et ses paramètres ; le code vérifie tout,
l'ajoute à signaux/hypotheses.json, et signaux.py la teste avec un seuil qui se durcit à chaque essai (5 % divisé par son rang).
Usage : python3 chercheur.py          (ne fait rien si la dernière hypothèse a moins de 7 jours)
        python3 chercheur.py --essai  (demande une proposition à Claude, la vérifie, l'affiche, n'écrit rien)"""
import json, re, subprocess, sys, datetime as dt
from pathlib import Path
from outils import RACINE, DATA

FICHIER = RACINE / "signaux" / "hypotheses.json"
JOURNAL = RACINE / "signaux" / "journal_chercheur.jsonl"
sys.path.insert(0, str(Path(__file__).parent))
from positionnement import CONTRATS
from signaux import SOCIETES, INSTRUMENTS_ETF

TRADABLES = [c for c in CONTRATS if not c[4].startswith("^") and not c[4].endswith("NYB")]
INSTRUMENTS = sorted({c[4] for c in TRADABLES} | set(INSTRUMENTS_ETF))
RESEAUX = ["US48", "PJM", "ERCO", "MISO", "CISO", "SWPP", "NYIS", "ISNE", "SOCO", "TVA", "FPL", "BPAT"]
DETROITS = {f"chokepoint{i}": n for i, n in enumerate(["Suez", "Panama", "Bosphore", "Bab el-Mandeb", "Malacca", "Ormuz", "Bonne-Espérance", "Gibraltar", "Pas de Calais",
            "Øresund", "Taïwan", "Corée", "Tsugaru", "Luçon", "Lombok", "Ombai", "Bohai", "Torrès", "Sonde", "Makassar", "Magellan", "Yucatán", "Passage du Vent",
            "Mona", "Balabac", "Béring", "Mindoro", "Kertch"], start=1)}

MODELES = f"""
1. "positionnement" : rapport CFTC (depuis 1999), position des spéculateurs en centile sur 156 semaines.
   params = {{"codes": liste de codes courts parmi {[c[3] for c in TRADABLES]} ou "tous", "haut": 70 à 99, "bas": 1 à 30, "sens": "contre" ou "suit", "horizon": 5 à 60 jours de bourse}}
   ("contre" = vendre quand c'est au-dessus de « haut », acheter sous « bas » ; on trade le future du contrat ; entrée 6 jours après le mardi du rapport)
2. "attention" : lectures Wikipédia (depuis juillet 2015) de sociétés cotées : {list(SOCIETES)}.
   params = {{"articles": liste de titres ci-dessus ou "societes", "seuil": 1.5 à 10 (fois la médiane des 28 jours), "sens": -1 ou 1, "horizon": 1 à 20, "couverture": "QQQ", "SPY" ou null}}
3. "detroit" : passages quotidiens de navires (IMF PortWatch, depuis 2019) : {DETROITS}.
   params = {{"portid": un des codes ci-dessus, "ratio": 0.3 à 1.7 (moyenne 7 jours / moyenne 365 jours), "direction": "sous" ou "dessus", "instrument": un de {INSTRUMENTS}, "sens": 1 ou -1, "horizon": 5 à 60}}
4. "electricite" : demande quotidienne des réseaux américains (EIA, depuis juillet 2015) : {RESEAUX}.
   params = {{"serie": un réseau ci-dessus, "seuil_pct": -15 à 15 (variation 7 jours contre l'an dernier, en %), "direction": "dessus" ou "sous", "instrument": un de {INSTRUMENTS}, "sens": 1 ou -1, "horizon": 5 à 60}}
"""


def valider(h):
    m, p = h.get("modele"), h.get("params") or {}
    def entre(x, a, b):
        return isinstance(x, (int, float)) and a <= x <= b
    if m == "positionnement":
        codes_ok = p.get("codes") == "tous" or (isinstance(p.get("codes"), list) and p["codes"] and all(c in [t[3] for t in TRADABLES] for c in p["codes"]))
        ok = codes_ok and entre(p.get("haut"), 70, 99) and entre(p.get("bas"), 1, 30) and p.get("sens") in ("contre", "suit") and entre(p.get("horizon"), 5, 60)
    elif m == "attention":
        art_ok = p.get("articles") == "societes" or (isinstance(p.get("articles"), list) and p["articles"] and all(a in SOCIETES for a in p["articles"]))
        ok = art_ok and entre(p.get("seuil"), 1.5, 10) and p.get("sens") in (-1, 1) and entre(p.get("horizon"), 1, 20) and p.get("couverture") in ("QQQ", "SPY", None)
    elif m == "detroit":
        ok = p.get("portid") in DETROITS and entre(p.get("ratio"), .3, 1.7) and p.get("direction") in ("sous", "dessus") and p.get("instrument") in INSTRUMENTS and p.get("sens") in (-1, 1) and entre(p.get("horizon"), 5, 60)
    elif m == "electricite":
        ok = p.get("serie") in RESEAUX and entre(p.get("seuil_pct"), -15, 15) and p.get("direction") in ("dessus", "sous") and p.get("instrument") in INSTRUMENTS and p.get("sens") in (-1, 1) and entre(p.get("horizon"), 5, 60)
    else:
        ok = False
    textes = all(isinstance(h.get(k), str) and 10 < len(h[k]) < 600 for k in ("titre", "mecanisme", "regle"))
    return ok and textes


def proposer(H):
    deja = []
    try:
        res = {r["id"]: r for r in json.loads((DATA / "signaux.json").read_text())["resultats"]}
    except Exception:
        res = {}
    for h in H["hypotheses"]:
        r = res.get(h["id"], {})
        deja.append(f"- {h['id']} {h['titre']} : {h['regle']} → {r.get('verdict', 'pas encore testée')}{' (' + r['motif'] + ')' if r.get('motif') else ''}")
    consigne = f"""Tu es le chercheur du Fonds GEK. Propose UNE SEULE nouvelle hypothèse de trading tirée des données alternatives ci-dessous.
Règles absolues :
- Un mécanisme économique précis et plausible, écrit AVANT tout test (tu ne verras aucun résultat avant le test).
- Pas une simple variante de seuils d'une hypothèse déjà testée : chaque essai durcit le seuil de tous les suivants (5 % divisé par le rang).
- Il faut au moins 10 trades dans chaque période : recherche (avant juillet 2023), validation (juillet 2023 à juin 2025), six derniers mois. Choisis des seuils qui se déclenchent assez souvent.
- Tu dois utiliser exactement un des quatre modèles et des paramètres dans les bornes indiquées.

MODÈLES DISPONIBLES :{MODELES}
HYPOTHÈSES DÉJÀ TESTÉES :
{chr(10).join(deja)}

Réponds avec un seul objet JSON, sans texte autour :
{{"titre": "…", "mecanisme": "…", "regle": "la règle complète en français, avec seuils, entrée, sortie", "modele": "…", "params": {{…}}}}"""
    r = subprocess.run(["claude", "-p", consigne, "--model", "sonnet", "--output-format", "text"], capture_output=True, text=True, timeout=300, stdin=subprocess.DEVNULL)
    m = re.search(r"\{.*\}", r.stdout, re.S)
    if not m:
        return None, "pas de JSON dans la réponse"
    try:
        h = json.loads(m.group(0))
    except Exception as e:
        return None, f"JSON illisible ({e})"
    return (h, None) if valider(h) else (None, f"proposition hors des bornes : {json.dumps(h, ensure_ascii=False)[:300]}")


def main():
    essai = "--essai" in sys.argv
    H = json.loads(FICHIER.read_text())
    derniere = max([dt.datetime.fromisoformat(h.get("ecrite_le", H["ecrites_le"])) for h in H["hypotheses"]])
    if not essai and dt.datetime.now() - derniere < dt.timedelta(days=7):
        print(f"chercheur : rien cette semaine (dernière hypothèse le {derniere:%d/%m}, prochaine possible le {(derniere + dt.timedelta(days=7)):%d/%m})")
        return
    h, err = proposer(H)
    journal = {"t": dt.datetime.now().isoformat(timespec="seconds"), "essai": essai, "ok": h is not None, "erreur": err}
    if h:
        n = max(int(x["id"][1:]) for x in H["hypotheses"] if x["id"].startswith("A")) + 1
        h = {"id": f"A{n}", "titre": h["titre"], "source": {"positionnement": "positionnement", "attention": "attention", "detroit": "navires", "electricite": "electricite"}[h["modele"]],
             "mecanisme": h["mecanisme"], "regle": h["regle"], "modele": h["modele"], "params": h["params"],
             "auteur": "agent chercheur (Claude sonnet)", "ecrite_le": dt.datetime.now().isoformat(timespec="seconds")}
        journal["hypothese"] = h
        if essai:
            print("chercheur (essai, rien écrit) :", json.dumps(h, ensure_ascii=False, indent=1))
        else:
            H["hypotheses"].append(h)
            FICHIER.write_text(json.dumps(H, ensure_ascii=False, indent=1))
            print(f"chercheur : {h['id']} « {h['titre']} » écrite le {h['ecrite_le']}, testée juste après par signaux.py")
    else:
        print("chercheur : aucune proposition valable :", err)
    with JOURNAL.open("a") as f:
        f.write(json.dumps(journal, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
