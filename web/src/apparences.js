// Apparences d'Aura : le visage change, les fonctions restent. Seul l'administrateur choisit, dans la console, quand il le souhaite.
// Ajouter un modèle = une ligne ici, sa scène dans decor.js si elle est animée, sa miniature dans web/assets/apparences, puis tests/apparences.test.cjs.
// theme : « choix » = clair ou sombre selon la personne ; « heure » = suit l'heure de la personne ; sinon fixé par le modèle.
import { estFormat, format, FORMATS, normaliser } from './formats.js';
const moment = (h) => (h < 4 || h >= 18 ? 'ce&nbsp;soir' : h < 12 ? 'ce&nbsp;matin' : 'cet&nbsp;après-midi');
// Trois modèles, un seul accueil et les mêmes fonctions : la page simple, la nuit, le ciel (décision du 28/12/2026).
export const APPARENCES = [
  { id: 'actuelle', nom: 'Apparence d’origine', famille: 'Simple', detail: 'L’accueil avec la sphère, les cartes et la barre du bas.', theme: 'choix', defaut: 'dark' },
  // Cinq styles choisis sur maquettes. « accueil » reçoit l'heure de la personne et donne la grande phrase ; <em> est le mot en couleur.
  { id: 'claire', nom: 'Claire', famille: 'Nouveaux styles', detail: 'Fond blanc et bleu vif : votre question devient le titre de la réponse.', theme: 'choix', defaut: 'light', accueil: () => '<em><span>Une question,</span> <span>une&nbsp;idée,</span> <span>un&nbsp;projet&nbsp;?</span></em>' },
  { id: 'feuille', nom: 'La feuille', famille: 'Nouveaux styles', detail: 'Votre demande sur fond bleu pétrole, la réponse sur une feuille crème.', theme: 'choix', defaut: 'light', accueil: (h) => `Que <span style="white-space:nowrap">voulez-vous</span> faire <em>${moment(h)}&nbsp;?</em>` },
  { id: 'azur', nom: 'Bleu vif et feuille', famille: 'Nouveaux styles', detail: 'Le bleu vif et la feuille réunis ; le jaune montre l’action principale.', theme: 'choix', defaut: 'light', accueil: () => 'Dites-moi, je&nbsp;vous <em>écoute.</em>' },
  { id: 'soleil', nom: 'Soleil', famille: 'Nouveaux styles', detail: 'Un bandeau jaune, un texte noir très net et une feuille blanche.', theme: 'choix', defaut: 'light', accueil: (h) => (h >= 18 || h < 4 ? 'On termine <em>quoi ce&nbsp;soir&nbsp;?</em>' : 'On avance <em>sur quoi&nbsp;?</em>') },
  { id: 'messagerie', nom: 'Messagerie', famille: 'Nouveaux styles', detail: 'De vraies bulles, comme dans une messagerie, sur un fond pêche.', theme: 'choix', defaut: 'light', accueil: () => 'Écrivez-moi, <em>on en parle.</em>' },
  { id: 'epure', nom: 'Épuré', famille: 'Simple', detail: 'Tout blanc, ou sombre la nuit : une phrase, une zone pour écrire ou parler.', theme: 'choix', defaut: 'light' },
  { id: 'boule', nom: 'Dans la sphère', famille: 'Nuit', detail: 'Une grande sphère de verre remplit l’écran : la galaxie et les planètes tournent dedans.', theme: 'dark', scene: 'boule' },
  { id: 'meteo', nom: 'Météo réelle', famille: 'Ciel', detail: 'Le vrai temps de la ville de chaque personne : soleil, nuages, pluie, neige, brouillard, orage, étoiles.', theme: 'heure', scene: 'meteo' },
  // Les modèles de l'Atelier des formats : leurs recettes sont dans formats.js.
  ...FORMATS.filter((f) => f.etat === 'disponible').map((f) => ({ id: f.id, nom: f.nom, famille: 'Atelier', detail: f.detail, theme: 'choix', defaut: 'light' })),
];
// Modèles retirés : un ancien choix encore enregistré sur un appareil ouvre celui qui le remplace.
const RETIRES = { nuages: 'meteo', aube: 'meteo', ciel: 'meteo', galaxie: 'boule', planetes: 'boule', obsidienne: 'boule', etabli: 'epure', 'etabli-gris': 'epure' }, PAGES_RETIREES = ['workspace', 'nexus', 'flux', 'horizon', 'orbit', 'atelier', 'adaptive'];
for (const i of PAGES_RETIREES) RETIRES[i] = 'epure';
const base = (id) => (PAGES_RETIREES.includes(id) ? 'infinity' : id);   // un format personnalisé garde ses réglages
/** Une valeur est le nom d'un modèle, « jour+nuit », ou un format personnalisé { id, nom, reglages } venu de l'Atelier. */
export const personnel = (v) => Boolean(v && typeof v === 'object' && estFormat(base(v.id)));
export const existe = (valeur) => personnel(valeur) || String(valeur).split('+').every((i) => APPARENCES.some((a) => a.id === i));
export const apparence = (id) => APPARENCES.find((a) => a.id === (RETIRES[id] ?? id)) ?? APPARENCES[0];
const complet = (a, r) => { if (!estFormat(a.id)) return a; const reglages = normaliser(r, a.id); return { ...a, reglages, theme: reglages.mode }; };
// « jour+nuit » : deux modèles qui alternent selon l'heure de l'appareil de chaque personne (nuit de 19 h à 6 h).
export const estLaNuit = (d = new Date()) => d.getHours() >= 19 || d.getHours() < 6;
export const choisie = (valeur, nuit = estLaNuit()) => { if (personnel(valeur)) return complet({ ...apparence(base(valeur.id)), nom: String(valeur.nom ?? '').slice(0, 60) }, valeur.reglages); const [jour, soir] = String(valeur ?? '').split('+'); return complet(apparence(soir && nuit ? soir : jour)); };
export const nomApparence = (valeur) => (personnel(valeur) ? choisie(valeur).nom || format(base(valeur.id)).nom : String(valeur).includes('+') ? `${choisie(valeur, false).nom} le jour, ${choisie(valeur, true).nom} la nuit` : apparence(valeur).nom);

