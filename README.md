# Fonds GEK

**Un mini hedge fund simulé, côté recherche : un terminal de données alternatives façon Bloomberg (navires, satellites, jets d'affaires, paris, positions des fonds, lectures Wikipédia, électricité), relié à un protocole qui teste chaque idée de trading contre le hasard avant d'y croire. Aucun argent géré.**

Page du projet : https://fonds-gek.vercel.app/terminal/

Chaque chiffre affiché vient d'une source publique, citée en bas de son écran. Rien n'est saisi à la main : `python3 collecte.py` récupère tout, et un écran sans données le dit au lieu d'inventer.

![Accueil](captures/01-accueil.jpg)

## Les écrans

| Code | Écran | Ce qu'on y voit | Source |
|---|---|---|---|
| ACC | Accueil | Six « agents » satellites dont les faisceaux tombent sur les vraies coordonnées observées | tous les fichiers |
| NAV | Navires | Passages quotidiens dans 28 détroits ; Ormuz −87 %, Kertch −98 % sur 7 jours contre 1 an | IMF PortWatch |
| ORB | Depuis l'orbite | 75 000 détections thermiques en 24 h : torchères, raffineries, feux | NASA FIRMS (VIIRS), images NASA GIBS |
| JET | Jets d'affaires | Gulfstream, Bombardier, Dassault… en direct, par aérodrome d'affaires | adsb.lol (ADS-B), OpenSky |
| ATT | Attention | Lectures Wikipédia de 78 sujets financiers, en « fois la normale » | Wikimedia Pageviews |
| PRE | Prédictions | 10 000 marchés de paris (Fed, élections, économie), mosaïque et mouvements du jour | Kalshi |
| POS | Positionnement | Net des spéculateurs sur 28 contrats futures, centile sur 3 ans, flux de la semaine | CFTC (Commitments of Traders) |
| INS | Dirigeants et contrats | Sommes engagées par l'État fédéral américain ; formulaires 4 de la SEC (si adresse configurée) | USAspending, SEC EDGAR |
| ELE | Électricité et passagers | Demande des réseaux américains et passagers aériens, contre l'an passé | EIA-930, TSA |
| MAT | Ce matin | Note de clôture écrite par Claude, chaque nombre vérifié ; contexte du Nasdaq ; calendrier | tous les fichiers, Forex Factory |
| SIG | Signaux testés | Les hypothèses tirées des données, passées au protocole | historiques CFTC, Yahoo, Wikimedia, PortWatch |
| CX | Connexions | Une entreprise ou un actif : toutes ses données croisées (ex. `CX NVIDIA`) | tous les fichiers |

| | |
|---|---|
| ![Navires](captures/02-navires-ormuz.jpg) | ![Orbite](captures/03-orbite-golfe.jpg) |
| ![Positionnement](captures/04-positionnement.jpg) | ![Ce matin](captures/06-ce-matin.jpg) |

Barre de commande façon Bloomberg : `NAV`, `POS`, `NQ`, `ORMUZ`, `KTEB`, `CX NVIDIA`… puis Entrée (`/` pour y aller).

## Le principe : une donnée n'est pas un signal

Une donnée originale ne fait gagner de l'argent que si une règle écrite à l'avance survit à un test honnête. Chaque hypothèse passe six portes :

| Porte | Ce qu'on vérifie |
|---|---|
| 1. Écrite avant | La règle et son mécanisme sont écrits et horodatés **avant** tout test (`signaux/hypotheses.json`). Une variante = une nouvelle hypothèse, comptée. |
| 2. Recherche | Gagne en moyenne, frais compris, avant juillet 2023, avec au moins 10 trades. |
| 3. Validation | Gagne aussi de juillet 2023 à juin 2025, période jamais vue, au moins 10 trades. |
| 4. Six derniers mois | Gagne encore récemment, au moins 10 trades. |
| 5. Contre le hasard | Les mêmes décisions mélangées dans le temps 2 000 fois font aussi bien dans moins de 5 % des cas. |
| 6. Registre | Chaque essai reste au registre (`signaux/registre.jsonl`) : plus on essaie, plus le hasard finit par faire gagner une idée. |

## Résultats au 1er décembre 2026

A1 à A4 viennent des données du terminal. A5 et A6 sont des effets publiés dans la recherche, ajoutés pour vérifier que le protocole sait reconnaître un effet réel ; comme cinquième et sixième essais, leur seuil est plus dur (5 % divisé par leur rang).

| Hypothèse | Recherche | Validation | 6 derniers mois | p hasard | Verdict |
|---|---|---|---|---|---|
| A1 · La foule du Nasdaq se retourne (spéculateurs aux extrêmes de 3 ans → contre-pied sur le NQ, 20 jours) | 87 trades, +0,96 % | 5 trades, −3,77 % | 3 trades, +1,01 % | 0,0045 | Rejetée : 5 trades en validation |
| A2 · Extrêmes de positionnement, 28 contrats | 1 979 trades, +0,01 % | 213 trades, −0,17 % | 49 trades, −0,80 % | 0,27 | Rejetée : perd en validation |
| A3 · L'attention excessive se paie (pic Wikipédia ≥ 3× → action contre QQQ, 5 jours) | 294 trades, −0,30 % | 80 trades, −0,14 % | 22 trades, +3,29 % | 0,47 | Rejetée : perd en recherche |
| A4 · Ormuz se ferme, le pétrole monte (passages < 60 % → WTI, 20 jours) | 0 trade | 0 trade | 5 trades, +4,79 % | 0,78 | Rejetée : pas d'historique |
| A5 · Momentum de 12 mois sur 28 futures (Moskowitz, Ooi et Pedersen, 2012) | 2 979 trades, +0,08 % | 310 trades, +0,42 % | 67 trades, −0,26 % | 0,54 (seuil 1 %) | Rejetée : perd récemment, timing pas meilleur que le hasard |
| A6 · Tournant du mois sur le S&P 500 (Lakonishok et Smidt, 1988) | 274 trades, +0,23 % | 24 trades, −0,24 % | 5 trades, +1,40 % | 0,051 (seuil 0,83 %) | Rejetée : disparaît hors échantillon |

![Signaux](captures/05-signaux.jpg)

- **A1 est la leçon la plus utile.** Sur 2002-2023, le hasard ne fait aussi bien que dans 0,45 % des tirages : très tentant. Mais sur la période suivante, jamais vue, la règle ne trouve que 5 occasions et les perd. Sans la porte de validation, on l'aurait crue.
- **A3 et A4 « gagnent » sur les six derniers mois** (+3,29 %, +4,79 %) : exactement le genre de résultat récent qui pousse à acheter une stratégie. Sur l'historique complet, rien.
- **A6 réplique un effet publié, puis le voit disparaître** : +0,23 % par tournant de mois et 60 % de gagnants sur 2000-2023, puis −0,24 % sur 2023-2025. C'est ce que décrit la recherche sur les anomalies publiées, qui s'affaiblissent une fois connues (McLean et Pontiff, 2016).
- **A5 gagne en moyenne mais son signal n'apporte rien** : les mêmes positions acheteuses et vendeuses tirées au hasard font aussi bien dans 54 % des cas. Le gain vient de l'exposition aux marchés, pas du timing.
- **30 essais au registre** (24 du fonds de recherche + 6 ici) : environ **1,5 faux positif attendu** par pur hasard au seuil de 5 %. Un « gagnant » isolé ne prouverait donc rien.

## Ce que la construction a appris (les pièges des données gratuites)

- **Biais de futur caché** : les cours hebdomadaires de Yahoo donnent la clôture du vendredi, après le rapport CFTC du mardi. Pour le Nasdaq au 17 novembre : 25 126 au lieu de 27 075. Corrigé avec la clôture quotidienne du jour même.
- **Réponses tronquées** : l'API de l'EIA coupe à 10 000 valeurs ; avec 12 réseaux d'un coup, les séries s'arrêtaient en février 2025. Une requête par réseau.
- **Mauvais montant** : USAspending renvoie par défaut le cumul de toute la vie d'un contrat (44 Md$ pour un laboratoire nucléaire sur des décennies). On lit les transactions du mois.
- **Service instable** : PortWatch (FMI) répond une fois sur deux « Invalid URL » à une requête valide. Relances et cache des lignes brutes.
- **Accès bloqué** : Polymarket est inaccessible depuis la France ; seul Kalshi est utilisé. Le sport, qui fait l'essentiel des volumes, est écarté.

## Ce qui tourne tout seul

- **Un agent chercheur, une hypothèse par semaine au plus** (`sources/chercheur.py`). Claude choisit un des quatre modèles de règles du moteur (positionnement, attention, détroit, électricité) et ses paramètres ; le code vérifie les bornes, horodate l'hypothèse, puis la teste. Son seuil se durcit à chaque essai : 5 % divisé par son rang (1 % pour la cinquième, 0,83 % pour la sixième…).
- **Une archive quotidienne** (`sources/archive.py`) des séries sans historique gratuit : paris Kalshi, jets d'affaires, détections thermiques par région. Dans quelques mois, elles permettront des tests impossibles aujourd'hui.
- **Un fil d'annonces sur le site** (`sources/annonces.py`, cloche « Annonces » en haut de chaque écran) : note de clôture, verdicts, hypothèses de l'agent, et alertes quand une donnée franchit un seuil (au plus 8 par jour, jamais deux fois la même en 7 jours).
- **« Ce matin » lisible sur téléphone.**

## La note du matin et son garde-fou

`sources/matin.py` rassemble les chiffres du jour et demande à Claude une note de clôture de 150 mots. Chaque nombre de la note est ensuite cherché dans les données fournies : s'il en manque un seul, la note est refusée.

## Lancer

```bash
python3 collecte.py          # tout rafraîchir (quelques minutes ; historiques en cache ensuite)
python3 collecte.py navires  # une seule section
python3 serveur.py           # http://127.0.0.1:4410
```

Python 3.10+, bibliothèque standard uniquement. Cartes : MapLibre GL et images NASA GIBS (sans clé). Clés facultatives dans `~/.fonds-gek/cles.env` : `SEC_EMAIL` (la SEC exige une adresse de contact). La salle des agents (`AGT`) rejoue les nuits d'un fonds de recherche privé : sans ses fichiers, elle reste vide.

```
collecte.py          lanceur : chaque section est indépendante, une panne n'arrête pas les autres
sources/             un collecteur par écran (+ signaux.py, connexions.py, matin.py)
signaux/             hypothèses horodatées et registre des essais
data/                ce que lisent les écrans (régénéré par collecte.py)
*.html, *.js         un écran par page ; commun.js (barre, commande, connexions), carte.js (MapLibre)
```

## Sources et licences des données

IMF PortWatch (UN Global Platform) · NASA FIRMS et GIBS · adsb.lol (ODbL) et OpenSky Network · Wikimedia Pageviews · Kalshi · CFTC · USAspending.gov · SEC EDGAR · EIA · TSA · Yahoo Finance (cours différés) · Forex Factory · Natural Earth (domaine public). Les données restent la propriété de leurs sources ; le code est sous licence MIT.

## Crédits et limites

- Le bot de trading et les règles des prop firms sont dans un projet séparé : [Prop Desk](https://github.com/gabinebyklein/prop-desk).
- Direction artistique inspirée d'[Andra Markets](https://andramarkets.com/hedge-fund-data/) (aucun lien avec ce projet) ; animations de la salle des agents inspirées d'une vidéo de @sburttt.
- Données gratuites, parfois différées ou incomplètes : c'est un outil de recherche et d'apprentissage, pas un conseil en investissement.
- Aucune hypothèse n'a passé le protocole : le terminal n'émet donc aucun signal d'achat ou de vente.
