// Console : Atelier des formats. Trois niveaux séparés : brouillon (privé), essai (ce navigateur seulement), publication (confirmée).
// L'Atelier règle la présentation d'Aura. Il n'a aucun lien avec les réponses, les modèles d'IA ni les données des personnes.
import { existe, nomApparence, personnel } from '../src/apparences.js';
import { COULEURS, couleursDe, format, FORMATS, illisible, normaliser, PAGES, PALETTES, REGLAGES } from '../src/formats.js';
import { esc } from '../src/markdown.js';

const ETATS = { preparation: 'En préparation', experimentation: 'En expérimentation', pret: 'Prêt' };
const quand = (iso) => (iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Abidjan' }).format(new Date(iso)) : '');
const copie = (x) => JSON.parse(JSON.stringify(x)), memes = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TAILLES = { mobile: [390, 780], ordinateur: [1280, 800] };

export async function vueAtelier(el, { api, toast }) {
  const $ = (s) => el.querySelector(s);
  let [{ actuelle, precedentes }, { formats }] = await Promise.all([api('apparence_lire'), api('formats_lire')]);
  let edition = null, enregistre = null, sombreEdite = false;
  const vue = { appareil: innerWidth < 700 ? 'mobile' : 'ordinateur', theme: 'light', page: 'accueil', id: format(actuelle.id ?? actuelle) ? actuelle : 'infinity' };
  const valeurDe = (b) => ({ id: b.id, nom: b.nom, reglages: b.reglages });
  // Un modèle publié tel quel est un simple nom ; un format personnalisé part avec tous ses réglages.
  const canon = (v) => (personnel(v) ? { id: v.id, nom: v.nom, reglages: normaliser(v.reglages, v.id) } : v), enLigne = (v) => memes(canon(v), canon(actuelle));

  // ----- Aperçu : la vraie page d'Aura dans un cadre, avec des données d'exemple -----
  const cadreHtml = () => `<div class="at-apercu"><div class="at-barre">${[['appareil', [['mobile', 'Téléphone'], ['ordinateur', 'Ordinateur']]], ['theme', [['light', 'Clair'], ['dark', 'Sombre']]], ['page', [['accueil', 'Accueil'], ['discussion', 'Discussion'], ['page', 'Page']]]].map(([k, l]) => `<div class="at-choix" role="group" aria-label="${{ appareil: 'Appareil', theme: 'Lumière', page: 'Écran' }[k]}">${l.map(([v, n]) => `<button type="button" data-vue="${k}" data-v="${v}" aria-pressed="${vue[k] === v}">${n}</button>`).join('')}</div>`).join('')}</div>
      <div class="at-scene" id="atScene"><iframe id="atCadre" src="/?cadre=1" title="Aperçu du format"></iframe></div><p class="small muted" id="atLegende"></p></div>`;
  let pret = false;
  function envoyer() {
    const v = edition ? valeurDe(edition) : vue.id, r = edition?.reglages ?? normaliser(v.reglages, v.id ?? v), theme = r.mode === 'choix' ? vue.theme : r.mode;
    if ($('#atLegende')) $('#atLegende').textContent = `${edition?.nom ?? nomApparence(v)}${r.mode === 'choix' ? '' : r.mode === 'light' ? ', toujours clair' : ', toujours sombre'}. Données d’exemple.`;
    if (pret) $('#atCadre')?.contentWindow.postMessage({ type: 'aura-cadre', valeur: copie(v), theme, vue: vue.page }, location.origin);
  }
  function mesurer() {
    const s = $('#atScene'), f = $('#atCadre'); if (!s || !f) return; const [l, h] = TAILLES[vue.appareil], max = edition && innerWidth < 1000 ? innerHeight * .4 : 640, e = Math.min(s.clientWidth / l, max / h, 1);
    f.style.width = `${l}px`; f.style.height = `${h}px`; f.style.transform = `scale(${e})`; f.style.marginLeft = `${Math.max(0, (s.clientWidth - l * e) / 2)}px`; s.style.height = `${h * e}px`; f.dataset.appareil = vue.appareil;
  }
  const recevoir = (e) => { if (!el.isConnected) return removeEventListener('message', recevoir); if (e.origin === location.origin && e.source === $('#atCadre')?.contentWindow && e.data?.type === 'aura-cadre-pret') { pret = true; envoyer(); } };
  addEventListener('message', recevoir); new ResizeObserver(mesurer).observe(el);

  // ----- Bibliothèque -----
  const tag = (v, reste = '') => (enLigne(v) ? '<span class="tag local">En ligne</span>' : reste);
  const carte = (f) => `<article class="app-carte" data-id="${f.id}" ${enLigne(f.id) ? 'data-active' : ''}><img src="/assets/apparences/${f.id}.webp" alt="Accueil du modèle ${esc(f.nom)}" width="300" height="600" loading="lazy">
      <h3>${esc(f.nom)} ${tag(f.id)}</h3><p class="small"><strong>${esc(f.role)}</strong></p><p class="small muted">${esc(f.detail)}</p>
      <div class="app-actions"><button type="button" class="btn" data-a="apercu">Aperçu</button><button type="button" class="btn" data-a="creer">Personnaliser</button><button type="button" class="btn" data-a="essai">Tester</button><button type="button" class="btn primary" data-a="publier" ${enLigne(f.id) ? 'disabled' : ''}>${enLigne(f.id) ? 'En ligne' : 'Appliquer'}</button></div></article>`;
  const mien = (b) => `<li class="at-mien" data-cle="${b.cle}"><span class="at-teintes" aria-hidden="true">${['fond', 'carte', 'conversation', 'bouton'].map((k) => `<i style="background:${couleursDe(normaliser(b.reglages, b.id), b.reglages.mode === 'dark')[k]}"></i>`).join('')}</span><div><strong>${esc(b.nom)}</strong> ${tag(valeurDe(b), `<span class="tag">${ETATS[b.etat]}</span>`)}<br><span class="small muted">D’après ${esc(format(b.id).nom)}, version ${b.version}, ${quand(b.modifie_le)}</span></div><button type="button" class="btn" data-a="ouvrir">Ouvrir</button></li>`;
  function bibliotheque() {
    const passees = precedentes.filter((x) => existe(x.id)).slice(0, 8), etat = (e) => formats.filter((b) => b.etat === e), futurs = (e) => FORMATS.filter((f) => f.etat === e);
    const groupe = (nom, e, vide) => `<h3>${nom}</h3>${futurs(e).map((f) => `<p><strong>${esc(f.nom)}</strong> <span class="muted small">${esc(f.detail)}</span></p>`).join('')}${etat(e).length ? `<ul class="at-liste">${etat(e).map(mien).join('')}</ul>` : futurs(e).length ? '' : `<p class="muted small">${vide}</p>`}`;
    el.innerHTML = `<section class="card"><h2>Atelier des formats</h2><p>En ligne pour tout le monde : <strong id="atActuel">${esc(nomApparence(actuelle))}</strong>.</p>${cadreHtml()}</section>
      <section class="card"><h2>Modèles disponibles</h2><div class="app-liste">${FORMATS.filter((f) => f.etat === 'disponible').map(carte).join('')}</div></section>
      <section class="card"><h2>Mes formats</h2><p class="muted small">« Personnaliser » crée un brouillon à partir d’un modèle. Vous seul le voyez tant que vous ne le publiez pas.</p>
        ${groupe('Prêts', 'pret', 'Aucun format prêt.')}${groupe('En expérimentation', 'experimentation', 'Aucun essai en cours.')}${groupe('En préparation', 'preparation', 'Aucun format en préparation.')}</section>
      <section class="card"><h2>Publications précédentes</h2>${passees.length ? `<ul class="at-liste">${passees.map((x) => `<li class="at-mien" data-passe="${precedentes.indexOf(x)}"><div><strong>${esc(nomApparence(x.id))}</strong><br><span class="small muted">${x.jusqu_au ? `En ligne jusqu’au ${quand(x.jusqu_au)}` : ''}</span></div><button type="button" class="btn" data-a="remettre" ${enLigne(x.id) ? 'disabled' : ''}>Remettre en ligne</button></li>`).join('')}</ul>` : '<p class="muted small">Les formats remplacés s’afficheront ici.</p>'}</section>`;
    apres();
  }

  // ----- Personnalisation -----
  const segment = (nom, cle, choix, v) => `<fieldset class="at-reglage"><legend>${nom}</legend><div class="at-choix">${choix.map(([k, n]) => `<button type="button" data-reglage="${cle}" data-v="${k}" aria-pressed="${v === k}">${n}</button>`).join('')}</div></fieldset>`;
  const liste = (nom, cle, choix, v) => `<label class="at-page"><span>${nom}</span><select class="select" data-reglage="${cle}">${choix.map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const change = () => !enregistre || !memes(edition, enregistre);
  function droite() {
    const r = edition.reglages, c = couleursDe(r, sombreEdite), pb = illisible(r), garde = formats.find((b) => b.cle === edition.cle);
    return `      <section class="card"><h2>${garde ? 'Modifier le format' : 'Nouveau format'}</h2><p class="muted small">D’après ${esc(format(edition.id).nom)}. ${garde ? `Version ${garde.version}${change() ? ', modifications non enregistrées' : ', enregistrée'}.` : 'Pas encore enregistré.'}</p>
        <label class="at-page"><span>Nom</span><input class="input" id="atNom" maxlength="60" value="${esc(edition.nom)}"></label>${segment('État', 'etat', Object.entries(ETATS), edition.etat)}</section>
      <section class="card"><h2>Couleurs</h2><div class="at-palettes">${Object.entries(PALETTES).map(([k, x]) => `<button type="button" data-palette="${k}" aria-pressed="${r.palette === k}"><span class="at-teintes" aria-hidden="true">${['fond', 'carte', 'conversation', 'bouton'].map((t) => `<i style="background:${x[sombreEdite ? 'sombre' : 'clair'][t]}"></i>`).join('')}</span>${x.nom}</button>`).join('')}</div>
        <div class="at-choix" role="group" aria-label="Couleurs à modifier"><button type="button" data-moment="clair" aria-pressed="${!sombreEdite}">Couleurs claires</button><button type="button" data-moment="sombre" aria-pressed="${sombreEdite}">Couleurs sombres</button></div>
        <div class="at-couleurs">${COULEURS.map(([k, n]) => `<label><input type="color" data-couleur="${k}" value="${c[k]}"><span>${n}</span></label>`).join('')}</div>
        ${Object.keys(r.couleurs[sombreEdite ? 'sombre' : 'clair']).length ? '<button type="button" class="btn" data-a="palette">Revenir aux couleurs de la palette</button>' : ''}
        <div id="atLisible" role="status">${pb.length ? `<p class="notice error"><strong>Difficile à lire.</strong> À corriger avant de publier :<br>${pb.map(esc).join('<br>')}</p>` : '<p class="small muted">Textes et boutons bien lisibles.</p>'}</div></section>
      <section class="card"><h2>Présentation</h2>${REGLAGES.map((g) => segment(g.nom, g.id, g.choix, r[g.id])).join('')}</section>
      <section class="card"><h2>Pages</h2><p class="muted small">Mélangez les modèles : par exemple l’accueil d’Orbit avec la discussion de Nexus.</p>${PAGES.map((g) => (g.choix ? liste(g.nom, `pages.${g.id}`, g.choix, r.pages[g.id]) : `<div class="at-page"><span>${g.nom}</span><span class="small muted">${g.sans}</span></div>`)).join('')}</section>
      ${garde?.versions.length ? `<section class="card"><h2>Versions</h2><ul class="at-liste">${garde.versions.map((v, i) => `<li class="at-mien"><div><strong>Version ${v.version}</strong><br><span class="small muted">${esc(v.nom)}, ${quand(v.le)}</span></div><button type="button" class="btn" data-a="version" data-i="${i}">Reprendre</button></li>`).join('')}</ul></section>` : ''}
      ${garde ? '<section class="card"><button type="button" class="btn" data-a="effacer">Supprimer ce format</button></section>' : ''}`;
  }
  function pied() {
    const pb = illisible(edition.reglages), v = valeurDe(edition);
    return `<button type="button" class="btn" data-a="garder" ${change() ? '' : 'disabled'}>Enregistrer</button><button type="button" class="btn" data-a="essai">Tester</button><button type="button" class="btn primary" data-a="publier" ${pb.length || edition.etat !== 'pret' || enLigne(v) ? 'disabled' : ''}>${enLigne(v) ? 'En ligne' : 'Publier'}</button>${edition.etat !== 'pret' ? '<span class="small muted">Passez l’état à « Prêt » pour publier.</span>' : ''}`;
  }
  function editeur() {
    sombreEdite = edition.reglages.mode === 'dark' || (edition.reglages.mode === 'choix' && vue.theme === 'dark');   // l'aperçu et les couleurs modifiées montrent le même moment
    el.innerHTML = `<div class="at-edition"><section class="card at-gauche"><button type="button" class="link-btn" data-a="retour">Retour à la bibliothèque</button>${cadreHtml()}</section><div class="at-droite">${droite()}</div><div class="at-pied">${pied()}</div></div>`;
    apres(); scrollTo(0, 0);
  }
  /** Un réglage change : les réglages sont redessinés, l'aperçu garde sa page ouverte. */
  function redessiner() {
    const d = document.activeElement?.closest('.at-droite') && document.activeElement.dataset, cle = d && Object.entries(d).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
    $('.at-droite').innerHTML = droite(); $('.at-pied').innerHTML = pied(); if (cle) $(`.at-droite ${cle}`)?.focus({ preventScroll: true }); envoyer();
  }
  function apres() { pret = false; mesurer(); envoyer(); }

  // ----- Gestes -----
  const essayer = (id) => { localStorage.setItem('aura-apercu', JSON.stringify({ id, fin: Date.now() + 30 * 60_000 })); window.open('/', '_blank', 'noopener'); };   // visible dans ce navigateur seulement
  async function publier(v, bouton) {
    if (!confirm(`Publier « ${nomApparence(v)} » pour tous les utilisateurs d’Aura ?`)) return;
    bouton.disabled = true;
    try { ({ actuelle, precedentes } = await api('apparence_appliquer', { id: v })); if (edition) redessiner(); else bibliotheque(); toast(`« ${nomApparence(v)} » est en ligne. Chaque personne le voit à sa prochaine ouverture d’Aura.`); }
    catch (e) { bouton.disabled = false; toast(e.message, true); }
  }
  const nettoyer = (b) => ({ cle: b.cle, nom: b.nom, id: b.id, etat: b.etat, reglages: normaliser(b.reglages, b.id) });
  async function garder() {
    const n = $('#atNom'); edition.nom = edition.nom.trim(); if (!edition.nom) { n.focus(); return toast('Donnez un nom à ce format.', true); }
    ({ formats } = await api('formats_garder', { format: edition })); enregistre = copie(edition); redessiner(); toast('Brouillon enregistré. Rien n’a changé pour les utilisateurs.');
  }
  const quitter = () => !change() || confirm('Quitter sans enregistrer les modifications ?');
  const fermer = () => { edition = enregistre = null; bibliotheque(); };
  el.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const d = b.dataset;
    if (d.vue) { vue[d.vue] = d.v; for (const x of el.querySelectorAll(`[data-vue="${d.vue}"]`)) x.setAttribute('aria-pressed', x === b); mesurer(); if (d.vue === 'theme' && edition) { sombreEdite = d.v === 'dark'; return redessiner(); } return envoyer(); }
    if (d.palette) { edition.reglages.palette = d.palette; edition.reglages.couleurs = { clair: {}, sombre: {} }; return redessiner(); }
    if (d.moment) { sombreEdite = d.moment === 'sombre'; vue.theme = sombreEdite ? 'dark' : 'light'; for (const x of el.querySelectorAll('[data-vue="theme"]')) x.setAttribute('aria-pressed', x.dataset.v === vue.theme); return redessiner(); }
    if (d.reglage) { if (d.reglage === 'etat') edition.etat = d.v; else edition.reglages[d.reglage] = d.v; return redessiner(); }
    const id = b.closest('[data-id]')?.dataset.id;
    try {
      if (d.a === 'apercu') { vue.id = id; envoyer(); $('.at-apercu').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (d.a === 'creer') { edition = { cle: crypto.randomUUID(), nom: `${format(id).nom} personnalisé`, id, etat: 'preparation', reglages: normaliser(null, id) }; enregistre = null; editeur(); }
      else if (d.a === 'ouvrir') { edition = nettoyer(formats.find((x) => x.cle === b.closest('[data-cle]').dataset.cle)); enregistre = copie(edition); editeur(); }
      else if (d.a === 'essai') essayer(edition ? valeurDe(edition) : id);
      else if (d.a === 'publier') { if (edition && change()) await garder(); if (!edition || !change()) await publier(edition ? copie(valeurDe(edition)) : id, $('.at-pied [data-a="publier"]') ?? b); }
      else if (d.a === 'remettre') await publier(precedentes[b.closest('[data-passe]').dataset.passe].id, b);
      else if (d.a === 'retour') { if (quitter()) fermer(); }
      else if (d.a === 'palette') { edition.reglages.couleurs[sombreEdite ? 'sombre' : 'clair'] = {}; redessiner(); }
      else if (d.a === 'garder') await garder();
      else if (d.a === 'version') { const v = formats.find((x) => x.cle === edition.cle).versions[d.i]; edition.reglages = normaliser(v.reglages, v.id ?? edition.id); edition.id = v.id ?? edition.id; edition.nom = v.nom; redessiner(); toast(`Version ${v.version} reprise. Enregistrez pour la garder.`); }
      else if (d.a === 'effacer' && confirm(`Supprimer « ${edition.nom} » et ses versions ? Ce geste est définitif.`)) { ({ formats } = await api('formats_effacer', { cle: edition.cle })); toast('Format supprimé.'); fermer(); }
    } catch (err) { toast(err.message, true); }
  };
  el.oninput = (e) => {
    const c = e.target.dataset.couleur; if (e.target.id === 'atNom') { edition.nom = e.target.value; $('.at-pied').innerHTML = pied(); return; }
    if (c) { edition.reglages.couleurs[sombreEdite ? 'sombre' : 'clair'][c] = e.target.value; envoyer(); }   // le sélecteur de couleur reste ouvert : le reste se met à jour à la fermeture
  };
  el.onchange = (e) => { const t = e.target; if (t.dataset.couleur) redessiner(); else if (t.tagName === 'SELECT' && t.dataset.reglage) { edition.reglages.pages[t.dataset.reglage.split('.')[1]] = t.value; if (t.dataset.reglage === 'pages.accueil') vuePage('accueil'); else vuePage(/discussion|creation/.test(t.dataset.reglage) ? 'discussion' : 'page'); redessiner(); } };
  function vuePage(v) { vue.page = v; for (const x of el.querySelectorAll('[data-vue="page"]')) x.setAttribute('aria-pressed', x.dataset.v === v); }
  bibliotheque();
}
