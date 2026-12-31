/* Espace VTT-FFC du Massif des Bois Noirs — carte des parcours à partir de fichiers GPX.
   Données : parcours.json (liste des parcours) + dossier gpx/.            */
{
  const DIFF = {
    vert:   { nom: 'Vert',  niveau: 'très facile',    couleur: '#2e9b48' },
    bleu:   { nom: 'Bleu',  niveau: 'facile',         couleur: '#1f6fd1' },
    rouge:  { nom: 'Rouge', niveau: 'difficile',      couleur: '#d8312a' },
    noir:   { nom: 'Noir',  niveau: 'très difficile', couleur: '#1b1b1b' },
    import: { nom: 'GPX importé', niveau: '',         couleur: '#8a4fd8' },
    liaison: { nom: 'Liaison', niveau: '',            couleur: '#e0a800' },
  };
  for (const d of Object.values(DIFF)) d.label = d.niveau ? `${d.nom} · ${d.niveau}` : d.nom;
  const NIVEAUX = ['vert', 'bleu', 'rouge', 'noir'];
  // Seuils de secours, utilisés seulement si un parcours n'a pas de champ "couleur"
  let seuils = [400, 800, 1300]; // D+ en m : vert < 400 ≤ bleu < 800 ≤ rouge < 1300 ≤ noir

  // couleur estimée d'après le dénivelé positif (secours)
  function difficulteAuto(dPlus) {
    let i = 0;
    while (i < seuils.length && dPlus >= seuils[i]) i++;
    return NIVEAUX[i];
  }
  function plage(d) {
    const i = NIVEAUX.indexOf(d), f = n => fmtInt(n) + ' m';
    if (i < 0) return '';
    if (i === 0) return `D+ < ${f(seuils[0])}`;
    if (i === NIVEAUX.length - 1) return `D+ ≥ ${f(seuils[i - 1])}`;
    return `D+ ${fmtInt(seuils[i - 1])} à ${f(seuils[i])}`;
  }
  const ORDRE = { vert: 1, bleu: 2, rouge: 3, noir: 4, import: 5 };
  /* ---------- Fonds de carte ---------- */
  const IGN = (couche, format) => 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0' +
    `&LAYER=${couche}&STYLE=normal&TILEMATRIXSET=PM&FORMAT=${format}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
  const ATTR_IGN = '© <a href="https://www.ign.fr/">IGN</a> – Géoplateforme';
  const FONDS = {
    'Plan OpenStreetMap': () => L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }),
    'Plan IGN': () => L.tileLayer(IGN('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png'),
      { maxZoom: 18, attribution: ATTR_IGN }),
    'Topographique': () => L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      { maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }),
    'Photos aériennes': () => L.tileLayer(IGN('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg'),
      { maxZoom: 18, attribution: ATTR_IGN }),
  };
  // Carte IGN 1/25 000 (SCAN 25) : accès réservé, nécessite une clé personnelle
  // cartes.gouv.fr, à renseigner dans parcours.json → site.cleIgnScan25
  function activerScan25(cle) {
    if (!cle) return;
    const url = 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0' +
      '&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN25TOUR&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/jpeg' +
      `&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&apikey=${encodeURIComponent(cle)}`;
    FONDS['Carte IGN 1/25 000'] = () => L.tileLayer(url, { minZoom: 6, maxZoom: 18, maxNativeZoom: 16, attribution: ATTR_IGN + ' – SCAN 25®' });
  }
  const lireFond = () => { try { const f = localStorage.getItem('fondCarte'); return FONDS[f] ? f : null; } catch { return null; } };
  // ajoute le sélecteur de fond à une carte ; le choix est retenu d'une visite à l'autre
  function installerFonds(map) {
    const couches = {};
    for (const [nom, creer] of Object.entries(FONDS)) couches[nom] = creer();
    couches[lireFond() || 'Plan OpenStreetMap'].addTo(map);
    L.control.layers(couches, null, { position: 'topright', collapsed: window.innerWidth < 700 }).addTo(map);
    map.on('baselayerchange', e => { try { localStorage.setItem('fondCarte', e.name); } catch { /* sans stockage */ } });
  }

  // élément manquant (index.html pas à jour…) : on prévient dans la console au lieu de tout bloquer
  const insecableTiret = t => String(t || '').replace(/VTT-FFC/g, 'VTT\u2011FFC'); // « VTT-FFC » jamais coupé
  const $ = id => document.getElementById(id) || (console.warn(`Élément #${id} absent de index.html`), document.createElement('div'));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtKm = m => (m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const fmtInt = n => Math.round(n).toLocaleString('fr-FR');

  /* hauteur réelle de l'en-tête (une ou deux lignes selon la largeur) : sert à la hauteur de la carte */
  {
    const entete = document.querySelector('.top');
    const maj = () => document.documentElement.style.setProperty('--haut-entete', (entete?.offsetHeight || 70) + 'px');
    maj();
    if (window.ResizeObserver && entete) { const obsEntete = new ResizeObserver(maj); obsEntete.observe(entete); }
    window.addEventListener('resize', maj);
  }

  /* ---------- Vidéo du bandeau (lancée en premier, indépendamment du reste) ---------- */
  let videoEnPause = false;
  try {
    const v = $('hero-video'), b = $('hero-pause');
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // 1080p seulement pour les grands écrans ; 720p (plus léger) ailleurs
    const pixels = window.innerWidth * (window.devicePixelRatio || 1);
    const sources = window.innerWidth < 760 || pixels < 1400
      ? ['media/bandeau-mobile.mp4', 'media/bandeau.mp4'] : ['media/bandeau.mp4', 'media/bandeau-mobile.mp4'];
    let essai = 0;
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = true;
    const lancer = () => { if (!videoEnPause && !$('vue-accueil').hidden) v.play?.().catch(() => {}); };
    // si une version est introuvable, on essaie l'autre
    v.addEventListener('error', () => { if (++essai < sources.length) { v.src = sources[essai]; lancer(); } else console.warn('Vidéo du bandeau introuvable : vérifier le dossier media/'); });
    v.src = sources[0];
    if (reduit) { videoEnPause = true; v.removeAttribute('autoplay'); v.pause?.(); } else lancer();
    const majBouton = () => {
      b.textContent = videoEnPause ? '▶' : '❚❚';
      b.setAttribute('aria-label', videoEnPause ? 'Lire la vidéo' : 'Mettre la vidéo en pause');
    };
    majBouton();
    b.addEventListener('click', () => {
      videoEnPause = !videoEnPause;
      if (videoEnPause) v.pause(); else v.play().catch(() => {});
      majBouton();
    });
  } catch (err) { console.warn('Vidéo du bandeau :', err); }

  let site = {};
  let parcours = [];   // circuits avec tracé GPX
  let aVenir = [];     // circuits listés dans parcours.json dont le GPX n'est pas encore déposé
  let liaisons = [];   // liaisons qui ont un GPX : elles ont leur propre fiche
  let stations = [];   // lieux de départ (parcours.json → stations), avec leurs circuits et liaisons
  const ECLAIR = '<svg viewBox="0 0 10 14" aria-hidden="true"><path d="M6 0 1 8h3.5L3.5 14 9 5.5H5.5Z"/></svg>';
  const libelleStation = st => st.enduro
    ? `${st.nom} — Départ ${st.depart}`
    : `${st.nom}${st.dept ? ` (${st.dept})` : ''}${st.depart ? ' — Départ ' + st.depart : ''}`;
  const insecable = t => t.replace(/(\d{2}) (?=\d{2})/g, '$1\u00a0'); // « 04 77 24 85 09 » ne se coupe pas
  // distance affichée : la valeur officielle du tableau si elle existe, sinon celle du GPX (en m)
  const distAff = p => Number.isFinite(p.distance) ? p.distance * 1000 : (p.stats ? p.stats.distance : 0);
  const stationsDe = p => p.estLiaison
    ? stations.filter(st => (st.liaisons || []).some(l => l.gpx === p.urlGpx))
    : p.numero == null ? [] : stations.filter(st => st.circuits.includes(p.numero));
  const idLiaison = fichier => fichier.split('/').pop().replace(/\.gpx$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  let filtre = 'tous';
  let mode = 'musculaire'; // filtres selon le niveau musculaire ou VAE
  let nbImports = 0;

  /* ---------- Lecture GPX ---------- */
  function lireGPX(texte) {
    const doc = new DOMParser().parseFromString(texte, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('GPX illisible');
    let noeuds = [...doc.getElementsByTagName('trkpt')];
    if (!noeuds.length) noeuds = [...doc.getElementsByTagName('rtept')];
    const pts = [];
    for (const n of noeuds) {
      const lat = parseFloat(n.getAttribute('lat')), lon = parseFloat(n.getAttribute('lon'));
      if (!isFinite(lat) || !isFinite(lon)) continue;
      const e = n.getElementsByTagName('ele')[0];
      const ele = e ? parseFloat(e.textContent) : NaN;
      pts.push({ lat, lon, ele: isFinite(ele) ? ele : null, d: 0 });
    }
    if (pts.length < 2) throw new Error('Aucun point de trace dans le GPX');
    // nom : celui de la trace, sinon celui des métadonnées (pas celui d'un waypoint)
    const enfantNom = el => el ? [...el.children].find(c => c.localName === 'name') : null;
    const nomNoeud = enfantNom(doc.getElementsByTagName('trk')[0]) || enfantNom(doc.getElementsByTagName('metadata')[0]);
    // points d'intérêt (parking, col, ravitaillement…)
    const wpts = [...doc.getElementsByTagName('wpt')].map(w => ({
      lat: parseFloat(w.getAttribute('lat')), lon: parseFloat(w.getAttribute('lon')),
      nom: (enfantNom(w)?.textContent || '').trim(),
    })).filter(w => isFinite(w.lat) && isFinite(w.lon) && w.nom);
    return { pts, wpts, nom: nomNoeud ? nomNoeud.textContent.trim() : '' };
  }

  function distance(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function calculer(pts) {
    let total = 0;
    pts[0].d = 0;
    for (let i = 1; i < pts.length; i++) { total += distance(pts[i - 1], pts[i]); pts[i].d = total; }
    // dénivelés avec seuil pour lisser le bruit GPS
    const eles = pts.map(p => p.ele).filter(e => e !== null);
    let dPlus = 0, dMoins = 0, min = null, max = null;
    if (eles.length) {
      const SEUIL = 3;
      let ref = eles[0];
      min = max = eles[0];
      for (const e of eles) {
        if (e > max) max = e;
        if (e < min) min = e;
        if (e - ref >= SEUIL) { dPlus += e - ref; ref = e; }
        else if (ref - e >= SEUIL) { dMoins += ref - e; ref = e; }
      }
    }
    const boucle = distance(pts[0], pts[pts.length - 1]) < 300;
    return { distance: total, dPlus, dMoins, min, max, boucle, aAlti: eles.length > 0 };
  }

  // estimation indicative : 13 km/h à plat + 1 h pour 650 m de D+
  function duree(p) {
    if (p.duree) return p.duree;
    const h = distAff(p) / 1000 / 13 + p.stats.dPlus / 650;
    const min = Math.max(15, Math.round(h * 60 / 15) * 15);
    const hh = Math.floor(min / 60), mm = min % 60;
    return hh ? `${hh} h${mm ? ' ' + String(mm).padStart(2, '0') : ''}` : `${mm} min`;
  }

  /* ---------- Flèches de sens de parcours ---------- */
  function cap(a, b) {
    const r = Math.PI / 180, dLon = (b.lon - a.lon) * r;
    const y = Math.sin(dLon) * Math.cos(b.lat * r);
    const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos(dLon);
    return Math.atan2(y, x) / r; // degrés, 0 = nord, sens horaire
  }
  // place `nb` flèches régulièrement le long de la trace, orientées dans le sens du GPX
  function fleches(pts, couleur, nb) {
    const total = pts[pts.length - 1].d, ecart = total / (nb + 1), marqueurs = [];
    let i = 0;
    for (let k = 1; k <= nb; k++) {
      const cible = k * ecart;
      while (i < pts.length - 1 && pts[i].d < cible) i++;
      let j = i;
      while (j < pts.length - 1 && pts[j].d - pts[i].d < 80) j++; // regarde ~80 m devant pour lisser
      if (j === i) continue;
      const angle = cap(pts[i], pts[j]);
      const icone = L.divIcon({
        className: 'fleche', iconSize: [20, 20], iconAnchor: [10, 10],
        html: `<svg viewBox="0 0 20 20" style="transform:rotate(${angle.toFixed(0)}deg)"><path d="M10 2 L17 17 L10 13 L3 17 Z" fill="${couleur}" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
      });
      marqueurs.push(L.marker([pts[i].lat, pts[i].lon], { icon: icone, keyboard: false, interactive: false }));
    }
    return marqueurs;
  }

  /* ---------- Carte générale ---------- */
  const carte = L.map('carte', { zoomSnap: 0.5, zoomDelta: 1 }); // demi-niveaux : permet de tout cadrer sur un téléphone
  const calques = {};

  /* Affichage selon le zoom (seuils réglables dans parcours.json → site.zooms) :
     - vue d'ensemble  : un rond par point de départ, avec le nombre de circuits ;
     - à partir de Z.pastilles : un rond par circuit, à sa couleur, avec son numéro ;
     - à partir de Z.traces    : les tracés ;
     - à partir de Z.fleches   : les flèches de sens.                                  */
  const Z = { pastilles: 9.5, traces: 13, fleches: 14 };
  const coucheLiaisons = L.layerGroup();
  const coucheCompteurs = L.layerGroup(), couchePastilles = L.layerGroup(),
        coucheTraces = L.layerGroup(), coucheFleches = L.layerGroup();
  const pastilles = {}; // id → marqueurs numérotés (un par lieu de départ)

  function dessinerSurCarte(p) {
    const ll = p.pts.map(q => [q.lat, q.lon]);
    const coul = DIFF[p.difficulte]?.couleur || '#555';
    const fond = L.polyline(ll, { color: '#fff', weight: 8, opacity: .9 });
    const trait = L.polyline(ll, { color: coul, weight: 4.5, opacity: .95 });
    const trace = L.featureGroup([fond, trait]);
    trace.bindTooltip(`${p.numero ? p.numero + ' · ' : ''}${esc(p.nom)} — ${fmtKm(distAff(p))} km`, { sticky: true, className: 'tt' });
    trace.on('click', () => { location.hash = p.id; });
    trace.on('mouseover', () => surligner(p.id, true));
    trace.on('mouseout', () => surligner(p.id, false));
    const nbFleches = Math.max(3, Math.min(40, Math.round(p.stats.distance / 1200)));
    calques[p.id] = { trace, fond, trait, fleches: L.layerGroup(fleches(p.pts, coul, nbFleches)), depart: L.latLng(ll[0]) };
  }

  // lieux de départ d'un circuit : tous ceux où il figure dans parcours.json → stations
  // (`position` du lieu) ; à défaut, le premier point de son GPX
  function departsDe(p) {
    const lieux = stationsDe(p)
      .filter(st => Array.isArray(st.position) && !(st.horsCarte || []).includes(p.numero))
      .map(st => ({ st, ll: L.latLng(st.position) }));
    return lieux.length ? lieux : [{ st: stationsDe(p)[0] || null, ll: calques[p.id].depart }];
  }

  // regroupe les départs situés à moins de 500 m les uns des autres
  function grouperDeparts(liste) {
    const groupes = [];
    for (const p of liste) for (const { st, ll } of departsDe(p)) {
      let g = groupes.find(g => g.centre.distanceTo(ll) < 500);
      if (!g) groupes.push(g = { centre: ll, membres: [], lieux: [] });
      if (!g.membres.includes(p)) g.membres.push(p);
      if (st) g.lieux.push(st);
    }
    return groupes;
  }

  // nom du lieu de départ qui regroupe le plus de circuits du groupe
  function nomDepart(lieux) {
    let meilleur = null, score = 0;
    for (const st of new Set(lieux)) {
      const k = lieux.filter(x => x === st).length;
      if (k > score) { score = k; meilleur = st; }
    }
    return meilleur ? (meilleur.enduro ? `Enduro, ${meilleur.depart}` : meilleur.nom) + ' — ' : '';
  }

  function majCarte() {
    for (const c of [coucheCompteurs, couchePastilles, coucheTraces, coucheFleches]) c.clearLayers();
    for (const id in pastilles) delete pastilles[id];
    const liste = visibles();
    for (const g of grouperDeparts(liste)) {
      const n = g.membres.length;
      g.membres.sort((a, b) => (a.numero || 0) - (b.numero || 0));
      // nombre de circuits au départ
      const taille = Math.min(56, 30 + n * 3);
      const noms = g.membres.slice(0, 8).map(p => `${p.numero ? p.numero + ' · ' : ''}${esc(p.nom)}`).join('<br>') + (n > 8 ? `<br>… et ${n - 8} autres` : '');
      L.marker(g.centre, {
        icon: L.divIcon({ className: 'compteur', iconSize: [taille, taille], html: `<span>${n}</span>` }),
        title: `${n} circuit${n > 1 ? 's' : ''} au départ`, riseOnHover: true,
      }).bindTooltip(`<b>${esc(nomDepart(g.lieux))}${n} circuit${n > 1 ? 's' : ''} au départ</b><br>${noms}`, { direction: 'top', offset: [0, -taille / 2], className: 'tt' })
        .on('click', () => {
          const b = L.latLngBounds([]);
          for (const p of g.membres) b.extend(calques[p.id].trace.getBounds());
          carte.fitBounds(b, { padding: [40, 40], maxZoom: Z.traces });
        }).addTo(coucheCompteurs);
      // un rond numéroté par circuit, disposés en couronne autour du départ commun
      const r = n === 1 ? 0 : Math.max(20, 36 * n / (2 * Math.PI));
      g.membres.forEach((p, i) => {
        const a = -Math.PI / 2 + 2 * Math.PI * i / n;
        const dx = Math.round(r * Math.cos(a)), dy = Math.round(r * Math.sin(a));
        const m = L.marker(g.centre, {
          icon: L.divIcon({
            className: 'pastille-carte', iconSize: [30, 30], iconAnchor: [15 - dx, 15 - dy], tooltipAnchor: [dx, dy - 14],
            html: `<span style="background:${DIFF[p.difficulte]?.couleur || '#555'}">${esc(p.numero ?? '•')}</span>`,
          }),
          riseOnHover: true, title: p.nom,
        }).bindTooltip(`${p.numero ? p.numero + ' · ' : ''}${esc(p.nom)} — ${fmtKm(distAff(p))} km`, { direction: 'top', className: 'tt' })
          .on('click', () => { location.hash = p.id; })
          .on('mouseover', () => surligner(p.id, true))
          .on('mouseout', () => surligner(p.id, false))
          .addTo(couchePastilles);
        (pastilles[p.id] ||= []).push(m);
        coucheTraces.addLayer(calques[p.id].trace);
        coucheFleches.addLayer(calques[p.id].fleches);
      });
    }
    appliquerZoom();
  }

  function appliquerZoom() {
    const z = carte.getZoom();
    if (z === undefined) return; // carte pas encore positionnée
    const voir = (couche, oui) => { if (oui && !carte.hasLayer(couche)) carte.addLayer(couche); if (!oui && carte.hasLayer(couche)) carte.removeLayer(couche); };
    voir(coucheLiaisons, z >= Z.traces);
    voir(coucheTraces, z >= Z.traces);      // tracés d'abord, pour que les ronds restent au-dessus
    voir(coucheFleches, z >= Z.fleches);
    voir(coucheCompteurs, z < Z.pastilles);
    voir(couchePastilles, z >= Z.pastilles);
  }
  carte.on('zoomend', appliquerZoom);
  // la zone de la carte peut changer de taille après coup (liste remplie, polices, rotation…) :
  // Leaflet doit alors recalculer, sinon une partie reste grise
  if (window.ResizeObserver) {
    const obsCarte = new ResizeObserver(() => {
      carte.invalidateSize();
      const el = $('carte'), d = dernierCadrage;
      if (d && Date.now() - d.t < 1500 && (el.clientWidth !== d.w || el.clientHeight !== d.h)) cadrerTout();
    });
    obsCarte.observe($('carte'));
  }

  function surligner(id, oui) {
    const c = calques[id];
    if (c) {
      c.trait.setStyle({ weight: oui ? 7 : 4.5 });
      c.fond.setStyle({ weight: oui ? 11 : 8 });
      // tracés masqués à ce zoom : on montre quand même celui survolé
      if (carte.getZoom() < Z.traces) { if (oui) carte.addLayer(c.trace); else carte.removeLayer(c.trace); }
      if (oui) { c.fond.bringToFront(); c.trait.bringToFront(); }
    }
    for (const m of pastilles[id] || []) m.getElement()?.classList.toggle('actif', oui);
    for (const lien of document.querySelectorAll(`.liste a[data-id="${CSS.escape(id)}"]`)) lien.classList.toggle('survol', oui);
  }

  // pastille « VAE » à la couleur du niveau VAE (la couleur du tracé ne change pas)
  function badgeVAE(p, long) {
    if (!p.vae) return '';
    const d = DIFF[p.vae];
    return `<span class="vae" style="--v:${d.couleur}" title="Niveau VAE : ${esc(d.label)}"><i></i>${long ? 'VAE : ' + esc(d.label) : 'VAE'}</span>`;
  }
  const niveauFiltre = p => mode === 'vae' ? p.vae : p.difficulte;

  function correspond(p) {
    const q = $('recherche').value.trim().toLowerCase();
    return (filtre === 'tous' || niveauFiltre(p) === filtre) &&
      (!q || [p.nom, p.depart, p.numero, p.type, ...stationsDe(p).map(libelleStation)].join(' ').toLowerCase().includes(q));
  }
  const visibles = () => parcours.filter(correspond);

  function rendreFiltres() {
    const tous = parcours.concat(aVenir);
    const nb = d => tous.filter(p => niveauFiltre(p) === d).length;
    const types = ['tous', 'vert', 'bleu', 'rouge', 'noir'].concat(nbImports && mode !== 'vae' ? ['import'] : []);
    const avecVAE = tous.some(p => p.vae);
    $('mode-filtre').hidden = !avecVAE;
    if (!avecVAE) mode = 'musculaire';
    for (const b of $('mode-filtre').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
    $('filtres').innerHTML = types.map(d => {
      const lab = d === 'tous' ? `Tous (${tous.length})` : `${esc(DIFF[d].nom)} (${nb(d)})`;
      const pas = d === 'tous' ? '' : `<i style="background:${DIFF[d].couleur}"></i>`;
      const titre = DIFF[d]?.niveau ? ` title="${DIFF[d].niveau}"` : '';
      return `<button type="button" data-f="${d}" aria-pressed="${filtre === d}"${titre}>${pas}${lab}</button>`;
    }).join('');
    $('legende').innerHTML = '<em>Difficulté :</em>' +
      NIVEAUX.map(d => `<span><i style="background:${DIFF[d].couleur}"></i>${DIFF[d].niveau}</span>`).join('');
  }

  function ligneListe(p) {
    const coul = DIFF[p.difficulte]?.couleur || '#555';
    if (p.sansTrace) return `
      <li><div class="a-venir">
        <span class="num" style="background:${coul}">${esc(p.numero ?? '')}</span>
        <span><strong>${esc(p.nom)}</strong>
        <small>${p.distance ? fmtKm(p.distance * 1000) + ' km · ' : ''}${p.denivele ? 'D+ ' + fmtInt(p.denivele) + ' m · ' : ''}tracé à venir ${badgeVAE(p)}</small></span>
      </div></li>`;
    return `
      <li><a href="#${esc(p.id)}" data-id="${esc(p.id)}">
        <span class="num" style="background:${coul}">${esc(p.numero ?? '')}</span>
        <span><strong>${esc(p.nom)}</strong>
        <small>${fmtKm(distAff(p))} km · ${p.stats.aDPlus ? 'D+ ' + fmtInt(p.stats.dPlus) + ' m · ' : ''}${esc(duree(p))} ${badgeVAE(p)}</small></span>
      </a></li>`;
  }

  // liste regroupée par lieu de départ (un circuit peut apparaître sous plusieurs départs)
  function rendreListe() {
    const tous = parcours.concat(aVenir);
    const parNum = new Map(tous.filter(p => p.numero != null).map(p => [p.numero, p]));
    let html = '';
    for (const st of stations) {
      const ps = st.circuits.map(n => parNum.get(n)).filter(p => p && correspond(p));
      if (ps.length) html += `<li class="groupe">${esc(libelleStation(st))}</li>` + ps.map(ligneListe).join('');
    }
    const autres = tous.filter(p => correspond(p) && !stationsDe(p).length)
      .sort((a, b) => (a.numero ?? 1e9) - (b.numero ?? 1e9));
    if (autres.length) html += (stations.length ? `<li class="groupe">${html ? 'Autres circuits' : 'Circuits'}</li>` : '') + autres.map(ligneListe).join('');
    $('liste').innerHTML = html || '<li class="vide">Aucun parcours ne correspond.</li>';
    majCarte();
  }

  function totaux() {
    const tous = parcours.filter(p => p.difficulte !== 'import').concat(aVenir);
    const km = tous.reduce((s, p) => s + (p.stats ? p.stats.distance : (p.distance || 0) * 1000), 0);
    const n = tous.length;
    $('totaux').innerHTML = `<b>${n}</b> parcours · <b>${fmtInt(km / 1000)}</b> km de parcours`;
  }

  // vue d'ouverture : cadrée sur les points de départ, à un zoom où les ronds numérotés
  // des circuits sont visibles (au moins Z.pastilles)
  // zoom (par demi-niveaux) auquel les départs tiennent dans une zone de w × h pixels,
  // calculé directement (projection Web Mercator) plutôt que via la mesure interne de Leaflet,
  // peu fiable sur une carte qui vient d'apparaître
  function zoomPour(b, w, h, marge) {
    const y = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
    const fx = Math.max((b.getEast() - b.getWest()) / 360, 1e-6);
    const fy = Math.max((y(b.getNorth()) - y(b.getSouth())) / (2 * Math.PI), 1e-6);
    const z = Math.min(Math.log2(Math.max(w - marge, 50) / (256 * fx)), Math.log2(Math.max(h - marge, 50) / (256 * fy)));
    return Math.floor(z * 2) / 2;
  }
  let chargementFini = false;
  function cadrerTout() {
    const departs = visibles().flatMap(p => departsDe(p).map(x => x.ll));
    if (!departs.length) {
      if (!chargementFini) return;            // circuits pas encore chargés : on cadrera à la fin du chargement
      if (site.centre) carte.setView(site.centre, site.zoom || 12, { animate: false });
      return;
    }
    const el = $('carte');
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;                     // carte pas encore affichée
    const b = L.latLngBounds(departs);
    // marge de 120 px : les couronnes de ronds numérotés débordent d'environ 55 px autour d'un départ
    const z = Math.min(Math.max(zoomPour(b, w, h, 120), Z.pastilles), 15);
    carte.invalidateSize({ pan: false });
    carte.setView(b.getCenter(), z, { animate: false });
    dernierCadrage = { w, h, t: Date.now() };
  }
  let dernierCadrage = null;

  $('filtres').addEventListener('click', e => {
    const b = e.target.closest('button[data-f]');
    if (!b) return;
    filtre = b.dataset.f;
    rendreFiltres(); rendreListe(); cadrerTout();
  });
  $('mode-filtre').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]');
    if (!b || b.dataset.mode === mode) return;
    mode = b.dataset.mode; filtre = 'tous';
    rendreFiltres(); rendreListe(); cadrerTout();
  });
  $('recherche').addEventListener('input', rendreListe);
  $('liste').addEventListener('mouseover', e => { const a = e.target.closest('a[data-id]'); if (a) surligner(a.dataset.id, true); });
  $('liste').addEventListener('mouseout', e => { const a = e.target.closest('a[data-id]'); if (a) surligner(a.dataset.id, false); });

  // liaisons entre circuits : pointillés jaunes, visibles avec les tracés
  async function chargerLiaisons(chargerGpx) {
    const parFichier = new Map();
    for (const st of stations) for (const l of st.liaisons || []) if (l.gpx) {
      if (!parFichier.has(l.gpx)) parFichier.set(l.gpx, new Set());
      parFichier.get(l.gpx).add(l.nom);
    }
    await Promise.all([...parFichier].map(async ([fichier, noms]) => {
      try {
        const texte = await chargerGpx(fichier);
        if (!texte) return;
        const lu = lireGPX(texte);
        const ll = lu.pts.map(q => [q.lat, q.lon]);
        const tousNoms = [...noms];
        // fiche de la liaison (mêmes infos qu'un circuit : tracé, distance, profil, GPX)
        const premiere = stations.flatMap(st => st.liaisons || []).find(l => l.gpx === fichier) || {};
        const stats = calculer(lu.pts);
        if (Number.isFinite(premiere.denivele)) stats.dPlus = premiere.denivele;
        if (Number.isFinite(premiere.descente)) stats.dMoins = premiere.descente;
        stats.aDPlus = stats.aAlti || Number.isFinite(premiere.denivele);
        const fiche = {
          id: idLiaison(fichier), nom: tousNoms[0], difficulte: 'liaison', estLiaison: true, couleurAuto: false, vae: null,
          distance: premiere.distance, pts: lu.pts, wpts: lu.wpts, stats, urlGpx: fichier,
          description: tousNoms.length > 1 ? 'Également indiquée sous : ' + tousNoms.slice(1).join(' · ') + '.' : '',
        };
        liaisons.push(fiche);
        L.featureGroup([
          L.polyline(ll, { color: '#4a3b00', weight: 7, opacity: .55 }),
          L.polyline(ll, { color: '#f2c12e', weight: 4, dashArray: '8 7' }),
        ]).bindTooltip(tousNoms.map(esc).join('<br>'), { sticky: true, className: 'tt' })
          .on('click', () => { location.hash = fiche.id; })
          .addTo(coucheLiaisons);
      } catch (err) { console.warn('Liaison', fichier, err); }
    }));
  }

  document.querySelector('.retour')?.addEventListener('click', () => { garderVue = true; });

  /* ---------- Mini-carte de la fiche en pleine page ---------- */
  let pleinePage = false;
  function basculerPleinePage(oui) {
    if (oui === pleinePage) return;
    pleinePage = oui;
    $('minicarte-wrap').classList.toggle('plein', oui);
    document.body.classList.toggle('sans-defilement', oui);
    const b = $('bouton-plein');
    b.setAttribute('aria-pressed', String(oui));
    b.querySelector('span').textContent = oui ? 'Revenir à la fiche' : 'Carte en pleine page';
    $('plein-titre').textContent = oui && courant ? `${courant.numero != null ? courant.numero + ' · ' : ''}${courant.nom}` : '';
    if (mini) requestAnimationFrame(() => {
      mini.invalidateSize();
      if (miniCalque) mini.fitBounds(miniCalque.getBounds(), { padding: [30, 30] });
    });
    if (!oui) b.focus({ preventScroll: true });
  }
  $('bouton-plein').addEventListener('click', () => basculerPleinePage(!pleinePage));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pleinePage) basculerPleinePage(false); });
  window.addEventListener('hashchange', () => basculerPleinePage(false)); // en quittant la fiche
  // déjà sur la carte : un nouveau clic sur « Carte des parcours » recadre quand même sur tous les départs
  document.addEventListener('click', e => {
    const lien = e.target.closest?.('a[href="#carte"]');
    if (lien && !lien.classList.contains('retour') && location.hash === '#carte') { e.preventDefault(); afficherCarte(); }
  });

  /* ---------- Fiche détail ---------- */
  let mini = null, miniCalque = null, curseur = null, courant = null;

  function afficherDetail(p) {
    arretSuivi?.();
    courant = p;
    const d = DIFF[p.difficulte] || DIFF.import;
    montrerVue('detail');
    document.title = `${p.nom} — ${site.nom || 'Espace VTT'}`;
    $('d-pastille').style.background = d.couleur;
    $('d-pastille').textContent = p.estLiaison ? 'L' : (p.numero ?? '');
    $('d-nom').textContent = p.nom;
    const libelle = p.couleurAuto ? `${d.label} (estimée d'après le dénivelé, à confirmer)` : d.label;
    const type = p.type && !/^randonn/i.test(p.type) ? p.type : '';
    const sts = stationsDe(p);
    $('d-meta').textContent = [libelle, type, !sts.length && p.depart && 'Départ : ' + p.depart, p.balisage, p.stats.boucle ? 'Boucle' : 'Aller simple'].filter(Boolean).join(' · ');
    $('d-departs').hidden = !sts.length;
    $('d-departs').innerHTML = sts.length ? `<strong>Départ${sts.length > 1 ? 's' : ''} :</strong> ` +
      sts.map(st => `<a href="#depart-${stations.indexOf(st)}">${esc(libelleStation(st))}</a>`).join(' · ') : '';
    $('d-remarque').hidden = !p.remarque;
    $('d-remarque').textContent = p.remarque ? '⚠ ' + insecable(p.remarque) : '';
    $('d-vae').innerHTML = badgeVAE(p, true);
    $('d-vae').hidden = !p.vae;
    const s = p.stats;
    const cases = [
      ['Distance', fmtKm(distAff(p)), 'km'],
      ['Dénivelé +', s.aDPlus ? fmtInt(s.dPlus) : '—', s.aDPlus ? 'm' : ''],
      ['Dénivelé −', s.aAlti ? fmtInt(s.dMoins) : '—', s.aAlti ? 'm' : ''],
      ['Altitude max', s.aAlti ? fmtInt(s.max) : '—', s.aAlti ? 'm' : ''],
      ['Altitude min', s.aAlti ? fmtInt(s.min) : '—', s.aAlti ? 'm' : ''],
      ['Durée estimée', duree(p), ''],
    ];
    $('d-stats').innerHTML = cases.map(([t, v, u]) => `<div><dt>${t}</dt><dd>${esc(v)}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('');
    $('d-desc').textContent = p.description || '';
    const noms = [...new Set((p.wpts || []).map(w => w.nom))];
    $('d-poi').hidden = !noms.length;
    $('d-poi').innerHTML = noms.length ? `<strong>Sur le parcours :</strong> ${noms.map(esc).join(' · ')}` : '';
    $('d-gpx').href = p.urlGpx;
    $('d-gpx').setAttribute('download', (p.id || 'parcours') + '.gpx');
    const c = p.pts[0];
    $('d-osm').href = `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=14/${c.lat}/${c.lon}`;

    if (!mini) {
      mini = L.map('minicarte', { scrollWheelZoom: false });
      installerFonds(mini);
      if (window.ResizeObserver) { const obsMini = new ResizeObserver(() => mini.invalidateSize()); obsMini.observe($('minicarte')); }
    }
    if (miniCalque) miniCalque.remove();
    const ll = p.pts.map(q => [q.lat, q.lon]);
    miniCalque = L.featureGroup([
      L.polyline(ll, { color: '#fff', weight: 8, opacity: .9 }),
      L.polyline(ll, { color: d.couleur, weight: 4.5 }),
      ...fleches(p.pts, d.couleur, Math.max(6, Math.min(24, Math.round(p.stats.distance / 2000)))),
      L.circleMarker(ll[0], { radius: 8, color: '#fff', weight: 2, fillColor: '#2e9b48', fillOpacity: 1 }).bindTooltip('Départ'),
      L.circleMarker(ll[ll.length - 1], { radius: 6, color: '#fff', weight: 2, fillColor: '#1b1b1b', fillOpacity: 1 }).bindTooltip('Arrivée'),
      ...(p.wpts || []).map(w => L.circleMarker([w.lat, w.lon], { radius: 6, color: '#17261d', weight: 2, fillColor: '#e3a127', fillOpacity: 1 })
        .bindTooltip(esc(w.nom))),
    ]).addTo(mini);
    if (!curseur) curseur = L.circleMarker(ll[0], { radius: 7, color: '#fff', weight: 3, fillColor: '#e3a127', fillOpacity: 1 });
    curseur.remove();
    requestAnimationFrame(() => { mini.invalidateSize(); mini.fitBounds(miniCalque.getBounds(), { padding: [20, 20] }); });
    dessinerProfil();
    window.scrollTo(0, 0);
  }

  let garderVue = false; // vrai seulement pour le lien « ← Tous les parcours » d'une fiche
  let carteCadree = false;
  function afficherCarte() {
    arretSuivi?.();
    courant = null;
    montrerVue('carte');
    window.scrollTo(0, 0);
    document.title = `Carte des parcours — ${site.nom || 'Espace VTT'}`;
    $('chargement-carte').hidden = chargementFini;
    requestAnimationFrame(() => {
      carte.invalidateSize();
      // menu « Carte des parcours », bouton « Voir la carte », première ouverture : vue sur tous les départs
      if (!garderVue || !carteCadree) cadrerTout();
      carteCadree = true; garderVue = false;
    });
  }

  function afficherAccueil(section) {
    courant = null;
    montrerVue('accueil');
    document.title = site.nom || 'Espace VTT';
    const cible = section && document.getElementById(section);
    if (cible && !cible.hidden) allerA(cible);
    else { arretSuivi?.(); window.scrollTo(0, 0); }
  }

  // place une section ou un lieu de départ en haut de l'écran. Pas de défilement animé : sur téléphone,
  // il s'interrompt si la page bouge (vidéo, images, barre d'adresse) et s'arrête sur un autre lieu.
  // La position est recalée pendant une seconde et demie, sauf si le visiteur touche l'écran.
  let arretSuivi = null;
  function allerA(cible) {
    arretSuivi?.();
    const fin = Date.now() + 1500;
    const gestes = ['touchstart', 'wheel', 'keydown', 'pointerdown'];
    let actif = true;
    const arreter = () => { actif = false; arretSuivi = null; for (const g of gestes) window.removeEventListener(g, arreter); };
    for (const g of gestes) window.addEventListener(g, arreter, { passive: true });
    arretSuivi = arreter;
    const entete = document.querySelector('.top');
    const caler = () => {
      if (!actif) return;
      const marge = (getComputedStyle(entete).position === 'sticky' ? entete.offsetHeight : 0) + (cible.matches('.depart') ? 12 : 0);
      const ecart = cible.getBoundingClientRect().top - marge;
      if (Math.abs(ecart) > 1) window.scrollTo({ top: window.scrollY + ecart, behavior: 'instant' });
      if (Date.now() < fin) requestAnimationFrame(caler); else arreter();
    };
    caler();
    // le lieu demandé est encadré un moment, pour le repérer tout de suite
    for (const e of document.querySelectorAll('.depart.vise')) e.classList.remove('vise');
    if (cible.matches('.depart')) { void cible.offsetWidth; cible.classList.add('vise'); }
  }

  // une seule vue visible à la fois ; la vidéo ne tourne que sur l'accueil
  function montrerVue(nom) {
    $('vue-accueil').hidden = nom !== 'accueil';
    $('vue-carte').hidden = nom !== 'carte';
    $('vue-detail').hidden = nom !== 'detail';
    document.body.dataset.vue = nom;
    const hash = location.hash.slice(1) || 'accueil';
    for (const a of document.querySelectorAll('.menu a')) {
      const actif = a.dataset.vue === hash || (nom === 'carte' && a.dataset.vue === 'carte') || (nom === 'ecole' && a.dataset.vue === 'ecole') || (nom === 'manifestations' && a.dataset.vue === 'manifestations') ||
        (nom === 'accueil' && a.dataset.vue === 'accueil' && !['infos', 'contact'].includes(hash));
      if (actif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    const v = $('hero-video');
    if (nom === 'accueil') { if (!videoEnPause) v.play?.().catch(() => {}); } else v.pause?.();
  }

  /* ---------- Profil altimétrique (SVG) ---------- */
  // couleurs de pente (valeur absolue, montée comme descente)
  const PENTES = [
    { max: 5,        couleur: '#8cc67a', label: '0 à 5 %' },
    { max: 10,       couleur: '#f2c12e', label: '5 à 10 %' },
    { max: 15,       couleur: '#f08a24', label: '10 à 15 %' },
    { max: 20,       couleur: '#d8312a', label: '15 à 20 %' },
    { max: Infinity, couleur: '#6e1423', label: 'plus de 20 %' },
  ];
  const couleurPente = p => PENTES.find(c => Math.abs(p) < c.max).couleur;
  $('legende-pente').innerHTML = 'Pente : ' + PENTES.map(c => `<span><i style="background:${c.couleur}"></i>${c.label}</span>`).join('');
  const svg = $('profil-svg'), bulle = $('bulle');
  let geo = null;

  function pas(etendue, cible) {
    const brut = etendue / cible, p10 = 10 ** Math.floor(Math.log10(brut));
    return [1, 2, 5, 10].map(m => m * p10).find(v => v >= brut) || p10 * 10;
  }

  function dessinerProfil() {
    if (!courant) return;
    const p = courant, W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    if (!p.stats.aAlti) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Profil indisponible : ce GPX ne contient pas d'altitudes.</text>`; geo = null; return; }
    const pts = p.pts.filter(q => q.ele !== null);
    const etroit = W < 520;
    const g = { l: etroit ? 38 : 48, r: 12, t: 26, b: 26 };
    const dist = p.stats.distance;
    const pasY = pas(p.stats.max - p.stats.min || 50, 4);
    const yMin = Math.floor(p.stats.min / pasY) * pasY, yMax = Math.ceil(p.stats.max / pasY) * pasY + (p.stats.max % pasY === 0 ? pasY : 0);
    const X = d => g.l + d / dist * (W - g.l - g.r);
    const Y = e => H - g.b - (e - yMin) / (yMax - yMin) * (H - g.t - g.b);
    const coul = DIFF[p.difficulte]?.couleur || '#555';
    const step = Math.max(1, Math.floor(pts.length / (W * 1.5)));
    let ligne = '';
    for (let i = 0; i < pts.length; i += step) ligne += `${i ? 'L' : 'M'}${X(pts[i].d).toFixed(1)},${Y(pts[i].ele).toFixed(1)}`;
    const last = pts[pts.length - 1];
    ligne += `L${X(last.d).toFixed(1)},${Y(last.ele).toFixed(1)}`;
    // bandes colorées selon la pente, par tronçons d'au moins 100 m (lisse le bruit GPS)
    const eleA = dd => {
      let lo = 0, hi = pts.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].d < dd) lo = m; else hi = m; }
      const a = pts[lo], b = pts[hi], t = b.d > a.d ? (dd - a.d) / (b.d - a.d) : 0;
      return a.ele + (b.ele - a.ele) * Math.min(1, Math.max(0, t));
    };
    const pasPente = Math.max(100, dist / ((W - g.l - g.r) / 3));
    const troncons = [];
    for (let d0 = 0; d0 < dist; d0 += pasPente) {
      const d1 = Math.min(dist, d0 + pasPente), e0 = eleA(d0), e1 = eleA(d1);
      troncons.push({ d0, d1, e0, e1, pente: d1 > d0 ? (e1 - e0) / (d1 - d0) * 100 : 0 });
    }
    const bandes = troncons.map(t => `<path d="M${X(t.d0).toFixed(1)},${H - g.b}L${X(t.d0).toFixed(1)},${Y(t.e0).toFixed(1)}L${X(t.d1).toFixed(1)},${Y(t.e1).toFixed(1)}L${X(t.d1).toFixed(1)},${H - g.b}Z" fill="${couleurPente(t.pente)}"/>`).join('');
    let grille = '';
    for (let v = yMin; v <= yMax; v += pasY) grille += `<line x1="${g.l}" x2="${W - g.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e9e4"/><text x="${g.l - 6}" y="${Y(v) + 4}" text-anchor="end">${fmtInt(v)}</text>`;
    const pasX = pas(dist / 1000, etroit ? 4 : 8);
    for (let k = 0; k <= dist / 1000 + 1e-9; k += pasX) grille += `<text x="${X(k * 1000)}" y="${H - 6}" text-anchor="middle">${k.toLocaleString('fr-FR')}${k === 0 ? '' : ''}</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `
      ${grille}
      <text x="${g.l - 6}" y="14" text-anchor="end">m</text>
      <text x="${W - g.r}" y="14" text-anchor="end">km</text>
      <g shape-rendering="crispEdges" opacity=".9">${bandes}</g>
      <path d="${ligne}" fill="none" stroke="#16201a" stroke-width="1.6" stroke-linejoin="round"/>
      <g id="viseur" style="display:none"><line id="vl" y1="${g.t}" y2="${H - g.b}" stroke="#16201a" stroke-dasharray="3 3"/><circle id="vc" r="5" fill="#e3a127" stroke="#fff" stroke-width="2"/></g>
      <rect x="${g.l}" y="0" width="${W - g.l - g.r}" height="${H}" fill="transparent" id="zone"/>`;
    geo = { pts, X, Y, g, W, dist, troncons, pasPente };
  }

  function survolProfil(clientX) {
    if (!geo) return;
    const r = svg.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - r.left, geo.g.l), geo.W - geo.g.r);
    const d = (x - geo.g.l) / (geo.W - geo.g.l - geo.g.r) * geo.dist;
    let lo = 0, hi = geo.pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (geo.pts[m].d < d) lo = m; else hi = m; }
    const q = Math.abs(geo.pts[lo].d - d) < Math.abs(geo.pts[hi].d - d) ? geo.pts[lo] : geo.pts[hi];
    const px = geo.X(q.d), py = geo.Y(q.ele);
    const v = $('viseur');
    v.style.display = '';
    $('vl').setAttribute('x1', px); $('vl').setAttribute('x2', px);
    $('vc').setAttribute('cx', px); $('vc').setAttribute('cy', py);
    bulle.hidden = false;
    const t = geo.troncons[Math.min(geo.troncons.length - 1, Math.floor(q.d / geo.pasPente))];
    const pente = t ? `${t.pente > 0 ? '+' : ''}${t.pente.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} %` : '';
    bulle.textContent = `${fmtKm(q.d)} km · ${fmtInt(q.ele)} m · ${pente}`;
    bulle.style.left = Math.min(Math.max(px, 70), geo.W - 70) + 'px';
    curseur.setLatLng([q.lat, q.lon]).addTo(mini);
  }
  function finSurvol() {
    const v = $('viseur'); if (v) v.style.display = 'none';
    bulle.hidden = true;
    if (curseur) curseur.remove();
  }
  svg.addEventListener('pointermove', e => survolProfil(e.clientX));
  svg.addEventListener('pointerdown', e => survolProfil(e.clientX));
  svg.addEventListener('pointerleave', finSurvol);
  const observateurProfil = new ResizeObserver(() => { if (courant) dessinerProfil(); });
  observateurProfil.observe(svg);

  /* ---------- Navigation par #ancre ---------- */
  // #accueil (ou rien) → accueil ; #carte → carte ; #<id d'un parcours> → fiche ;
  // #les-parcours, #infos, #contact… → section de l'accueil
  function router() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id === 'carte') return afficherCarte();
    // anciennes adresses : ces rubriques ont maintenant leurs propres pages
    if (id === 'ecole' || id.startsWith('ecole-')) return location.replace('ecole.html' + (id.length > 6 ? '#' + id.slice(6) : ''));
    if (id === 'manifestations' || id.startsWith('manifestations-')) return location.replace('manifestations.html' + (id.length > 15 ? '#' + id.slice(15) : ''));
    const p = parcours.find(x => x.id === id) || liaisons.find(x => x.id === id);
    if (p) return afficherDetail(p);
    afficherAccueil(id && id !== 'accueil' ? id : null);
  }
  window.addEventListener('hashchange', router);

  /* ---------- Accueil ---------- */

  function miniProfil(p) {
    const pts = p.pts.filter(q => q.ele !== null);
    if (pts.length < 2) return '';
    const W = 300, H = 56, n = 120, total = p.stats.distance;
    const min = p.stats.min, ec = (p.stats.max - min) || 1;
    let d = '', j = 0;
    for (let k = 0; k <= n; k++) {
      const cible = total * k / n;
      while (j < pts.length - 1 && pts[j].d < cible) j++;
      d += `${k ? 'L' : 'M'}${(W * k / n).toFixed(1)},${(H - 4 - (pts[j].ele - min) / ec * (H - 10)).toFixed(1)}`;
    }
    const coul = DIFF[p.difficulte]?.couleur || '#555';
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L${W},${H}L0,${H}Z" fill="${coul}" opacity=".18"/><path d="${d}" fill="none" stroke="${coul}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  // tableau « N circuits VTT » par lieu de départ, comme le panneau de l'espace VTT
  function rendreTableauDeparts(tous) {
    const parNum = new Map(tous.filter(p => p.numero != null).map(p => [p.numero, p]));
    const numerotes = new Set(stations.flatMap(st => st.circuits));
    $('titre-circuits').textContent = `${numerotes.size || tous.length} circuits VTT`;
    const km = v => v == null ? '' : `${Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} km`;
    const m = v => v == null ? '' : `${fmtInt(v)} m`;
    // nom court pour l'index : on précise le départ quand une commune a plusieurs départs
    const doublons = stations.reduce((o, st) => (o[st.nom] = (o[st.nom] || 0) + 1, o), {});
    const court = st => st.enduro ? `Enduro · ${st.depart}` : st.nom + (doublons[st.nom] > 1 && st.depart ? ` · ${st.depart}` : '');
    $('index-departs').innerHTML = stations.map((st, i) => `<a href="#depart-${i}"${st.enduro ? ' class="enduro"' : ''}>${esc(court(st))}</a>`).join('');
    $('tableau-departs').innerHTML = stations.map((st, i) => {
      const lignes = st.circuits.map(n => {
        const p = parNum.get(n);
        if (!p) return '';
        const d = DIFF[p.difficulte] || DIFF.import;
        const vae = p.vae ? `<span class="eclair" style="--v:${DIFF[p.vae].couleur}" title="VTT électrique : ${esc(DIFF[p.vae].label)}">${ECLAIR}</span>` : '<span class="eclair vide"></span>';
        const nom = p.sansTrace ? `${esc(p.nom)} <small class="rq">tracé à venir</small>` : `<a href="#${esc(p.id)}">${esc(p.nom)}</a>`;
        const dist = p.distance ?? (p.stats ? p.stats.distance / 1000 : null);
        const dplus = p.denivele ?? (p.stats?.aDPlus ? p.stats.dPlus : null);
        const desc = p.descente ?? (st.enduro && p.stats?.aAlti ? p.stats.dMoins : null);
        const dmoins = desc != null ? ` <span class="dmoins">−${fmtInt(desc)} m</span>` : '';
        const rq = p.remarque && !st.note ? `<small class="rq">${insecable(esc(p.remarque))}</small>` : '';
        return `<tr><td class="ic"><span class="rond" style="--c:${d.couleur}" title="${esc(d.label)}">${esc(p.numero)}</span>${vae}</td>
          <td class="nom">${nom}${rq}</td><td class="km">${km(dist)}</td><td class="dp">${m(dplus)}${dmoins}</td></tr>`;
      }).join('');
      const lignesLiaisons = (st.liaisons || []).map(l => `<tr class="liaison"><td class="ic"><span class="barre${l.versAutreEspace ? ' autre' : ''}"></span></td>
          <td class="nom">${l.gpx && liaisons.some(f => f.urlGpx === l.gpx) ? `<a href="#${idLiaison(l.gpx)}">${esc(l.nom)}</a>` : esc(l.nom)}</td><td class="km">${km(l.distance)}</td><td class="dp">${l.denivele != null ? m(l.denivele) : ''}${l.descente != null ? ` <span class="dmoins">−${fmtInt(l.descente)} m</span>` : ''}</td></tr>`).join('');
      const note = st.note ? `<tr><td colspan="4" class="note">${insecable(esc(st.note))}</td></tr>` : '';
      const tete = st.enduro ? `${esc(st.nom)} <span>Départ ${esc(st.depart)}</span>`
        : `${esc(st.nom)}${st.dept ? ` (${esc(st.dept)})` : ''}${st.depart ? ` <span>Départ ${esc(st.depart)}</span>` : ''}`;
      return `<section class="depart${st.enduro ? ' enduro' : ''}" id="depart-${i}">
        <h3>${tete}</h3>
        <table><thead class="sr"><tr><th>N° / difficulté</th><th>Circuit</th><th>Distance</th><th>Dénivelé</th></tr></thead>
        <tbody>${lignes}${lignesLiaisons}${note}</tbody></table></section>`;
    }).join('');
  }

  function rendreAccueil(acc) {
    const b = acc.bandeau || {};
    $('hero-titre').textContent = insecableTiret(b.titre || site.nom || 'Espace VTT');
    $('hero-accroche').textContent = b.accroche || site.sousTitre || '';
    const reels = parcours.filter(p => p.difficulte !== 'import');
    const tous = reels.concat(aVenir);
    const km = tous.reduce((s, p) => s + (p.stats ? p.stats.distance / 1000 : (p.distance || 0)), 0);
    const dp = tous.reduce((s, p) => s + (p.stats ? p.stats.dPlus : (p.denivele || 0)), 0);
    $('hero-chiffres').innerHTML = [
      [tous.length, 'circuits'],
      [fmtInt(km), 'km de pistes'],
      [fmtInt(dp), 'm de dénivelé cumulé'],
    ].map(([v, l]) => `<li><b>${v}</b>${l}</li>`).join('');

    rendreTableauDeparts(tous);

    const pres = acc.presentation;
    if (pres && (pres.paragraphes || []).length) {
      $('presentation').hidden = false;
      $('pres-titre').textContent = pres.titre || '';
      $('pres-texte').innerHTML = pres.paragraphes.map(t => `<p>${esc(t)}</p>`).join('');
      if (pres.image) { $('pres-image').src = pres.image; $('pres-image').alt = pres.legendeImage || ''; }
      else $('pres-image').remove();
    }

    const actus = acc.actualites || [];
    if (actus.length) {
      $('actualites').hidden = false;
      const fmtDate = s => { const t = new Date(s); return isNaN(t) ? esc(s) : t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
      $('liste-actus').innerHTML = actus.map(a => `<article class="actu">
        ${a.date ? `<time datetime="${esc(a.date)}">${fmtDate(a.date)}</time>` : ''}
        <h3>${esc(a.titre)}</h3><p>${esc(a.texte)}</p>
        ${a.lien ? `<a href="${esc(a.lien)}">En savoir plus →</a>` : ''}</article>`).join('');
    }

    const infos = acc.infos || [];
    if (infos.length) {
      $('infos').hidden = false;
      $('liste-infos').innerHTML = infos.map(i => `<div class="info"><h3>${esc(i.titre)}</h3><p>${esc(i.texte)}</p></div>`).join('');
    }

    const parts = acc.partenaires || [];
    if (parts.length) {
      $('partenaires').hidden = false;
      $('liste-partenaires').innerHTML = parts.map(x => `<li>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.nom)}</a>` : esc(x.nom)}</li>`).join('');
    }

    const c = acc.contact;
    if (c) {
      $('contact').hidden = false;
      const lignes = [
        c.adresse && ['Adresse', esc(c.adresse)],
        c.telephone && ['Téléphone', `<a href="tel:${esc(c.telephone.replace(/\s/g, ''))}">${esc(c.telephone)}</a>`],
        c.email && ['E-mail', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`],
        c.facebook && ['Facebook', `<a href="${esc(c.facebook)}" target="_blank" rel="noopener">Notre page</a>`],
      ].filter(Boolean);
      $('bloc-contact').innerHTML = `<div><h2 class="titre-section">Contact</h2>${c.texte ? `<p>${esc(c.texte)}</p>` : ''}</div>
        <dl>${lignes.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
    }
  }

  /* ---------- Import d'un GPX par glisser-déposer ---------- */
  const depot = $('depot');
  let compteurDrag = 0;
  document.addEventListener('dragenter', e => { if (e.dataTransfer?.types?.includes('Files')) { compteurDrag++; depot.classList.add('actif'); } });
  document.addEventListener('dragleave', () => { compteurDrag = Math.max(0, compteurDrag - 1); if (!compteurDrag) depot.classList.remove('actif'); });
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', async e => {
    e.preventDefault(); compteurDrag = 0; depot.classList.remove('actif');
    const fichiers = [...(e.dataTransfer?.files || [])].filter(f => /\.gpx$/i.test(f.name));
    let dernier = null;
    for (const f of fichiers) {
      try {
        const lu = lireGPX(await f.text());
        nbImports++;
        const p = {
          id: 'import-' + nbImports, nom: lu.nom || f.name.replace(/\.gpx$/i, ''), difficulte: 'import',
          depart: '', description: `Fichier importé localement : ${f.name}. Il n'est visible que dans votre navigateur.`,
          pts: lu.pts, wpts: lu.wpts, urlGpx: URL.createObjectURL(f),
        };
        p.stats = calculer(p.pts); p.stats.aDPlus = p.stats.aAlti;
        parcours.push(p); dessinerSurCarte(p); dernier = p;
      } catch (err) { montrerErreur(`${f.name} : ${err.message}`); }
    }
    if (dernier) { rendreFiltres(); rendreListe(); location.hash = dernier.id; }
  });

  function montrerErreur(msg) { const el = $('erreur'); el.hidden = false; el.textContent = msg; }

  /* ---------- Chargement ---------- */
  async function demarrer() {
    let conf;
    try {
      const r = await fetch('parcours.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      conf = await r.json();
    } catch (err) {
      montrerErreur(location.protocol === 'file:'
        ? "Le site doit être servi par un serveur web (même local) : ouvrir index.html directement depuis le disque ne permet pas de lire parcours.json. Voir LISEZMOI.md."
        : 'Impossible de charger parcours.json.');
      installerFonds(carte);
      chargementFini = true;
      $('chargement-carte').hidden = true;
      carte.setView([45.97, 3.73], 12);
      return;
    }
    site = conf.site || {};
    if (site.zooms) for (const k of Object.keys(Z)) if (Number.isFinite(site.zooms[k])) Z[k] = site.zooms[k];
    activerScan25(site.cleIgnScan25);
    installerFonds(carte);
    if (Array.isArray(site.seuilsDenivele) && site.seuilsDenivele.length === 3) seuils = site.seuilsDenivele.map(Number);
    $('site-nom').textContent = insecableTiret(site.nom || 'Espace VTT');
    $('site-sous-titre').textContent = site.sousTitre || '';
    document.title = site.nom || document.title;

    // lit un GPX ; null s'il n'est pas (encore) déposé. Réessaie avec l'autre forme des accents
    // (macOS enregistre parfois « é » en deux caractères, ce qui change le nom du fichier en ligne)
    async function chargerGpx(chemin) {
      const essais = [...new Set([chemin, chemin.normalize('NFD'), chemin.normalize('NFC')])];
      for (const e of essais) {
        const r = await fetch(encodeURI(e));
        if (r.ok) return r.text();
      }
      return null;
    }
    // couleur = difficulté musculaire (champ "couleur", ancien nom "difficulte") ;
    // couleurVAE = difficulté en VTT à assistance électrique, ne change pas la couleur du tracé
    function niveaux(p, dPlus) {
      const choisie = String(p.couleur || p.difficulte || '').trim().toLowerCase();
      const connue = NIVEAUX.includes(choisie);
      if (p.couleur && !connue) montrerErreur(`Parcours « ${p.nom} » : couleur « ${p.couleur} » inconnue (vert, bleu, rouge ou noir).`);
      const vae = String(p.couleurVAE || '').trim().toLowerCase();
      if (vae && !NIVEAUX.includes(vae)) montrerErreur(`Parcours « ${p.nom} » : couleurVAE « ${p.couleurVAE} » inconnue (vert, bleu, rouge ou noir).`);
      return { difficulte: connue ? choisie : difficulteAuto(dPlus || 0), couleurAuto: !connue, vae: NIVEAUX.includes(vae) ? vae : null };
    }
    const resultats = await Promise.all((conf.parcours || []).map(async p => {
      let texte = null;
      try { texte = p.gpx ? await chargerGpx(p.gpx) : null; } catch { texte = null; }
      if (texte === null) return { ...p, ...niveaux(p, p.denivele), sansTrace: true };
      try {
        const lu = lireGPX(texte);
        const stats = calculer(lu.pts);
        // D+ affiché : la valeur officielle du tableau (champ "denivele") si elle existe,
        // sinon celle calculée depuis le GPX. Le profil reste dessiné à partir du GPX.
        stats.dPlusGpx = stats.dPlus;
        if (Number.isFinite(p.denivele)) stats.dPlus = p.denivele;
        // une boucle revient à son point de départ : autant de descente que de montée
        if (Number.isFinite(p.denivele) && stats.boucle) stats.dMoins = p.denivele;
        stats.aDPlus = stats.aAlti || Number.isFinite(p.denivele);
        return { ...p, ...niveaux(p, stats.dPlus), pts: lu.pts, wpts: lu.wpts, stats, urlGpx: p.gpx };
      } catch (err) { montrerErreur(`Parcours « ${p.nom} » (${p.gpx}) : ${err.message}`); return null; }
    }));
    const tri = (a, b) => (ORDRE[a.difficulte] || 9) - (ORDRE[b.difficulte] || 9) || (a.numero || 0) - (b.numero || 0);
    aVenir = resultats.filter(p => p && p.sansTrace).sort(tri);
    parcours = resultats.filter(p => p && !p.sansTrace)
      .sort((a, b) => (ORDRE[a.difficulte] || 9) - (ORDRE[b.difficulte] || 9) || (a.numero || 0) - (b.numero || 0));
    stations = Array.isArray(conf.stations) ? conf.stations : [];
    parcours.forEach(dessinerSurCarte);
    await chargerLiaisons(chargerGpx);
    totaux(); rendreFiltres(); rendreListe();
    $('pied-nom').textContent = insecableTiret(site.nom || '');

    let acc = {};
    try { const r = await fetch('accueil.json', { cache: 'no-cache' }); if (r.ok) acc = await r.json(); }
    catch (err) { montrerErreur('accueil.json illisible : ' + err.message); }
    rendreAccueil(acc);
    chargementFini = true;
    $('chargement-carte').hidden = true;
    router();
  }
  demarrer();
}
