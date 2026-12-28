// Accueils de l'Atelier des formats : sept façons de présenter les mêmes fonctions.
// Chaque bouton relaie un vrai bouton d'Aura (menu ou accueil d'origine) : un accueil ne peut donc pas proposer ce qui n'existe pas.
import { dessinAccueil, donneesAccueil } from './espace.js';
import { esc } from './markdown.js';

const $ = (s, r = document) => r.querySelector(s);
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const garder = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage fermé */ } };
const trait = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const DESSINS = { image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 8.500h.01', film: 'M4 6h16v12H4zM10 9.500v5l4-2.500z', ecrit: 'M4 20l1-4L16 5l3 3L8 19z', parler: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' };
const CAPS = { image: 'Image', film: 'Vidéo', ecrit: 'Rédiger', parler: 'Parler' };
/** Un outil : « panel:… » (menu) ou « cap:… » (accueil d'origine). Le nom et le dessin d'un panneau viennent du menu. */
const outil = (k) => {
  const [sorte, id] = k.split(':'), b = sorte === 'panel' ? $(`#drawer [data-panel="${id}"]`) : null;
  if (sorte === 'panel' && !b) return null;
  return { k, nom: b ? $('span', b).textContent : CAPS[id], svg: b ? $('svg', b).outerHTML : trait(DESSINS[id]) };
};
const OUTILS = ['cap:ecrit', 'panel:document', 'cap:image', 'panel:workshop', 'panel:apprendre', 'panel:demarches', 'panel:emploi', 'panel:taches', 'cap:film', 'panel:argent', 'panel:facture', 'panel:exploitation', 'panel:files', 'panel:reminders', 'cap:parler'];
const boutons = (ks, classe = 'fa-outil') => ks.map(outil).filter(Boolean).map((o) => `<button type="button" class="${classe}" data-o="${o.k}">${o.svg}<span>${esc(o.nom)}</span></button>`).join('');
const depuisMenu = (liste, cle, n) => [...document.querySelectorAll(`#${liste} [data-${cle}]`)].filter((b) => b.dataset[cle]).slice(0, n).map((b) => `<li><button type="button" class="fa-ligne" data-o="${cle}:${esc(b.dataset[cle])}">${esc(b.textContent)}</button></li>`).join('');
const recents = (n) => depuisMenu('convList', 'conv', n), projets = (n) => depuisMenu('projectList', 'project', n);
const bloc = (titre, corps, plus = '') => `<section class="fa-bloc"><h2>${titre}</h2>${corps}${plus}</section>`;
const liste = (l, vide) => (l ? `<ul class="fa-liste">${l}</ul>` : `<p class="fa-vide">${vide}</p>`);
const texte = (t, nom) => `<button type="button" class="fa-depart" data-texte="${esc(t)}">${esc(nom)}</button>`;

const TACHES = [
  ['question', 'Question', 'Posez votre question', [['Explique-moi simplement ', 'Expliquer simplement'], ['Compare ', 'Comparer deux choix'], ['Résume ce texte :\n', 'Résumer un texte']]],
  ['recherche', 'Recherche', 'Chercher et vérifier', [['Cherche sur internet, avec les sources : ', 'Chercher avec les sources'], ['Vérifie si c’est vrai : ', 'Vérifier une information'], ['Quelles sont les dernières nouvelles sur ', 'Suivre l’actualité']]],
  ['programmer', 'Programmer', 'Construire ou corriger du code', [['Crée une application pour ', 'Créer une application'], ['Corrige ce code :\n', 'Corriger un code'], ['Explique ce code :\n', 'Comprendre un code']], 'panel:workshop'],
  ['apprendre', 'Apprendre', 'Apprendre à votre rythme', [['Fais-moi une leçon courte sur ', 'Une leçon courte'], ['Pose-moi cinq questions sur ', 'M’interroger'], ['Fais une fiche de cours sur ', 'Une fiche de cours']], 'panel:apprendre'],
  ['document', 'Document', 'Lire, traduire ou écrire', [['Rédige une lettre pour ', 'Une lettre'], ['Rédige un rapport sur ', 'Un rapport'], ['Prépare une présentation sur ', 'Une présentation']], 'panel:document'],
  ['projet', 'Projet', 'Préparer une activité', [['Aide-moi à préparer un projet d’entreprise : ', 'Un projet d’entreprise'], ['Fais un budget en tableau pour ', 'Un budget'], ['Prépare un plan d’action pour ', 'Un plan d’action']], 'panel:argent'],
  ['image', 'Image', 'Créer une image', [['Crée une image réaliste de ', 'Une photo réaliste'], ['Crée une illustration de ', 'Une illustration'], ['Crée une affiche pour ', 'Une affiche']]],
];
const CHANTIERS = [['Crée une application pour ', 'Application', 'Avec ses écrans et ses données', 'M4 5h16v14H4zM4 9h16M8 13h4'], ['Crée une page web pour ', 'Page web', 'À voir tout de suite', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'], ['Fais un tableau de ', 'Tableau', 'À télécharger en Excel', 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14'],
  ['Rédige un document Word sur ', 'Document', 'Lettre, rapport, contrat', 'M6 3h8l4 4v14H6zM9 12h6M9 16h6'], ['Prépare une présentation sur ', 'Présentation', 'Fichier PowerPoint', 'M4 5h16v11H4zM12 16v4M8 20h8'], ['Crée une image réaliste de ', 'Image', 'Photo ou illustration', DESSINS.image]];

