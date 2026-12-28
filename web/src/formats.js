// Atelier des formats : chaque modèle est une recette (accueil, discussion, pages, couleurs). Rien ici ne touche au cerveau d'Aura.
// Ajouter un modèle (Infinity 2, un nouveau concept…) = une ligne dans FORMATS et sa miniature dans web/assets/apparences.
// Ajouter une présentation de page = une ligne dans PAGES, puis son dessin dans accueils.js ou style.css. Le serveur vérifie les mêmes listes : _shared/formats.ts.
export const COULEURS = [['fond', 'Fond'], ['conversation', 'Vos messages'], ['bordure', 'Bordures'], ['carte', 'Cartes et cases'], ['bouton', 'Boutons'], ['texte', 'Texte'], ['menu', 'Menus']];
const p = (...v) => Object.fromEntries(COULEURS.map(([k], i) => [k, v[i]]));
export const PALETTES = {
  petrole: { nom: 'Bleu pétrole', clair: p('#fdfdfc', '#cfe0e6', '#7f9da7', '#e6eef1', '#17495a', '#10191d', '#d9e6ea'), sombre: p('#12191c', '#28444f', '#527280', '#1c282d', '#a9d3df', '#edf4f6', '#0d1417') },
  creme: { nom: 'Crème', clair: p('#fdfdfc', '#e2dfd7', '#b5b1a7', '#eeece6', '#2a2926', '#181715', '#f4f2ed'), sombre: p('#1c1c1a', '#363530', '#55534c', '#282825', '#eceae4', '#f1efe9', '#171715') },
  gris: { nom: 'Gris', clair: p('#fdfdfc', '#d6d8db', '#a3a6ab', '#e3e4e6', '#26292e', '#16181b', '#eff0f1'), sombre: p('#17181a', '#2f3236', '#50545a', '#232529', '#e6e8eb', '#eff0f2', '#121315') },
  minimal: { nom: 'Pure Minimal', clair: p('#ffffff', '#e8e8e8', '#b8b8b8', '#f2f2f2', '#141414', '#111111', '#f8f8f8'), sombre: p('#0a0a0a', '#262626', '#4a4a4a', '#181818', '#f2f2f2', '#f5f5f5', '#000000') },
  argent: { nom: 'Silver Future', clair: p('#fbfcfd', '#d5dbe4', '#9aa4b2', '#e4e8ee', '#22304a', '#131a24', '#eef1f5'), sombre: p('#121821', '#2a3443', '#4b586a', '#1c2531', '#d9e2ef', '#edf2f8', '#0d1219') },
  graphite: { nom: 'Graphite Soft', clair: p('#fcfcfc', '#cfd1d3', '#94979b', '#dfe0e2', '#3a3d42', '#17181a', '#e9eaeb'), sombre: p('#222326', '#3c3e43', '#5d6067', '#2e3034', '#e4e5e7', '#f0f1f2', '#1a1b1d') },
};
/** Présentations possibles, page par page. « sans » : page qui n'existe pas encore dans Aura, donc rien à régler. */
const PAGE = [['pleine', 'Toute la surface'], ['cote', 'À côté de la discussion']];
export const PAGES = [
  { id: 'accueil', nom: 'Accueil', choix: [['epure', 'Épuré'], ['panneaux', 'Panneaux'], ['taches', 'Selon la tâche'], ['espaces', 'Espaces'], ['orbite', 'Orbite'], ['chantier', 'Chantier'], ['perso', 'Personnel'], ['bureau', 'Tableau de bord']] },
  { id: 'discussion', nom: 'Discussion', choix: [['colonne', 'Colonne de lecture'], ['large', 'Toute la largeur'], ['adaptee', 'Largeur selon la réponse'], ['etapes', 'Avec les étapes d’Aura']] },
  { id: 'recherche', nom: 'Recherche', sans: 'Page « Recherche » du menu ; la réponse arrive dans la discussion, avec ses sources.' },
  { id: 'developpement', nom: 'Développement', panneaux: ['workshop'], choix: PAGE },
  { id: 'creation', nom: 'Création', choix: [['fil', 'Dans la discussion'], ['part', 'Travail affiché à part']] },
  { id: 'documents', nom: 'Documents', panneaux: ['document', 'files'], choix: PAGE },
  { id: 'projets', nom: 'Projets', panneaux: ['projects', 'project-new', 'projet'], choix: PAGE },
  { id: 'formation', nom: 'Formation', panneaux: ['apprendre'], choix: PAGE },
  { id: 'laboratoire', nom: 'Laboratoire Aura', sans: 'Cette page n’existe pas encore.' },
  { id: 'console', nom: 'Console d’administration', sans: 'Crème ou gris, avec le bouton rond en haut de cette page.' },
];
export const REGLAGES = [
  { id: 'mode', nom: 'Clair ou sombre', choix: [['choix', 'Au choix de chaque personne'], ['light', 'Toujours clair'], ['dark', 'Toujours sombre']] },
  { id: 'police', nom: 'Écriture des réponses', groupe: 'Typographie', choix: [['lecture', 'Livre'], ['interface', 'Moderne']] },
  { id: 'taille', nom: 'Taille du texte', groupe: 'Typographie', choix: [['normale', 'Normale'], ['grande', 'Grande']] },
  { id: 'trait', nom: 'Épaisseur', groupe: 'Bordures', choix: [['fin', 'Fine'], ['net', 'Nette']] },
  { id: 'coins', nom: 'Coins', groupe: 'Bordures', choix: [['droits', 'Droits'], ['doux', 'Doux'], ['ronds', 'Ronds']] },
  { id: 'espace', nom: 'Espacement', choix: [['serre', 'Serré'], ['normal', 'Normal'], ['aere', 'Aéré']] },
  { id: 'animation', nom: 'Animations', choix: [['aucune', 'Aucune'], ['douce', 'Douces'], ['vive', 'Vives']] },
  { id: 'menu', nom: 'Menu sur ordinateur', choix: [['visible', 'Toujours visible'], ['ferme', 'Rétractable']] },
];
const recette = (r, pages) => ({ palette: 'creme', couleurs: { clair: {}, sombre: {} }, mode: 'choix', police: 'lecture', taille: 'normale', trait: 'fin', coins: 'doux', espace: 'normal', animation: 'douce', menu: 'visible', ...r,
  pages: { accueil: 'epure', discussion: 'colonne', developpement: 'pleine', creation: 'fil', documents: 'pleine', projets: 'pleine', formation: 'pleine', ...pages } });
