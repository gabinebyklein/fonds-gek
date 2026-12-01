"""Signaux : teste les hypothèses de signaux/hypotheses.json (écrites AVANT de voir les données) avec le protocole du fonds.
Trois périodes, au moins 10 trades par période, frais compris, et 2 000 tirages où les mêmes décisions sont mélangées dans le temps.
Les données viennent des mêmes sources publiques que les écrans (CFTC, Yahoo, Wikimedia, IMF PortWatch), historique complet en cache."""
import json, time, random, datetime as dt, urllib.parse
from pathlib import Path
from outils import lire, ecrire, maintenant, DATA, RACINE, mediane

H = json.loads((RACINE / "signaux" / "hypotheses.json").read_text())
P = H["protocole"]
REG = RACINE / "signaux" / "registre.jsonl"
CACHE = DATA / "cache"
DEBUT_VALID, FIN_VALID = "2023-07-01", "2025-06-30"
SIX_MOIS = (dt.date.today() - dt.timedelta(days=182)).isoformat()
# sociétés cotées suivies dans l'écran Attention : article Wikipédia → action (cotée aux États-Unis, comparée au QQQ)
SOCIETES = {"Nvidia": "NVDA", "Apple_Inc.": "AAPL", "Microsoft": "MSFT", "Alphabet_Inc.": "GOOGL", "Amazon_(company)": "AMZN", "Meta_Platforms": "META",
            "Tesla,_Inc.": "TSLA", "Netflix": "NFLX", "Oracle_Corporation": "ORCL", "Palantir_Technologies": "PLTR", "Salesforce": "CRM", "Snowflake_Inc.": "SNOW",
            "Advanced_Micro_Devices": "AMD", "Intel": "INTC", "Broadcom": "AVGO", "TSMC": "TSM", "ASML_Holding": "ASML", "Micron_Technology": "MU",
            "Marvell_Technology": "MRVL", "Qualcomm": "QCOM", "Arm_Holdings": "ARM", "JPMorgan_Chase": "JPM", "Goldman_Sachs": "GS", "BlackRock": "BLK",
            "Berkshire_Hathaway": "BRK-B", "Visa_Inc.": "V", "PayPal": "PYPL", "ExxonMobil": "XOM", "Novo_Nordisk": "NVO", "Eli_Lilly_and_Company": "LLY",
            "Walmart": "WMT", "Costco": "COST", "Nike,_Inc.": "NKE"}


def cache(nom, age_h, f):
    p = CACHE / nom
    if p.exists() and time.time() - p.stat().st_mtime < age_h * 3600:
        return json.loads(p.read_text())
    v = f()
    CACHE.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(v))
    return v


def cours(sym):
    """Clôtures quotidiennes depuis 2000 (Yahoo, période explicite : « range=max » ne renvoie que du mensuel)."""
    def f():
        u = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?period1=946684800&period2={int(time.time())}&interval=1d"
        r = lire(u)["chart"]["result"][0]
        return [[dt.datetime.utcfromtimestamp(t).strftime("%Y-%m-%d"), c] for t, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if c]
    return cache(f"yahoo_{sym.replace('=', '_').replace('^', '')}.json", 20, f)


def periode(d):
    if d < DEBUT_VALID:
        return "recherche"
    if d <= FIN_VALID:
        return "validation"
    return "six_mois" if d >= SIX_MOIS else None


def simuler(evts, frais):
    """evts : liste triée (indice d'entrée, indice de sortie, sens, rendement brut, date). Un seul trade ouvert à la fois par instrument."""
    out, libre = [], -1
    for e in evts:
        if e[0] > libre:
            out.append(e)
            libre = e[1]
    return [(e[4], e[2] * e[3] - frais / 100) for e in out]


