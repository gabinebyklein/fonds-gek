"""Prédictions : marchés ouverts de Kalshi (API publique, sans clé).
Polymarket est inaccessible depuis la France (adresse redirigée) : il n'est pas utilisé."""
from outils import lire, url, ecrire, maintenant

BASE = "https://api.elections.kalshi.com/trade-api/v2/events"
# Thèmes « ce que le marché anticipe » : on prend, pour chaque thème, l'événement ouvert le plus échangé dont le titre contient ces mots.
EXCLUS = {"Sports", "Entertainment", "Social", "Mentions"}  # hors sujet pour un fonds ; volume exclu affiché en note
THEMES = [("Fed", ["fed ", "fomc", "federal reserve", "rate cut", "interest rate"]),
          ("Récession", ["recession"]), ("Inflation", ["cpi", "inflation"]), ("Chômage", ["unemployment"]),
          ("Croissance", ["gdp"]), ("S&P 500", ["s&p 500", "s&p"]), ("Nasdaq", ["nasdaq"]),
          ("Bitcoin", ["bitcoin", "btc"]), ("Pétrole", ["oil", "wti", "gas price"]), ("Shutdown", ["shutdown"])]


def f(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return 0.0


def main():
    evenements, curseur = [], None
    for _ in range(60):
        p = {"status": "open", "limit": 200, "with_nested_markets": "true"}
        if curseur:
            p["cursor"] = curseur
        r = lire(url(BASE, **p))
        evenements += r.get("events", [])
        curseur = r.get("cursor")
        if not curseur:
            break
    contrats = []
    for e in evenements:
        for m in e.get("markets") or []:
            dernier, avant = f(m.get("last_price_dollars")) * 100, f(m.get("previous_price_dollars")) * 100
            contrats.append({"t": m.get("ticker"), "ev": e.get("event_ticker"), "titre": e.get("title"), "issue": m.get("yes_sub_title") or m.get("title"),
                             "cat": e.get("category") or "Autre", "p": round(dernier, 1), "var": round(dernier - avant, 1) if avant else 0,
                             "vol24": round(f(m.get("volume_24h_fp"))), "vol": round(f(m.get("volume_fp"))), "oi": round(f(m.get("open_interest_fp"))),
                             "fin": (m.get("close_time") or "")[:10]})
    par_ev = {}
    for c in contrats:
        e = par_ev.setdefault(c["ev"], {"ev": c["ev"], "titre": c["titre"], "cat": c["cat"], "vol24": 0, "vol": 0, "issues": []})
        e["vol24"] += c["vol24"]; e["vol"] += c["vol"]; e["issues"].append(c)
    exclu = sum(e["vol24"] for e in par_ev.values() if e["cat"] in EXCLUS)
    evs = sorted((e for e in par_ev.values() if e["cat"] not in EXCLUS), key=lambda e: (e["vol24"], e["vol"]), reverse=True)
    contrats = [c for c in contrats if c["cat"] not in EXCLUS]
    for e in evs:
        e["issues"] = sorted(e["issues"], key=lambda c: c["p"], reverse=True)[:12]
        e["tete"] = e["issues"][0] if e["issues"] else None
    actifs = [c for c in contrats if c["vol24"] >= 1000]
    mouvements = sorted(actifs, key=lambda c: abs(c["var"]), reverse=True)[:14]
    anticipe = []
    for nom, mots in THEMES:
        cand = [e for e in evs if any(m in (e["titre"] or "").lower() for m in mots) and e["tete"]]
        if cand:
            e = cand[0]
            anticipe.append({"theme": nom, "titre": e["titre"], "issue": e["tete"]["issue"], "p": e["tete"]["p"], "var": e["tete"]["var"], "vol24": e["vol24"]})
    cats = {}
    for e in evs:
        cats[e["cat"]] = cats.get(e["cat"], 0) + e["vol24"]
    out = {"releve": maintenant(), "source": "Kalshi, API publique (marchés ouverts). Polymarket : bloqué depuis la France, non utilisé.", "exclus": sorted(EXCLUS), "vol24_exclu": exclu,
           "nb_evenements": len(evs), "nb_contrats": len(contrats), "vol24_total": sum(c["vol24"] for c in contrats),
           "hausse": sum(1 for c in actifs if c["var"] > 0), "baisse": sum(1 for c in actifs if c["var"] < 0),
           "evenements": evs[:90], "mouvements": mouvements, "anticipe": anticipe,
           "categories": sorted(cats.items(), key=lambda x: -x[1])}
    ecrire("predictions.json", out)
    # liste complète, compacte, pour les Connexions (cache local, non publié)
    import json
    from outils import DATA
    (DATA / "cache").mkdir(parents=True, exist_ok=True)
    (DATA / "cache" / "kalshi_tous.json").write_text(json.dumps([[e["ev"], e["titre"], e["cat"], e["vol24"], e["tete"]["issue"] if e["tete"] else "", e["tete"]["p"] if e["tete"] else None, e["tete"]["var"] if e["tete"] else None] for e in evs], ensure_ascii=False))
    print(f"prédictions : {len(evs)} événements, {len(contrats)} contrats, {out['vol24_total']:,} contrats échangés en 24 h")


if __name__ == "__main__":
    main()
