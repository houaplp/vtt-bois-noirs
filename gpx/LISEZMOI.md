# Site des parcours — Espace VTT-FFC du Massif des Bois Noirs

Site statique (HTML/CSS/JS, sans base de données) : carte de tous les parcours à partir de fichiers GPX,
puis fiche détaillée par parcours (mini-carte OpenStreetMap, profil altimétrique interactif, distance,
dénivelés, altitudes, durée estimée, téléchargement du GPX).

## Contenu

```
index.html       la page principale : accueil, carte des parcours, fiches des circuits
manifestations.html, ecole.html   les pages « Manifestations » et « École VTT des Bois Noirs »
rubriques.js     le script de ces deux pages (sans carte)
style.css        la mise en forme
app.js           la logique (lecture GPX, calculs, carte, profil)
parcours.json    la liste des parcours
accueil.json     les textes de la page d'accueil (accroche, présentation, actualités, infos, partenaires, contact)
ecole.json       la rubrique « École VTT des Bois Noirs » (agenda, compétitions, réseaux sociaux, contact)
manifestations.json  la rubrique « Manifestations » (un onglet par manifestation)
gpx/             les fichiers GPX
media/           vidéo du bandeau (bandeau.mp4, bandeau-mobile.mp4), son image fixe (bandeau.jpg), photos
```

Les points d'intérêt (« waypoints ») contenus dans un GPX — parking, col, ravitaillement… — s'affichent
automatiquement sur la mini-carte de la fiche.

## Ajouter un parcours

1. Copier le fichier GPX dans `gpx/` (ex. `gpx/montoncel.gpx`). Éviter espaces et accents dans le nom.
2. Vérifier que le circuit a son bloc dans `parcours.json` (les 78 circuits du tableau 2026 y sont déjà) :

```json
{
  "id": "1-le-col-de-st-thomas",
  "numero": 1,
  "nom": "Le Col de St Thomas",
  "type": "Randonnée",
  "couleur": "rouge",
  "couleurVAE": "bleu",
  "gpx": "gpx/1_Chausseterre.gpx",
  "depart": "Chausseterre",
  "secteur": "Loire Roannais Agglomération",
  "distance": 19.5,
  "denivele": 640,
  "remarque": "",
  "description": ""
}
```

- `gpx` : **numéro du circuit, `_`, commune(s) de départ avec les espaces remplacés par `_`, sans accent
  ni apostrophe** (ex. `86_Chausseterre.gpx`, `20_St_Marcel_d_Urfe.gpx`), dans le dossier `gpx/`.
  Seulement des lettres sans accent, des chiffres et `_` : cela évite les fichiers « introuvables »
  à cause des accents (notamment depuis un Mac).
  Le nom du fichier doit correspondre exactement (majuscules, accents, apostrophes compris).
  La liste des 78 noms attendus est dans `noms_gpx.txt`.
- Tant que le GPX d'un circuit n'est pas déposé, le circuit apparaît quand même dans la liste de la carte,
  grisé, avec la mention « tracé à venir » et la distance et le dénivelé du tableau (`distance` en km,
  `denivele` en m). Dès que le fichier est en ligne, le tracé, la fiche et le profil apparaissent, et
  distance et dénivelé sont alors calculés depuis le GPX.