// Une mise à jour apporte des fonctions, avec ou sans nouveau modèle. Elle ne change jamais l'apparence choisie.
export const MISES_A_JOUR = [
  { date: '2026-12-29', titre: 'Trois styles en mouvement', modeles: ['claire', 'feuille', 'azur'], fonctions: ['La question s’envole de la zone d’écriture et devient le titre', 'La réponse monte comme une feuille et passe par-dessus la question', 'Plus bas dans la réponse, la question reste lisible en haut de l’écran', 'Le menu glisse, l’accueil réagit quand on écrit'] },
  { date: '2026-12-29', titre: 'Choix en cartes', modeles: [], fonctions: ['Plusieurs idées ou options se présentent côte à côte ; la carte regardée grandit et prend la couleur', 'Rien ne défile tout seul : doigt, souris, flèches ou clavier'] },
  { date: '2026-12-29', titre: 'Cinq nouveaux styles', modeles: ['claire', 'feuille', 'azur', 'soleil', 'messagerie'], fonctions: ['Cinq styles vraiment différents, chacun en clair et en sombre, avec toutes les fonctions', 'Tout est dans le menu : l’écran ne garde que la conversation', 'La question courte devient un grand titre dans quatre styles sur cinq'] },
  { date: '2026-12-28', titre: 'Un seul accueil et des conversations plus faciles à lire', modeles: [], fonctions: ['Trois modèles seulement : Épuré, Dans la sphère et Météo réelle. Même accueil simple, même menu, mêmes fonctions', 'La sélection d’une phrase reste dans son message ; « Choisir un passage » l’affiche seule', 'Après un envoi, l’écran ne saute plus en bas ; deux flèches sur le côté vont au message précédent ou tout en bas', 'La zone d’écriture se réduit quand on remonte pour lire', 'Régénérer une réponse, et modifier un message plus confortablement', 'Un prompt demandé arrive dans un seul cadre à copier'] },
  { date: '2026-12-28', titre: 'Atelier des formats', modeles: ['infinity'], fonctions: ['Couleurs, écriture, bordures, espacements et animations réglables, sans toucher au code', 'Brouillons privés, essai, publication confirmée et retour aux versions précédentes'] },
  { date: '2026-12-28', titre: 'Le travail à part', modeles: [], fonctions: ['Documents, tableaux, applications, images et vidéos restent affichés à part pendant la discussion', 'Passer d’un travail à l’autre, régler la hauteur, ou tout remettre dans la discussion', 'Modèles « Nuages », « Aube » et « Ciel vivant » retirés ; « Météo réelle » reste'] },
  { date: '2026-12-25', titre: 'Météo réelle', modeles: ['meteo'], fonctions: ['Un ciel qui suit la vraie météo de la ville, sans demander la position GPS', 'La ville se change en touchant la météo sur l’accueil', 'Les décors animés continuent de bouger pendant la conversation'] },
  { date: '2026-12-25', titre: 'Assistant vocal', modeles: [], fonctions: ['Assistant vocal : une sphère violette qui réagit à votre voix et à celle d’Aura'] },
  { date: '2026-12-25', titre: 'Conversations plus pratiques', modeles: [],
    fonctions: ['Messages longs : « Afficher plus » et « Afficher moins »', 'Toute la conversation et ses fichiers téléchargés en une touche', 'Toute la conversation copiée en une touche', 'Zone d’écriture plus visible et contraste fort si l’appareil le demande', 'Petite lumière quand Aura écoute, réfléchit ou parle'] },
  { date: '2026-12-25', titre: 'Apparences d’Aura', modeles: ['epure', 'boule'],
    fonctions: ['Alternance automatique : un modèle le jour, un autre la nuit', 'Choisir le visage d’Aura depuis la console, quand vous le voulez', 'Essayer un modèle avant de l’appliquer', 'Revenir au modèle précédent en un geste', 'Bouton « + » qui réunit fichiers, créations, recherche, modèle et voix'] },
  { date: '2026-12-25', titre: 'Mémoire, partage et argent', modeles: [],
    fonctions: ['Aura se souvient des conversations passées de chaque personne', 'Copier et partager une réponse, des passages ou toute la conversation', 'Parcours « Gagner de l’argent »', 'Longues réponses terminées', 'Météo en direct'] },
];
