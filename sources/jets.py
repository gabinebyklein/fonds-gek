"""Jets d'affaires : positions ADS-B en direct, API publique adsb.lol (ODbL), sans clé.
On interroge chaque code de type d'avion d'affaires (liste TYPES) ; « long-courrier » = Gulfstream G550+ , Global, Falcon 7X/8X/6X."""
import math, time
from outils import lire, ecrire, maintenant

TYPES = {  # code OACI de type → constructeur
    "GLF4": "Gulfstream", "GLF5": "Gulfstream", "GLF6": "Gulfstream", "GA5C": "Gulfstream", "GA6C": "Gulfstream", "GA7C": "Gulfstream", "GA8C": "Gulfstream", "G280": "Gulfstream",
    "GL5T": "Bombardier", "GL7T": "Bombardier", "GLEX": "Bombardier", "GL6T": "Bombardier", "CL30": "Bombardier", "CL35": "Bombardier", "CL60": "Bombardier", "LJ45": "Bombardier", "LJ75": "Bombardier",
    "FA7X": "Dassault", "FA8X": "Dassault", "FA6X": "Dassault", "F900": "Dassault", "F2TH": "Dassault", "FA50": "Dassault",
    "E35L": "Embraer", "E545": "Embraer", "E550": "Embraer", "E55P": "Embraer", "E50P": "Embraer",
    "C750": "Cessna Citation", "C700": "Cessna Citation", "C68A": "Cessna Citation", "C680": "Cessna Citation", "C56X": "Cessna Citation", "C560": "Cessna Citation", "C25C": "Cessna Citation",
    "PC24": "Autres", "HDJT": "Autres", "H25B": "Autres",
}
LONG = {"GLF5", "GLF6", "GA6C", "GA7C", "GA8C", "GL5T", "GL7T", "GLEX", "GL6T", "FA7X", "FA8X", "FA6X"}
# aérodromes d'affaires suivis : nom, code, lat, lon
AERODROMES = [("Teterboro", "KTEB", 40.850, -74.061), ("White Plains", "KHPN", 41.067, -73.708), ("Van Nuys", "KVNY", 34.210, -118.490),
              ("Palm Beach", "KPBI", 26.683, -80.096), ("Washington Dulles", "KIAD", 38.945, -77.456), ("Omaha", "KOMA", 41.303, -95.894),
              ("San José", "KSJC", 37.363, -121.929), ("Dallas Love", "KDAL", 32.847, -96.852), ("Paris Le Bourget", "LFPB", 48.969, 2.441),
              ("Farnborough", "EGLF", 51.276, -0.776), ("Londres Luton", "EGGW", 51.875, -0.368), ("Genève", "LSGG", 46.238, 6.109),
              ("Nice", "LFMN", 43.658, 7.216), ("Zurich", "LSZH", 47.464, 8.549), ("Dubaï World Central", "OMDW", 24.896, 55.161), ("Riyad", "OERK", 24.958, 46.699)]


def km(a, b, c, d):
    r = math.radians
    return 6371 * 2 * math.asin(math.sqrt(math.sin(r(c - a) / 2) ** 2 + math.cos(r(a)) * math.cos(r(c)) * math.sin(r(d - b) / 2) ** 2))


def main():
    avions = {}
    for t, fab in TYPES.items():
        try:
            rep = None
            for attente in (0, 15, 30, 60):  # 429 : adsb.lol limite le débit, on attend de plus en plus
                time.sleep(attente)
                try:
                    rep = lire(f"https://api.adsb.lol/v2/type/{t}", essais=1)
                    break
                except Exception:
                    pass
            if rep is None:
                raise RuntimeError("429 persistant")
            for a in rep.get("ac", []):
                if a.get("lat") is None or a.get("hex") in avions:
                    continue
                alt = a.get("alt_baro")
                sol = alt == "ground"
                avions[a["hex"]] = {"hex": a["hex"], "imm": (a.get("r") or "").strip(), "vol": (a.get("flight") or "").strip(), "type": t, "fab": fab,
                                    "lat": round(a["lat"], 3), "lon": round(a["lon"], 3), "alt": 0 if sol else (alt or 0), "vit": round(a.get("gs") or 0),
                                    "cap": round(a.get("track") or 0), "sol": sol, "long": t in LONG}
        except Exception as e:
            print("type absent :", t, e)
        time.sleep(1.2)  # adsb.lol limite le débit
    liste = list(avions.values())
    aero = []
    for nom, code, la, lo in AERODROMES:
        pres = [a for a in liste if km(la, lo, a["lat"], a["lon"]) <= 50 and (a["sol"] or a["alt"] < 10000)]
        aero.append({"nom": nom, "code": code, "lat": la, "lon": lo, "n": len(pres), "sol": sum(1 for a in pres if a["sol"])})
    aero.sort(key=lambda x: -x["n"])
    tous = None
    try:
        tous = len(lire("https://opensky-network.org/api/states/all").get("states") or [])
    except Exception as e:
        print("OpenSky (tous les avions) absent :", e)
    fabs = {}
    for a in liste:
        fabs[a["fab"]] = fabs.get(a["fab"], 0) + 1
    ecrire("jets.json", {"releve": maintenant(), "source": "adsb.lol (ADS-B, ODbL) ; total des avions en vol : OpenSky Network",
                         "n": len(liste), "en_vol": sum(1 for a in liste if not a["sol"]), "long_en_vol": sum(1 for a in liste if a["long"] and not a["sol"]),
                         "tous_en_vol": tous, "fabricants": sorted(fabs.items(), key=lambda x: -x[1]), "aerodromes": aero, "avions": liste,
                         "methode": "Aérodrome : jets à 50 km ou moins, au sol ou sous 10 000 pieds."})
    print(f"jets : {len(liste)} jets d'affaires ({sum(1 for a in liste if not a['sol'])} en vol), 1er aérodrome {aero[0]['nom']} ({aero[0]['n']}), tous avions {tous}")


if __name__ == "__main__":
    main()
