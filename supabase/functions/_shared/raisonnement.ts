/**
 * Niveau de réflexion demandé au modèle, sans appel réseau.
 * « low » part vers un modèle léger et rapide : c'est le cas de la conversation et des questions de culture générale.
 * « medium » et « high » coûtent du quota gratuit : il faut une vraie tâche, jamais un simple mot isolé (« code postal », « et la suite ? »).
 */
export type EffortRaisonnement = "low" | "medium" | "high";

const plat = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();

/** Tâches qui demandent un raisonnement long. */
const FORT = [
  /\b(?:demontr(?:e|er|ez)|prouv(?:e|er|ez) que|preuve formelle|probabilites?|equations?|integrales?|derivees?|paradoxe|business plan|plan d'affaires?)\b/,
  /\b(?:optimis(?:e|er|ez|ation)|algorithmes?|complexite algorithmique|architecture (?:logicielle|technique)|debogu\w*|debug\w*|refactoris\w*|corrige[rz]? (?:ce|mon|le|this) (?:code|script|programme))\b/,
  /\b(?:cause (?:racine|profonde)|diagnostic complet|panne intermittente|audit (?:de securite|complet)|analyse(?:r|z)? (?:de|les|des) risques|cas limites)\b/,
  /\bcompar\w+\b.{3,200}\brecommand\w*|\b(?:sous (?:ces |les )?contraintes|avec ces contraintes|en tenant compte (?:a la fois )?d\w*\b.{3,200}(?:,| et )\b)/,
  /\b(?:elabor(?:e|er|ez)|conc(?:ois|evoir|evez)|constru(?:is|ire|isez)|etabli(?:s|r|ssez)|batis|batir|prepare[rz]?)\b.{0,80}\b(?:strategie|plan d'(?:action|execution)|architecture (?:logicielle|technique|de)|systeme complet|feuille de route)\b/,
  /\b(?:analyse approfondie|etude approfondie|comparaison multicritere|strategie de deploiement)\b|\bplusieurs scenarios\b.{0,120}\b(?:risques?|couts?|compar\w+|chiffr\w+|avantages)\b/,
];
/** Un peu de réflexion : calcul écrit, comparaison d'éléments donnés, code à produire, logique. */
const MOYEN = [
  /\b(?:combien (?:font|fait|vaut|ca fait|reste|il reste)|calcul(?:e|er|ez))\b.*\d|\d.*\b(?:combien (?:font|fait|vaut|ca fait|reste|il reste))\b/,
  /\d\s*%\s*(?:de|d'|sur|x|\*)\s*\d|\d\s*(?:[+*×÷]|x(?=\s*\d))\s*\d|\d\s+[-/]\s+\d/,
  /\bcompar(?:e|er|ez)\b.*\b(?:ces|les deux|mes|deux|trois)\b/,
  /\b(?:ecri[st]?|ecrire|ecrivez|cree[rz]?|code[rz]?|fai[st]|faire)[- ](?:moi )?(?:un|une|le|la) (?:petite? )?(?:programme (?:en|qui)|fonction|script (?:python|bash|js|javascript|sql|shell|qui)|requete sql|algorithme)\b|\ben (?:python|javascript|typescript|java|sql|c\+\+|php)\b|```|\bfunction\b.*\(|\bselect\b.+\bfrom\b/,
  /\b(?:enigme|devinette|syllogisme|suite logique|probleme de logique)\b/,
];

/** `calcul` : la question contient un calcul ou un raisonnement déjà reconnu par les autres règles d'Aura. */
export function effortRaisonnement(message: string, voice = false, calcul = false): EffortRaisonnement {
  if (voice) return "low";   // à l'oral, répondre vite prime
  const m = plat(message);
  if (!m) return "low";
  if (message.length > 900 || FORT.some((r) => r.test(m))) return "high";
  return calcul || MOYEN.some((r) => r.test(m)) ? "medium" : "low";
}
