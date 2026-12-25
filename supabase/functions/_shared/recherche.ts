// Faut-il chercher ? Décision unique, prise AVANT toute recherche (bibliothèque, actualités, encyclopédie, web).
// Avant le 24/12/2026, chaque phrase lançait une recherche par mots : « peux-tu relever un défi ? » ramenait « les défis de Xi Jinping ».
// Mesure : 5 phrases banales sur 10 ramenaient un article sans rapport. Désormais, une conversation ne cherche rien.

/** Verbe ou tournure qui demande vraiment un renseignement. */
const RENSEIGNEMENT = /expliqu|d[ée]fini|renseign|inform(e|er|ation)|compar|r[ée]sum|tradui|apprend|cherch(e|er)[- ](moi |les |des infos)|\bparle[rsz]?\b.{0,8}\b(de|du|des|d['’])(?!\s*(mon|ma|mes|moi|toi|nous|notre|nos|ton|ta|tes)\b)|\b(sais|savoir|dire|dis|dites|demande|comprendre)\b.{0,6}\b(comment|pourquoi|qui|o[uù]|quand|combien|si|ce qu|quel)|\bconna[iî](s|tre|ssez)\b.{0,4}\b(le|la|les|l['’])|\b(what|who|how|why|when|where|which|explain|tell me about)\b/i;
/** La personne parle à Aura (« tu », « peux-tu »), d'elle-même (« je », « mon ») ou d'eux deux (« on »). */
const ENTRE_NOUS = /^\s*((aura|salut|bon|alors|et|mais|ok|dis|euh|non|oui)[\s,!.]+)*(est[- ]ce que )?((tu|je|on|toi|moi|mon|ma|mes)\b|[tj]['’]|(peux|veux|sais|pourrais|aimes|es|as|vas|connais|voudrais|penses|crois|fais|dirais)[- ]tu\b|[çc]a (va|te|me)\b|vous (pouvez|allez|aimez|[êe]tes)|pouvez[- ]vous)/i;
/** Ce qui se partage dans une conversation et ne se trouve dans aucune source. */
const ECHANGE = /\b(d[ée]fis?|blagues?|devinettes?|jeux?|jouer|joue|jouons|secrets?|id[ée]es?|conseils?|avis|opinion|histoire dr[ôo]le|compliment|po[èe]me|chanson)\b/i;
const INTERROGATIF = /^\s*(quels?|quelles?|qui|pourquoi|comment|combien|quand|o[uù]|c['’]est quoi|qu['’]est[- ]ce)(?!\p{L})/iu;
const PRESENTATION = /\b(je m['’]appelle|mon (pr[ée]nom|nom)|moi,? c['’]est|appelle[- ]moi)\b/i;
/** Nom propre au milieu de la phrase (Aura n'en est pas un), ou sigle. */
export const nomsPropres = (m: string): string[] => [...m.matchAll(/(?<=[\p{L}\d,;:'’-]\s?)(\p{Lu}[\p{L}\d'’-]{2,})|\b(\p{Lu}{2,8})\b/gu)].map((x) => x[1] ?? x[2]).filter((w) => !/^aura$/i.test(w));
const mots = (m: string) => m.trim().split(/\s+/).filter(Boolean).length;

/**
 * `forte` : actualité, démarche, œuvre, fait précis, lien ou document (décidé par l'appelant) ; la recherche a toujours lieu.
 * `avant` : ce qu'Aura et la personne viennent de dire, pour comprendre une réponse d'un ou deux mots (« marius »).
 */
export function fautChercher(message: string, o: { forte?: boolean; avant?: { aura: string; personne: string } } = {}): boolean {
  if (PRESENTATION.test(message)) return false;
  if (o.forte) return true;
  // Réponse courte à une question d'Aura : la recherche ne reprend que si le sujet en cours en demandait une.
  if (o.avant && mots(message) <= 2 && !/\?/.test(message) && /\?\s*$/.test(o.avant.aura)) return Boolean(o.avant.personne) && fautChercher(o.avant.personne);
  if (nomsPropres(message).length) return true;
  if (ECHANGE.test(message) && mots(message) <= 12 && !INTERROGATIF.test(message)) return false;
  return !ENTRE_NOUS.test(message) || RENSEIGNEMENT.test(message);
}

const nu = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Hors question d'actualité, un article n'accompagne la réponse que s'il porte dans son TITRE un nom cité par la personne. */
export const actualiteUtile = (message: string, titre: string): boolean => nomsPropres(message).some((n) => new RegExp(`(^|[^\\p{L}])${nu(n).replace(/[^\p{L}\d]/gu, ".")}([^\\p{L}]|$)`, "u").test(nu(titre)));

/** La personne veut voir d'où vient la réponse, ou prépare un travail qui doit citer ses sources. */
const VEUT_SOURCES = /(?<!\p{L})(sources?|r[ée]f[ée]rences?|bibliographi\p{L}*|preuves?|d['’]o[uù] (tu|vous|[çc]a|vient)|citations?|expos[ée]s?|m[ée]moire de|dissertation|rapport sur)(?!\p{L})/iu;
/**
 * Les sources ne s'affichent que si elles servent : actualité, démarche, santé, fait précis, œuvre, recherche web, ou demande expresse.
 * Une conversation, une explication générale ou une question sur le lien ou le fichier que la personne vient d'envoyer n'en montre aucune.
 */
export const sourcesUtiles = (message: string, forte: boolean): boolean => forte || VEUT_SOURCES.test(message);