def juger(groupes, frais, rng, p_max=None):
    p_max = p_max if p_max is not None else P["p_hasard_max"]
    """groupes : par instrument, (signaux [sens par jour candidat], fonction evenements(signaux) -> evts)."""
    trades = []
    for sig, ev in groupes:
        trades += simuler(ev(sig), frais)
    trades.sort()
    per = {}
    for d, r in trades:
        k = periode(d)
        if k:
            per.setdefault(k, []).append(r)
    res = {k: {"n": len(v), "moy": round(100 * sum(v) / len(v), 3) if v else None, "gain": round(100 * sum(r > 0 for r in v) / len(v)) if v else None}
           for k, v in ((k, per.get(k, [])) for k in ("recherche", "validation", "six_mois"))}
    reel = sum(per.get("recherche", [])) / max(1, len(per.get("recherche", [])))
    tirages, plus = [], 0
    for _ in range(P["tirages"]):
        v = []
        for sig, ev in groupes:
            m = sig[:]
            rng.shuffle(m)
            v += [r for d, r in simuler(ev(m), frais) if periode(d) == "recherche"]
        x = sum(v) / len(v) if v else 0
        tirages.append(x)
        plus += x >= reel
    p = plus / P["tirages"]
    courbe, cum = [], 0
    for d, r in trades:
        cum += r
        courbe.append([d, round(100 * cum, 2)])
    if len(courbe) > 400:
        pas = len(courbe) / 400
        courbe = [courbe[int(i * pas)] for i in range(400)] + [courbe[-1]]
    mn, mx = min(tirages + [reel]), max(tirages + [reel])
    hist = [0] * 30
    for x in tirages:
        hist[min(29, int((x - mn) / ((mx - mn) or 1) * 30))] += 1
    motif = None
    for k, nom in (("recherche", "recherche"), ("validation", "validation"), ("six_mois", "6 derniers mois")):
        if res[k]["n"] < P["n_min_par_periode"]:
            motif = motif or f"{nom} : {res[k]['n']} trades, il en faut {P['n_min_par_periode']}"
        elif res[k]["moy"] <= 0:
            motif = motif or f"{nom} : perd en moyenne ({res[k]['moy']} % par trade)"
    if not motif and p >= p_max:
        motif = f"le hasard fait aussi bien dans {round(100 * p, 2)} % des tirages (seuil {round(100 * p_max, 2)} %)"
    return {"periodes": res, "p_hasard": round(p, 4), "p_max": round(p_max, 5), "verdict": "retenue" if not motif else "rejetee", "motif": motif,
            "n_total": len(trades), "courbe": courbe, "hasard": {"min": round(100 * mn, 3), "max": round(100 * mx, 3), "hist": hist, "reel": round(100 * reel, 3)},
            "derniers": [[d, round(100 * r, 2)] for d, r in trades[-12:]]}


def evts_fixes(dates_px, px, idx_entree, horizon):
    """Construit evenements(signaux) pour un instrument : signaux alignés sur idx_entree (indices d'entrée dans px)."""
    def f(sig):
        out = []
        for s, i in zip(sig, idx_entree):
            if s and i is not None and i + horizon < len(px):
                out.append((i, i + horizon, s, px[i + horizon] / px[i] - 1, dates_px[i]))
        return out
    return f


def indice_apres(dates, d):
    """Premier indice de bourse dont la date est >= d (recherche dichotomique)."""
    lo, hi = 0, len(dates)
    while lo < hi:
        m = (lo + hi) // 2
        if dates[m] < d:
            lo = m + 1
        else:
            hi = m
    return lo if lo < len(dates) else None


# ---------- A1 / A2 : positionnement CFTC ----------
def cot():
    def f():
        q = {"$select": "cftc_contract_market_code,report_date_as_yyyy_mm_dd,open_interest_all,noncomm_positions_long_all,noncomm_positions_short_all",
             "$where": "report_date_as_yyyy_mm_dd >= '1999-01-01'", "$order": "report_date_as_yyyy_mm_dd", "$limit": "500000"}
        import sys
        sys.path.insert(0, str(Path(__file__).parent))
        from positionnement import CONTRATS
        codes = ",".join(f"'{c[0]}'" for c in CONTRATS)
        q["$where"] += f" AND cftc_contract_market_code in ({codes})"
        rows = lire("https://publicreporting.cftc.gov/resource/6dca-aqww.json?" + urllib.parse.urlencode(q), delai=180)
        out = {}
        for r in rows:
            oi = float(r["open_interest_all"] or 0)
            if oi > 0:
                out.setdefault(r["cftc_contract_market_code"], []).append([r["report_date_as_yyyy_mm_dd"][:10], (float(r["noncomm_positions_long_all"]) - float(r["noncomm_positions_short_all"])) / oi])
        return out
    return cache("cot_historique.json", 20, f)


INSTRUMENTS_ETF = ["QQQ", "SPY", "IWM", "XLE", "XLU", "XLI", "TLT", "GLD", "USO", "UNG"]