// etat : disponible, experimentation ou preparation (visible dans la bibliothèque, mais ne peut pas être publié).
export const FORMATS = [
  { id: 'workspace', nom: 'AURA Workspace', role: 'Espace de travail', etat: 'disponible', detail: 'Travaux en cours, projets, échéances et suggestions dès l’accueil. Une couleur plus affirmée.', reglages: recette({ palette: 'petrole', trait: 'net' }, { accueil: 'bureau' }) },
  { id: 'infinity', nom: 'AURA Infinity', role: 'Interface minimaliste', etat: 'disponible', detail: 'Une page vide et votre question. Le menu se range et les résultats prennent toute la surface.', reglages: recette({ menu: 'ferme', espace: 'aere' }, { discussion: 'large', creation: 'part' }) },
  { id: 'nexus', nom: 'AURA Nexus', role: 'Centre de contrôle', etat: 'disponible', detail: 'Des panneaux autour d’Aura, et les étapes de son travail pendant qu’elle répond.', reglages: recette({ palette: 'gris', espace: 'serre', trait: 'net', police: 'interface' }, { accueil: 'panneaux', discussion: 'etapes', documents: 'cote', developpement: 'cote' }) },
  { id: 'flux', nom: 'AURA Flux', role: 'Interface adaptative', etat: 'disponible', detail: 'Vous dites ce que vous faites : l’accueil et la largeur de la page changent avec la tâche.', reglages: recette({ coins: 'ronds' }, { accueil: 'taches', discussion: 'adaptee', creation: 'part', formation: 'cote', documents: 'cote' }) },
  { id: 'horizon', nom: 'AURA Horizon', role: 'Espaces de travail', etat: 'disponible', detail: 'Vos projets, vos discussions et vos documents, rangés par espaces.', reglages: recette({ palette: 'argent', espace: 'aere' }, { accueil: 'espaces' }) },
  { id: 'orbit', nom: 'AURA Orbit', role: 'Navigation par capacités', etat: 'disponible', detail: 'Aura au centre, ses capacités autour.', reglages: recette({ palette: 'minimal', coins: 'ronds', animation: 'vive', menu: 'ferme' }, { accueil: 'orbite' }) },
  { id: 'atelier', nom: 'AURA Atelier', role: 'Environnement de création', etat: 'disponible', detail: 'Choisir ce qu’on construit, puis garder le travail en vue pendant la discussion.', reglages: recette({ palette: 'graphite', trait: 'net', coins: 'droits', police: 'interface' }, { accueil: 'chantier', creation: 'part', developpement: 'cote', documents: 'cote' }) },
  { id: 'adaptive', nom: 'AURA Adaptive', role: 'Interface personnalisable', etat: 'disponible', detail: 'Chaque personne range son accueil. Les outils les plus utilisés viennent devant.', reglages: recette({ palette: 'gris' }, { accueil: 'perso' }) },
];
export const format = (id) => FORMATS.find((f) => f.id === id);

