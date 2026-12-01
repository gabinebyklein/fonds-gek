"""Électricité et passagers : demande quotidienne des réseaux américains (EIA, formulaire 930, données publiques sans clé)
et passagers contrôlés chaque jour dans les aéroports américains (TSA). Comparaisons aux mêmes jours de l'an passé."""
import datetime as dt, re, html, urllib.parse
from outils import lire, ecrire, maintenant

RESEAUX = [("US48", "États-Unis (48 États)"), ("PJM", "PJM, Mid-Atlantic"), ("ERCO", "ERCOT, Texas"), ("MISO", "MISO, Midwest"),
           ("CISO", "Californie"), ("SWPP", "Southwest Power Pool"), ("NYIS", "New York"), ("ISNE", "Nouvelle-Angleterre"),
           ("SOCO", "Southern Company"), ("TVA", "Tennessee Valley"), ("FPL", "Floride (FPL)"), ("BPAT", "Nord-Ouest (Bonneville)")]
EIA = "https://www.eia.gov/electricity/930-api/region_data/series_data"


def eia(respondents, debut, fin, freq):
    p = [("type[0]", "D")] + [(f"respondent[{i}]", r) for i, r in enumerate(respondents)] + [
        ("start", debut.strftime("%m%d%Y 00:00:00")), ("end", fin.strftime("%m%d%Y 00:00:00")), ("frequency", freq),
        ("timezone", "Eastern"), ("limit", "10000"), ("offset", "0")]
    out = {}
    for blk in lire(EIA + "?" + urllib.parse.urlencode(p), delai=120):
        for s in blk["data"]:
            v = s["VALUES"]
            out[s["RESPONDENT_ID"]] = dict(zip(v["DATES"], v["DATA"]))
    return out


def tsa(annee=None):
    u = "https://www.tsa.gov/travel/passenger-volumes" + (f"/{annee}" if annee else "")
    t = lire(u, brut=True, delai=60)
    out = {}
    for m, j, a, n in re.findall(r"<td[^>]*>\s*(\d{1,2})/(\d{1,2})/(\d{4})\s*</td>\s*<td[^>]*>\s*([\d,]+)\s*</td>", t):
        out[f"{a}-{int(m):02d}-{int(j):02d}"] = int(n.replace(",", ""))
    return out


def stats(serie, jours):
    """serie : dict date → valeur. Variations sur les mêmes jours un an plus tôt (364 jours : même jour de la semaine)."""
    d = [x for x in jours if x in serie]
    if len(d) < 400:
        return None
    der = d[-1]
    def moy(fin_i, n):
        v = [serie.get(x) for x in d[max(0, fin_i - n + 1):fin_i + 1]]
        v = [x for x in v if x]
        return sum(v) / len(v) if v else None
    def il_y_a(date, k=364):
        return (dt.date.fromisoformat(date) - dt.timedelta(days=k)).isoformat()
    i = len(d) - 1
    def var(n):
        a = moy(i, n)
        jours_avant = [il_y_a(x) for x in d[i - n + 1:i + 1]]
        b = [serie[x] for x in jours_avant if x in serie]
        return round((a / (sum(b) / len(b)) - 1) * 100, 1) if a and b else None
    an = der[:4]
    ytd = [serie[x] for x in d if x.startswith(an)]
    ytd_av = [serie[il_y_a(x)] for x in d if x.startswith(an) and il_y_a(x) in serie]
    trois = [serie[il_y_a(x, 364 * k)] for k in (1, 2, 3) for x in d[i - 6:i + 1] if il_y_a(x, 364 * k) in serie]
    s52 = [serie[x] for x in d[-364:]]
    semaines = []  # 52 dernières semaines : moyenne de la semaine contre la même semaine un an plus tôt
    for w in range(52):
        fin_w = i - 7 * (51 - w)
        bloc = d[fin_w - 6:fin_w + 1]
        a = [serie[x] for x in bloc]
        b = [serie[il_y_a(x)] for x in bloc if il_y_a(x) in serie]
        semaines.append({"d": bloc[-1], "var": round((sum(a) / len(a)) / (sum(b) / len(b)) * 100 - 100, 1) if a and b else None})
    return {"dernier": serie[der], "date": der, "j1": var(1), "j7": var(7), "j28": var(28),
            "ytd": round((sum(ytd) / sum(ytd_av) - 1) * 100, 1) if ytd_av and len(ytd_av) == len(ytd) else None,
            "vs3ans": round((moy(i, 7) / (sum(trois) / len(trois)) - 1) * 100, 1) if trois else None,
            "min52": min(s52), "max52": max(s52), "m7": round(moy(i, 7)),
            "serie90": [serie[x] for x in d[-90:]], "serie90_av": [serie.get(il_y_a(x)) for x in d[-90:]],
            "semaines": semaines, "annee": [serie[x] for x in d[-364:]], "annee_av": [serie.get(il_y_a(x)) for x in d[-364:]]}


def main():
    fin = dt.date.today()
    debut = fin - dt.timedelta(days=365 * 4 + 30)
    jours = [(debut + dt.timedelta(days=k)).isoformat() for k in range((fin - debut).days)]
    series = []
    donnees = {}
    for r, _ in RESEAUX:  # une requête par réseau : l'EIA coupe chaque réponse à 10 000 valeurs
        donnees.update(eia([r], debut, fin, "daily"))
    for r, nom in RESEAUX:
        s = stats({k: v for k, v in donnees.get(r, {}).items() if v}, jours)
        if s:
            series.append({"id": r, "nom": nom, "unite": "MWh/jour", **s})
    passagers = {}
    for a in (None, fin.year - 1, fin.year - 2, fin.year - 3):
        try:
            passagers.update(tsa(a))
        except Exception as e:
            print("TSA absent :", a, e)
    s = stats(passagers, jours)
    if s:
        series.append({"id": "TSA", "nom": "Passagers aériens (TSA)", "unite": "passagers/jour", **s})
    horaire = eia(["US48"], fin - dt.timedelta(days=28), fin + dt.timedelta(days=1), "hourly").get("US48", {})
    h = sorted((dt.datetime.strptime(k, "%m/%d/%Y %H:%M:%S").strftime("%Y-%m-%d %H:%M"), v) for k, v in horaire.items() if v)  # dates américaines → ISO
    out = {"releve": maintenant(), "source": "EIA, formulaire 930 (demande des réseaux) ; TSA (passagers contrôlés)",
           "methode": "Variations contre les mêmes jours un an plus tôt (364 jours, même jour de la semaine).",
           "series": series, "horaire": {"debut": h[0][0] if h else None, "valeurs": [v for _, v in h]},
           "gw_maintenant": round(h[-1][1] / 1000, 1) if h else None, "heure": h[-1][0] if h else None, "fuseau": "UTC"}
    ecrire("electricite.json", out)
    print(f"électricité : {len(series)} séries, demande US48 à {out['heure']} : {out['gw_maintenant']} GW")


if __name__ == "__main__":
    main()
