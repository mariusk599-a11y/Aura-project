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
/** « What are you doing ? » s'adresse à Aura ; ce n'est pas une question de grammaire. */
export const POLITESSE_ANGLAISE = /^\s*(?:(?:hey|hi|hello|so|ok|okay|aura)[\s,!.]+)*(?:what(?:'s| is| are|’s)? (?:are )?(?:you|u) (?:doing|up to)|what['’]?s up|how are (?:you|u)(?: doing)?|are you (?:there|ok|okay|ready)|can you (?:help me|hear me|talk))[\s?!.]*(?:aura|today|now)?[\s?!.]*$/i;
const PRESENTATION = /\b(je m['’]appelle|mon (pr[ée]nom|nom)|moi,? c['’]est|appelle[- ]moi)\b/i;
/** Nom propre au milieu de la phrase (Aura n'en est pas un), ou sigle. */
export const nomsPropres = (m: string): string[] => [...m.matchAll(/(?<=[\p{L}\d,;:'’-]\s?)(\p{Lu}[\p{L}\d'’-]{2,})|\b(\p{Lu}{2,8})\b/gu)].map((x) => x[1] ?? x[2]).filter((w) => !/^aura$/i.test(w));
const mots = (m: string) => m.trim().split(/\s+/).filter(Boolean).length;

/**
 * `forte` : actualité, démarche, œuvre, fait précis, lien ou document (décidé par l'appelant) ; la recherche a toujours lieu.
 * `avant` : ce qu'Aura et la personne viennent de dire, pour comprendre une réponse d'un ou deux mots (« marius »).
 */
export function fautChercher(message: string, o: { forte?: boolean; avant?: { aura: string; personne: string } } = {}): boolean {
  if (PRESENTATION.test(message) || POLITESSE_ANGLAISE.test(message)) return false;
  if (o.forte) return true;
  // Réponse courte à une question d'Aura : la recherche ne reprend que si le sujet en cours en demandait une.
  if (o.avant && mots(message) <= 2 && !/\?/.test(message) && /\?\s*$/.test(o.avant.aura)) return Boolean(o.avant.personne) && fautChercher(o.avant.personne);
  if (nomsPropres(message).length) return true;
  if (ECHANGE.test(message) && mots(message) <= 12 && !INTERROGATIF.test(message)) return false;
  if (sujetNomme(message)) return true;
  return !ENTRE_NOUS.test(message) || RENSEIGNEMENT.test(message);
}