const HEXA = /^#[0-9a-f]{6}$/i, dans = (liste, v, d) => (liste.some(([k]) => k === v) ? v : d);
/** Ne garde que des valeurs connues : une donnée abîmée ou inattendue retombe sur la recette du modèle. */
export function normaliser(r, id) {
  const base = format(id)?.reglages ?? FORMATS[0].reglages, x = r && typeof r === 'object' ? r : {}, c = (m) => Object.fromEntries(COULEURS.flatMap(([k]) => (HEXA.test(x.couleurs?.[m]?.[k] ?? '') ? [[k, x.couleurs[m][k].toLowerCase()]] : [])));
  return { palette: PALETTES[x.palette] ? x.palette : base.palette, couleurs: { clair: c('clair'), sombre: c('sombre') }, ...Object.fromEntries(REGLAGES.map((g) => [g.id, dans(g.choix, x[g.id], base[g.id])])),
    pages: Object.fromEntries(PAGES.filter((g) => g.choix).map((g) => [g.id, dans(g.choix, x.pages?.[g.id], base.pages[g.id])])) };
}
export const couleursDe = (r, sombre) => { const m = sombre ? 'sombre' : 'clair'; return { ...PALETTES[r.palette][m], ...r.couleurs[m] }; };

// ----- Lisibilité : mêmes calculs dans la console (alerte) et sur le site (couleurs déduites) -----
const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, v, b] = rvb(h).map((x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * v + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const melange = (a, b, t) => { const x = rvb(a), y = rvb(b); return `#${x.map((v, i) => Math.round(v * (1 - t) + y[i] * t).toString(16).padStart(2, '0')).join('')}`; };
const FONDS = ['fond', 'conversation', 'carte', 'menu'];
/** Ce qui serait difficile à lire ; la publication est refusée tant que la liste n'est pas vide. */
export function illisible(r) {
  const nom = Object.fromEntries(COULEURS), l = [];
  for (const [m, sombre] of [['light', false], ['dark', true]]) {
    if (r.mode !== 'choix' && r.mode !== m) continue;
    const c = couleursDe(r, sombre), ou = sombre ? 'sombre' : 'clair';
    for (const f of FONDS) if (contraste(c.texte, c[f]) < 7) l.push(`${ou} : texte sur « ${nom[f]} »`);
    if (contraste(c.bouton, c.fond) < 3 || contraste(c.bouton, c.carte) < 3) l.push(`${ou} : boutons trop proches du fond`);
    if (contraste(c.bordure, c.fond) < 1.4) l.push(`${ou} : bordures presque invisibles`);
  }
  return l;
}
/** Couleurs du site, déduites des sept choisies. */
export function variables(r, sombre) {
  const c = couleursDe(r, sombre), fonds = FONDS.map((k) => c[k]), lit = (x, min = 4.5) => fonds.every((f) => contraste(x, f) >= min);
  let doux = 0.3; while (doux > 0 && !lit(melange(c.texte, c.fond, doux), 5)) doux -= 0.05;
  const lien = lum(c.fond) < 0.2 ? '#a9d3df' : '#1f5564', nuit = lum(c.fond) < 0.2;
  return { '--bg': c.fond, '--fond': c.fond, '--surface': c.carte, '--surface-2': melange(c.carte, c.texte, 0.08), '--line': c.bordure, '--text': c.texte, '--muted': melange(c.texte, c.fond, Math.max(0, doux)), '--user-bubble': c.conversation, '--menu': c.menu,
    '--accent': lit(lien) ? lien : c.texte, '--accent-strong': c.bouton, '--accent-ink': contraste('#ffffff', c.bouton) >= contraste('#111111', c.bouton) ? '#ffffff' : '#111111',
    '--danger': nuit ? '#ffb3a3' : '#9a2f08', '--ok': nuit ? '#8fe3ab' : '#0c4f26', '--warn': nuit ? '#ffd27a' : '#7a3a05' };
}
export const estFormat = (id) => Boolean(format(id));
