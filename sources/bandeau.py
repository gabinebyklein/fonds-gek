"""Bandeau de cours (Yahoo Finance, cours différés)."""
from outils import yahoo, ecrire, maintenant

BANDEAU = [("NQ", "NQ=F"), ("ES", "ES=F"), ("YM", "YM=F"), ("RTY", "RTY=F"), ("VIX", "^VIX"),
           ("US10Y", "^TNX"), ("DXY", "DX-Y.NYB"), ("EURUSD", "EURUSD=X"), ("OR", "GC=F"),
           ("WTI", "CL=F"), ("BTC", "BTC-USD"), ("CAC 40", "^FCHI"), ("STOXX 50", "^STOXX50E")]


def main():
    out = []
    for lib, sym in BANDEAU:
        try:
            _, m = yahoo(sym, "5d", "1d")
            d, v = m.get("regularMarketPrice"), m.get("chartPreviousClose")
            out.append({"lib": lib, "sym": sym, "dernier": d, "var": round((d / v - 1) * 100, 2) if d and v else None})
        except Exception as e:
            print("bandeau absent :", lib, e)
    ecrire("bandeau.json", {"releve": maintenant(), "source": "Yahoo Finance, cours différés", "cours": out})
    print(f"bandeau : {len(out)} cours")


if __name__ == "__main__":
    main()
