/** « Salut ! Avec ton DUT… » : quand la personne pose une question sans saluer, la réponse commence tout de suite par l'essentiel. */
const MOTS = "salut|bonjour|bonsoir|coucou|hello|hey|hi|hola";
const SALUE = new RegExp(`(?:^|[^\\p{L}])(?:${MOTS}|slt|bjr|bsr|cc|good (?:morning|evening|afternoon)|bonne (?:journ[ée]e|soir[ée]e|nuit))(?![\\p{L}])`, "iu");
/** Un texte à écrire, à traduire ou à dire peut commencer par « Bonjour » : il n'est pas touché. */
const TEXTE = /(?<!\p{L})(?:[ée]cri|r[ée]dig|tradui|translat|write|draft|lettre|letter|mail|e-?mail|courriel|message|sms|texto|discours|dialogue|sketch|sc[ée]nario|script|r[ée]pon[ds]|dis[- ](?:lui|leur)|parle|joue|corrige|reformul|mot|dit[- ]on)/iu;
export const salutDeTrop = (message: string) => !SALUE.test(message) && !TEXTE.test(message);

const ENTAME = new RegExp(`^\\s*(?:${MOTS})(?: (?:à (?:toi|vous|tous)|there|again|et bienvenue|\\p{Lu}[\\p{L}'’-]{1,24}))?[ \\u00a0\\u202f]*(?:!+|,(?![ \\t]*\\n)|\\.(?!\\.))[ \\t]*(?:\\p{Extended_Pictographic}\\ufe0f?)*\\s*(?=\\S)`, "iu");
/** La réponse sans son salut d'ouverture. Un salut seul est laissé : il ne reste jamais une réponse vide. */
export function sansSalut(t: string): string {
  const m = ENTAME.exec(t); if (!m) return t;
  const reste = t.slice(m[0].length); return reste.charAt(0).toUpperCase() + reste.slice(1);
}
/** Pendant l'écriture : le début peut encore devenir un salut, il faut attendre la suite avant de l'afficher. */
export function salutEnCours(t: string): boolean {
  const d = t.trimStart().toLowerCase(); if (!d) return true;
  if (d.length > 60 || ENTAME.test(t)) return false;
  return MOTS.split("|").some((m) => m.startsWith(d) || d.startsWith(m) && !/^\p{L}/u.test(d.slice(m.length)) && !/[!,.:;?\n]\s*[\p{L}\p{N}]/u.test(d));
}
