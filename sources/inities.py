"""Dirigeants et contrats publics.
- Contrats : plus grosses sommes engagées par l'État fédéral américain sur des contrats ces 30 derniers jours, USAspending.gov (API publique, sans clé).
- Dirigeants : formulaires 4 de la SEC (achats « P » et ventes « S » d'actions par les dirigeants), via EDGAR.
  La SEC exige une adresse e-mail de contact dans chaque requête : SEC_EMAIL dans ~/.fonds-gek/cles.env. Sans elle, cette partie est vide."""
import datetime as dt, re, time, urllib.request
from outils import lire, ecrire, maintenant, cle

JOURS_SEC = 7


def contrats():
    fin = dt.date.today()
    debut = fin - dt.timedelta(days=30)
    corps = {"filters": {"time_period": [{"start_date": debut.isoformat(), "end_date": fin.isoformat()}], "award_type_codes": ["A", "B", "C", "D"]},
             "fields": ["Award ID", "Recipient Name", "Action Date", "Transaction Amount", "Awarding Agency", "Awarding Sub Agency", "Transaction Description"],
             "sort": "Transaction Amount", "order": "desc", "limit": 100, "page": 1}
    # transactions du mois (argent engagé dans la période), pas le cumul de toute la vie du contrat
    res = lire("https://api.usaspending.gov/api/v2/search/spending_by_transaction/", donnees=corps, delai=90).get("results", [])
    out = [{"id": r.get("Award ID"), "benef": (r.get("Recipient Name") or "").title(), "montant": r.get("Transaction Amount") or 0,
            "agence": r.get("Awarding Agency"), "sous": r.get("Awarding Sub Agency"), "debut": r.get("Action Date"),
            "objet": (r.get("Transaction Description") or "")[:140].capitalize()} for r in res]
    return {"periode": f"{debut} → {fin}", "liste": out, "total": round(sum(c["montant"] for c in out))}


def sec(email):
    """Formulaires 4 des JOURS_SEC derniers jours ouvrés, lus dans les index quotidiens d'EDGAR."""
    h = {"User-Agent": f"FondsGEK terminal {email}"}
    def get(u):
        time.sleep(.12)  # la SEC demande 10 requêtes par seconde au plus
        with urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=40) as r:
            return r.read().decode("latin-1")
    depots, j = [], dt.date.today()
    while len({d for d, _ in depots}) < JOURS_SEC and (dt.date.today() - j).days < 20:
        j -= dt.timedelta(days=1)
        if j.weekday() >= 5:
            continue
        q = (j.month - 1) // 3 + 1
        try:
            idx = get(f"https://www.sec.gov/Archives/edgar/daily-index/{j.year}/QTR{q}/form.{j:%Y%m%d}.idx")
        except Exception:
            continue
        for l in idx.splitlines():
            if l.startswith("4 ") and l[:12].strip() == "4":
                depots.append((j.isoformat(), l.split()[-1]))
    tx = []
    for date, chemin in depots:
        try:
            t = get("https://www.sec.gov/Archives/" + chemin)
        except Exception:
            continue
        x = lambda tag, s=t: (re.search(rf"<{tag}>\s*(?:<value>)?\s*([^<]*)", s) or [None, ""])[1].strip()
        sym, soc, qui = x("issuerTradingSymbol"), x("issuerName"), x("rptOwnerName")
        role = x("officerTitle") or ("Administrateur" if x("isDirector") in ("1", "true") else "Actionnaire 10 %" if x("isTenPercentOwner") in ("1", "true") else "Autre")
        for bloc in re.findall(r"<nonDerivativeTransaction>(.*?)</nonDerivativeTransaction>", t, re.S):
            code = x("transactionCode", bloc)
            if code not in ("P", "S"):
                continue
            try:
                n, p = float(x("transactionShares", bloc) or 0), float(x("transactionPricePerShare", bloc) or 0)
            except ValueError:
                continue
            if n * p <= 0:
                continue
            tx.append({"date": x("transactionDate", bloc)[:10] or date, "sym": sym.upper(), "soc": soc, "qui": qui.title(), "role": role,
                       "sens": "achat" if code == "P" else "vente", "montant": round(n * p * (1 if code == "P" else -1))})
    return {"jours": JOURS_SEC, "depots": len(depots), "transactions": tx}


def main():
    out = {"releve": maintenant(), "source": "USAspending.gov (contrats fédéraux) ; SEC EDGAR, formulaires 4 (dirigeants)"}
    out["contrats"] = contrats()
    email = cle("SEC_EMAIL")
    out["sec"] = sec(email) if email else None
    if not email:
        out["sec_note"] = "Ajoute SEC_EMAIL=ton.adresse dans ~/.fonds-gek/cles.env : la SEC exige une adresse de contact."
    ecrire("inities.json", out)
    print(f"contrats : {len(out['contrats']['liste'])} contrats, {out['contrats']['total']:,} $ ; SEC : "
          + (f"{len(out['sec']['transactions'])} transactions sur {out['sec']['depots']} dépôts" if out["sec"] else "en attente de SEC_EMAIL"))


if __name__ == "__main__":
    main()
