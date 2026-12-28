// Espace de travail : accueil, recherche et projets. Rien n'est inventé ici : chaque ligne vient des données de la personne, chaque bouton agit vraiment.
import { esc } from './markdown.js';

const jour = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** « Aujourd'hui », « Demain », « En retard », sinon la date. Les dates sans heure restent des jours, quel que soit le fuseau. */
export function quand(d, maintenant = new Date()) {
  const j = /^\d{4}-\d\d-\d\d$/.test(d) ? d : jour(d), auj = jour(maintenant), dem = new Date(maintenant); dem.setDate(dem.getDate() + 1);
  if (j < auj) return 'En retard'; if (j === auj) return 'Aujourd’hui'; if (j === jour(dem)) return 'Demain';
  return new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const depuis = (iso) => { const j = jour(iso), hier = new Date(); hier.setDate(hier.getDate() - 1); return j === jour(new Date()) ? 'Aujourd’hui' : j === jour(hier) ? 'Hier' : new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
export const avancement = (elements, id) => { const t = elements.filter((e) => e.genre === 'tache' && e.project_id === id), faites = t.filter((e) => e.fait).length; return { total: t.length, faites, part: t.length ? Math.round((100 * faites) / t.length) : null }; };
const plan = (t) => { const l = t.donnees?.plan ?? []; return { l, faites: l.filter((p) => p.etat !== 'a_faire').length }; };
const etatMission = (t) => { const { l, faites } = plan(t); return t.etat === 'finie' ? 'Terminée' : t.etat === 'echec' ? 'Non aboutie' : `${t.etat === 'pause' ? 'En pause' : 'En cours'}${l.length ? `, ${faites} sur ${l.length}` : ''}`; };
const jauge = (part, nom) => `<div class="es-jauge" role="progressbar" aria-label="${esc(nom)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${part}"><i style="width:${part}%"></i></div>`;
const carte = (titre, corps, plus = '') => `<section class="es-carte"><h2>${titre}</h2><div>${corps}${plus}</div></section>`;
const vide = (t) => `<p class="es-vide">${t}</p>`;
const ligne = (o, nom, note) => `<li><button type="button" class="es-ligne" data-e="${esc(o)}"><span>${esc(nom)}</span>${note ? `<small>${esc(note)}</small>` : ''}</button></li>`;
const liste = (l, sinon) => (l.length ? `<ul class="es-liste">${l.join('')}</ul>` : vide(sinon));

// ----- Accueil -----
export async function donneesAccueil(b) {
  const lu = (f) => Promise.resolve().then(f).catch(() => []), [convs, projets, elements, rappels, taches] = await Promise.all([lu(() => b.conversations()), lu(() => b.projects()), lu(() => b.elements()), lu(() => b.reminders()), lu(() => b.taches?.() ?? [])]);
  return { convs, projets, elements, rappels, taches };
}
const DEPARTS = [['panel:rapports', 'Rédiger un document'], ['panel:recherche', 'Faire une recherche'], ['panel:document', 'Analyser un document'], ['panel:apprendre', 'Suivre une formation']];
export function dessinAccueil(d) {
  const departs = `<div class="es-departs">${DEPARTS.map(([o, n]) => `<button type="button" class="btn" data-e="${o}">${n}</button>`).join('')}</div>`;
  if (!d) return departs;
  const missions = d.taches.filter((t) => t.genre === 'longue' && ['active', 'pause'].includes(t.etat)), suivies = new Set(missions.map((t) => t.conversation_id));
  const travaux = [...missions.map((t) => ligne(`mission:${t.id}`, t.titre, etatMission(t))), ...d.convs.filter((c) => !suivies.has(c.id)).map((c) => ligne(`conv:${c.id}`, c.title, depuis(c.updated_at)))].slice(0, 4);
  const dates = [...d.rappels.filter((r) => r.status === 'active').map((r) => [r.due_at, 'panel:reminders', r.title]), ...d.elements.filter((e) => e.genre === 'tache' && !e.fait && e.echeance).map((e) => [`${e.echeance}T23:59:00`, `projet:${e.project_id}:taches`, e.texte])].sort((a, b) => new Date(a[0]) - new Date(b[0])).slice(0, 4);
  
  return `${departs}<div class="es-grille">${carte('Reprendre un travail', liste(travaux, 'Vos discussions et vos recherches s’afficheront ici.'))}
    ${carte('Projets', liste(d.projets.slice(0, 4).map((p) => { const a = avancement(d.elements, p.id); return ligne(`projet:${p.id}`, p.name, a.total ? `${a.part} %` : ''); }), 'Un projet avance par étapes, avec ses décisions et ses documents.'), `<button type="button" class="btn small" data-e="${d.projets.length ? 'panel:projects' : 'panel:project-new'}">${d.projets.length ? 'Tous les projets' : 'Créer un projet'}</button>`)}
    ${carte('Prochaines échéances', liste(dates.map(([q, o, n]) => ligne(o, n, quand(q))), 'Aucune échéance. Demandez un rappel à Aura ou datez une étape de projet.'))}</div>`;
}

// ----- Recherche -----
export const SORTES = [
  { id: 'rapide', nom: 'Recherche rapide', detail: 'Une réponse courte et ses sources.', dire: (t) => `Cherche sur internet, avec les sources : ${t}`, web: true },
  { id: 'detaillee', nom: 'Recherche détaillée', detail: 'Un plan en plusieurs parties, puis un rapport complet.', dire: (t) => `Fais une recherche approfondie sur ${t}`, web: true },
  { id: 'documents', nom: 'Mes documents', detail: 'Une réponse tirée de vos fichiers.', dire: (t) => `Cherche dans mes fichiers : ${t}`, web: false },
  { id: 'comparaison', nom: 'Comparaison', detail: 'Produits, prix ou fournisseurs côte à côte.', dire: (t) => `Compare dans un tableau, avec les sources : ${t}`, web: true },
];
export async function renderRecherche(body, o) {
  const { backend, toast } = o; let sorte = 'rapide';
  const lu = (f) => Promise.resolve().then(f).catch(() => null), [taches, recentes, fichiers] = await Promise.all([lu(() => backend.taches?.() ?? []), lu(() => backend.recherches()), lu(() => backend.files())]);
  const missions = (taches ?? []).filter((t) => t.genre === 'longue');
  const montrerMission = (id) => {
    const t = missions.find((x) => x.id === id); if (!t) return; const { l, faites } = plan(t), courante = l.findIndex((p) => p.etat === 'a_faire');
    body.innerHTML = `<div class="espace"><button type="button" class="link-btn" data-retour>‹ Toutes les recherches</button><h3 class="es-titre">${esc(t.titre)}</h3><p class="es-vide">${esc(etatMission(t))}${t.etat === 'echec' && t.resultat ? ` : ${esc(t.resultat)}` : ''}</p>${l.length ? jauge(Math.round((100 * faites) / l.length), 'Avancement de la recherche') : ''}
      <div class="es-actions">${t.conversation_id && (t.derniere || faites) ? `<button type="button" class="btn primary" data-e="conv:${esc(t.conversation_id)}">${t.etat === 'finie' ? 'Lire le rapport' : 'Ouvrir la discussion'}</button>` : ''}${t.etat === 'active' ? '<button type="button" class="btn" data-pause="1">Mettre en pause</button>' : t.etat === 'pause' ? '<button type="button" class="btn" data-pause="0">Reprendre</button>' : ''}</div>
      ${carte('Plan de recherche', l.length ? `<ol class="es-plan">${l.map((p, i) => `<li data-etat="${p.etat === 'faite' ? 'faite' : p.etat === 'echouee' ? 'echouee' : i === courante && t.etat === 'active' ? 'cours' : 'attente'}"><strong>${esc(p.titre)}</strong><small>${p.etat === 'faite' ? 'Terminée' : p.etat === 'echouee' ? 'Non aboutie' : i === courante && t.etat === 'active' ? 'En cours' : 'À venir'}</small></li>`).join('')}</ol>` : vide('Aura prépare le plan.'))}</div>`;
    body.querySelector('[data-retour]').onclick = dessiner;
    const b = body.querySelector('[data-pause]'); if (b) b.onclick = async () => { b.disabled = true; try { await backend.pauseTache(t.id, b.dataset.pause === '1'); t.etat = b.dataset.pause === '1' ? 'pause' : 'active'; montrerMission(id); } catch (e) { b.disabled = false; toast(e.message, true); } };
  };
  const dessiner = () => {
    body.innerHTML = `<div class="espace"><form id="esRecherche"><label for="esSujet">Sujet de la recherche</label><textarea id="esSujet" class="textarea" rows="2" maxlength="1500" placeholder="Exemple : le marché de la maintenance industrielle"></textarea>
      <fieldset class="es-sortes"><legend>Type de recherche</legend>${SORTES.map((s) => `<label><input type="radio" name="sorte" value="${s.id}" ${s.id === sorte ? 'checked' : ''}><span><strong>${s.nom}</strong><small>${s.detail}</small></span></label>`).join('')}</fieldset>
      <p class="es-vide" id="esNote" aria-live="polite"></p><button type="submit" class="btn primary">Lancer la recherche</button></form>
      <div class="es-grille">${carte('Recherches détaillées', taches === null ? vide('Liste indisponible pour le moment.') : liste(missions.slice(0, 5).map((t) => ligne(`mission:${t.id}`, t.titre, etatMission(t))), 'Aucune recherche détaillée pour le moment.'))}
      ${carte('Recherches récentes', recentes === null ? vide('Liste indisponible pour le moment.') : liste(recentes.slice(0, 6).map((c) => ligne(`conv:${c.id}`, c.title, depuis(c.le))), 'Vos recherches sur internet s’afficheront ici.'))}</div></div>`;
    const note = () => { body.querySelector('#esNote').textContent = sorte === 'documents' && !fichiers?.length ? 'Aucun fichier gardé pour le moment : ajoutez-en dans « Mes fichiers ».' : sorte === 'detaillee' ? 'Aura présente son plan, puis travaille même si vous fermez la page.' : ''; };
    body.querySelector('.es-sortes').onchange = (e) => { sorte = e.target.value; note(); }; note();
    body.querySelector('#esRecherche').onsubmit = (e) => {
      e.preventDefault(); const z = body.querySelector('#esSujet'), t = z.value.trim(), s = SORTES.find((x) => x.id === sorte);
      if (t.length < 3) { z.focus(); return toast('Écrivez d’abord le sujet de la recherche.', true); }
      o.envoyer(s.dire(t), { use_web: s.web, use_files: s.id === 'documents' });
    };
  };
  body.onclick = (e) => { const k = e.target.closest('[data-e]')?.dataset.e; if (!k) return; if (k.startsWith('mission:')) montrerMission(k.slice(8)); else o.aller(k); };
  dessiner(); if (o.mission) montrerMission(o.mission);
}

// ----- Projets -----
export async function renderProjets(body, o) {
  const [projets, elements] = await Promise.all([o.backend.projects(), o.backend.elements().catch(() => [])]);
  body.innerHTML = `<div class="espace"><div class="es-actions"><button type="button" class="btn primary" data-panel="project-new">Nouveau projet</button></div>${projets.length ? `<div class="es-grille">${projets.map((p) => { const a = avancement(elements, p.id); return `<section class="es-carte"><h2>${esc(p.name)}</h2><div><p>${p.description ? esc(p.description) : '<span class="es-vide">Objectif à définir</span>'}</p>${a.total ? `${jauge(a.part, `Avancement de ${p.name}`)}<p class="es-vide">${a.faites} étape${a.faites > 1 ? 's' : ''} sur ${a.total}</p>` : ''}<button type="button" class="btn small" data-e="projet:${p.id}">Ouvrir<span class="sr-only"> ${esc(p.name)}</span></button></div></section>`; }).join('')}</div>` : vide('Un projet a un objectif, des étapes, des décisions et des documents. Aura en tient compte dans ses discussions.')}</div>`;
  body.onclick = (e) => { const k = e.target.closest('[data-e]')?.dataset.e; if (k) o.aller(k); };
}
const ONGLETS = [['ensemble', 'Vue d’ensemble'], ['taches', 'Étapes'], ['decisions', 'Décisions'], ['documents', 'Documents'], ['discussions', 'Discussions']];
export async function renderProjet(body, o) {
  const { backend: b, toast, projet: p } = o; let onglet = ONGLETS.some(([k]) => k === o.onglet) ? o.onglet : 'ensemble', elements = [], panne = false;
  const lire = async () => { try { elements = (await b.elements()).filter((e) => e.project_id === p.id); panne = false; } catch { panne = true; } };
  const [convs, docs, fichiers, instruments] = await Promise.all([b.conversations(p.id), b.documents(p.id), b.files().then((l) => l.filter((f) => f.project_id === p.id)), Promise.resolve().then(() => b.parametres?.(p.id) ?? []).catch(() => []), lire()]);
  const plus = (n, v) => (v ? `<small class="es-plus"><strong>${n} :</strong> ${esc(v)}</small>` : '');
  const element = (e) => `<li class="es-element" data-id="${e.id}">${e.genre === 'tache' ? `<label><input type="checkbox" data-fait ${e.fait ? 'checked' : ''}><span>${esc(e.texte)}</span></label>` : `<span>${esc(e.texte)}</span>`}<small>${e.genre === 'decision' ? depuis(e.created_at) : e.fait ? 'Faite' : e.blocage ? 'Bloquée' : e.echeance ? quand(e.echeance) : ''}</small>
    ${e.genre === 'tache' && !e.fait ? `<button type="button" class="btn small" data-bloquer>${e.blocage ? 'Débloquer' : 'Signaler un blocage'}<span class="sr-only"> : ${esc(e.texte)}</span></button>` : ''}<button type="button" class="btn small" data-oter>Supprimer<span class="sr-only"> : ${esc(e.texte)}</span></button>${plus('Raison', e.raison)}${plus('Changerait si', e.condition)}${e.fait ? '' : plus('Bloquée par', e.blocage) + plus('Aide nécessaire', e.aide)}</li>`;
  const formulaire = (genre) => `<form class="es-ajout" data-genre="${genre}"><label>${genre === 'tache' ? 'Nouvelle étape' : 'Nouvelle décision'}<input class="input" name="texte" required minlength="2" maxlength="200"></label>${genre === 'tache' ? '<label>Échéance (facultatif)<input class="input" type="date" name="echeance"></label>' : '<label>Pourquoi ce choix ? (facultatif)<input class="input" name="raison" maxlength="300"></label><label>Ce qui le ferait changer (facultatif)<input class="input" name="condition" maxlength="300"></label>'}<button type="submit" class="btn primary">Ajouter</button></form>`;
  const taches = () => elements.filter((e) => e.genre === 'tache').sort((x, y) => y.fait - x.fait || (x.echeance ?? '9999').localeCompare(y.echeance ?? '9999') || new Date(x.created_at) - new Date(y.created_at)), decisions = () => elements.filter((e) => e.genre === 'decision');
  const lesConvs = (n) => convs.slice(0, n).map((c) => ligne(`conv:${c.id}`, c.title, depuis(c.updated_at)));
  const VUES = {
    ensemble: () => { const a = avancement(elements, p.id), l = taches(), courante = l.find((t) => !t.fait), dec = decisions().slice(0, 4), deb = Math.max(0, l.indexOf(courante) - 2), vues = l.length > 7 ? l.slice(courante ? deb : -7, courante ? deb + 7 : undefined) : l;
      const etape = (t) => `<li data-etat="${t.fait ? 'faite' : t === courante ? 'cours' : 'attente'}"><strong>${l.indexOf(t) + 1}. ${esc(t.texte)}</strong><small>${t.fait ? 'Terminée' : [t === courante ? 'Étape actuelle' : 'À venir', t.blocage ? 'bloquée' : '', t.echeance ? quand(t.echeance).toLowerCase() : ''].filter(Boolean).join(', ')}</small></li>`;
      return `<div class="es-actions"><button type="button" class="btn primary" data-e="${convs.length ? `conv:${convs[0].id}` : 'nouvelle'}">${convs.length ? 'Reprendre la discussion' : 'Commencer'}</button><button type="button" class="btn" data-e="nouvelle">Nouvelle discussion</button><button type="button" class="btn" data-e="modifier">Modifier le projet</button></div>
      ${carte('Objectif', `${p.description ? `<p>${esc(p.description)}</p>` : vide('Pas encore défini : « Modifier le projet » permet de l’écrire.')}${p.instructions ? `<p><strong>Consignes suivies par Aura :</strong> ${esc(p.instructions.slice(0, 400))}${p.instructions.length > 400 ? '…' : ''}</p>` : ''}`)}
      ${carte('Étapes du projet', a.total ? `${jauge(a.part, 'Avancement du projet')}<p class="es-vide">${a.faites} étape${a.faites > 1 ? 's' : ''} sur ${a.total}</p><ol class="es-plan">${vues.map(etape).join('')}</ol>` : vide('Écrivez les étapes qui mènent à l’objectif : l’avancement se calculera tout seul.'), `<button type="button" class="btn small" data-e="onglet:taches">${a.total ? 'Gérer les étapes' : 'Écrire les étapes'}</button>`)}
      ${instruments.length ? carte('Suivi d’exploitation', `<p>${instruments.length} paramètre${instruments.length > 1 ? 's' : ''} suivi${instruments.length > 1 ? 's' : ''} sur ce site.</p><button type="button" class="btn small" data-e="exploitation">Voir les relevés</button>`) : ''}
      ${dec.length ? carte('Décisions', liste(dec.map((d) => ligne('onglet:decisions', d.texte, depuis(d.created_at))), '')) : ''}`; },
    discussions: () => `<div class="es-actions"><button type="button" class="btn primary" data-e="nouvelle">Nouvelle discussion</button></div>${carte('Discussions', liste(lesConvs(60), 'Aucune discussion dans ce projet.'))}`,
    documents: () => `<div class="es-actions"><button type="button" class="btn primary" data-e="rediger">Rédiger un document</button><button type="button" class="btn" data-e="fichiers">Ajouter un fichier</button></div><div class="es-grille">${carte('Documents créés', liste(docs.map((d) => ligne(`doc:${d.id}`, d.title, depuis(d.updated_at))), 'Aucun document créé dans ce projet.'))}${carte('Fichiers ajoutés', liste(fichiers.map((f) => ligne('fichiers', f.name, depuis(f.created_at))), 'Aucun fichier dans ce projet.'))}</div>`,
    taches: () => `${formulaire('tache')}${carte('Étapes du projet', taches().length ? `<ul class="es-liste">${taches().map(element).join('')}</ul>` : vide('Aucune étape pour le moment.'))}`,
    decisions: () => `${formulaire('decision')}${carte('Décisions', decisions().length ? `<ul class="es-liste">${decisions().map(element).join('')}</ul>` : vide('Aucune décision pour le moment.'))}`,
  };
  const dessiner = () => {
    body.innerHTML = `<div class="espace"><div class="es-onglets" role="tablist" aria-label="Parties du projet">${ONGLETS.map(([k, n]) => `<button type="button" role="tab" id="esO-${k}" aria-controls="esVue" aria-selected="${k === onglet}" tabindex="${k === onglet ? 0 : -1}" data-onglet="${k}">${n}</button>`).join('')}</div><div id="esVue" role="tabpanel" aria-labelledby="esO-${onglet}">${panne ? '<p class="es-vide" role="alert">Étapes et décisions indisponibles pour le moment.</p>' : ''}${VUES[onglet]()}</div></div>`;
  };
  const agir = async (f) => { try { await f(); await lire(); dessiner(); } catch (e) { toast(e.message, true); await lire(); dessiner(); } };
  body.onclick = async (e) => {
    const t = e.target.closest('[data-onglet]'); if (t) { onglet = t.dataset.onglet; dessiner(); return body.querySelector(`#esO-${onglet}`).focus(); }
    const x = e.target.closest('[data-oter]'); if (x) { if (x.dataset.sur !== '1') { x.dataset.sur = '1'; x.textContent = 'Confirmer'; return; } return agir(() => b.deleteElement(x.closest('[data-id]').dataset.id)); }
    const q = e.target.closest('[data-bloquer]');
    if (q) {
      const li = q.closest('[data-id]'), el = elements.find((y) => y.id === li.dataset.id); if (el.blocage) return agir(() => b.setElement(el.id, { blocage: null, aide: null }));
      if (li.querySelector('.es-blocage')) return li.querySelector('.es-blocage input').focus();
      li.insertAdjacentHTML('beforeend', '<form class="es-ajout es-blocage"><label>Qu’est-ce qui bloque ?<input class="input" name="blocage" required minlength="2" maxlength="300"></label><label>Aide nécessaire (facultatif)<input class="input" name="aide" maxlength="300"></label><button type="submit" class="btn primary">Enregistrer</button></form>'); return li.querySelector('.es-blocage input').focus();
    }
    const k = e.target.closest('[data-e]')?.dataset.e; if (!k) return;
    if (k.startsWith('onglet:')) { onglet = k.slice(7); dessiner(); return body.querySelector(`#esO-${onglet}`).focus(); }
    o.aller(k, p);
  };
  body.onkeydown = (e) => { const i = ONGLETS.findIndex(([k]) => k === onglet), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || !e.target.closest('[role="tab"]')) return; onglet = ONGLETS[(i + d + ONGLETS.length) % ONGLETS.length][0]; dessiner(); body.querySelector(`#esO-${onglet}`).focus(); };
  body.onchange = (e) => { if (e.target.dataset.fait !== undefined) agir(() => b.setElement(e.target.closest('[data-id]').dataset.id, { fait: e.target.checked })); };
  body.onsubmit = (e) => { const f = e.target.closest('.es-ajout'); if (!f) return; e.preventDefault(); const d = new FormData(f), lu = (k) => String(d.get(k) ?? '').trim() || null;
    if (f.classList.contains('es-blocage')) { const id = f.closest('[data-id]').dataset.id; if (!lu('blocage')) return; return agir(() => b.setElement(id, { blocage: lu('blocage'), aide: lu('aide') })); }
    agir(async () => { await b.addElement({ projectId: p.id, genre: f.dataset.genre, texte: String(d.get('texte')).trim(), echeance: d.get('echeance') || null, raison: lu('raison'), condition: lu('condition') }); }).then(() => body.querySelector('.es-ajout input')?.focus()); };
  dessiner();
}