let type = null, tache = 'question', range = false, zone, aller, espace, faits = null, lus = 0;
const usages = () => lire('aura-usages', {});
/** Accueil personnel : l'ordre choisi par la personne, sinon les outils les plus ouverts sur cet appareil. */
function perso() {
  const p = lire('aura-accueil-perso', null), u = usages(), connus = OUTILS.filter(outil);
  const auto = [...connus].sort((a, b) => (u[b] ?? 0) - (u[a] ?? 0)), ordre = p ? [...p.ordre.filter((k) => connus.includes(k)), ...connus.filter((k) => !p.ordre.includes(k))] : auto;
  return { fixe: Boolean(p), ordre, caches: new Set(p ? p.caches : auto.slice(6)) };
}
/** Tableau de bord : relu au plus toutes les 5 secondes, et repeint seulement si l'accueil est encore à l'écran. */
async function lireBureau() {
  const b = espace?.backend(); if (!b || Date.now() - lus < 5000) return; lus = Date.now();
  const d = await donneesAccueil(b); if (b !== espace.backend()) return; faits = d; if (type === 'bureau' && !$('#welcome').hidden) peindreAccueil();
}
const DESSIN = {
  bureau: () => { lireBureau(); return dessinAccueil(faits); },
  epure: () => { const l = recents(1); return l ? `<div class="fa-reprendre"><span>Reprendre</span><ul class="fa-liste">${l}</ul></div>` : ''; },
  panneaux: () => `<div class="fa-panneaux"><section class="fa-bloc fa-coeur"><h2>Aura</h2><p>Écrivez, parlez ou ouvrez un outil.</p><div class="fa-deux"><button type="button" class="btn primary" data-o="cap:parler">Parler</button><button type="button" class="btn" data-o="ecrire">Écrire</button></div></section>
    ${bloc('Outils', `<div class="fa-grille">${boutons(OUTILS.slice(0, 6))}</div>`)}${bloc('Discussions récentes', liste(recents(4), 'Vos discussions s’afficheront ici.'))}${bloc('À suivre', `<div class="fa-grille">${boutons(['panel:taches', 'panel:reminders', 'panel:files', 'panel:memory'])}</div>`)}</div>`,
  taches: () => { const t = TACHES.find(([i]) => i === tache); return `<div class="fa-onglets" role="tablist" aria-label="Que faites-vous ?">${TACHES.map(([i, n]) => `<button type="button" role="tab" data-tache="${i}" aria-selected="${i === tache}">${n}</button>`).join('')}</div>
    <div class="fa-tache" role="tabpanel"><h2>${t[2]}</h2><div class="fa-departs">${t[3].map(([x, n]) => texte(x, n)).join('')}</div>${t[4] ? `<div class="fa-ouvrir">${boutons([t[4]])}</div>` : ''}</div>`; },
  espaces: () => `<div class="fa-espaces">${bloc('Projets', liste(projets(5), 'Un projet garde ses discussions et ses documents ensemble.'), '<button type="button" class="btn" data-o="panel:project-new">Nouveau projet</button>')}${bloc('Discussions récentes', liste(recents(5), 'Vos discussions s’afficheront ici.'))}
    ${bloc('Documents', `<div class="fa-grille">${boutons(['panel:files', 'panel:document', 'panel:workshop'])}</div>`)}${bloc('Au quotidien', `<div class="fa-grille">${boutons(['panel:taches', 'panel:reminders', 'panel:demarches', 'panel:emploi'])}</div>`)}</div>`,
  orbite: () => { const l = ['panel:document', 'cap:image', 'panel:workshop', 'panel:apprendre', 'panel:taches', 'panel:demarches', 'cap:film', 'cap:ecrit'].filter(outil); return `<div class="fa-orbite" style="--n:${l.length}"><button type="button" class="fa-noyau" data-o="cap:parler"><strong>Aura</strong><span>Parler</span></button>${l.map((k, i) => boutons([k], 'fa-satellite').replace('<button', `<button style="--i:${i}"`)).join('')}</div>`; },
  chantier: () => { const l = recents(3); return `<div class="fa-chantiers">${CHANTIERS.map(([t, n, d, s]) => `<button type="button" class="fa-chantier" data-texte="${esc(t)}">${trait(s)}<strong>${n}</strong><small>${d}</small></button>`).join('')}</div>${l ? bloc('Reprendre', `<ul class="fa-liste">${l}</ul>`) : ''}`; },
  perso: () => {
    const p = perso();
    if (!range) return `<div class="fa-grille fa-perso">${boutons(p.ordre.filter((k) => !p.caches.has(k)))}</div>${recents(3) ? bloc('Discussions récentes', `<ul class="fa-liste">${recents(3)}</ul>`) : ''}<button type="button" class="link-btn" data-ranger>Organiser mon accueil</button>`;
    return `<div class="fa-bloc"><h2>Organiser mon accueil</h2><ul class="fa-ranger">${p.ordre.map((k, i) => { const o = outil(k), n = esc(o.nom); return `<li><label><input type="checkbox" data-voir="${k}" ${p.caches.has(k) ? '' : 'checked'}><span>${n}</span></label><button type="button" class="icon-btn" data-monter="${k}" aria-label="Monter ${n}" ${i ? '' : 'disabled'}>${trait('m6 14 6-6 6 6')}</button><button type="button" class="icon-btn" data-descendre="${k}" aria-label="Descendre ${n}" ${i < p.ordre.length - 1 ? '' : 'disabled'}>${trait('m6 10 6 6 6-6')}</button></li>`; }).join('')}</ul>
      <div class="row-gap"><button type="button" class="btn primary" data-fini>Terminé</button>${p.fixe ? '<button type="button" class="btn" data-auto>Suivre mes habitudes</button>' : ''}</div><p class="fa-vide">Ce choix reste sur cet appareil.</p></div>`;
  },
};
export const SOUS_TITRES = { epure: 'Que voulez-vous faire ?', panneaux: 'Que voulez-vous faire ?', taches: 'Que faites-vous ?', espaces: 'Où voulez-vous travailler ?', orbite: 'Choisissez une capacité', chantier: 'Que construisons-nous ?', perso: 'Votre accueil', bureau: 'Que souhaitez-vous accomplir ?' };