- `type` : « Randonnée » ou « Enduro » (affiché dans la fiche pour l'enduro, et utilisable dans la recherche).
- `remarque` : avertissement affiché en encadré dans la fiche (ex. « vérifier que le télésiège fonctionne »).
- `secteur` : collectivité, pour information.
- `id` : unique, sans espace ni accent ; il sert d'adresse de la fiche (`monsite.fr/#1-le-col-de-st-thomas`).
- `couleur` : la difficulté du parcours, qui donne sa couleur sur la carte et dans les filtres :
  `vert` (très facile), `bleu` (facile), `rouge` (difficile) ou `noir` (très difficile).
- `couleurVAE` : la difficulté du même parcours pour un VTT à assistance électrique, mêmes valeurs.
  Elle s'affiche en pastille « VAE », **sans changer la couleur du tracé**. Laisser `""` si le circuit
  n'a pas de niveau VAE.
- `duree` (facultatif) : texte libre, ex. `"3 h à 4 h"`. Sans ce champ, la durée est estimée
  automatiquement (13 km/h + 1 h pour 650 m de D+).
- Des flèches indiquent le sens de parcours : c'est le sens d'enregistrement du GPX.

Accents dans les noms de fichiers : si un fichier déposé depuis un Mac n'est pas trouvé, le site essaie
automatiquement l'autre façon d'écrire les accents. Si un tracé reste « à venir » alors que le fichier
est en ligne, comparer son nom exact avec `noms_gpx.txt`.

Attention à la syntaxe JSON : virgule entre deux blocs, pas de virgule après le dernier.

## Tester sur son ordinateur

Ouvrir `index.html` par double-clic ne marche pas (le navigateur bloque la lecture des fichiers).
Lancer un petit serveur dans le dossier :

```
python -m http.server 8000
```

puis ouvrir http://localhost:8000. (Ou l'extension « Live Server » de VS Code.)

Astuce : on peut glisser-déposer un fichier .gpx sur la carte pour le prévisualiser sans l'ajouter au site.

## Mettre en ligne

Copier tout le dossier tel quel chez n'importe quel hébergeur de site statique :
hébergement mutualisé (OVH, o2switch… par FTP), GitHub Pages, Netlify, etc.
Aucun serveur PHP ni base de données nécessaire.

## Lieux de départ et liaisons (tableau de l'accueil)

L'accueil présente les circuits **par lieu de départ**, comme le panneau de l'espace VTT, et la liste
de la carte est groupée de la même façon. Tout est décrit dans `parcours.json` → `stations` :

```json
{
  "nom": "Lavoine",
  "dept": "03",
  "depart": "au foyer de ski",
  "position": [45.962004, 3.694179],
  "circuits": [22, 34, 35, 36, 53, 55, 71],
  "liaisons": [
    { "nom": "Liaison vers Espace VTT Vichy Montagne Bourbonnaise", "versAutreEspace": true }
  ]
}
```

- `circuits` : les numéros des circuits qui partent de là, dans l'ordre d'affichage. Un même circuit
  peut figurer sous plusieurs départs. L'ordre des départs dans la liste est l'ordre d'affichage.
- `position` : latitude et longitude du lieu de départ. Sur la carte, chaque circuit a un rond numéroté
  à **tous** les départs où il figure. Sans `position`, le rond est placé au premier point du GPX.
- `horsCarte` (facultatif) : numéros listés dans le tableau de ce départ mais sans rond sur la carte à cet endroit.
- `liaisons` : `nom`, `distance` (km), éventuellement `denivele` et `descente` (m), et `gpx` si la liaison
  a un tracé. `"versAutreEspace": true` affiche la barre bleue (liaison vers un autre espace VTT) au lieu
  de la barre jaune.
- `"enduro": true` : bandeau violet ; `note` : avertissement affiché en bas du bloc.
- Les GPX de liaison s'appellent `Liaison_15_vers_5.gpx`, `Liaison_3_vers_20.gpx`… (dossier `gpx/`).
  Sur la carte, les liaisons apparaissent en pointillés jaunes en même temps que les tracés.
- Pour les circuits enduro, `descente` (dans le bloc du circuit) donne le dénivelé négatif affiché.

Distance et dénivelé affichés sont ceux du tableau officiel (`distance`, `denivele`) ; le profil et les
tracés viennent des GPX.

## Affichage de la carte selon le zoom

- Vue d'ensemble : un rond par point de départ, avec le nombre de circuits qui en partent
  (les départs à moins de 500 m les uns des autres sont regroupés). Un clic zoome sur ce départ.
- À partir du zoom `pastilles` : un rond par circuit, à sa couleur, avec son numéro ; quand plusieurs
  circuits partent du même endroit, leurs ronds sont disposés en couronne. Un clic ouvre la fiche.
- À partir du zoom `traces` : les tracés.
- À partir du zoom `fleches` : les flèches de sens.

Seuils réglables dans `parcours.json` → `site.zooms` (réglage actuel `{ "pastilles": 9.5, "traces": 13, "fleches": 14 }` ; les demi-niveaux sont acceptés).
La carte s'ouvre cadrée sur tous les points de départ, au moins au zoom `pastilles`.
Pour repère : zoom 10 ≈ tout le massif, 13 ≈ une commune, 15 ≈ quelques rues.
Au survol d'un circuit dans la liste, son tracé s'affiche même quand les tracés sont masqués.
Seuls les circuits dont le GPX est en ligne apparaissent sur la carte (les points de départ sont ceux de `stations` → `position`, à défaut le début du GPX).

## Bon à savoir

- Fonds de carte : le visiteur choisit entre « Plan OpenStreetMap », « Plan IGN », « Topographique »
  (OpenTopoMap, avec courbes de niveau) et « Photos aériennes » (IGN), tous gratuits et sans clé, grâce au sélecteur en haut à droite de chaque carte ;
  son choix est retenu pour sa visite suivante. Le plan OpenStreetMap utilise les serveurs publics d'OpenStreetMap, dont la politique d'usage convient à un site
  à fréquentation modeste. Si le trafic devient important, passer à un fournisseur de tuiles
  (ligne `const OSM = ...` dans `app.js`), par exemple un fond topo type OpenTopoMap.
- Librairie de carte : Leaflet 1.9.4, chargée depuis cdnjs.

## Page d'accueil

Le site a trois vues : l'accueil (`monsite.fr/`), la carte (`monsite.fr/#carte`) et les fiches
(`monsite.fr/#<id du parcours>`). Les identifiants `accueil`, `carte`, `les-parcours`, `presentation`,
`actualites`, `infos`, `partenaires` et `contact` sont réservés : ne pas les utiliser comme `id` de parcours.

Tout le texte de l'accueil se modifie dans `accueil.json` :

- `bandeau` : titre et phrase d'accroche sur la vidéo. Les chiffres (nombre de parcours, km, dénivelé
  cumulé) sont calculés automatiquement.
