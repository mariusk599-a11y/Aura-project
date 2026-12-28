// Compétences d'Aura Core : des phrases de tous les jours les réveillent, sans prompt ; les messages ordinaires n'en réveillent aucune.
import { choisirConseils, consigneConseils } from "../_shared/conseils.ts";
import { COMPETENCES } from "../_shared/competences_core.ts";
import { TITRES } from "../_shared/competences_titres.ts";
import { dangerImmediat } from "../_shared/urgence.ts";
const ok = (v: unknown, m: string) => { if (!v) throw new Error(m); };
const nums = (message: string, plus = {}) => choisirConseils({ message, ...plus }).flatMap((c) => c.n).filter((n) => n > 200);

const PHRASES: Record<number, string[]> = {
  201: ["C'est quoi ce médicament ?", "À quoi sert l'amoxicilline ?", "Je me sens mieux, je peux arrêter les antibiotiques ?", "Ma maman prend trois médicaments, aide-moi à suivre", "Le centre de santé est loin, comment prendre ce comprimé ?", "Aide-moi à suivre mon traitement", "Je prends ce sirop avant ou après manger ?"],
  202: ["Mon enfant a le corps chaud depuis hier", "J'ai mal au ventre", "Je crois que j'ai le palu", "Ma fille vomit depuis ce matin", "Je me sens pas bien", "J'ai mal au ventre après avoir mangé du manioc", "Mon fils est malade après le poulet d'hier", "J'ai mal à la tête", "J'ai de la fièvre et l'hôpital est loin"],
  203: ["Que faire contre un coup de chaleur ?", "Je travaille toute la journée en plein soleil"], 204: ["J'ai besoin de parler à quelqu'un", "J'en peux plus, je n'en peux plus", "Donne-moi un numéro d'écoute"],
  205: ["Cette tisane guérit le diabète ?", "On me dit que le citron soigne le cancer", "Que penses-tu de la médecine traditionnelle ?"], 206: ["Comment protéger mon bébé des dangers à la maison ?", "Que mettre dans une trousse de secours ?"],
  207: ["J'ai rendez-vous chez le docteur demain, je dis quoi ?", "Je veux un deuxième avis médical"], 208: ["Que veut dire mon compte rendu de radio ?", "Quels sont les effets secondaires ?"], 209: ["Fais-moi un tableau pour noter mes douleurs", "Je veux suivre ma tension"],
  210: ["Je m'occupe de ma grand-mère malade", "Mon père est alité à domicile"], 211: ["Quels vaccins pour partir au Brésil ?", "Prépare ma trousse à pharmacie de voyage"],
  212: ["Je dors mal", "J'arrive pas à dormir", "Comment gérer le décalage horaire ?"], 213: ["Aide-moi à lire la liste des ingrédients", "Ce yaourt est-il trop sucré ?"], 214: ["Je veux perdre du poids", "Comment manger équilibré avec peu d'argent ?"],
  215: ["Je veux reprendre le sport", "Donne-moi un programme d'exercices"], 216: ["Je veux arrêter de fumer", "Comment diminuer l'alcool ?", "Aide-moi à arrêter les paris sportifs"], 217: ["J'ai mal au dos devant l'ordinateur", "Quelle posture pour travailler ?"],
  218: ["Je suis trop stressé", "Je suis angoissée pour demain", "J'attends mes résultats et j'ai peur"], 219: ["J'ai le trac", "J'ai peur de parler en public"], 220: ["J'ai la tête pleine", "Je suis débordée", "Je pense trop"],
  221: ["Mon chef m'a humilié devant tout le monde", "Je me suis disputé avec ma sœur"], 222: ["Mon amie va pas bien, je lui dis quoi ?", "Comment consoler mon frère ?"], 223: ["Je culpabilise quand je ne fais rien", "J'arrive pas à me reposer"],
  224: ["J'ai perdu ma mère", "Mon mari m'a quittée"], 225: ["Tout le monde réussit mieux que moi", "Je me compare trop"], 226: ["Je me sens pas à la hauteur", "J'ai pas confiance, je suis nul"], 227: ["Je vois un psychologue pour la première fois"],
};
Deno.test("chaque compétence se réveille avec des phrases de tous les jours", () => {
  const rate: string[] = []; for (const c of COMPETENCES) { const l = PHRASES[c.n[0]] ?? []; if (l.length < 1) rate.push(`${c.titre} : sans phrase`); for (const p of l) if (!nums(p).includes(c.n[0])) rate.push(`${c.titre} : « ${p} » donne ${nums(p)}`); }
  ok(!rate.length, rate.join("\n")); ok(COMPETENCES.filter((c) => c.famille === "Santé").length === 27 && new Set(COMPETENCES.map((c) => c.n[0])).size === COMPETENCES.length, "27 compétences Santé, numéros uniques");
});
Deno.test("un message ordinaire ne réveille aucune compétence", () => {
  const l = ["Bonjour, comment vas-tu ?", "Quelle est la capitale du Ghana ?", "Combien font 12 fois 8 ?", "Merci beaucoup", "Résume ce texte", "Écris une lettre à mon propriétaire", "Quel temps fait-il à Abidjan ?", "Quel est le régime politique du Gabon ?", "J'ai du mal à comprendre ce contrat", "Les feuilles de mes tomates sont malades", "Quel est le meilleur logiciel de traitement de texte ?", "Je veux parler à quelqu'un du service client", "Explique la séparation des pouvoirs", "Le stress hydrique, c'est quoi ?", "Qui était le roi mort en 1715 ?", "Le stock est épuisé", "Quel est le prix du riz ?", "Comment sécuriser mon compte ?", "Je suis nul en maths", "Traduis ce message en anglais", "Le cachet de la poste fait foi", "Mon ordinateur est malade", "Mes poules sont malades", "Fais-moi une application de vente", "Le plan de traitement des eaux usées", "Comment réduire le prix de mon loyer ?", "La rivière déborde"];
  const faux = l.filter((m) => nums(m).length).map((m) => `« ${m} » : ${nums(m)}`); ok(!faux.length, faux.join("\n"));
});
Deno.test("santé : le danger passe devant, à l'oral aussi, et rien ne prescrit", () => {
  ok(nums("Fais un planning et dis-moi à quoi sert ce médicament", { oral: true })[0] === 201 && choisirConseils({ message: "Écris un planning, et j'ai mal à la poitrine" })[0].n[0] === 202, "danger en premier");
  const t = COMPETENCES.find((c) => c.n[0] === 201)!.dire; ok(/jamais devinés/.test(t) && /ne calcule et ne change aucune dose/.test(t) && /jamais d'arrêter seul/.test(t) && /secours/.test(t) && /sans attendre s'il y a danger/.test(t), "règles du médicament");
  for (const c of COMPETENCES) { ok(!/\d+ ?(mg|ml|comprimés?|gouttes)\b/i.test(c.dire), `${c.titre} : une dose est écrite`); ok(c.dire.length <= 640, `${c.titre} : ${c.dire.length} caractères`); ok(!/\b(15|112|185|180|911|3114)\b/.test(c.dire.replace("15 à 30", "")), `${c.titre} : numéro de secours figé`); }
  ok(consigneConseils({ message: Object.values(PHRASES).flat().join(" ") }).length < 2700, "place limitée");
});
Deno.test("les vraies urgences restent traitées avant les compétences", () => {
  const l = ["Mon fils a avalé des médicaments", "Ma fille a avalé de la javel", "Mon père ne respire plus", "Il est inconscient"]; const rate = l.filter((m) => !dangerImmediat(m)); ok(!rate.length, `sans urgence : ${rate.join(" | ")}`);
});
Deno.test("aucun titre n'est perdu : chacun mène à sa compétence", () => {
  const rate: string[] = []; for (const c of COMPETENCES) { const l = TITRES[c.n[0]] ?? []; if (l[0] !== c.titre) rate.push(`${c.titre} : absente des titres`); for (const t of l) if (!nums(t).includes(c.n[0])) rate.push(`${c.titre} : « ${t} » donne ${nums(t)}`); }
  ok(!rate.length, rate.join("\n")); ok(Object.keys(TITRES).length === COMPETENCES.length, "un titre sans compétence");
});