export function peindreAccueil(t = type) {
  if (!zone) return;
  type = DESSIN[t] ? t : null; const html = type ? DESSIN[type]() : '';
  if (zone._html !== html) zone.innerHTML = zone._html = html;
  zone.hidden = !html;
}
function changer(f) { const p = perso(), o = { ordre: p.ordre, caches: [...p.caches] }; f(o); garder('aura-accueil-perso', o); peindreAccueil(); }
/** Une donnée a changé (compte, projet, discussion) : le tableau de bord sera relu. */
export function perimer() { lus = 0; }
export function preparerAccueils(o) {
  aller = o.ecrire; espace = o.espace; zone = Object.assign(document.createElement('div'), { id: 'accueilFormat', className: 'accueil-format', hidden: true }); $('#welcome').append(zone);
  zone.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.e !== undefined) return d.e.startsWith('texte:') ? aller(d.e.slice(6)) : espace.aller(d.e);
    if (d.texte !== undefined) return aller(d.texte);
    if (d.tache) { tache = d.tache; peindreAccueil(); return $(`[data-tache="${tache}"]`, zone).focus(); }
    if (d.ranger !== undefined) { range = true; return peindreAccueil(); }
    if (d.fini !== undefined) { range = false; return peindreAccueil(); }
    if (d.auto !== undefined) { garder('aura-accueil-perso', null); return peindreAccueil(); }
    const k = d.monter ?? d.descendre;
    if (k) { changer((x) => { const i = x.ordre.indexOf(k), j = i + (d.monter ? -1 : 1); [x.ordre[i], x.ordre[j]] = [x.ordre[j], x.ordre[i]]; }); const s = $(`[data-${d.monter ? 'monter' : 'descendre'}="${k}"]`, zone); return (s.disabled ? s.parentElement.querySelector('button:not(:disabled)') : s).focus(); }
    if (d.o === 'ecrire') return aller('');
    const [sorte, id] = (d.o ?? '').split(/:(.*)/s);
    if (sorte === 'panel') $(`#drawer [data-panel="${id}"]`).click(); else if (sorte === 'cap') $(`#welcome .hero-cta [data-cap="${id}"], #welcome .caps [data-cap="${id}"]`).click(); else if (sorte === 'conv' || sorte === 'project') $(`#drawer [data-${sorte}="${CSS.escape(id)}"]`)?.click();
  };
  zone.onchange = (e) => { const k = e.target.dataset.voir; if (k) { changer((x) => { x.caches = x.caches.filter((y) => y !== k); if (!e.target.checked) x.caches.push(k); }); $(`[data-voir="${k}"]`, zone).focus(); } };
  // Les habitudes : un simple compteur par outil, gardé sur l'appareil, jamais envoyé.
  document.addEventListener('click', (e) => { const x = e.target.closest('#drawer .drawer-actions [data-panel], #welcome .caps [data-cap]'), k = x && (x.dataset.panel ? `panel:${x.dataset.panel}` : `cap:${x.dataset.cap}`); if (k && OUTILS.includes(k)) { const u = usages(); u[k] = (u[k] ?? 0) + 1; garder('aura-usages', u); } }, true);
  for (const id of ['convList', 'projectList']) new MutationObserver(() => { if (!$('#welcome').hidden) peindreAccueil(); }).observe($(`#${id}`), { childList: true });
  new MutationObserver(() => { if (!$('#welcome').hidden) { range = false; lus = 0; peindreAccueil(); } }).observe($('#welcome'), { attributes: true, attributeFilter: ['hidden'] });
}

