"""Outils communs aux collecteurs du Terminal GEK. Aucun chiffre n'est saisi à la main : tout vient d'une source publique."""
import json, time, urllib.request, urllib.parse, datetime as dt
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DATA = RACINE / "data"
UA = "Mozilla/5.0 (Macintosh; FondsGEK-terminal/1.0, usage personnel de recherche)"
CLES = Path.home() / ".fonds-gek" / "cles.env"


def lire(url, donnees=None, entetes=None, essais=3, delai=40, brut=False):
    h = {"User-Agent": UA, "Accept": "application/json, text/csv, text/html;q=0.9, */*;q=0.5"}
    h.update(entetes or {})
    corps = None
    if donnees is not None:
        corps = json.dumps(donnees).encode()
        h["Content-Type"] = "application/json"
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=corps, headers=h), timeout=delai) as r:
                b = r.read()
                return b.decode("utf-8", "replace") if brut else json.loads(b)
        except Exception:
            if i == essais - 1:
                raise
            time.sleep(2 * (i + 1))


def url(base, **params):
    return base + "?" + urllib.parse.urlencode(params, safe=",'")


def ecrire(nom, obj):
    DATA.mkdir(parents=True, exist_ok=True)
    p = DATA / nom
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    return p


def maintenant():
    return dt.datetime.now().strftime("%Y-%m-%d %H:%M")


def cle(nom):
    """Lit une clé dans ~/.fonds-gek/cles.env (NOM=valeur). Rien n'est jamais affiché."""
    if not CLES.exists():
        return None
    for l in CLES.read_text().splitlines():
        if l.strip().startswith(nom + "="):
            return l.split("=", 1)[1].strip() or None
    return None


def yahoo(sym, rng="5y", intervalle="1d"):
    r = lire(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range={rng}&interval={intervalle}")["chart"]["result"][0]
    ts, cl = r.get("timestamp") or [], (r["indicators"]["quote"][0].get("close") or [])
    return [(dt.datetime.utcfromtimestamp(t).strftime("%Y-%m-%d"), c) for t, c in zip(ts, cl) if c is not None], r["meta"]


def mediane(v):
    s = sorted(v)
    n = len(s)
    return None if not n else (s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2)