- `presentation` : titre, paragraphes et photo de la section sur fond vert.
- `actualites` : ajouter un bloc `{ "date": "2027-03-15", "titre": "...", "texte": "...", "lien": "..." }`
  (le lien est facultatif). Les plus récentes en premier.
- `infos` : les encarts « Infos pratiques ».
- `partenaires` : liste de `{ "nom": "...", "url": "..." }`. Tant qu'elle est vide, la section n'apparaît pas.
- `contact` : adresse, téléphone, e-mail, page Facebook. Un champ vide n'est pas affiché.

Une section sans contenu est masquée automatiquement.

### Changer la vidéo du bandeau

Deux versions sans son : 1080p pour les grands écrans (≈ 20 Mo pour 32 s) et 720p pour les
téléphones et petits écrans (≈ 10 Mo). Avec ffmpeg :

```
ffmpeg -i ma_video.mp4 -an -vf "scale=1920:-2,fps=30" -c:v libx264 -preset slow -crf 24 -maxrate 5M -bufsize 10M -pix_fmt yuv420p -movflags +faststart media/bandeau.mp4
ffmpeg -i ma_video.mp4 -an -vf "scale=1280:-2,fps=30" -c:v libx264 -preset slow -crf 24 -maxrate 2500k -bufsize 5M -pix_fmt yuv420p -movflags +faststart media/bandeau-mobile.mp4
ffmpeg -ss 0.5 -i ma_video.mp4 -frames:v 1 -vf scale=1920:-2 -q:v 3 media/bandeau.jpg
```

