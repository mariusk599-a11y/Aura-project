// Atelier des formats : tous les modèles ont la MÊME architecture (accueil, menu, discussion, pages). Seul leur style change : couleurs, écriture, bordures, espacement, animations.
// Ajouter un modèle = une ligne dans FORMATS et sa miniature dans web/assets/apparences. Le serveur vérifie les mêmes réglages : _shared/formats.ts.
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
/** L'architecture commune. Un ancien format enregistré avec une autre disposition la reçoit aussi. */
export const COMMUN = { menu: 'visible', pages: { accueil: 'epure', discussion: 'colonne', creation: 'fil', developpement: 'pleine', documents: 'pleine', projets: 'pleine', formation: 'pleine' } };
export const REGLAGES = [
  { id: 'mode', nom: 'Clair ou sombre', choix: [['choix', 'Au choix de chaque personne'], ['light', 'Toujours clair'], ['dark', 'Toujours sombre']] },
  { id: 'police', nom: 'Écriture des réponses', groupe: 'Typographie', choix: [['lecture', 'Livre'], ['interface', 'Moderne']] },
  { id: 'taille', nom: 'Taille du texte', groupe: 'Typographie', choix: [['normale', 'Normale'], ['grande', 'Grande']] },
  { id: 'trait', nom: 'Épaisseur', groupe: 'Bordures', choix: [['fin', 'Fine'], ['net', 'Nette']] },
  { id: 'coins', nom: 'Coins', groupe: 'Bordures', choix: [['droits', 'Droits'], ['doux', 'Doux'], ['ronds', 'Ronds']] },
  { id: 'espace', nom: 'Espacement', choix: [['serre', 'Serré'], ['normal', 'Normal'], ['aere', 'Aéré']] },
  { id: 'animation', nom: 'Animations', choix: [['aucune', 'Aucune'], ['douce', 'Douces'], ['vive', 'Vives']] },
];
const commun = () => ({ menu: COMMUN.menu, pages: { ...COMMUN.pages } });
const recette = (r) => ({ palette: 'creme', couleurs: { clair: {}, sombre: {} }, mode: 'choix', police: 'lecture', taille: 'normale', trait: 'fin', coins: 'doux', espace: 'normal', animation: 'douce', ...r, ...commun() });
// etat : disponible, experimentation ou preparation (visible dans la bibliothèque, mais ne peut pas être publié).
export const FORMATS = [
  { id: 'infinity', nom: 'Épuré, vos couleurs', role: 'Page simple', etat: 'disponible', detail: 'La page simple, avec les couleurs, l’écriture et les formes que vous réglez.', reglages: recette({ espace: 'aere' }) },
];
export const format = (id) => FORMATS.find((f) => f.id === id);

const HEXA = /^#[0-9a-f]{6}$/i, dans = (liste, v, d) => (liste.some(([k]) => k === v) ? v : d);
/** Ne garde que des valeurs connues : une donnée abîmée ou inattendue retombe sur la recette du modèle. */
export function normaliser(r, id) {
  const base = format(id)?.reglages ?? FORMATS[0].reglages, x = r && typeof r === 'object' ? r : {}, c = (m) => Object.fromEntries(COULEURS.flatMap(([k]) => (HEXA.test(x.couleurs?.[m]?.[k] ?? '') ? [[k, x.couleurs[m][k].toLowerCase()]] : [])));
  return { palette: PALETTES[x.palette] ? x.palette : base.palette, couleurs: { clair: c('clair'), sombre: c('sombre') }, ...Object.fromEntries(REGLAGES.map((g) => [g.id, dans(g.choix, x[g.id], base[g.id])])), ...commun() };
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
