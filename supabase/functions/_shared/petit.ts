// Le modèle Aura est petit : un texte à côté du sujet le détourne (« mes sources ne disent rien… » à une question qu'il sait traiter).
// Il ne reçoit donc les sources que si une même phrase parle de tout ce qui est demandé. Mesuré par l'examen « avec Aura Core ».
import { formeImposee } from "./comportement.ts";
import type { ChatMessage } from "./ollama.ts";

const nu = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const VIDES = new Set("quel quelle quels quelles quoi comment pourquoi combien quand dans avec pour sans plus moins sont etre avoir fait faire est-ce cette celui votre notre vous nous elle elles leur mon ton son mes tes ses les des une que qui dont sur par aux dis dites donne donnez moi explique expliquez peux pouvez what which who how when where why does the and for are was were with from this that".split(" ").map((x) => x.slice(0, 6)));
const mots = (t: string) => [...new Set((nu(t).match(/[a-z]{3,}|\d+/g) ?? []).map((x) => x.slice(0, 6)))].filter((x) => !VIDES.has(x));
const BLOC = /<sources>[\s\S]*?<\/sources>\s*(?:\(Si tu t'appuies sur ces sources[^)]*\)\s*)?/;
const ROLE = /(?<!\p{L})(?:agis|comporte-toi|joue le r[ôo]le|tu es (?:mon|ma|un|une)|imagine que tu|act as|you are (?:my|an?))(?!\p{L})/iu;
/** Formules apprises pour dire que les sources ne couvrent pas la question. */
const SANS_REPONSE = /sources ne disent rien|pas trouvé d['’]information fiable|pas (?:pu trouver )?de sources? fiables?/iu;

/** Vrai si une même phrase des sources contient tous les mots importants de la question, à un près quand elle est longue. */
export function sourceRepond(sources: string, question: string): boolean {
  const m = mots(question.replace(/\[[^\]]{20,}\]/g, " ").slice(0, 600)); if (!m.length) return false;
  const faut = m.length >= 4 ? m.length - 1 : m.length;
  return sources.split(/(?<=[.!?])\s+|\n+/).some((ph) => { const p = new Set(mots(ph)); return m.filter((x) => p.has(x)).length >= faut; });
}
/** Messages pour le modèle Aura. `sans` : une version sans aucune source, pour un second essai s'il répond que ses sources ne disent rien. */
export function pourPetitModele(messages: ChatMessage[]): { messages: ChatMessage[]; sans: ChatMessage[] | null } {
  const dernier = messages.at(-1); if (dernier?.role !== "user" || !BLOC.test(dernier.content)) return { messages, sans: null };
  const bloc = BLOC.exec(dernier.content)![0], reste = dernier.content.replace(BLOC, "").trim(), question = reste.split(/\n\n(?=[\[(])/)[0];
  const sans: ChatMessage[] = [...messages.slice(0, -1), { ...dernier, content: reste }];
  return formeImposee(question) || ROLE.test(question) || !sourceRepond(bloc, question) ? { messages: sans, sans: null } : { messages, sans };
}
export const sansReponse = (texte: string): boolean => texte.length < 500 && SANS_REPONSE.test(texte);