def frais_pour(sym, paire=False):
    """Frais aller-retour estimés (hypothèse affichée) : future 0,04 %, ETF 0,05 %, action contre indice 0,10 %."""
    return 0.10 if paire else (0.05 if sym in INSTRUMENTS_ETF else 0.04)


def groupe_cot(code, sym, hist, haut=90, bas=10, contre=True, horizon=20):
    serie = sorted(hist.get(code, []))
    px = cours(sym)
    dpx, cpx = [d for d, _ in px], [c for _, c in px]
    sig, idx = [], []
    nets = [n for _, n in serie]
    k = 1 if contre else -1
    for i, (d, n) in enumerate(serie):
        if i < 155:
            continue
        fen = nets[i - 155:i + 1]
        c = 100 * sum(x <= n for x in fen) / len(fen)
        sig.append(k * (-1 if c >= haut else 1 if c <= bas else 0))
        idx.append(indice_apres(dpx, (dt.date.fromisoformat(d) + dt.timedelta(days=6)).isoformat()))
    return sig, evts_fixes(dpx, cpx, idx, horizon)


# ---------- Attention Wikipédia ----------
def wiki(titre):
    def f():
        fin = (dt.date.today() - dt.timedelta(days=1)).strftime("%Y%m%d")
        u = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/"
             f"{urllib.parse.quote(titre, safe='')}/daily/2015070100/{fin}00")
        for essai in range(5):
            try:
                it = lire(u, essais=1)["items"]
                time.sleep(1.2)
                return [[f"{i['timestamp'][:4]}-{i['timestamp'][4:6]}-{i['timestamp'][6:8]}", i["views"]] for i in it]
            except Exception:
                time.sleep(15 * (essai + 1))
        raise RuntimeError("Wikimedia : " + titre)
    return cache(f"wiki_{titre.replace('/', '_')}.json", 24 * 6, f)


def groupe_attention(titre, sym, ref, seuil=3.0, sens=-1, horizon=5):
    """ref : série de l'indice de couverture (QQQ, SPY) ou None (action seule)."""
    vues = wiki(titre)
    px = dict(cours(sym))
    base = ref if ref is not None else cours(sym)
    dq = [d for d, _ in base]
    cq = dict(base)
    dates = [d for d in dq if d in px]
    cs, cqq = [px[d] for d in dates], [cq[d] for d in dates]
    sig, idx = [], []
    v = [x for _, x in vues]
    for i, (d, n) in enumerate(vues):
        if i < 28:
            continue
        med = mediane([x for x in v[i - 28:i] if x > 0])
        sig.append(sens if med and n >= seuil * med else 0)
        idx.append(indice_apres(dates, (dt.date.fromisoformat(d) + dt.timedelta(days=1)).isoformat()))
    def ev(s):  # rendement de l'action, moins celui de l'indice si couverture
        out = []
        for x, i in zip(s, idx):
            if x and i is not None and i + horizon < len(cs):
                r = cs[i + horizon] / cs[i] - 1
                if ref is not None:
                    r -= cqq[i + horizon] / cqq[i] - 1
                out.append((i, i + horizon, x, r, dates[i]))
        return out
    return sig, ev


# ---------- Détroits (IMF PortWatch) ----------
def detroit(portid):
    def f():
        import sys
        sys.path.insert(0, str(Path(__file__).parent))
        from navires import requete, B
        lignes, off = [], 0
        while True:
            r = requete(f"{B}/Daily_Chokepoints_Data/FeatureServer/0/query", where=f"portid = '{portid}'", outFields="ObjectId,date,n_total",
                        orderByFields="ObjectId", resultOffset=off, resultRecordCount=1000, f="json")
            fs = r.get("features", [])
            lignes += [x["attributes"] for x in fs]
            if not r.get("exceededTransferLimit") and len(fs) < 1000:
                break
            off += len(fs)
        out = {}
        for l in lignes:
            d = l["date"][:10] if isinstance(l["date"], str) else dt.datetime.utcfromtimestamp(l["date"] / 1000).strftime("%Y-%m-%d")
            out[d] = l["n_total"] or 0
        return sorted(out.items())
    return cache("ormuz_historique.json" if portid == "chokepoint6" else f"detroit_{portid}.json", 20, f)


