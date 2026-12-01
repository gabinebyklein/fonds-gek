"""Salle des agents : rejoue les VRAIES nuits du Fonds GEK (fonds.json, reunions/, registre.jsonl, idees.json, journal/).
Rien n'est simulé : chaque étape, durée, nombre de tokens et verdict vient des fichiers écrits par les agents."""
import json, re, glob
from pathlib import Path
from outils import ecrire, maintenant

FONDS = Path.home() / "bot-trading" / "quant" / "fonds"


def main():
    f = json.loads((FONDS / "fonds.json").read_text())
    reg = [json.loads(l) for l in (FONDS / "registre.jsonl").read_text().splitlines() if l.strip()]
    idees = json.loads((FONDS / "idees.json").read_text())
    nuits = []
    for p in sorted(glob.glob(str(FONDS / "reunions" / "*.json")))[-14:]:
        r = json.loads(Path(p).read_text())
        nuits.append({"date": r.get("date") or Path(p).stem,
                      "etapes": [{"role": e.get("role"), "quoi": e.get("quoi"), "texte": (e.get("texte") or "")[:420],
                                  "modele": (e.get("cout") or {}).get("modele"), "minutes": (e.get("cout") or {}).get("minutes"),
                                  "tokens": (e.get("cout") or {}).get("tokens")} for e in r.get("etapes", [])]})
    tests = []
    for r in reg:
        if r.get("type") != "test":
            continue
        m = re.search(r"p_hasard\s*([0-9.]+)", r.get("texte", ""))
        tests.append({"id": r.get("id"), "date": r["t"][:10], "par": r.get("par"), "verdict": r.get("verdict"), "variantes": r.get("variantes"),
                      "p": float(m.group(1).rstrip(".")) if m else None, "texte": (r.get("texte") or "")[:260]})
    couts = [{"date": r["t"][:10], "tokens": r.get("tokens")} for r in reg if r.get("type") == "cout" and r.get("tokens")]
    journal = []
    for p in sorted(glob.glob(str(FONDS / "journal" / "2*.log")))[-3:]:
        journal += [l for l in Path(p).read_text().splitlines() if l.strip()][-40:]
    statuts = {}
    for i in idees:
        statuts[i.get("statut")] = statuts.get(i.get("statut"), 0) + 1
    out = {"releve": maintenant(), "source": "Fonds GEK : fonds.json, reunions/, registre.jsonl, idees.json, journal/ (écrits par les agents chaque nuit)",
           "devise": f.get("devise"), "roles": [{k: r.get(k) for k in ("id", "titre", "qui", "type", "parent", "mission", "quand")} for r in f.get("roles", [])],
           "programme": f.get("nuit"), "regles": f.get("regles_test", {}).get("texte"), "p_max": f.get("regles_test", {}).get("p_hasard_max"),
           "nuits": nuits, "tests": tests, "couts": couts, "journal": journal,
           "idees": [{"id": i.get("id"), "titre": i.get("titre"), "pole": i.get("pole"), "statut": i.get("statut"), "date": i.get("date")} for i in idees],
           "statuts": statuts}
    ecrire("agents.json", out)
    print(f"agents : {len(out['roles'])} rôles, {len(nuits)} nuits, {len(tests)} tests ({sum(1 for t in tests if t['verdict'] == 'rejetee')} rejetés), {len(idees)} idées")


if __name__ == "__main__":
    main()
