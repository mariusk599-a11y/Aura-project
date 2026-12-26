// Économie de quotas : une question générale et stable reçoit la réponse déjà rédigée, sans appeler d'IA. Au moindre doute (sujet personnel, santé, chose qui change, création), Aura répond comme d'habitude.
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
/** « C'est quoi la photosynthèse ? » : l'article de la bibliothèque qui porte exactement ce titre sert de réponse de secours quand aucune IA n'est disponible, s'il commence bien par sa définition. */
export function definitionDirecte(message: string, texte: string, sources: Source[]): boolean {
  const sujet = simple(DEFINIR.exec(message)?.[1] ?? ""), s = sources[0];
  if (!sujet || sources.length !== 1 || !/^Wikip[ée]dia/.test(s.publisher ?? "")) return false;
  const titre = simple(s.title.replace(/\s+—\s.*$/, ""));
  const corps = texte.split(/\n\n\*\*Source/)[0], debut = simple(corps.slice(0, 160));
  return titre === sujet && corps.length >= 80 && debut.includes(sujet) && /(?<!\p{L})(est|sont|d[ée]signe(nt)?|regroupe|consiste)(?!\p{L})/iu.test(corps.slice(0, 300)) && !/peut d[ée]signer|homonymie/i.test(corps);
}

/** Sans IA : la définition est présentée, pas seulement recopiée. */
export function presenterDefinition(texte: string, titre: string): string {
  const [corps, ...source] = texte.split(/(?=\n\n\*\*Source)/), nom = titre.replace(/\s+—\s.*$/, "");
  const i = corps.toLowerCase().indexOf(nom.toLowerCase());
  const gras = i < 0 ? corps : `${corps.slice(0, i)}**${corps.slice(i, i + nom.length)}**${corps.slice(i + nom.length)}`;
  return `**En bref**\n\n${gras}${source.join("")}\n\nSouhaitez-vous que je détaille un point précis ou que je vous donne un exemple ?`;
}

/** Réponse tirée de la bibliothèque : expliquée comme le ferait une professionnelle, jamais un extrait recopié. */
export const CONSIGNE_EXPOSE = `[Présentation (passe avant la méthode ci-dessus) : explique avec tes mots, comme une professionnelle qui parle à un adulte découvrant le sujet ; ne recopie jamais une source.
- Mots simples : phrases courtes, mots de tous les jours. N'écris pas les mots de laboratoire (« électrons », « protons », « matière organique », « processus », « concentration », « sous-produit ») : dis ce qui se passe. Un seul terme technique au plus, expliqué entre parenthèses. Reste exacte. Exception : la personne écrit en spécialiste ou demande un niveau avancé.
- Fait simple : une phrase avec la réponse en gras, plus un seul repère utile ; pas d'exemple.
- Explication : la réponse en une ou deux phrases ; deux à quatre points d'une seule phrase commençant par un mot-clé en gras, ou des étapes numérotées si c'est une méthode.
- Exemple : aucun par défaut. Une seule ligne « **Exemple :** », réaliste et adulte, si la personne en demande un ou si l'idée est abstraite et reste difficile à comprendre sans cela. Jamais après un fait, un calcul ou une méthode déjà claire ; jamais de scène d'enfant (jouets, tirelire, école).
- Source : si une source dit la même chose que ta réponse, mets son numéro entre crochets juste après la première phrase, par exemple [1]. Si aucune ne le dit, n'en mets pas.
- Finis par une seule question de suite, à laquelle la personne peut répondre facilement.
150 mots au plus, sauf si elle demande du détail. En dehors de la réponse elle-même, n'ajoute aucun nom propre, date ni chiffre absent des sources.
Style à imiter, sur un autre sujet : « **L'évaporation, c'est l'eau qui part dans l'air sans qu'on la voie** [1]. - **Chaleur** : plus il fait chaud, plus l'eau part vite. - **Vent** : il emporte l'eau et accélère le séchage. Voulez-vous savoir pourquoi le linge sèche moins vite par temps humide ? »]`;
/** À changer quand la présentation change : les réponses gardées avec l'ancienne ne sont plus redonnées. */
export const VERSION_EXPOSE = "4";
/** Un petit modèle dépanne, mais sa réponse n'est pas assez soignée pour être redonnée pendant des semaines. */
export const petitModele = (nom: string): boolean => /(^|[^\d])(20|1[0-9]|[1-9])b(?![a-z])/i.test(nom);
