/* Pages « École VTT des Bois Noirs » (ecole.html) et « Manifestations » (manifestations.html).
   Contenu : ecole.json et manifestations.json. Script léger, sans carte. */
{
  const NOM_SITE = 'Espace VTT-FFC du Massif des Bois Noirs';
  const $ = id => document.getElementById(id) || (console.warn(`Élément #${id} absent`), document.createElement('div'));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtInt = n => Math.round(n).toLocaleString('fr-FR');
  const insecable = t => t.replace(/(\d{2}) (?=\d{2})/g, '$1\u00a0');

  // hauteur de l'en-tête (pour la barre d'onglets qui reste visible en haut)
  {
    const entete = document.querySelector('.top');
    const maj = () => document.documentElement.style.setProperty('--haut-entete', (entete?.offsetHeight || 70) + 'px');
    maj(); window.addEventListener('resize', maj);
  }

  /* ---------- École VTT des Bois Noirs (contenu : ecole.json) ---------- */
  const ONGLETS = ['agenda', 'competitions', 'reseaux', 'contact'];
  let ecole = {};
  const lienSur = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : '';   // liens web uniquement
  const jourIso = d => String(d || '').slice(0, 10);
  const aujourdhui = () => new Date().toISOString().slice(0, 10);
  function dateLisible(debut, fin) {
    const f = s => { const t = new Date(s + 'T12:00:00'); return isNaN(t) ? esc(s) : t.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
    return fin && fin !== debut ? `du ${f(debut)} au ${f(fin)}` : f(debut);
  }
  function carteEvenement(e, passe) {
    const lien = lienSur(e.lien), res = lienSur(e.resultats);
    return `<article class="evenement${passe ? ' passe' : ''}">
      <p class="ev-date">${dateLisible(jourIso(e.date), jourIso(e.dateFin))}${e.heure ? ' · ' + esc(e.heure) : ''}</p>
      <h3>${esc(e.titre)}</h3>
      ${e.lieu || e.categorie ? `<p class="ev-lieu">${[e.lieu, e.categorie].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
      ${e.texte ? `<p>${esc(e.texte)}</p>` : ''}
      ${lien || res ? `<p class="ev-liens">${lien ? `<a href="${esc(lien)}" target="_blank" rel="noopener">${passe ? 'Voir la page' : 'Infos et inscription'} →</a>` : ''}${res ? `<a href="${esc(res)}" target="_blank" rel="noopener">Résultats →</a>` : ''}</p>` : ''}
    </article>`;
  }
  // liste à venir / passés (les passés dans un bloc repliable)
  function listeDatee(items, vide) {
    const auj = aujourdhui();
    const tries = (items || []).filter(e => e && e.titre).sort((a, b) => jourIso(a.date).localeCompare(jourIso(b.date)));
    const avenir = tries.filter(e => jourIso(e.dateFin || e.date) >= auj);
    const passes = tries.filter(e => jourIso(e.dateFin || e.date) < auj).reverse();
    let html = avenir.length ? `<div class="evenements">${avenir.map(e => carteEvenement(e, false)).join('')}</div>` : `<p class="vide-onglet">${vide}</p>`;
    if (passes.length) html += `<details class="passes"><summary>Rendez-vous passés (${passes.length})</summary><div class="evenements">${passes.map(e => carteEvenement(e, true)).join('')}</div></details>`;
    return html;
  }
  function rendreEcole() {
    $('ecole-titre').textContent = ecole.titre || 'École VTT des Bois Noirs';
    $('ecole-intro').textContent = ecole.intro || '';
    $('panneau-agenda').innerHTML = `<h2>Agenda</h2>` + listeDatee(ecole.agenda, 'Aucun rendez-vous annoncé pour le moment.');
    $('panneau-competitions').innerHTML = `<h2>Compétitions</h2>` + listeDatee(ecole.competitions, 'Aucune compétition annoncée pour le moment.');
    const res = (ecole.reseaux || []).filter(r => r && r.nom && lienSur(r.url));
    $('panneau-reseaux').innerHTML = `<h2>Réseaux sociaux</h2>` + (res.length
      ? `<div class="reseaux">${res.map(r => `<a class="reseau" href="${esc(lienSur(r.url))}" target="_blank" rel="noopener"><strong>${esc(r.nom)}</strong>${r.texte ? `<span>${esc(r.texte)}</span>` : ''}<small>${esc(lienSur(r.url).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))}</small></a>`).join('')}</div>`
      : '<p class="vide-onglet">Les réseaux sociaux de l\'école seront bientôt indiqués ici.</p>');
    const c = ecole.contact || {};
    const lignes = [
      c.responsable && ['Responsable', esc(c.responsable)],
      c.adresse && ['Adresse', esc(c.adresse)],
      c.telephone && ['Téléphone', `<a href="tel:${esc(c.telephone.replace(/\s/g, ''))}">${esc(insecable(c.telephone))}</a>`],
      c.email && ['E-mail', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`],
    ].filter(Boolean);
    $('panneau-contact').innerHTML = `<h2>Contact</h2>${c.texte ? `<p class="contact-texte">${esc(c.texte)}</p>` : ''}` + (lignes.length
      ? `<dl class="contact-ecole">${lignes.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`
      : '<p class="vide-onglet">Coordonnées à venir.</p>');
  }
  function afficherEcole(onglet) {
    if (!ONGLETS.includes(onglet)) onglet = 'agenda';
    for (const o of ONGLETS) {
      const actif = o === onglet;
      $('panneau-' + o).hidden = !actif;
      $('onglet-' + o).setAttribute('aria-selected', String(actif));
      if (actif) $('onglet-' + o).setAttribute('aria-current', 'page'); else $('onglet-' + o).removeAttribute('aria-current');
    }
    document.title = `${ecole.titre || 'École VTT des Bois Noirs'} — ${NOM_SITE}`;
  }

  /* ---------- Manifestations (contenu : manifestations.json) ---------- */
  let manif = {};
  const manifs = () => (manif.manifestations || []).filter(m => m && m.id && m.titre);
  const idSur = t => String(t).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  // blocs d'une manifestation : titre, textes et tableaux (colonnes + lignes)
  const tableauManif = t => `${t.titre ? `<h4>${esc(t.titre)}</h4>` : ''}<div class="manif-tableau"><table>
      <thead><tr>${(t.colonnes || []).map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${(t.lignes || []).map(l => `<tr>${l.map((v, i) => i ? `<td data-c="${esc((t.colonnes || [])[i])}">${esc(v) || '–'}</td>` : `<th scope="row">${esc(v)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const sectionManif = s => `<section class="manif-section"><h3>${esc(s.titre)}</h3>${s.sousTitre ? `<p class="ev-date">${esc(s.sousTitre)}</p>` : ''}${
    (s.paragraphes || []).map(t => `<p class="manif-texte">${esc(t)}</p>`).join('')}${(s.tableaux || []).map(tableauManif).join('')}</section>`;
  function rendreManif() {
    $('manif-titre').textContent = manif.titre || 'Manifestations';
    $('manif-intro').textContent = manif.intro || '';
    const ms = manifs();
    $('manif-onglets').innerHTML = ms.map(m => `<a href="#${idSur(m.id)}" role="tab" id="onglet-m-${idSur(m.id)}" data-m="${idSur(m.id)}">${esc(m.titre)}</a>`).join('');
    $('manif-panneaux').innerHTML = ms.length ? ms.map(m => {
      const date = jourIso(m.date) ? dateLisible(jourIso(m.date), jourIso(m.dateFin)) : '';
      const quand = [date, m.lieu && esc(m.lieu)].filter(Boolean).join(' · ');
      const infos = (m.infos || []).filter(i => i && i.titre);
      const parcoursM = (m.parcours || []).filter(x => x && x.nom);
      const insc = lienSur(m.lienInscription), page = lienSur(m.lienPage);
      const km = v => Number.isFinite(+v) && v !== '' && v != null ? `${Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` : '';
      const corps = [
        quand && `<p class="ev-date">${quand}</p>`,
        ...(m.paragraphes || []).map(t => `<p class="manif-texte">${esc(t)}</p>`),
        infos.length && `<dl class="manif-infos">${infos.map(i => `<div><dt>${esc(i.titre)}</dt><dd>${esc(i.texte || '')}</dd></div>`).join('')}</dl>`,
        ...(m.sections || []).filter(s => s && s.titre).map(sectionManif),
        parcoursM.length && `<h3>Parcours</h3><table class="manif-parcours"><tbody>${parcoursM.map(x => `<tr><td class="nom">${esc(x.nom)}</td><td class="km">${km(x.distance)}</td><td class="dp">${x.denivele ? fmtInt(x.denivele) + ' m D+' : ''}</td><td class="dl">${x.gpx ? `<a href="${esc(x.gpx)}" download>GPX</a>` : ''}</td></tr>`).join('')}</tbody></table>`,
        (insc || page) && `<p class="manif-actions">${insc ? `<a class="bouton" href="${esc(insc)}" target="_blank" rel="noopener">S'inscrire</a>` : ''}${page ? `<a class="bouton secondaire" href="${esc(page)}" target="_blank" rel="noopener">${esc(m.texteLienPage || 'En savoir plus')}</a>` : ''}</p>`,
        m.contact && `<p class="manif-contact"><strong>Contact :</strong> ${insecable(esc(m.contact))}</p>`,
      ].filter(Boolean).join('');
      return `<div class="panneau-onglet" role="tabpanel" id="panneau-m-${idSur(m.id)}" aria-labelledby="onglet-m-${idSur(m.id)}" hidden><h2>${esc(m.titre)}</h2>${corps || '<p class="vide-onglet">Informations à venir.</p>'}</div>`;
    }).join('') : '<p class="vide-onglet">Aucune manifestation annoncée pour le moment.</p>';
  }
  function afficherManif(onglet) {
    const ms = manifs().map(m => idSur(m.id));
    if (!ms.includes(onglet)) onglet = ms[0];
    for (const id of ms) {
      const actif = id === onglet;
      $('panneau-m-' + id).hidden = !actif;
      $('onglet-m-' + id).setAttribute('aria-selected', String(actif));
    }
    document.title = `${manif.titre || 'Manifestations'} — ${NOM_SITE}`;
  }


  async function lire(fichier) {
    try { const r = await fetch(fichier, { cache: 'no-cache' }); if (r.ok) return await r.json(); }
    catch (err) { console.warn(fichier + ' illisible :', err); }
    if (location.protocol === 'file:') { const e = $('erreur'); e.hidden = false; e.textContent = "Le site doit être servi par un serveur web (même local) pour lire " + fichier + ". Voir LISEZMOI.md."; }
    return {};
  }
  const page = document.body.dataset.page;
  const onglet = () => decodeURIComponent(location.hash.slice(1));
  (async () => {
    if (page === 'ecole') {
      ecole = await lire('ecole.json');
      rendreEcole(); afficherEcole(onglet() || 'agenda');
      window.addEventListener('hashchange', () => afficherEcole(onglet() || 'agenda'));
    } else if (page === 'manifestations') {
      manif = await lire('manifestations.json');
      rendreManif(); afficherManif(onglet());
      window.addEventListener('hashchange', () => afficherManif(onglet()));
    }
  })();
}
