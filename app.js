/* Espace VTT des Bois Noirs — carte des parcours à partir de fichiers GPX.
   Données : parcours.json (liste des parcours) + dossier gpx/.            */
{
  const DIFF = {
    vert:   { label: 'Vert',        couleur: '#2e9b48' },
    bleu:   { label: 'Bleu',        couleur: '#1f6fd1' },
    rouge:  { label: 'Rouge',       couleur: '#d8312a' },
    noir:   { label: 'Noir',        couleur: '#1b1b1b' },
    import: { label: 'GPX importé', couleur: '#8a4fd8' },
  };
  const NIVEAUX = ['vert', 'bleu', 'rouge', 'noir'];
  let seuils = [400, 800, 1300]; // D+ en m : vert < 400 ≤ bleu < 800 ≤ rouge < 1300 ≤ noir

  // couleur déduite du dénivelé positif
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
  const OSM = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtKm = m => (m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const fmtInt = n => Math.round(n).toLocaleString('fr-FR');

  let site = {};
  let parcours = [];
  let filtre = 'tous';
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
    const h = p.stats.distance / 1000 / 13 + p.stats.dPlus / 650;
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
  const carte = L.map('carte', { zoomControl: true });
  L.tileLayer(OSM, { maxZoom: 18, attribution: ATTR }).addTo(carte);
  const calques = {};

  function dessinerSurCarte(p) {
    const ll = p.pts.map(q => [q.lat, q.lon]);
    const coul = DIFF[p.difficulte]?.couleur || '#555';
    const fond = L.polyline(ll, { color: '#fff', weight: 8, opacity: .9 });
    const trait = L.polyline(ll, { color: coul, weight: 4.5, opacity: .95 });
    const depart = L.circleMarker(ll[0], { radius: 7, color: '#fff', weight: 2, fillColor: coul, fillOpacity: 1 });
    const nbFleches = Math.max(3, Math.min(10, Math.round(p.stats.distance / 5000)));
    const groupe = L.featureGroup([fond, trait, ...fleches(p.pts, coul, nbFleches), depart]);
    groupe.bindTooltip(`${p.numero ? p.numero + ' · ' : ''}${esc(p.nom)} — ${fmtKm(p.stats.distance)} km`, { sticky: true, className: 'tt' });
    groupe.on('click', () => { location.hash = p.id; });
    groupe.on('mouseover', () => surligner(p.id, true));
    groupe.on('mouseout', () => surligner(p.id, false));
    calques[p.id] = { groupe, fond, trait };
  }

  function surligner(id, oui) {
    const c = calques[id];
    if (c) {
      c.trait.setStyle({ weight: oui ? 7 : 4.5 });
      c.fond.setStyle({ weight: oui ? 11 : 8 });
      if (oui) { c.fond.bringToFront(); c.trait.bringToFront(); }
    }
    const lien = document.querySelector(`.liste a[data-id="${CSS.escape(id)}"]`);
    if (lien) lien.classList.toggle('survol', oui);
  }

  function visibles() {
    const q = $('recherche').value.trim().toLowerCase();
    return parcours.filter(p =>
      (filtre === 'tous' || p.difficulte === filtre) &&
      (!q || [p.nom, p.depart, p.numero].join(' ').toLowerCase().includes(q)));
  }

  function rendreFiltres() {
    const nb = d => parcours.filter(p => p.difficulte === d).length;
    const types = ['tous', 'vert', 'bleu', 'rouge', 'noir'].concat(nbImports ? ['import'] : []);
    $('filtres').innerHTML = types.map(d => {
      const lab = d === 'tous' ? `Tous (${parcours.length})` : `${esc(DIFF[d].label)} (${nb(d)})`;
      const pas = d === 'tous' ? '' : `<i style="background:${DIFF[d].couleur}"></i>`;
      const titre = NIVEAUX.includes(d) ? ` title="${plage(d)}"` : '';
      return `<button type="button" data-f="${d}" aria-pressed="${filtre === d}"${titre}>${pas}${lab}</button>`;
    }).join('');
    $('legende').innerHTML = '<em>Couleur selon le dénivelé positif :</em>' +
      NIVEAUX.map(d => `<span><i style="background:${DIFF[d].couleur}"></i>${plage(d).replace('D+ ', '')}</span>`).join('');
  }

  function rendreListe() {
    const liste = visibles();
    $('liste').innerHTML = liste.length ? liste.map(p => `
      <li><a href="#${esc(p.id)}" data-id="${esc(p.id)}">
        <span class="num" style="background:${DIFF[p.difficulte]?.couleur || '#555'}">${esc(p.numero ?? '')}</span>
        <span><strong>${esc(p.nom)}</strong>
        <small>${fmtKm(p.stats.distance)} km · ${p.stats.aAlti ? 'D+ ' + fmtInt(p.stats.dPlus) + ' m · ' : ''}${esc(duree(p))}</small></span>
      </a></li>`).join('') : '<li class="vide">Aucun parcours ne correspond.</li>';
    const ids = new Set(liste.map(p => p.id));
    for (const p of parcours) {
      const g = calques[p.id]?.groupe;
      if (!g) continue;
      if (ids.has(p.id)) g.addTo(carte); else g.remove();
    }
  }

  function totaux() {
    const km = parcours.filter(p => p.difficulte !== 'import').reduce((s, p) => s + p.stats.distance, 0);
    const n = parcours.filter(p => p.difficulte !== 'import').length;
    $('totaux').innerHTML = `<b>${n}</b> parcours · <b>${fmtInt(km / 1000)}</b> km de parcours`;
  }

  function cadrerTout() {
    const g = L.featureGroup(visibles().map(p => calques[p.id].groupe));
    if (g.getLayers().length) carte.fitBounds(g.getBounds(), { padding: [30, 30] });
    else if (site.centre) carte.setView(site.centre, site.zoom || 12);
  }

  $('filtres').addEventListener('click', e => {
    const b = e.target.closest('button[data-f]');
    if (!b) return;
    filtre = b.dataset.f;
    rendreFiltres(); rendreListe(); cadrerTout();
  });
  $('recherche').addEventListener('input', rendreListe);
  $('liste').addEventListener('mouseover', e => { const a = e.target.closest('a[data-id]'); if (a) surligner(a.dataset.id, true); });
  $('liste').addEventListener('mouseout', e => { const a = e.target.closest('a[data-id]'); if (a) surligner(a.dataset.id, false); });

  /* ---------- Fiche détail ---------- */
  let mini = null, miniCalque = null, curseur = null, courant = null;

  function afficherDetail(p) {
    courant = p;
    const d = DIFF[p.difficulte] || DIFF.import;
    montrerVue('detail');
    document.title = `${p.nom} — ${site.nom || 'Espace VTT'}`;
    $('d-pastille').style.background = d.couleur;
    $('d-pastille').textContent = p.numero ?? '';
    $('d-nom').textContent = p.nom;
    const libelle = NIVEAUX.includes(p.difficulte) && p.couleurAuto ? `${d.label} (${plage(p.difficulte)})` : d.label;
    $('d-meta').textContent = [libelle, p.depart && 'Départ : ' + p.depart, p.balisage, p.stats.boucle ? 'Boucle' : 'Aller simple'].filter(Boolean).join(' · ');
    const s = p.stats;
    const cases = [
      ['Distance', fmtKm(s.distance), 'km'],
      ['Dénivelé +', s.aAlti ? fmtInt(s.dPlus) : '—', s.aAlti ? 'm' : ''],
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
      L.tileLayer(OSM, { maxZoom: 18, attribution: ATTR }).addTo(mini);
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

  let carteCadree = false;
  function afficherCarte() {
    courant = null;
    montrerVue('carte');
    document.title = `Carte des parcours — ${site.nom || 'Espace VTT'}`;
    requestAnimationFrame(() => {
      carte.invalidateSize();
      if (!carteCadree) { cadrerTout(); carteCadree = true; } // la carte était cachée au chargement
    });
  }

  function afficherAccueil(section) {
    courant = null;
    montrerVue('accueil');
    document.title = site.nom || 'Espace VTT';
    const cible = section && document.getElementById(section);
    if (cible && !cible.hidden) requestAnimationFrame(() => cible.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    else window.scrollTo(0, 0);
  }

  // une seule vue visible à la fois ; la vidéo ne tourne que sur l'accueil
  function montrerVue(nom) {
    $('vue-accueil').hidden = nom !== 'accueil';
    $('vue-carte').hidden = nom !== 'carte';
    $('vue-detail').hidden = nom !== 'detail';
    document.body.dataset.vue = nom;
    const hash = location.hash.slice(1) || 'accueil';
    for (const a of document.querySelectorAll('.menu a')) {
      const actif = a.dataset.vue === hash || (nom === 'carte' && a.dataset.vue === 'carte') ||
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
    if (!p.stats.aAlti) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Ce GPX ne contient pas d'altitudes.</text>`; geo = null; return; }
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
    const p = parcours.find(x => x.id === id);
    if (p) return afficherDetail(p);
    afficherAccueil(id && id !== 'accueil' ? id : null);
  }
  window.addEventListener('hashchange', router);

  /* ---------- Accueil ---------- */
  let videoEnPause = false;
  {
    const v = $('hero-video'), b = $('hero-pause');
    const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // 1080p seulement pour les grands écrans ; 720p (plus léger) ailleurs
    const pixels = window.innerWidth * (window.devicePixelRatio || 1);
    v.src = window.innerWidth < 760 || pixels < 1400 ? 'media/bandeau-mobile.mp4' : 'media/bandeau.mp4';
    if (reduit) { videoEnPause = true; v.removeAttribute('autoplay'); v.pause?.(); }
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
  }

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

  function rendreAccueil(acc) {
    const b = acc.bandeau || {};
    $('hero-titre').textContent = b.titre || site.nom || 'Espace VTT';
    $('hero-accroche').textContent = b.accroche || site.sousTitre || '';
    const reels = parcours.filter(p => p.difficulte !== 'import');
    const km = reels.reduce((s, p) => s + p.stats.distance, 0) / 1000;
    const dp = reels.reduce((s, p) => s + p.stats.dPlus, 0);
    $('hero-chiffres').innerHTML = [
      /* [reels.length, reels.length > 1 ? 'parcours' : 'parcours'],
      [fmtInt(km), 'km de pistes'],
      [fmtInt(dp), 'm de dénivelé cumulé'], Corrigé LP */
      [78, reels.length > 1 ? 'parcours' : 'parcours'],
      [1600, 'km de pistes'],
      [45214, 'm de dénivelé cumulé'],
    ].map(([v, l]) => `<li><b>${v}</b>${l}</li>`).join('');

    $('cartes-parcours').innerHTML = reels.map(p => {
      const d = DIFF[p.difficulte];
      return `<a class="carte-parcours" href="#${esc(p.id)}" style="--c:${d.couleur}">
        <span class="cp-tete"><span class="cp-pastille">${esc(p.numero ?? '')}</span><span class="cp-niveau">${esc(d.label)}</span></span>
        <strong>${esc(p.nom)}</strong>
        <span class="cp-chiffres"><span><b>${fmtKm(p.stats.distance)}</b> km</span><span><b>${p.stats.aAlti ? fmtInt(p.stats.dPlus) : '—'}</b> m D+</span><span><b>${esc(duree(p))}</b></span></span>
        <span class="cp-profil">${miniProfil(p)}</span>
        <span class="cp-lien">Voir la fiche →</span>
      </a>`;
    }).join('');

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
        p.stats = calculer(p.pts);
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
      carte.setView([45.97, 3.73], 12);
      return;
    }
    site = conf.site || {};
    if (Array.isArray(site.seuilsDenivele) && site.seuilsDenivele.length === 3) seuils = site.seuilsDenivele.map(Number);
    $('site-nom').textContent = site.nom || 'Espace VTT';
    $('site-sous-titre').textContent = site.sousTitre || '';
    document.title = site.nom || document.title;

    const resultats = await Promise.all((conf.parcours || []).map(async p => {
      try {
        const r = await fetch(p.gpx);
        if (!r.ok) throw new Error('fichier introuvable (' + r.status + ')');
        const lu = lireGPX(await r.text());
        const stats = calculer(lu.pts);
        // "difficulte" dans parcours.json force la couleur ; sinon elle vient du dénivelé
        const force = NIVEAUX.includes(p.difficulte);
        return { ...p, difficulte: force ? p.difficulte : difficulteAuto(stats.dPlus), couleurAuto: !force,
                 pts: lu.pts, wpts: lu.wpts, stats, urlGpx: p.gpx };
      } catch (err) { montrerErreur(`Parcours « ${p.nom} » (${p.gpx}) : ${err.message}`); return null; }
    }));
    parcours = resultats.filter(Boolean)
      .sort((a, b) => (ORDRE[a.difficulte] || 9) - (ORDRE[b.difficulte] || 9) || (a.numero || 0) - (b.numero || 0));
    parcours.forEach(dessinerSurCarte);
    totaux(); rendreFiltres(); rendreListe();
    $('pied-nom').textContent = site.nom || '';

    let acc = {};
    try { const r = await fetch('accueil.json', { cache: 'no-cache' }); if (r.ok) acc = await r.json(); }
    catch (err) { montrerErreur('accueil.json illisible : ' + err.message); }
    rendreAccueil(acc);
    router();
  }
  demarrer();
}
