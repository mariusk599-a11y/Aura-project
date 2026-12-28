// « Aide-moi à rédiger un prompt » : la réponse est UN cadre prêt à copier, jamais un fichier Word ni un texte coupé en morceaux (constaté le 28/12/2026).
import { isolerDocument } from "./fichiers.ts";

const plat = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
const ECRIRE = "(?:redige\\w*|ecri\\w*|cree\\w*|fai[st]|faire|donne\\w*|genere\\w*|prepare\\w*|propose\\w*|ameliore\\w*|corrige\\w*|refai\\w*|reformule\\w*|transforme\\w*|structure\\w*|formule\\w*|veux|voudrais|besoin|faut|aide\\w*|write|create|make|give|improve|need|want)";
const VEUT = new RegExp(`\\b${ECRIRE}\\b[^.?!]{0,60}\\bprompts?\\b`);
const EXPLIQUE = /\b(?:c'est quoi|qu'est[- ]ce qu|definition|a quoi sert|difference entre|what is)\b[^.?!]{0,30}\bprompts?\b/;
const FORMAT_VOULU = /\b(?:en|au format|format|version|fichier|document|un)\s+(?:(?:un|format|fichier|document|version)\s+)*(?:word|docx?|pdf|excel|xlsx?)\b/;
/** Le fichier fait partie du prompt (« un prompt pour créer un fichier Excel »), il n'est pas demandé pour maintenant. */
const DANS_LE_PROMPT = /\bprompts?\b[^.?!]{0,40}\b(?:pour|afin|qui|permettant|to|for|that)\b[^]*$/;
export const CADRE = /^```prompt\s*$/m;

/** La personne veut un prompt à copier : elle le demande, ou elle retouche celui qu'Aura vient d'écrire. */
export function demandePrompt(message: string, echanges: { role: string; content: string }[] = []): boolean {
  const t = plat(message); if (EXPLIQUE.test(t)) return false;
  if (FORMAT_VOULU.test(t.replace(DANS_LE_PROMPT, "prompt"))) return false;   // elle a demandé un vrai fichier
  if (VEUT.test(t)) return true;
  const derniere = echanges.filter((m) => m.role === "assistant").at(-1)?.content ?? "", avant = echanges.filter((m) => m.role === "user").at(-1)?.content ?? "";
  if (t.split(" ").length > 40 || !CADRE.test(derniere) && !(VEUT.test(plat(avant)) && !EXPLIQUE.test(plat(avant)))) return false;
  return /^(?:(?:oui|ok|okay|d'accord|vas-y|alors|bon|parfait)[ ,.!]*)*(?:$|(?:envoi|donne|genere|cree|fais|refai|ajout|enlev|retir|supprim|chang|modifi|raccourci|ameliore|corrige|reformul|tradui|complete|rends?|met[sz]?|remet|plus (?:court|long|simple|clair|precis))\w*)/.test(t);
}

export const CONSIGNE_PROMPT = "[La personne veut un prompt prêt à copier et à coller dans une IA. Donne-le dans UN SEUL cadre : une ligne ```prompt, puis tout le prompt, puis une ligne ```. Dans le cadre : une première phrase qui dit le but, puis des rubriques courtes (contexte, ce qu'il faut faire, règles à respecter, résultat attendu), avec des tirets. Garde toutes les demandes de la personne, corrige ses fautes, n'ajoute aucune exigence qu'elle n'a pas dite. Texte simple dans le cadre : ni gras, ni tableau, ni formule, ni autre ```. Rien ne coupe le prompt : aucune explication au milieu. Avant le cadre, une phrase courte au plus ; après, une phrase au plus. Pas de fichier Word, PDF ou Excel, pas de liste des changements.]";

const propre = (t: string) => t.replace(/^#{1,6}\s+(.+)$/gm, (_m, x: string) => x.replace(/\*\*/g, "").trim()).replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/\s*<br\s*\/?>\s*/gi, "\n").trim();
/** Dernier contrôle : un prompt écrit hors cadre, ou coupé en plusieurs blocs, est réuni dans un seul cadre. */
export function encadrerPrompt(texte: string): string {
  if (CADRE.test(texte)) return texte;
  const l = texte.split("\n"), marques = l.flatMap((x, i) => (/^\s*```/.test(x) ? [i] : []));
  if (marques.length >= 2) {
    const [a, b] = [marques[0], marques.at(-1)!], corps = l.slice(a + 1, b).filter((x) => !/^\s*```/.test(x)).join("\n").trim();
    return corps.length < 60 ? texte : [l.slice(0, a).join("\n").trim(), "```prompt\n" + corps + "\n```", l.slice(b + 1).join("\n").trim()].filter(Boolean).join("\n\n");
  }
  if (marques.length || (texte.match(/\?/g) ?? []).length > 3 && texte.length < 900) return texte;   // des questions pour préparer le prompt
  const corps = propre(isolerDocument(texte)); return corps.length < 200 ? texte : `Voici votre prompt, prêt à copier.\n\n\`\`\`prompt\n${corps}\n\`\`\``;
}
