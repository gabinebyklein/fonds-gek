"""Connexions : pour chaque entreprise ou actif, tout ce que le terminal sait, croisé (cours, lectures, positionnement, paris, contrats publics, monde physique).
Ne crée aucune donnée : lit les fichiers des autres écrans. « Loin de la normale » = seuils écrits ici (SEUILS), affichés à l'écran."""
import json, re, statistics, time
from outils import DATA, ecrire, maintenant, yahoo

SEUILS = {"attention": 2.0, "centile_haut": 90, "centile_bas": 10, "pari_pts": 10, "cours_sigma": 2.0}
# nom affiché, symbole Yahoo, article Wikipédia, contrat CFTC lié, mots pour les paris, mots pour les contrats publics, thème physique
ENTITES = [
    ("Nvidia", "NVDA", "Nvidia", "NQ", ["nvidia", "nvda"], ["nvidia"], None), ("Apple", "AAPL", "Apple_Inc.", "NQ", ["apple"], ["apple inc"], None),
    ("Microsoft", "MSFT", "Microsoft", "NQ", ["microsoft"], ["microsoft"], None), ("Alphabet (Google)", "GOOGL", "Alphabet_Inc.", "NQ", ["google", "alphabet"], ["google"], None),
    ("Amazon", "AMZN", "Amazon_(company)", "NQ", ["amazon"], ["amazon"], None), ("Meta", "META", "Meta_Platforms", "NQ", ["meta ", "facebook"], ["meta platforms"], None),
    ("Tesla", "TSLA", "Tesla,_Inc.", "NQ", ["tesla", "elon musk"], ["tesla"], None), ("Netflix", "NFLX", "Netflix", "NQ", ["netflix"], [], None),
    ("Oracle", "ORCL", "Oracle_Corporation", "NQ", ["oracle"], ["oracle"], None), ("Palantir", "PLTR", "Palantir_Technologies", "NQ", ["palantir"], ["palantir"], None),
    ("AMD", "AMD", "Advanced_Micro_Devices", "NQ", [" amd"], [], None), ("Intel", "INTC", "Intel", "NQ", ["intel"], ["intel"], None),
    ("Broadcom", "AVGO", "Broadcom", "NQ", ["broadcom"], [], None), ("TSMC", "TSM", "TSMC", "NQ", ["tsmc", "taiwan semiconductor"], [], None),
    ("ASML", "ASML", "ASML_Holding", "NQ", ["asml"], [], None), ("Micron", "MU", "Micron_Technology", "NQ", ["micron"], [], None),
    ("OpenAI", None, "OpenAI", "NQ", ["openai", "chatgpt", "gpt-"], ["openai"], None), ("Anthropic", None, "Anthropic", "NQ", ["anthropic", "claude"], ["anthropic"], None),
    ("SpaceX", None, "SpaceX", "NQ", ["spacex", "starship"], ["space exploration technologies"], None),
    ("JPMorgan", "JPM", "JPMorgan_Chase", "ES", ["jpmorgan"], [], None), ("Goldman Sachs", "GS", "Goldman_Sachs", "ES", ["goldman"], [], None),
    ("BlackRock", "BLK", "BlackRock", "ES", ["blackrock"], [], None), ("Berkshire Hathaway", "BRK-B", "Berkshire_Hathaway", "ES", ["berkshire", "buffett"], [], None),
    ("ExxonMobil", "XOM", "ExxonMobil", "CL", ["exxon"], ["exxon"], "petrole"), ("Eli Lilly", "LLY", "Eli_Lilly_and_Company", "ES", ["lilly"], ["eli lilly"], None),
    ("Novo Nordisk", "NVO", "Novo_Nordisk", "ES", ["novo nordisk", "ozempic", "wegovy"], [], None), ("Walmart", "WMT", "Walmart", "ES", ["walmart"], [], None),
    ("Pétrole", "CL=F", "Brent_Crude", "CL", ["oil", "wti", "brent", "opec"], [], "petrole"), ("Or", "GC=F", "Gold", "GC", ["gold price", "price of gold", "gold above", "gold hit", "ounce of gold", "gold close"], [], None),
    ("Bitcoin", "BTC-USD", "Bitcoin", "BTC", ["bitcoin", "btc"], [], None), ("Fed et taux", "^TNX", "Federal_Reserve", "ZN", ["fed ", "fomc", "rate cut", "interest rate"], [], None),
    ("Dollar", "DX-Y.NYB", None, "DX", ["dollar index", "dxy", "usd/", "us dollar"], [], None), ("Nasdaq-100", "NQ=F", "Nasdaq-100", "NQ", ["nasdaq"], [], None),
    ("S&P 500", "ES=F", "S&P_500", "ES", ["s&p"], [], None),
]


def lire_data(nom, cache=False):
    try:
        return json.loads(((DATA / "cache") if cache else DATA).joinpath(nom).read_text())
    except Exception:
        return None


