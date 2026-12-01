#!/usr/bin/env python3
"""Rafraîchit toutes les données du Terminal GEK. Chaque section est indépendante : si une source tombe, les autres continuent
et l'écran garde ses dernières données (avec leur date de relevé).

Usage : python3 collecte.py            → tout
        python3 collecte.py navires jets → seulement ces sections"""
import sys, time, importlib, traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "sources"))
ORDRE = ["bandeau", "positionnement", "predictions", "attention", "navires", "orbite", "jets", "electricite", "inities", "agents", "chercheur", "signaux", "connexions", "matin", "archive", "annonces", "accueil"]


def main(noms):
    bilan = []
    for nom in noms or ORDRE:
        t0 = time.time()
        try:
            importlib.import_module(nom).main()
            bilan.append((nom, "ok", time.time() - t0))
        except Exception as e:
            traceback.print_exc(limit=1)
            bilan.append((nom, f"ÉCHEC : {e}", time.time() - t0))
    if "accueil" not in (noms or ORDRE):
        importlib.import_module("accueil").main()
    print("\n".join(f"  {n:15} {etat}  ({s:.0f} s)" for n, etat, s in bilan))


if __name__ == "__main__":
    main(sys.argv[1:])