Pour une image encore plus nette, baisser `-crf` (23, 22…) et monter `-maxrate` : le fichier grossit.
Pour un fichier plus léger, faire l'inverse.

La vidéo démarre seule, sans son, en boucle. Un bouton permet de la mettre en pause, et elle reste
arrêtée pour les visiteurs qui ont demandé à limiter les animations sur leur appareil.

### Carte IGN au 1/25 000 (SCAN 25)

Contrairement aux autres cartes IGN, le SCAN 25 n'est pas en accès libre : il faut une clé personnelle
créée sur cartes.gouv.fr (rejoindre la communauté SCAN 25 depuis son espace personnel), et respecter
les conditions de licence de l'IGN. Un site public consulté par tout le monde relève a priori de la
« Licence Usage Numérique Grand Public », à voir avec l'IGN.

Une fois la clé obtenue, la coller dans `parcours.json` :

```json
"site": {
  ...
  "cleIgnScan25": "votre-clé"
}
```

Le choix « Carte IGN 1/25 000 » apparaît alors dans le sélecteur de fond. Tant que le champ est vide,
il n'apparaît pas. Attention : la clé est visible par quiconque regarde le code du site ; à réserver
à une clé prévue pour cet usage web (restreinte au domaine du site si cartes.gouv.fr le permet).

## École VTT des Bois Noirs (`ecole.json`)

Page `ecole.html`, 4 onglets (adresses `ecole.html#agenda`, `ecole.html#competitions`,
`ecole.html#reseaux`, `ecole.html#contact`). Un onglet vide affiche un message du type « Aucun rendez-vous
annoncé pour le moment ».

```json
"agenda": [
  { "date": "2027-03-14", "heure": "14 h", "titre": "Séance découverte", "lieu": "Lavoine", "texte": "…", "lien": "https://…" }
],
"competitions": [
  { "date": "2027-05-16", "dateFin": "2027-05-17", "titre": "…", "lieu": "…", "categorie": "XC",
    "lien": "https://… (inscription)", "resultats": "https://… (après l'épreuve)" }
],
"reseaux": [ { "nom": "Facebook", "url": "https://www.facebook.com/…", "texte": "Actualités de l'école" } ],
"contact": { "texte": "…", "responsable": "…", "adresse": "…", "telephone": "…", "email": "…" }
```

Les dates s'écrivent `AAAA-MM-JJ`. Les rendez-vous passés passent automatiquement dans un bloc
repliable « Rendez-vous passés ». Seuls les liens commençant par `https://` (ou `http://`) sont affichés.

## Manifestations (`manifestations.json`)

Page `manifestations.html`, un onglet par manifestation (adresse `manifestations.html#<id>`). Pour en ajouter
une, copier le bloc de la Randonnée Bois Noirs Oxygène et changer son `id` (sans espace ni accent).

- `sections` : blocs affichés dans l'ordre, avec `titre`, `sousTitre`, `paragraphes` et `tableaux`
  (chaque tableau : `titre` facultatif, `colonnes`, `lignes` ; une case vide `""` affiche un tiret).
- `date`, `dateFin`, `lieu`, `paragraphes` (liste de textes), `infos` (encarts titre + texte),
  `parcours` (nom, distance en km, dénivelé en m, `gpx` facultatif → bouton de téléchargement),
  `lienInscription`, `lienPage` (texte du bouton : `texteLienPage`, sinon « En savoir plus »), `contact`. Tout champ vide est masqué.
- Les GPX des manifestations vont dans `gpx/manifestations/`.

## Mise à jour du site et cache des navigateurs

Les pages appellent `style.css?v=…`, `app.js?v=…` et `rubriques.js?v=…`. Quand un de ces fichiers change,
changer ce numéro dans les trois pages HTML (même valeur partout) et redéposer le tout ensemble :
les visiteurs chargent alors forcément les bons fichiers, sans vider leur cache.