const PAS_UN_SUJET = /^(moi|toi|lui|elle|eux|nous|vous|[çc]a|cela|rien|tout|quoi|qui|que|comment|pourquoi|bien|mal|mon|ma|mes|ton|ta|tes|notre|nos|votre|vos|un|une|des|quelqu|quelque|d['’]autres|aura|beaucoup|pas|plus|vraiment|la (r[ée]ponse|v[ée]rit[ée]|suite))(?![\p{L}\d])/iu;
/** « Atinkou tu connais ? » : le nom placé avant la question. */
const NOM_DEVANT = /^\s*(?!(?:est|et|mais|alors|donc|bon|non|oui|salut|bonjour|si|euh|dis|ce|cet|cette|ces)(?!\p{L}))((?:(?!que? |tu |vous )[\p{L}\d'’-]+ ){0,2}[\p{L}\d'’-]{3,}) (?:tu|vous) (?:le |la |les )?connai(?:s|ssez)(?!\p{L})/iu;
/** « Connais tu eranov ? », « c'est quoi atinkou », « qui est drogba » : le sujet nommé, même sans majuscule ; `null` si la phrase n'en nomme pas. */
export function sujetNomme(message: string): string | null {
  const m = /(?<!\p{L})(?:(?:tu |vous )?connai(?:s|ssez)(?:[- ](?:tu|vous))?|entendu parler (?:de |du |des |d['’])|c['’]?est (?:quoi|qui)|qui (?:est|sont)|qu['’]est[- ]ce que (?:c['’]est que )?)\s*(?:l['’]|la |le |les )?([^\n?!.,;:]{3,60})/iu.exec(message) ?? NOM_DEVANT.exec(message);
  const s = m?.[1].trim().replace(/\s+(stp|svp|s['’]il (te|vous) pla[iî]t|d[ée]j[àa]|au juste|exactement)$/i, "") ?? "";
  return s.length >= 3 && mots(s) <= 5 && !PAS_UN_SUJET.test(s) ? s : null;
}

/** La phrase ne fait que nommer un sujet qui se suffit : la recherche porte sur lui seul, jamais sur la question d'avant ni sur « connais-tu ». */
export function sujetSeul(message: string): string | null {
  const s = sujetNomme(message); if (!s || /^(?:son|sa|ses|leurs?|ce|cet|cette|ces|celui|celle|autres?)(?!\p{L})/iu.test(s) || ECHANGE.test(s)) return null;
  return /^[\s?!.]*(?:(?:stp|svp|s['’]il (?:te|vous) pla[iî]t|d[ée]j[àa]|au juste|exactement|(?:tu|vous) (?:le |la |les )?connai(?:s|ssez))[\s?!.]*)?$/iu.test(message.slice(message.indexOf(s) + s.length)) ? s : null;
}
/** « Connais-tu X », « qui est x », « c'est quoi x » sans article : x est un nom, même sans majuscule. */
const NOM_SANS_MAJUSCULE = /(?<!\p{L})(?:connai(?:s|ssez)[- ](?:tu|vous) |qui (?:est|sont) (?!l['’]|(?:le|la|les|ce|cet|cette)(?!\p{L}))|c['’]?est (?:quoi|qui) (?!l['’]|d['’]|(?:le|la|les|de|du|ce|cet|cette)(?!\p{L})))/iu;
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

/** Limite de recherches du jour atteinte et rien trouvé ailleurs : Aura le dit au lieu de prétendre que le sujet n'existe pas. */
export const CONSIGNE_WEB_COUPE = "(Tu n'as pas pu chercher sur internet pour cette question : la limite de recherches du jour est atteinte. Si tu connais bien la réponse, donne-la. Sinon, dis en une phrase que ta recherche en ligne reprend demain, sans prétendre que le sujet est inconnu, et demande une précision utile.)";

// ─── Ce qui se vérifie : liste, existence, chiffre d'une chose réelle, doute ───
// Constaté le 27/12/2026 : « toutes les centrales de Côte d'Ivoire » et « la centrale d'Atinkou existe-t-elle ? » ont eu une réponse de mémoire,
// avec des centrales inventées et « 1 200 MW » : une fiche sans rapport dans la bibliothèque suffisait à annuler la recherche sur internet.
const LISTE = /(?<!\p{L})(?:(?:noms?|listes?|liste[rz]?|cit(?:e|er|ez)|donne[rz]?|quel(?:le)?s sont|which|list|names?)(?!\p{L})[^.?!\n]{0,40}(?<!\p{L})(?:tou(?:te)?s (?:les|l['’])|les|des|all|the)|tou(?:te)?s les)(?!\p{L})/iu;
const EXISTENCE = /(?<!\p{L})(?:existe(?:nt|[- ]t[- ](?:il|elle))?|y a[- ]t[- ]il|(?:does|do|is there)(?=[^.?!\n]{0,60}exists?))(?!\p{L})/iu;
const MESURE = /(?<!\p{L})(?:capacit[ée]|puissance|superficie|altitude|hauteur|longueur|profondeur|population|nombre d['’e]|chiffre d['’]affaires|date de cr[ée]ation|mise en service|inaugur\p{L}*|m[ée]gawatts?|\d+ ?(?:mw|kw|gw|km2|km²))(?!\p{L})/iu;
const DOUTE = /(?<!\p{L})(?:(?:tu es|t['’]es|vous [êe]tes|es[- ]tu) (?:vraiment |bien )?(?:s[ûu]re?|certaine?)|v[ée]rifi(?:e|es|er|ez|cations?)|c['’]est (?:faux|pas vrai)|fausse information|tu te trompes|tu (?:as )?inventes?|are you sure|that['’]?s wrong)(?!\p{L})/iu;
/** « Où as-tu pris ça ? » : la question porte sur l'origine d'une réponse d'Aura. */
const ORIGINE_INFO = /(?<!\p{L})(?:(?:o[ùu]|d['’]o[ùu]|dans quel\p{L}*|quelle (?:est )?(?:ta|la|votre) source)[^.?!\n]{0,50}(?:pris|tir[ée]e?|trouv[ée]e?|sors|tiens|vient|sources?)(?!\p{L})|(?:quelles? sont |donne (?:moi )?|c['’]est quoi )(?:tes|ta|vos|votre) sources?|where did you (?:get|find))/iu;
const lieuOuNom = (m: string) => nomsPropres(m).length > 0 || /(?<!\p{L})(?:c[ôo]te d['’ ]?ivoire|s[ée]n[ée]gal|mali|burkina|b[ée]nin|togo|cameroun|france|afrique|monde|pays|ville)(?!\p{L})/iu.test(m);
export type Verification = "fait" | "doute" | "origine" | null;
export function aVerifier(message: string, dejaParle: boolean): Verification {
  const m = message.trim(); if (m.length > 600 || /```/.test(m)) return null;
  if (dejaParle && ORIGINE_INFO.test(m)) return "origine";
  if (dejaParle && DOUTE.test(m) && !/(?<!\p{L})(?:mon|ma|mes|ce|cette) (?:texte|code|calcul|lettre|cv|phrase|fichier|orthographe)/iu.test(m)) return "doute";
  return lieuOuNom(m) && (LISTE.test(m) || EXISTENCE.test(m) || MESURE.test(m)) && !ECHANGE.test(m) ? "fait" : null;
}
// ─── Chercher dès la première question ───
// Constaté le 28/12/2026 : la recherche n'était obligatoire qu'après un reproche (« c'est faux », « vérifie »). La personne devait se plaindre pour obtenir la bonne réponse.
const SAVOIR_SUR = /(?<!\p{L})(?:(?:sais|savez|connais|connaissez)[- ](?:tu|vous) (?:de|du|des|sur|d['’])|(?:tu |vous )(?:sais|savez|connais|connaissez) (?:de |du |des |sur |d['’]|\p{L}{3,})|parle[rz]?[- ]?(?:moi|nous)? (?:de |du |des |d['’])|parlons (?:de |du |des |d['’]))/iu;
const CHOIX_REEL = /(?<!\p{L})(?:(?:meilleure?s?|pires?|plus (?:grande?s?|cher|ch[èe]res?|recherch\p{L}*|demand\p{L}*|reconnue?s?|pay\p{L}*|riches?))(?!\p{L})[^.?!\n]{0,60}(?<!\p{L})(?:fili[èe]res?|formations?|[ée]coles?|universit[ée]s?|m[ée]tiers?|dipl[ôo]mes?|banques?|assurances?|villes?|pays|h[ôo]pita\p{L}*|entreprises?|t[ée]l[ée]phones?|ordinateurs?|voitures?|logiciels?)|rapporte(?:nt)? le plus|gagne(?:nt)? le plus|(?:fili[èe]res?|formations?|[ée]coles?|universit[ée]s?|m[ée]tiers?)(?!\p{L})[^.?!\n]{0,60}(?:meilleure?s?|qui (?:paie|paye|recrute)\p{L}*))(?!\p{L})/iu;
const VALABLE = /(?<!\p{L})(?:(?:dipl[ôo]mes?|dut|bts|licence|master|bac|permis|certificat|attestation)(?!\p{L})[^.?!\n]{0,80}(?:valables?|reconnue?s?|accept[ée]e?s?|[ée]quivalen\p{L}*)|(?:valables?|reconnue?s?|[ée]quivalen\p{L}*)[^.?!\n]{0,60}(?:dipl[ôo]mes?|dut|bts|licence|master|bac)|combien de temps[^.?!\n]{0,60}(?:d[ée]p[ôo]t|dossiers?|inscription|candidature|demande|visa|r[ée]ponse))(?!\p{L})/iu;
const EVENEMENT = /(?<!\p{L})(?:pr[ée]sidents?|[ée]lections?|guerres?|crises?|coups? d['’][ée]tat|pouvoir|gouvernement|ind[ée]pendance|r[ée]volution)(?!\p{L})[^.?!\n]{0,80}(?:19|20)\d\d|(?:19|20)\d\d[^.?!\n]{0,80}(?<!\p{L})(?:pr[ée]sidents?|[ée]lections?|guerres?|crises?|coups? d['’][ée]tat|pouvoir|ind[ée]pendance)(?!\p{L})/iu;
/** « vfs c'est quoi ? » : un sigle ou un nom d'organisme, placé avant la question. */
const SIGLE = /(?<!\p{L})(?!(?:non|oui|lui|moi|toi|mais|alors|bon|bah|euh|donc|aura|elle|eux)(?!\p{L}))\p{L}{3,12} (?:c['’]est|cest) (?:quoi|qui)(?!\p{L})/iu;
const ENCORE_LUI = /(?<!\p{L})(?:(?:de|sur) (?:lui|elle|eux|elles|[çc]a|cela)|d['’](?:elle|eux|elles))(?!\p{L})/iu;
/** La personne parle d'elle, d'Aura ou de leur conversation, ou demande de fabriquer quelque chose : aucun fait à chercher. */
const PAS_UN_FAIT = /(?<!\p{L})(?:(?:de|sur) (?:mon|ma|mes|notre|nos|ton|ta|tes)|de toi|sur toi|d['’]aura|de moi|sur moi|notre (?:conversation|discussion|projet)|(?:de|d['’]) ?(?:cr[ée]er|faire|g[ée]n[ée]rer|dessiner)|[ée]cri(?:s|re|vez)|r[ée]dige\p{L}*|corrige\p{L}*|tradui\p{L}*|g[ée]n[èeé]re\p{L}*|cr[ée]{1,2}(?:r|e|es|ez)?|dessine\p{L}*|(?:un|le|mon|ce) (?:logo|slogan|cv|texte|code|site))(?!\p{L})/iu;
/** Une question sur le monde réel, dont une réponse de mémoire serait souvent fausse ou dépassée : la recherche a lieu tout de suite. */
export function chercherDabord(message: string): boolean {
  const m = message.trim(); if (m.length > 400 || /```|https?:/.test(m) || PRESENTATION.test(m) || PAS_UN_FAIT.test(m)) return false;
  return SAVOIR_SUR.test(m) && (ENCORE_LUI.test(m) || !ECHANGE.test(m)) || CHOIX_REEL.test(m) || VALABLE.test(m) || EVENEMENT.test(m) || SIGLE.test(m) || sujetNomme(m) !== null && nomsPropres(m).length > 0 || sujetSeul(m) !== null && (NOM_SANS_MAJUSCULE.test(m) || NOM_DEVANT.test(m));
}
/** « Que sais-tu de lui ? » : la recherche porte sur la personne ou la chose nommée juste avant. */
export const sujetDuFil = (message: string, questions: string[]): string => {
  if (!ENCORE_LUI.test(message)) return message;
  const avant = questions.filter((q) => q !== message && (nomsPropres(q).length > 0 || sujetNomme(q))).at(-1); return avant ? (sujetNomme(avant) ?? avant.slice(0, 200)) : message;
};

/** Le doute porte sur ce qui vient d'être dit : la recherche reprend le sujet de la question d'avant. */
export const sujetAVerifier = (message: string, v: Verification, questions: string[]): string => {
  if (v !== "doute" && v !== "origine") return message;
  const avant = questions.filter((q) => q !== message && !aVerifierMemoire(q)).at(-1) ?? ""; return `${avant.slice(0, 200)} ${v === "doute" ? message.slice(0, 200) : ""}`.trim() || message;
};
const aVerifierMemoire = (q: string) => DOUTE.test(q) || ORIGINE_INFO.test(q);
/** La réponse mise en cause (celle qui porte le chiffre cité, sinon la dernière) s'appuyait-elle sur des sources ? */
export const etaitSourcee = (message: string, reponses: string[]): boolean => {
  const chiffre = /\d[\d\s.,]{2,}\d|\d{2,}/.exec(message)?.[0].replace(/\D/g, "");
  const visee = chiffre ? reponses.filter((r) => r.replace(/(?<=\d)[\s\u00a0\u202f.,](?=\d)/g, "").includes(chiffre))[0] : undefined;
  return /\[\d{1,2}\](?!\()|\]\(https?:/.test(visee ?? reponses.at(-1) ?? "");
};
export const consigneVerification = (v: Verification, sources: boolean, sourcee = false): string => !v ? "" : [
  sources ? "Fait à vérifier : n'écris un nom, un lieu, une date ou un chiffre que s'il est dans les sources ci-dessus, avec leur numéro. Ce qu'elles ne disent pas, dis en une phrase que tu ne l'as pas trouvé. Si elles se contredisent, donne les deux valeurs avec leur date."
    : "Fait à vérifier, et aucune source trouvée : dis en premier que tu n'as pas pu vérifier. N'écris aucun chiffre, aucune date ni aucune liste de mémoire : cite seulement ce dont tu es certain, en le disant non vérifié.",
  "Une liste tirée de quelques sources est incomplète : dis-le, sans prétendre qu'elle est exhaustive.",
  v === "origine" && sourcee ? "La personne demande d'où venait ta réponse. Elle s'appuyait sur des pages trouvées sur internet : dis-le, et donne le nom et le numéro des sources ci-dessus qui portent l'information. N'invente aucune source." : "",
  v === "origine" && !sourcee ? "La personne demande d'où venait ta réponse. Si une réponse précédente ne citait aucune source, dis simplement : « Elle venait de ma mémoire, sans vérification, et c'était une erreur. » N'invente ni source, ni article, ni raison, ni communiqué ; ne parle pas de numéros de sources. Donne ensuite la bonne information si une source ci-dessus la contient." : "",
  v === "doute" ? "La personne doute de ta réponse : si les sources disent autre chose, reconnais l'erreur en une phrase et donne la valeur trouvée." : ""].filter(Boolean).join(" ");
