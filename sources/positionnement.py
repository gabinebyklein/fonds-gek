#!/usr/bin/env python3
"""Terminal GEK, écran Positionnement : collecte des VRAIES données, rien n'est saisi à la main.

Sources :
- Positions : CFTC, Commitments of Traders, rapport « Legacy », futures seuls
  (publicreporting.cftc.gov, jeu 6dca-aqww). Spéculateurs = positions « non commerciales ».
  Net = (achat − vente) / intérêt ouvert × 100.
- Cours : Yahoo Finance (différés), clôture du jour du rapport (mardi) et dernier cours.

Usage : python3 sources/positionnement.py   → écrit data/positionnement.json
"""
import json, time, urllib.request, urllib.parse, datetime as dt
from pathlib import Path

ICI = Path(__file__).resolve().parent.parent
SORTIE = ICI / "data" / "positionnement.json"
UA = {"User-Agent": "Mozilla/5.0"}

# code CFTC, nom affiché, groupe, code court (barre de commande), symbole Yahoo
CONTRATS = [
    ("209742", "Nasdaq-100", "Actions", "NQ", "NQ=F"),
    ("13874A", "S&P 500", "Actions", "ES", "ES=F"),
    ("124603", "Dow Jones", "Actions", "YM", "YM=F"),
    ("239742", "Russell 2000", "Actions", "RTY", "RTY=F"),
    ("1170E1", "VIX", "Actions", "VX", "^VIX"),
    ("042601", "Taux 2 ans", "Taux", "ZT", "ZT=F"),
    ("044601", "Taux 5 ans", "Taux", "ZF", "ZF=F"),
    ("043602", "Taux 10 ans", "Taux", "ZN", "ZN=F"),
    ("043607", "Ultra 10 ans", "Taux", "TN", "TN=F"),
    ("020601", "Taux 30 ans", "Taux", "ZB", "ZB=F"),
    ("098662", "Dollar index", "Devises", "DX", "DX-Y.NYB"),
    ("099741", "Euro", "Devises", "6E", "6E=F"),
    ("097741", "Yen", "Devises", "6J", "6J=F"),
    ("096742", "Livre", "Devises", "6B", "6B=F"),
    ("092741", "Franc suisse", "Devises", "6S", "6S=F"),
    ("090741", "Dollar canadien", "Devises", "6C", "6C=F"),
    ("232741", "Dollar australien", "Devises", "6A", "6A=F"),
    ("095741", "Peso mexicain", "Devises", "6M", "6M=F"),
    ("088691", "Or", "Matières", "GC", "GC=F"),
    ("084691", "Argent", "Matières", "SI", "SI=F"),
    ("085692", "Cuivre", "Matières", "HG", "HG=F"),
    ("067651", "Pétrole WTI", "Matières", "CL", "CL=F"),
    ("023651", "Gaz naturel", "Matières", "NG", "NG=F"),
    ("002602", "Maïs", "Matières", "ZC", "ZC=F"),
    ("005602", "Soja", "Matières", "ZS", "ZS=F"),
    ("001602", "Blé", "Matières", "ZW", "ZW=F"),
    ("133741", "Bitcoin", "Crypto", "BTC", "BTC=F"),
    ("146021", "Ether", "Crypto", "ETH", "ETH=F"),
]
# Bandeau du haut : dernier cours et variation sur la veille (Yahoo, différé)
BANDEAU = [("NQ", "NQ=F"), ("ES", "ES=F"), ("YM", "YM=F"), ("RTY", "RTY=F"), ("VIX", "^VIX"),
           ("US10Y", "^TNX"), ("DXY", "DX-Y.NYB"), ("EURUSD", "EURUSD=X"), ("OR", "GC=F"),
           ("WTI", "CL=F"), ("BTC", "BTC-USD"), ("CAC 40", "^FCHI"), ("STOXX 50", "^STOXX50E")]

SEMAINES_FENETRE = 156  # rang centile sur 3 ans


def lire_json(url, essais=3):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return json.load(r)
        except Exception:
            if i == essais - 1:
                raise
            time.sleep(2 * (i + 1))


