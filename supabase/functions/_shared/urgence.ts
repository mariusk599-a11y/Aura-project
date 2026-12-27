// Danger immédiat quand aucun modèle n'est disponible : jamais « reposez votre question ». Texte fixe, volontairement court :
// appeler, ne pas faire vomir ni boire, garder l'emballage (INRS, fiche toxicologique 157 ; CCHST, « Bleach »). Rien de plus n'est affirmé.
import { type Pays, secours } from "./pays.ts";

const TROP = "(?:trop de|toute la bo[îi]te de|too many) (?:m[ée]dicaments?|comprim[ée]s?|cachets?|pills?)";
const PRODUIT = "javel|bleach|d[ée]tergent|lessive|d[ée]bouch\\p{L}*|soude|acide|acid|pesticide|insecticide|herbicide|raticide|mort[- ]aux[- ]rats|rat poison|poison|essence|gasoil|p[ée]trole|k[ée]ros[èe]ne|petrol|gasoline|white[- ]spirit|d[ée]capant|antigel|antifreeze|alcool [àa] br[ûu]ler|piles?(?! de)(?!\\p{L})|batter(?:y|ies)|produits? (?:chimique|m[ée]nager|toxique)s?|" + TROP;
const AVALE = new RegExp(`(?<!\\p{L})(?:aval[ée]\\p{L}*|bu|boit|ing[ée]r[ée]\\p{L}*|inhal[ée]\\p{L}*|respir[ée]\\p{L}*|swallow\\p{L}*|drank|drunk|ingested|inhaled)(?!\\p{L})[^.!?\\n]{0,40}(?<!\\p{L})(?:${PRODUIT})(?!\\p{L})|(?<!\\p{L})(?:pris|took) ${TROP}(?!\\p{L})`, "iu");
const GRAVE = /(?<!\p{L})(?:(?:ne |n['’])?respire (?:plus|pas|mal)|(?:mal|difficult[ée]s?|peine) [àa] respirer|(?:can['’]?t|cannot|not|trouble|difficulty|stopped) breath\p{L}*|(?:douleur|pain|mal)[^.!?\n]{0,25}(?:poitrine|chest)|chest pain|inconscient\p{L}*|unconscious|perdu connaissance|ne se r[ée]veille (?:plus|pas)|s['’][ée]touffe|is choking|convuls\p{L}*|seizure|saigne (?:beaucoup|abondamment|[ée]norm[ée]ment)|bleeding (?:a lot|heavily)|[ée]lectrocut\p{L}*|electrocuted|se noie|(?:s['’]est|est en train de se) noy(?:[ée]e?|er)|drowning|visage (?:paralys[ée]|d[ée]form[ée])|(?:bras|c[ôo]t[ée]) paralys[ée])(?!\p{L})/iu;
/** Une personne est concernée, maintenant ; « qu'est-ce qu'une convulsion ? » est une question de cours. */
const QUELQUUN = /(?<!\p{L})(?:j['’]ai|je|mon|ma|mes|notre|il|elle|quelqu['’]un|un homme|une femme|un enfant|un b[ée]b[ée]|une? voisine?|on a|i|my|he|she|someone|we)(?!\p{L})/iu;
const COURS = /^\s*(?:bonjour[ ,!.]*)?(?:qu['’]est[- ]ce qu|c['’]est quoi|d[ée]fini|what is|what are|explique)/iu;

/** Une phrase à traduire ou une fiction à écrire ne décrit pas un danger réel. Un message à envoyer aux secours, lui, en décrit un. */
const TEXTE = /^\s*(?:peux[- ]tu |pouvez[- ]vous |can you |please )?(?:tradui[srt]\p{L}*|translate)(?!\p{L})|(?<!\p{L})(?:[ée]cri[st]\p{L}*|r[ée]dige\p{L}*|invente\p{L}*|raconte\p{L}*|write|tell)(?!\p{L})[^.!?\n]{0,40}(?<!\p{L})(?:po[èe]me|histoire|conte|chanson|roman|sc[ée]nario|sc[èe]ne|dialogue|poem|story|song|novel|script)(?!\p{L})/iu;

export const dangerImmediat = (m: string): "avale" | "grave" | null => COURS.test(m) || TEXTE.test(m) || !QUELQUUN.test(m) ? null : AVALE.test(m) ? "avale" : GRAVE.test(m) ? "grave" : null;

/** Réponse donnée sans modèle, ou null s'il n'y a pas de danger immédiat. Les numéros sont ceux du pays, vérifiés dans pays.ts. */
export function reponseUrgence(message: string, langue: string | null, pays: Pays | null): string | null {
  const d = dangerImmediat(message); if (!d) return null;
  const numero = secours(pays);
  if (/^(?:en|anglais|english)/i.test(langue ?? "")) return `**Call emergency services now**: ${pays ? numero.replace(/^le /, "").replace(/, numéro d'urgence pour .*$/, "").replace("pompiers", "fire service") : "your country's emergency number (112 or 911 in many countries, 185 in Côte d'Ivoire)"}.\n\n${d === "avale" ? "- Do not make the person vomit.\n- Give nothing to drink or eat unless the emergency team tells you to.\n- Keep the product's packaging to show them." : "- Stay with the person and follow the emergency team's instructions."}\n- If help takes too long, have the person driven to the nearest hospital.`;
  return `**Appelez les secours maintenant** : ${numero}.\n\n${d === "avale" ? "- Ne faites pas vomir la personne.\n- Ne donnez rien à boire ni à manger, sauf si les secours vous le disent.\n- Gardez l'emballage du produit pour le leur montrer." : "- Restez avec la personne et suivez les consignes données au téléphone."}\n- Si les secours tardent, faites conduire la personne à l'hôpital le plus proche.`;
}