// ----- Étapes (AURA Nexus) : seulement ce que le serveur annonce vraiment. Une étape non annoncée reste « pas utilisée ». -----
const ETAPES = [['routing', 'Compréhension'], ['searching', 'Recherche'], ['thinking', 'Analyse'], ['writing', 'Rédaction']];
let vues = new Set();
export function etape(quoi, sources = 0) {
  const z = $('#etapes'); if (!z) return;
  if (quoi === null || quoi === 'debut') { vues = new Set(); z.hidden = true; z.innerHTML = ''; return; }
  const fin = quoi === 'fin', arret = quoi === 'arret'; if (!fin && !arret) { if (!ETAPES.some(([k]) => k === quoi)) return; vues.add(quoi); } else if (!vues.size) return;
  z.hidden = false;
  z.innerHTML = ETAPES.map(([k, n]) => { const e = !fin && !arret && k === quoi ? 'cours' : vues.has(k) ? 'fait' : 'non'; return `<li data-e="${e}">${n}<span class="sr-only">${{ cours: ', en cours', fait: ', fait', non: fin || arret ? ', pas utilisée' : ', pas commencée' }[e]}</span></li>`; }).join('')
    + `<li data-e="${fin ? 'fait' : 'non'}">${arret ? 'Interrompu' : `Résultat${fin && sources ? `, ${sources} source${sources > 1 ? 's' : ''}` : ''}`}</li>`;
}
