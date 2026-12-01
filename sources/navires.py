"""Navires : passages quotidiens dans 28 détroits, IMF PortWatch (UN Global Platform), sans clé.
Positions des navires en direct : aisstream.io (clé gratuite AISSTREAM dans ~/.fonds-gek/cles.env), pas encore branchées."""
import datetime as dt, json
from outils import lire, url, ecrire, maintenant, cle, DATA

B = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/ArcGIS/rest/services"
NOMS_FR = {"Suez Canal": "Canal de Suez", "Panama Canal": "Canal de Panama", "Bosporus Strait": "Bosphore", "Bab el-Mandeb Strait": "Bab el-Mandeb",
           "Malacca Strait": "Malacca", "Strait of Hormuz": "Ormuz", "Cape of Good Hope": "Cap de Bonne-Espérance", "Gibraltar Strait": "Gibraltar",
           "Dover Strait": "Pas de Calais", "Oresund Strait": "Øresund", "Taiwan Strait": "Taïwan", "Korea Strait": "Corée", "Tsugaru Strait": "Tsugaru",
           "Luzon Strait": "Luçon", "Lombok Strait": "Lombok", "Ombai Strait": "Ombai", "Bohai Strait": "Bohai", "Torres Strait": "Torrès",
           "Sunda Strait": "Sonde", "Makassar Strait": "Makassar", "Magellan Strait": "Magellan", "Yucatan Channel": "Yucatán",
           "Windward Passage": "Passage du Vent", "Mona Passage": "Mona", "Balabac Strait": "Balabac", "Bering Strait": "Béring",
           "Mindoro Strait": "Mindoro", "Kerch Strait": "Kertch"}
TYPES = [("n_tanker", "Pétroliers"), ("n_container", "Porte-conteneurs"), ("n_dry_bulk", "Vraquiers"), ("n_general_cargo", "Cargos"), ("n_roro", "Rouliers")]


def requete(base, essais=30, **params):
    """ArcGIS de PortWatch répond une fois sur deux « Invalid URL » à une requête valide : POST et relances."""
    import time, json, urllib.request, urllib.parse
    from outils import UA
    corps = urllib.parse.urlencode(params).encode()
    for i in range(essais):
        try:
            req = urllib.request.Request(base, data=corps, headers={"User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded"})
            with urllib.request.urlopen(req, timeout=60) as rep:
                r = json.load(rep)
            if "error" not in r:
                return r
        except Exception as e:
            r = {"error": str(e)}
        time.sleep(1 + i * .3)
    raise RuntimeError(f"PortWatch : {r['error']}")


def main():
    lieux = requete(f"{B}/PortWatch_chokepoints_database/FeatureServer/0/query", where="1=1", outFields="portid,portname,lat,lon", f="json")["features"]
    depuis = (dt.date.today() - dt.timedelta(days=420)).strftime("%Y-%m-%d")
    cache = DATA / "cache" / "portwatch.json"
    try:
        lignes = json.loads(cache.read_text())
    except Exception:
        lignes = []
    off, dernier = 0, max((l["ObjectId"] for l in lignes), default=0)
    while True:  # seules les lignes nouvelles (ObjectId plus grand) sont demandées
        r = requete(f"{B}/Daily_Chokepoints_Data/FeatureServer/0/query", where=f"year >= {int(depuis[:4])} AND ObjectId > {dernier}",
                    outFields="ObjectId,date,portid,n_total,n_tanker,n_container,n_dry_bulk,n_general_cargo,n_roro,capacity",
                    orderByFields="ObjectId", resultOffset=off, resultRecordCount=1000, f="json")
        f = r.get("features", [])
        lignes += [x["attributes"] for x in f]
        if not r.get("exceededTransferLimit") and len(f) < 1000:
            break
        off += len(f)
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(lignes))
    par = {}
    for l in lignes:
        d = l["date"][:10] if isinstance(l["date"], str) else dt.datetime.utcfromtimestamp(l["date"] / 1000).strftime("%Y-%m-%d")
        if d < depuis:
            continue
        par.setdefault(l["portid"], {})[d] = l
    detroits = []
    for lieu in lieux:
        a = lieu["attributes"]
        s = par.get(a["portid"], {})
        if not s:
            continue
        jours = sorted(s)
        tot = [s[d]["n_total"] or 0 for d in jours]
        der7, an = tot[-7:], tot[-365:]
        m7, m365 = sum(der7) / len(der7), sum(an) / len(an)
        types7 = {nom: sum((s[d][k] or 0) for d in jours[-7:]) for k, nom in TYPES}
        detroits.append({"id": a["portid"], "nom": NOMS_FR.get(a["portname"], a["portname"]), "nom_en": a["portname"], "lat": a["lat"], "lon": a["lon"],
                         "jour": tot[-1], "date": jours[-1], "m7": round(m7, 1), "m365": round(m365, 1),
                         "ecart": round((m7 / m365 - 1) * 100) if m365 else None,
                         "serie": tot[-90:], "serie_an": tot[-365:], "debut_an": jours[-365] if len(jours) >= 365 else jours[0],
                         "types7": types7, "tonnage7": round(sum((s[d]["capacity"] or 0) for d in jours[-7:]))})
    detroits.sort(key=lambda d: d["ecart"] if d["ecart"] is not None else 0)
    out = {"releve": maintenant(), "source": "IMF PortWatch (UN Global Platform), passages quotidiens par détroit",
           "jusqu_au": max(d["date"] for d in detroits), "detroits": detroits,
           "ais": "clé aisstream.io présente, collecte à brancher" if cle("AISSTREAM") else None}
    ecrire("navires.json", out)
    print(f"navires : {len(detroits)} détroits jusqu'au {out['jusqu_au']}, plus forte baisse {detroits[0]['nom']} {detroits[0]['ecart']} %")


if __name__ == "__main__":
    main()
