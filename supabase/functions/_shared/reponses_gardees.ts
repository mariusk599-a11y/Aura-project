// Économie de quotas : une question générale et stable reçoit la réponse déjà donnée, ou l'article exact de la bibliothèque,
// sans appeler d'IA. Au moindre doute (sujet personnel, santé, chose qui change, création), Aura répond comme d'habitude.
import { NEWS_QUESTION } from "./savoir.ts";
import { CHANGEANT } from "./prudence.ts";
import { reponseReutilisable } from "./pages_officielles.ts";

const mot = (liste: string) => new RegExp(`(?<!\\p{L})(${liste})(?!\\p{L})`, "iu");
/** Mots qui désignent la personne elle-même : la réponse n'est alors valable que pour elle. */
const PERSONNEL = mot("je|j['’]\\p{L}+|mon|ma|mes|moi[- ]m[êe]me|nous|notre|nos|mien|mienne");
/** Ce qui peut changer d'une semaine à l'autre. */
const CHANGE = mot("pr[ée]sidente?s?|ministres?|gouvernement|maires?|rois?|reine|pape|pdg|directeur|directrice|prix|tarifs?|co[ûu]te?|co[ûu]tent|salaires?|smig|smic|population|habitants?|classement|champions?|championne|record|scores?|matchs?|r[ée]sultats?|m[ée]t[ée]o|temps fait|heure|date|jour|maintenant|r[ée]cente?s?|nouve(au|l|lle|aux|lles)|derni[èe]re?s?|meilleure?s?|versions?|demain|hier|[ée]lections?|guerre|[âa]ge|vivant|mort|bourse|bitcoin|cours|taux|loi|lois");
/** Santé et médicaments : toujours répondu avec les précautions habituelles. */
const SANTE = mot("sympt[ôo]mes?|m[ée]dicaments?|doses?|posologie|traitements?|soigner|gu[ée]rir|maladies?|grossesse|enceinte|douleurs?|fi[èe]vre|vaccins?|paludisme|cancer|sida|diab[èe]te|drogues?");
/** Demandes de création : chacun attend une réponse différente. */
const CREATION = mot("id[ée]es?|blague|devinette|po[èe]me|histoire dr[ôo]le|[ée]cri[sv]\\p{L}*|r[ée]dige\\p{L}*|invente|imagine|propose|traduis|traduire|image|dessine|code|programme");
const QUESTION = /^\W*((bonjour|bonsoir|salut|coucou|aura|stp|svp)\W+)*(qui|que|qu['’]|quoi|quel(le)?s?|comment|pourquoi|o[uù]|quand|combien|est[- ]ce|c['’]est quoi|explique|d[ée]fini[st]?|d[ée]finition|capitale|what|who|why|how|where|when)(?!\p{L})/iu;

export const questionGenerale = (t: string): boolean =>
  QUESTION.test(t) && reponseReutilisable(t) && t.trim().split(/\s+/).length >= 3 &&
  ![PERSONNEL, CHANGE, SANTE, CREATION, NEWS_QUESTION, CHANGEANT].some((r) => r.test(t));

type Source = { n: number; type: string; title: string; publisher?: string | null; date?: string | null; trust?: number | null };
/** Une réponse n'est gardée que si elle cite une source stable : ni article d'actualité daté, ni forum, ni fichier de la personne. */
export const sourcesStables = (cites: number[], sources: Source[]): boolean => {
  const vues = sources.filter((s) => cites.includes(s.n));
  return vues.length > 0 && sources.every((s) => (s.type === "local" || s.type === "web" && !s.date) && (s.trust ?? 0) >= 2);
};

const simple = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^(l|d|le|la|les|un|une|des|du|de la) /, "").replace(/\b(\p{L}{3,})s\b/gu, "$1");
const DEFINIR = /^\W*(?:(?:bonjour|bonsoir|salut|aura)\W+)*(?:qu['’]est[- ]ce que? (?:c['’]est que )?|qu['’]est[- ]ce qu['’]|c['’]est quoi|(?:quelle est la )?d[ée]finition (?:de |d['’]|du |des )|que signifie|que veut dire|d[ée]fini[st]?)\s*(.+?)\W*$/iu;
/** « C'est quoi la photosynthèse ? » : l'article de la bibliothèque qui porte exactement ce titre répond, s'il commence bien par sa définition. */
export function definitionDirecte(message: string, texte: string, sources: Source[]): boolean {
  const sujet = simple(DEFINIR.exec(message)?.[1] ?? ""), s = sources[0];
  if (!sujet || sources.length !== 1 || !/^Wikip[ée]dia/.test(s.publisher ?? "")) return false;
  const titre = simple(s.title.replace(/\s+—\s.*$/, ""));
  const corps = texte.split(/\n\n\*\*Source/)[0], debut = simple(corps.slice(0, 160));
  return titre === sujet && corps.length >= 80 && debut.includes(sujet) && /(?<!\p{L})(est|sont|d[ée]signe(nt)?|regroupe|consiste)(?!\p{L})/iu.test(corps.slice(0, 300)) && !/peut d[ée]signer|homonymie/i.test(corps);
}