def groupe_detroit(portid, ratio, direction, sym, sens, horizon):
    o = detroit(portid)
    px = cours(sym)
    dpx, cpx = [d for d, _ in px], [c for _, c in px]
    n = [x for _, x in o]
    sig, idx = [], []
    for i, (d, _) in enumerate(o):
        if i < 365:
            continue
        m7, m365 = sum(n[i - 6:i + 1]) / 7, sum(n[i - 364:i + 1]) / 365
        cond = m365 and ((m7 < ratio * m365) if direction == "sous" else (m7 > ratio * m365))
        sig.append(sens if cond else 0)
        idx.append(indice_apres(dpx, (dt.date.fromisoformat(d) + dt.timedelta(days=1)).isoformat()))
    return sig, evts_fixes(dpx, cpx, idx, horizon)


# ---------- Électricité (EIA-930, depuis juillet 2015) ----------
def demande(serie):
    def f():
        import sys
        sys.path.insert(0, str(Path(__file__).parent))
        from electricite import eia
        d = eia([serie], dt.date(2015, 7, 1), dt.date.today(), "daily").get(serie, {})
        return sorted((k, v) for k, v in d.items() if v)
    return cache(f"eia_{serie}.json", 20, f)


def groupe_elec(serie, seuil_pct, direction, sym, sens, horizon):
    s = dict(demande(serie))
    px = cours(sym)
    dpx, cpx = [d for d, _ in px], [c for _, c in px]
    jours = sorted(s)
    sig, idx = [], []
    for d in jours:
        j = dt.date.fromisoformat(d)
        cur = [s.get((j - dt.timedelta(days=k)).isoformat()) for k in range(7)]
        avt = [s.get((j - dt.timedelta(days=364 + k)).isoformat()) for k in range(7)]
        if None in cur or None in avt:
            continue
        yoy = (sum(cur) / sum(avt) - 1) * 100
        cond = yoy >= seuil_pct if direction == "dessus" else yoy <= seuil_pct
        sig.append(sens if cond else 0)
        idx.append(indice_apres(dpx, (j + dt.timedelta(days=1)).isoformat()))
    return sig, evts_fixes(dpx, cpx, idx, horizon)


# ---------- Les modèles de règles (les hypothèses de l'agent chercheur doivent en choisir un) ----------
LEGACY = {"A1": ("positionnement", {"codes": ["209742"], "haut": 90, "bas": 10, "sens": "contre", "horizon": 20}),
          "A2": ("positionnement", {"codes": "tous", "haut": 90, "bas": 10, "sens": "contre", "horizon": 20}),
          "A3": ("attention", {"articles": "societes", "seuil": 3, "sens": -1, "horizon": 5, "couverture": "QQQ"}),
          "A4": ("detroit", {"portid": "chokepoint6", "ratio": .6, "direction": "sous", "instrument": "CL=F", "sens": 1, "horizon": 20})}


def construire(h):
    import sys
    sys.path.insert(0, str(Path(__file__).parent))
    from positionnement import CONTRATS
    modele, p = (h["modele"], h["params"]) if "modele" in h else LEGACY[h["id"]]
    if modele == "positionnement":
        tradables = [c for c in CONTRATS if not c[4].startswith("^") and not c[4].endswith("NYB")]
        if p["codes"] == "tous":
            choisis = tradables
        else:
            choisis = [c for c in tradables if c[0] in p["codes"] or c[3] in p["codes"]]
        hist = cot()
        return [groupe_cot(c[0], c[4], hist, p["haut"], p["bas"], p["sens"] == "contre", p["horizon"]) for c in choisis], 0.04
    if modele == "attention":
        ref = cours(p["couverture"]) if p.get("couverture") else None
        titres = SOCIETES if p["articles"] == "societes" else {t: SOCIETES[t] for t in p["articles"] if t in SOCIETES}
        g = []
        for titre, sym in titres.items():
            try:
                g.append(groupe_attention(titre, sym, ref, p["seuil"], p["sens"], p["horizon"]))
            except Exception as e:
                print("  attention absente :", titre, e)
        return g, frais_pour(None, paire=bool(p.get("couverture")))
    if modele == "detroit":
        return [groupe_detroit(p["portid"], p["ratio"], p["direction"], p["instrument"], p["sens"], p["horizon"])], frais_pour(p["instrument"])
    if modele == "electricite":
        return [groupe_elec(p["serie"], p["seuil_pct"], p["direction"], p["instrument"], p["sens"], p["horizon"])], frais_pour(p["instrument"])
    if modele == "tendance":  # momentum de série temporelle : signe du rendement sur « lookback » jours, tenu « horizon » jours
        tradables = [c for c in CONTRATS if not c[4].startswith("^") and not c[4].endswith("NYB")]
        choisis = tradables if p["codes"] == "tous" else [c for c in tradables if c[0] in p["codes"] or c[3] in p["codes"]]
        g = []
        for c in choisis:
            px = cours(c[4])
            dpx, cpx = [d for d, _ in px], [x for _, x in px]
            sig, idx = [], []
            for i in range(p["lookback"], len(cpx) - 1, p["horizon"]):
                sig.append(1 if cpx[i] > cpx[i - p["lookback"]] else -1)
                idx.append(i + 1)  # signal à la clôture du jour i, entrée à la clôture du lendemain
            g.append((sig, evts_fixes(dpx, cpx, idx, p["horizon"])))
        return g, 0.04
    if modele == "calendrier":  # tournant du mois : acheter la dernière clôture du mois, revendre la clôture du n-ième jour du mois suivant
        px = cours(p["instrument"])
        dpx, cpx = [d for d, _ in px], [x for _, x in px]
        sig = [1 if i + 1 < len(dpx) and dpx[i + 1][:7] != dpx[i][:7] else 0 for i in range(len(dpx))]
        return [(sig, evts_fixes(dpx, cpx, list(range(len(dpx))), p["sortie_jour"]))], frais_pour(p["instrument"])
    raise ValueError(f"modèle inconnu : {modele}")


