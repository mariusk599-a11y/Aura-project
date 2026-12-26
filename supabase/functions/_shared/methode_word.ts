/**
 * La méthode de travail d'Aura sur les documents Word : comment lire, écrire, modifier et corriger, puis contrôler avant de remettre.
 * Texte complet et expliqué : docs/METHODE_WORD.md. Ici, seule la partie utile à la demande est envoyée au modèle : les quotas sont comptés.
 * Ce que le modèle ne peut pas faire est fait par le code : mise en page gardée (web/src/document/word.js), contrôles (fichiers.ts, verificateur.ts).
 */
export type Travail = "ecrire" | "modifier" | "corriger";

const BASE = "Avant d'écrire, comprends à quoi sert le document, qui va le lire et ce qu'il doit obtenir. Relève tous les faits donnés (noms, dates, montants, demandes) : chacun doit s'y retrouver, exact, et aucun autre. Ne renforce rien : « raison familiale » ne devient pas « urgence familiale grave ».";
const FORME = "Choisis la forme que ce document a dans la vraie vie : une lettre n'a pas de rubriques, un rapport en a, un contrat a des articles, une comparaison va dans un tableau. Titres courts et précis, un paragraphe par idée, listes seulement pour de vraies listes, même style du début à la fin.";
const RELIRE = "Avant de donner le bloc, relis-le comme son destinataire : chaque demande est traitée, chaque total est juste, les dates se suivent, le ton convient, aucune répétition, aucune phrase d'assistant, prêt à envoyer.";
const LETTRE = "Mise en page d'une LETTRE : aucun titre # ni ##, aucune étiquette (« Motif », « Demande », « Formule d'appel »). Dans l'ordre, séparés par une ligne vide : l'expéditeur (une information par ligne), le destinataire, « Ville, le date », « **Objet :** … », l'appel, deux ou trois paragraphes, la formule de politesse, le nom. Ce qui manque est un champ précis entre crochets, comme [Votre adresse], jamais [à compléter].";

export const methodeWord = (t: Exclude<Travail, "corriger">, lettre = false): string =>
  [BASE, t === "modifier" ? "Tu MODIFIES un document existant : change seulement ce qui est demandé et ce que cela entraîne (un total, une date, un accord). Tout le reste est recopié mot pour mot, dans le même ordre. Rien ne disparaît sans être demandé." : FORME, lettre ? LETTRE : "", RELIRE].filter(Boolean).join(" ");

/** Correction dans le fichier d'origine : les mots changés seront posés un par un dans le Word de la personne. */
export const METHODE_CORRIGER = "Lis d'abord tous les passages pour comprendre le sujet, qui parle et de qui : un accord dépend parfois du passage voisin. Corrige les vraies fautes et elles seules : orthographe, accords, conjugaison, homophones (a/à, ses/ces/c'est, er/é), mot oublié ou répété, ponctuation. Change le moins de mots possible. Garde le style, le registre, le vocabulaire du métier, la ponctuation et les espaces quand ils ne sont pas fautifs, même si tu écrirais autrement. Un mot rare, un nom propre, un sigle ou un mot d'une autre langue n'est pas une faute. En cas de doute, ne change rien.";
