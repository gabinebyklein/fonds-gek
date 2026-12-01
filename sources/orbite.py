"""Depuis l'orbite : détections thermiques des dernières 24 h, NASA FIRMS (satellite VIIRS NOAA-20), fichier public sans clé.
Les régions sont des rectangles définis ici (liste REGIONS) ; la puissance rayonnée (FRP, MW) est celle mesurée par le satellite.
Lumières de nuit : images NASA Black Marble (GIBS) affichées ; leur mesure chiffrée demande un compte NASA Earthdata."""
import csv, io
from outils import lire, ecrire, maintenant

SOURCE = "https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv"
# nom, (lat min, lon min, lat max, lon max), ce qu'on y surveille
REGIONS = [
    ("Golfe persique", (23.0, 47.0, 31.0, 57.5), "torchères de gaz, pétrole du Golfe"),
    ("Irak", (29.0, 38.8, 37.4, 48.6), "champs pétroliers, torchères"),
    ("Delta du Niger", (4.0, 5.0, 6.6, 8.5), "torchères, pétrole nigérian"),
    ("Libye", (25.0, 9.5, 33.2, 25.0), "terminaux et champs pétroliers"),
    ("Russie européenne", (44.0, 30.0, 62.0, 60.0), "raffineries, frappes, feux"),
    ("Ukraine", (44.3, 22.0, 52.4, 40.3), "front, frappes sur l'énergie"),
    ("Sibérie occidentale", (55.0, 60.0, 67.0, 85.0), "torchères de pétrole et gaz"),
    ("Bassin permien", (30.5, -104.5, 33.5, -100.5), "torchères, pétrole de schiste"),
    ("Sables bitumineux de l'Alberta", (55.5, -113.5, 58.5, -110.0), "pétrole canadien"),
    ("Californie", (32.5, -124.5, 42.0, -114.0), "feux de forêt"),
    ("Venezuela", (0.6, -73.4, 12.2, -59.8), "pétrole, feux agricoles"),
    ("Bassin amazonien", (-15.0, -75.0, 2.0, -44.0), "déforestation, soja, bétail"),
    ("Indonésie et Malaisie", (-11.0, 95.0, 7.5, 141.0), "huile de palme, tourbières"),
    ("Australie", (-44.0, 112.0, -10.0, 154.0), "feux de brousse, mines"),
    ("Afrique centrale", (-13.0, 12.0, 8.0, 32.0), "feux agricoles"),
]


def main():
    texte = lire(SOURCE, brut=True, delai=120)
    lignes = list(csv.DictReader(io.StringIO(texte)))
    points, regions = [], []
    for l in lignes:
        try:
            la, lo, frp = float(l["latitude"]), float(l["longitude"]), float(l["frp"] or 0)
        except ValueError:
            continue
        points.append([round(la, 3), round(lo, 3), round(frp, 1), 1 if l["daynight"] == "N" else 0])
    for nom, (a, b, c, d), quoi in REGIONS:
        dans = [p for p in points if a <= p[0] <= c and b <= p[1] <= d]
        dans.sort(key=lambda p: -p[2])
        regions.append({"nom": nom, "quoi": quoi, "boite": [a, b, c, d], "n": len(dans), "frp": round(sum(p[2] for p in dans)),
                        "nuit": sum(1 for p in dans if p[3]), "top": dans[:8]})
    regions.sort(key=lambda r: -r["frp"])
    dates = sorted({l["acq_date"] for l in lignes})
    out = {"releve": maintenant(), "source": "NASA FIRMS, VIIRS NOAA-20, dernières 24 h (fichier public)",
           "periode": f"{dates[0]} → {dates[-1]}" if dates else "", "n": len(points), "frp": round(sum(p[2] for p in points)),
           "regions": regions, "points": sorted(points, key=lambda p: -p[2])[:25000],  # carte : les 25 000 plus puissantes
           "nuit_mesure": None, "nuit_note": "Lumières de nuit : images NASA Black Marble ; mesure chiffrée possible avec un compte NASA Earthdata (gratuit)."}
    ecrire("orbite.json", out)
    print(f"orbite : {len(points)} détections, {out['frp']:,} MW, période {out['periode']}, 1re région {regions[0]['nom']} ({regions[0]['n']})")


if __name__ == "__main__":
    main()