def cours_jour(sym):
    p = DATA / "cache" / f"yahoo_{sym.replace('=', '_').replace('^', '')}.json"
    if p.exists() and time.time() - p.stat().st_mtime < 20 * 3600:
        return json.loads(p.read_text())
    s, _ = yahoo(sym, "2y", "1d")
    time.sleep(.3)
    return [[d, c] for d, c in s]


def main():
    att = {a["t"]: a for a in (lire_data("attention.json") or {}).get("articles", [])}
    pos = {c["court"]: c for c in (lire_data("positionnement.json") or {}).get("contrats", [])}
    paris = lire_data("kalshi_tous.json", cache=True) or []
    contrats = (lire_data("inities.json") or {}).get("contrats", {}).get("liste", [])
    nav = lire_data("navires.json")
    orb = lire_data("orbite.json")
    out = []
    for nom, sym, wiki, code, mots, mots_c, phys in ENTITES:
        e = {"nom": nom, "sym": sym, "mesures": []}
        if sym:
            try:
                s = cours_jour(sym)[-260:]
                c = [x for _, x in s]
                r = [c[i] / c[i - 1] - 1 for i in range(1, len(c))]
                sd = statistics.pstdev(r) if len(r) > 20 else None
                m5 = c[-1] / c[-6] - 1 if len(c) > 6 else None
                e["cours"] = {"dernier": c[-1], "date": s[-1][0], "var5j": round(100 * m5, 2) if m5 is not None else None, "serie": [round(x, 4) for x in c[-180:]],
                              "loin": bool(sd and m5 is not None and abs(m5) > SEUILS["cours_sigma"] * sd * 5 ** .5)}
            except Exception:
                pass
        a = att.get(wiki) if wiki else None
        if a:
            r = a["r"][-1]
            e["mesures"].append({"bloc": "Ce que les gens lisent", "titre": f"{a['nom']}, lecteurs Wikipédia", "valeur": f"{a['v'][-1]:,}".replace(",", " "),
                                 "detail": f"{r:.1f}× la normale".replace(".", ",") if r else "", "loin": bool(r and r >= SEUILS["attention"]), "serie": a["v"][-90:], "ecran": "attention"})
        p = pos.get(code)
        if p:
            e["mesures"].append({"bloc": "Comment les fonds sont placés", "titre": f"{p['nom']}, spéculateurs (CFTC)", "valeur": f"{p['net']:+.1f} %".replace(".", ",").replace("-", "−"),
                                 "detail": f"{p['pct']}e centile sur 3 ans", "loin": p["pct"] is not None and (p["pct"] >= SEUILS["centile_haut"] or p["pct"] <= SEUILS["centile_bas"]),
                                 "serie": [x["net"] for x in p["semaines"][-52:]], "ecran": "positionnement"})
        motif = re.compile("|".join(r"(?<![a-z])" + re.escape(m.strip()) + r"(?![a-z])" for m in mots))  # mots entiers : « gold » ne doit pas trouver « Goldman »
        trouves = [x for x in paris if motif.search((x[1] or "").lower())][:4]
        for ev, titre, cat, vol, issue, pr, var in trouves:
            e["mesures"].append({"bloc": "Ce que les marchés parient", "titre": titre, "valeur": f"{pr:.0f} %" if pr is not None else "–", "detail": f"{issue} · {var:+.0f} pts sur le jour".replace("-", "−") if var is not None else issue,
                                 "loin": var is not None and abs(var) >= SEUILS["pari_pts"], "ecran": "predictions"})
        for c in [x for x in contrats if any(m in x["benef"].lower() for m in mots_c)][:3]:
            e["mesures"].append({"bloc": "L'argent public", "titre": f"{c['agence']}", "valeur": f"{c['montant'] / 1e6:,.1f} M$".replace(",", " ").replace(".", ","), "detail": f"{c['benef']} · {c['debut']}", "loin": False, "ecran": "inities"})
        if phys == "petrole" and nav:
            for d in [x for x in nav["detroits"] if x["nom"] in ("Ormuz", "Bab el-Mandeb", "Canal de Suez")]:
                e["mesures"].append({"bloc": "Le monde physique", "titre": f"Navires, {d['nom']}", "valeur": f"{d['ecart']:+d} %".replace("-", "−"), "detail": "passages 7 j contre 1 an",
                                     "loin": abs(d["ecart"] or 0) >= 30, "serie": d["serie"], "ecran": "navires"})
            if orb:
                g = next((r for r in orb["regions"] if r["nom"] == "Golfe persique"), None)
                if g:
                    e["mesures"].append({"bloc": "Le monde physique", "titre": "Chaleur, Golfe persique", "valeur": f"{g['n']}", "detail": f"détections 24 h, {g['frp']} MW", "loin": False, "ecran": "orbite"})
        e["loin"] = sum(m["loin"] for m in e["mesures"]) + (1 if e.get("cours", {}).get("loin") else 0)
        e["total"] = len(e["mesures"]) + (1 if "cours" in e else 0)
        out.append(e)
    ecrire("connexions.json", {"releve": maintenant(), "seuils": SEUILS, "entites": out})
    print(f"connexions : {len(out)} entités, {sum(e['total'] for e in out)} mesures croisées")


if __name__ == "__main__":
    main()