def seuil_p(h, rang):
    """A1-A4 : 5 %. Hypothèses suivantes : 5 % divisé par leur rang (Bonferroni), le seuil se durcit à chaque essai."""
    return P["p_hasard_max"] if h["id"] in LEGACY else P["p_hasard_max"] / rang


def main():
    rng = random.Random(42)
    resultats = []
    for rang, h in enumerate(H["hypotheses"], start=1):
        t0 = time.time()
        try:
            groupes, frais = construire(h)
            if h["id"] in LEGACY:
                frais = h["frais_aller_retour_pct"]
            r = juger(groupes, frais, rng, seuil_p(h, rang))
            r["frais_aller_retour_pct"] = frais
        except Exception as e:
            r = {"verdict": "erreur", "motif": f"données indisponibles : {e}", "frais_aller_retour_pct": h.get("frais_aller_retour_pct")}
        r.update({k: h[k] for k in ("id", "titre", "source", "mecanisme", "regle")}, duree=round(time.time() - t0),
                 auteur=h.get("auteur", "Gabin et Claude, 30 nov. 2026"), ecrite_le=h.get("ecrite_le", H["ecrites_le"]))
        resultats.append(r)
        print(f"  {h['id']} {h['titre']} : {r['verdict']}" + (f" ({r['motif']})" if r.get("motif") else "") + (f", p hasard {r.get('p_hasard')} (seuil {r.get('p_max')}), {r.get('n_total')} trades" if "p_hasard" in r else ""))
    deja = {json.loads(l)["id"] for l in REG.read_text().splitlines()} if REG.exists() else set()
    with REG.open("a") as f:  # une hypothèse ne compte qu'une fois au registre, à son premier test
        for r in resultats:
            if r["id"] not in deja and r["verdict"] in ("retenue", "rejetee"):
                f.write(json.dumps({"t": dt.datetime.now().isoformat(timespec="seconds"), "id": r["id"], "verdict": r["verdict"], "p_hasard": r.get("p_hasard"), "p_max": r.get("p_max"), "motif": r.get("motif")}, ensure_ascii=False) + "\n")
    reg = [json.loads(l) for l in REG.read_text().splitlines()] if REG.exists() else []
    try:
        fonds = json.loads((DATA / "agents.json").read_text())
        essais_fonds = len(fonds["tests"])
    except Exception:
        essais_fonds = 0
    ecrire("signaux.json", {"releve": maintenant(), "ecrites_le": H["ecrites_le"], "protocole": P, "note": H["note"],
                            "periodes": {"recherche": f"→ {DEBUT_VALID}", "validation": f"{DEBUT_VALID} → {FIN_VALID}", "six_mois": f"{SIX_MOIS} →"},
                            "resultats": resultats, "registre": reg, "essais_fonds": essais_fonds,
                            "faux_positifs_attendus": round((len(reg) + essais_fonds) * P["p_hasard_max"], 1)})
    print(f"signaux : {len(resultats)} hypothèses, {sum(r['verdict'] == 'retenue' for r in resultats)} retenue(s)")


if __name__ == "__main__":
    main()