def cftc(depuis):
    codes = ",".join(f"'{c[0]}'" for c in CONTRATS)
    q = {
        "$select": "cftc_contract_market_code,report_date_as_yyyy_mm_dd,open_interest_all,"
                   "noncomm_positions_long_all,noncomm_positions_short_all",
        "$where": f"cftc_contract_market_code in ({codes}) AND report_date_as_yyyy_mm_dd >= '{depuis}'",
        "$order": "report_date_as_yyyy_mm_dd", "$limit": "50000",
    }
    lignes = lire_json("https://publicreporting.cftc.gov/resource/6dca-aqww.json?" + urllib.parse.urlencode(q))
    par = {}
    for l in lignes:
        oi = float(l["open_interest_all"] or 0)
        if oi <= 0:
            continue
        net = (float(l["noncomm_positions_long_all"]) - float(l["noncomm_positions_short_all"])) / oi * 100
        par.setdefault(l["cftc_contract_market_code"], {})[l["report_date_as_yyyy_mm_dd"][:10]] = round(net, 2)
    return par


def yahoo(sym, rng="5y", intervalle="1wk"):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range={rng}&interval={intervalle}"
    r = lire_json(url)["chart"]["result"][0]
    ts, cl = r.get("timestamp") or [], (r["indicators"]["quote"][0].get("close") or [])
    serie = [(dt.datetime.utcfromtimestamp(t).strftime("%Y-%m-%d"), c) for t, c in zip(ts, cl) if c is not None]
    return serie, r["meta"]


def cours_au(serie, jour):
    """Dernière clôture hebdomadaire connue à cette date (jamais une valeur future)."""
    v = None
    for d, c in serie:
        if d <= jour:
            v = c
        else:
            break
    return v


def rang_centile(valeurs, i):
    fen = valeurs[max(0, i - SEMAINES_FENETRE + 1): i + 1]
    if len(fen) < 52:
        return None
    x = valeurs[i]
    return round(100 * sum(1 for v in fen if v <= x) / len(fen))


def main():
    depuis = (dt.date.today() - dt.timedelta(days=7 * (SEMAINES_FENETRE + 60))).isoformat()
    pos = cftc(depuis)
    contrats = []
    for code, nom, groupe, court, sym in CONTRATS:
        s = pos.get(code)
        if not s:
            print("absent de la CFTC :", nom)
            continue
        dates = sorted(s)
        nets = [s[d] for d in dates]
        try:
            prix_serie, _ = yahoo(sym, "5y", "1d")  # clôture du jour du rapport, jamais après
        except Exception as e:
            print("cours absent :", nom, e)
            prix_serie = []
        semaines = []
        for i, d in enumerate(dates):
            p = cours_au(prix_serie, d)
            semaines.append({"d": d, "net": nets[i], "pct": rang_centile(nets, i),
                             "prix": float(f"{p:.6g}") if p else None})
        semaines = semaines[-SEMAINES_FENETRE:]
        der, av = semaines[-1], semaines[-2]
        p13 = semaines[-14]["prix"] if len(semaines) > 14 else None
        mom = round((der["prix"] / p13 - 1) * 100, 2) if der["prix"] and p13 else None
        contrats.append({"code": code, "nom": nom, "groupe": groupe, "court": court, "yahoo": sym,
                         "net": der["net"], "var": round(der["net"] - av["net"], 2), "pct": der["pct"],
                         "mom13": mom, "semaines": semaines})
        print(f"{nom:18} net {der['net']:+7.2f} %  var {der['net'] - av['net']:+6.2f}  centile {der['pct']}  tendance 13 sem. {mom}")
    out = {
        "positions_au": max(c["semaines"][-1]["d"] for c in contrats),
        "releve": dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
        "sources": {
            "positions": "CFTC, Commitments of Traders, rapport Legacy, futures seuls (publicreporting.cftc.gov, jeu 6dca-aqww)",
            "cours": "Yahoo Finance, cours différés",
            "methode": "Spéculateurs = positions non commerciales. Net = (achat − vente) / intérêt ouvert. "
                       "Centile = rang du net sur les 156 dernières semaines. Tendance = variation du cours sur 13 semaines.",
        },
        "contrats": contrats,
    }
    SORTIE.parent.mkdir(parents=True, exist_ok=True)
    SORTIE.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"→ {SORTIE} ({SORTIE.stat().st_size // 1024} Ko), positions au {out['positions_au']}, {len(contrats)} contrats")


if __name__ == "__main__":
    main()
