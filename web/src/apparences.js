// Apparences d'Aura : le visage change, les fonctions restent. Seul l'administrateur choisit, dans la console, quand il le souhaite.
// Ajouter un modèle = une ligne ici, sa scène dans decor.js si elle est animée, sa miniature dans web/assets/apparences, puis tests/apparences.test.cjs.
// theme : « choix » = clair ou sombre selon la personne ; « heure » = suit l'heure de la personne ; sinon fixé par le modèle.
export const APPARENCES = [
  { id: 'actuelle', nom: 'Apparence d’origine', famille: 'Simple', detail: 'L’accueil avec la sphère, les cartes et la barre du bas.', theme: 'choix', defaut: 'dark' },
  { id: 'epure', nom: 'Épuré', famille: 'Simple', detail: 'Tout blanc, une phrase, une zone pour écrire ou parler.', theme: 'choix', defaut: 'light' },
  { id: 'galaxie', nom: 'Galaxie', famille: 'Nuit', detail: 'Une grande galaxie tourne, avec de vraies planètes devant.', theme: 'dark', scene: 'galaxie' },
  { id: 'boule', nom: 'Dans la sphère', famille: 'Nuit', detail: 'Une grande sphère de verre remplit l’écran : la galaxie et les planètes tournent dedans.', theme: 'dark', scene: 'boule' },
  { id: 'planetes', nom: 'Planètes', famille: 'Nuit', detail: 'Le Soleil et ses huit planètes en orbite.', theme: 'dark', scene: 'planetes' },
  { id: 'obsidienne', nom: 'Obsidienne', famille: 'Nuit', detail: 'Noir profond et violet électrique : des voiles de lumière et quatre raccourcis.', theme: 'dark', scene: 'obsidienne' },
  { id: 'nuages', nom: 'Nuages', famille: 'Ciel', detail: 'Un ciel bleu de plein jour, avec des nuages qui passent.', theme: 'light', scene: 'nuages' },
  { id: 'aube', nom: 'Aube', famille: 'Ciel', detail: 'Bleu pâle, rose et pêche, avec un soleil doux.', theme: 'light', scene: 'aube' },
  { id: 'meteo', nom: 'Météo réelle', famille: 'Ciel', detail: 'Le vrai temps de la ville de chaque personne : soleil, nuages, pluie, neige, brouillard, orage, étoiles.', theme: 'heure', scene: 'meteo' },
  { id: 'ciel', nom: 'Ciel vivant', famille: 'Ciel', detail: 'Le ciel suit l’heure : aube, midi, coucher de soleil, étoiles.', theme: 'heure', scene: 'ciel' },
];
export const apparence = (id) => APPARENCES.find((a) => a.id === id) ?? APPARENCES[0];
// « jour+nuit » : deux modèles qui alternent selon l'heure de l'appareil de chaque personne (nuit de 19 h à 6 h).
export const estLaNuit = (d = new Date()) => d.getHours() >= 19 || d.getHours() < 6;
export const choisie = (valeur, nuit = estLaNuit()) => { const [jour, soir] = String(valeur ?? '').split('+'); return apparence(soir && nuit ? soir : jour); };
export const nomApparence = (valeur) => (String(valeur).includes('+') ? `${choisie(valeur, false).nom} le jour, ${choisie(valeur, true).nom} la nuit` : apparence(valeur).nom);

// Une mise à jour apporte des fonctions, avec ou sans nouveau modèle. Elle ne change jamais l'apparence choisie.
export const MISES_A_JOUR = [
  { date: '2026-12-25', titre: 'Météo réelle', modeles: ['meteo'], fonctions: ['Un ciel qui suit la vraie météo de la ville, sans demander la position GPS', 'La ville se change en touchant la météo sur l’accueil', 'Les décors animés continuent de bouger pendant la conversation'] },
  { date: '2026-12-25', titre: 'Obsidienne', modeles: ['obsidienne'], fonctions: ['Un modèle noir et violet, avec quatre raccourcis sur l’accueil', 'Assistant vocal : une sphère violette qui réagit à votre voix et à celle d’Aura'] },
  { date: '2026-12-25', titre: 'Conversations plus pratiques', modeles: [],
    fonctions: ['Messages longs : « Afficher plus » et « Afficher moins »', 'Toute la conversation et ses fichiers téléchargés en une touche', 'Toute la conversation copiée en une touche', 'Zone d’écriture plus visible et contraste fort si l’appareil le demande', 'Petite lumière quand Aura écoute, réfléchit ou parle'] },
  { date: '2026-12-25', titre: 'Apparences d’Aura', modeles: ['epure', 'galaxie', 'boule', 'planetes', 'nuages', 'aube', 'ciel'],
    fonctions: ['Alternance automatique : un modèle le jour, un autre la nuit', 'Choisir le visage d’Aura depuis la console, quand vous le voulez', 'Essayer un modèle avant de l’appliquer', 'Revenir au modèle précédent en un geste', 'Bouton « + » qui réunit fichiers, créations, recherche, modèle et voix'] },
  { date: '2026-12-25', titre: 'Mémoire, partage et argent', modeles: [],
    fonctions: ['Aura se souvient des conversations passées de chaque personne', 'Copier et partager une réponse, des passages ou toute la conversation', 'Parcours « Gagner de l’argent »', 'Longues réponses terminées', 'Météo en direct'] },
];
