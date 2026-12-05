# Site des parcours — Espace VTT des Bois Noirs

Site statique (HTML/CSS/JS, sans base de données) : carte de tous les parcours à partir de fichiers GPX,
puis fiche détaillée par parcours (mini-carte OpenStreetMap, profil altimétrique interactif, distance,
dénivelés, altitudes, durée estimée, téléchargement du GPX).

## Contenu

```
index.html       la page
style.css        la mise en forme
app.js           la logique (lecture GPX, calculs, carte, profil)
parcours.json    la liste des parcours
accueil.json     les textes de la page d'accueil (accroche, présentation, actualités, infos, partenaires, contact)
gpx/             les fichiers GPX
media/           vidéo du bandeau (bandeau.mp4, bandeau-mobile.mp4), son image fixe (bandeau.jpg), photos
```

Les points d'intérêt (« waypoints ») contenus dans un GPX — parking, col, ravitaillement… — s'affichent
automatiquement sur la mini-carte de la fiche.

## Ajouter un parcours

1. Copier le fichier GPX dans `gpx/` (ex. `gpx/montoncel.gpx`). Éviter espaces et accents dans le nom.
2. Ajouter un bloc dans `parcours.json` :

```json
{
  "id": "montoncel",
  "numero": 12,
  "nom": "Le tour du Montoncel",
  "gpx": "gpx/montoncel.gpx",
  "depart": "Parking de ...",
  "balisage": "Balises rouges n°12",
  "description": "Texte libre de présentation."
}
```

- Couleur (vert, bleu, rouge, noir) : **calculée automatiquement d'après le dénivelé positif**.
  Seuils réglables dans `parcours.json` → `site.seuilsDenivele` (par défaut `[400, 800, 1300]` :
  vert < 400 m, bleu 400–800 m, rouge 800–1 300 m, noir ≥ 1 300 m).
  Pour imposer une couleur à un parcours, ajouter `"difficulte": "rouge"` (ou vert, bleu, noir) dans son bloc.
- Des flèches indiquent le sens de parcours : c'est le sens d'enregistrement du GPX.
  Pour l'inverser, inverser le fichier GPX (fonction « inverser la trace » de la plupart des logiciels).
- `id` : unique, sans espace ni accent ; il sert d'adresse de la fiche (`monsite.fr/#montoncel`).
- `numero` (facultatif) : numéro affiché dans la pastille de couleur.
- `duree` (facultatif) : texte libre, ex. `"3 h à 4 h"`. Sans ce champ, la durée est estimée
  automatiquement (13 km/h + 1 h pour 650 m de D+).
- Distance, dénivelés et altitudes sont **calculés depuis le GPX** : rien à saisir.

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

## Bon à savoir

- Fonds de carte : serveurs publics d'OpenStreetMap, dont la politique d'usage convient à un site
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
