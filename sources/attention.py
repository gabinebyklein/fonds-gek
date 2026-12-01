"""Attention : lectures quotidiennes d'articles Wikipédia (anglais), API Wikimedia Pageviews, sans clé.
« Fois la normale » = lectures du jour / médiane des 28 jours précédents."""
import datetime as dt, urllib.parse, json, time
from outils import lire, ecrire, maintenant, mediane, DATA

GROUPES = {
    "Tech": ["Nvidia", "Apple_Inc.", "Microsoft", "Alphabet_Inc.", "Amazon_(company)", "Meta_Platforms", "Tesla,_Inc.", "Netflix", "Oracle_Corporation", "Palantir_Technologies", "Salesforce", "Snowflake_Inc."],
    "Semi-conducteurs": ["Advanced_Micro_Devices", "Intel", "Broadcom", "TSMC", "ASML_Holding", "Micron_Technology", "Marvell_Technology", "Qualcomm", "Arm_Holdings"],
    "Non cotées": ["OpenAI", "Anthropic", "XAI_(company)", "SpaceX", "Starlink", "Databricks", "Mistral_AI", "Neuralink"],
    "Finance": ["JPMorgan_Chase", "Goldman_Sachs", "BlackRock", "Berkshire_Hathaway", "Visa_Inc.", "PayPal", "Nasdaq-100", "S&P_500"],
    "Énergie": ["Saudi_Aramco", "ExxonMobil", "Brent_Crude", "Strategic_Petroleum_Reserve_(United_States)", "OPEC", "GE_Vernova", "Uranium"],
    "Macro": ["Federal_Reserve", "Federal_Open_Market_Committee", "Inflation", "Recession", "Tariff", "Bank_of_Japan", "European_Central_Bank", "Gross_domestic_product", "Stock_market_crash"],
    "Géopolitique": ["Strait_of_Hormuz", "Iran", "Taiwan", "Russia", "Ukraine", "Israel", "Venezuela", "Red_Sea_crisis"],
    "Crypto": ["Bitcoin", "Ethereum", "Stablecoin", "Tether_(cryptocurrency)"],
    "Matières": ["Gold", "Silver", "Copper", "Gold_as_an_investment"],
    "Santé": ["Novo_Nordisk", "Eli_Lilly_and_Company", "Semaglutide", "Tirzepatide"],
    "Consommation": ["Walmart", "Costco", "Nike,_Inc.", "LVMH", "Coca-Cola"],
}
JOURS = 400


def main():
    fin = dt.date.today() - dt.timedelta(days=1)
    debut = fin - dt.timedelta(days=JOURS - 1)
    dates = [(debut + dt.timedelta(days=i)).isoformat() for i in range(JOURS)]
    articles, absents = [], []
    try:  # articles déjà récupérés pour la même période : pas de nouvelle requête (Wikimedia limite le débit)
        prec = json.loads((DATA / "attention.json").read_text())
        deja = {a["t"]: a for a in prec["articles"]} if prec.get("fin") == dates[-1] else {}
    except Exception:
        deja = {}
    for g, titres in GROUPES.items():
        for t in titres:
            if t in deja:
                articles.append(deja[t]); continue
            u = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/"
                 f"{urllib.parse.quote(t, safe='')}/daily/{debut:%Y%m%d}00/{fin:%Y%m%d}00")
            items = None
            for essai in range(4):
                try:
                    items = lire(u, essais=1)["items"]; break
                except Exception:
                    time.sleep(15 * (essai + 1))
            time.sleep(1.2)
            if items is None:
                absents.append(t); continue
            par = {f"{i['timestamp'][:4]}-{i['timestamp'][4:6]}-{i['timestamp'][6:8]}": i["views"] for i in items}
            v = [par.get(d, 0) for d in dates]
            if sum(v) < 50 * JOURS * .5:  # quasi vide : probablement une redirection, pas le vrai article
                absents.append(t); continue
            ratio = []
            for i in range(JOURS):
                n = mediane([x for x in v[max(0, i - 28):i] if x > 0]) if i >= 7 else None
                ratio.append(round(v[i] / n, 2) if n else None)
            articles.append({"t": t, "nom": t.replace("_", " ").replace(" (company)", "").replace(" (cryptocurrency)", "").replace(" (United States)", " (US)"),
                             "g": g, "v": v, "r": ratio})
    ecrire("attention.json", {"releve": maintenant(), "source": "Wikimedia Pageviews (Wikipédia en anglais, lecteurs humains)",
                              "methode": "Fois la normale = lectures du jour / médiane des 28 jours précédents.",
                              "debut": dates[0], "fin": dates[-1], "articles": articles, "absents": absents})
    print(f"attention : {len(articles)} articles, {dates[0]} → {dates[-1]}, absents : {absents}")


if __name__ == "__main__":
    main()
