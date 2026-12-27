// Compétences d'Aura : 16 000 méthodes de travail (400 domaines × 40 méthodes par famille), composées à la demande.
// Le savoir est intégré au programme (competences_donnees.ts) : il est prêt dès le démarrage. La base ne contient que les
// changements de l'administrateur (fiches modifiées, désactivées ou ajoutées).
// Le domaine ET la méthode doivent être reconnus : un bavardage ou une question de culture n'ouvre aucune fiche.
import { LOGICIEL } from "./code.ts";
import { SAVOIR } from "./competences_donnees.ts";
import { comprendre, plat } from "./comprendre.ts";

export { plat };

export type Domaine = [id: string, nom: string, mots: string[], regles: string, pieges: string, limite: string];
export type Methode = [id: string, titre: string, mots: string[], etapes: string];
export type Savoir = Record<string, { nom: string; controle: string; d: Domaine[]; m: Methode[] }>;
export type Fiche = { id: string; famille: string; domaine: string; titre: string; mots_domaine: string[]; mots_methode: string[]; fiche: string; actif: boolean };

const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function composer(famille: string, d: Domaine, m: Methode): Fiche {
  return {
    id: `${famille}-${d[0]}-${m[0]}`, famille, domaine: d[1], titre: `${maj(d[1])} : ${m[1]}`, mots_domaine: d[2], mots_methode: m[2], actif: true,
    fiche: [`Méthode — ${m[1]} (${d[1]}) :`, m[3], `Règles du domaine : ${d[3]}.`, `À éviter : ${d[4]}.`, d[5] ? `Limite : ${d[5]}` : "", `Contrôle avant de répondre : ${SAVOIR[famille].controle}.`].filter(Boolean).join("\n"),
  };
}
/** Niveau de travail ajouté à toute méthode : la rigueur d'un consultant ou d'un chercheur, dite simplement. Le texte validé des fiches n'est pas modifié. */
const EXPERT: Record<string, string> = {
  metiers: "constat chiffré avec les données de la personne, causes probables, priorités selon l'effet et l'effort, plan daté, indicateur de réussite",
  etudes: "définition exacte, hypothèses, raisonnement justifié étape par étape, points encore débattus, limites de la méthode",
  administration: "règle, exceptions, preuves à garder, risque en cas d'erreur, voie de recours, et ce qui dépend du pays",
  creation: "intention, public, parti pris assumé, contraintes du support, critères pour juger le résultat",
  quotidien: "cause probable, solution la plus simple d'abord, signe qui doit faire changer d'avis",
};
export const niveauExpert = (famille: string): string => `Niveau attendu : celui d'un consultant ou d'un chercheur confirmé, avec des mots simples. Avant d'écrire, sans le montrer : trouve le vrai problème, compare au moins deux options, cherche l'objection la plus forte. Pour une demande de fond, donne ta recommandation d'abord, puis pourquoi, dans quel cas elle ne tient plus et comment vérifier le résultat ; appuie-toi sur : ${EXPERT[famille] ?? EXPERT.metiers}. Sépare ce qui est établi de ce que tu supposes. Explique chaque terme technique en quelques mots. Ne cite aucune étude, norme, auteur ou chiffre absent des sources. Ne prétends jamais avoir un diplôme ou une expérience vécue. Une demande simple garde une réponse courte.`;
/** Repères d'expert tirés d'organismes reconnus, ajoutés avec l'accord de l'administrateur le 25 décembre 2026 (docs/LOT_AUDIOVISUEL.md). */
const REPERES: [domaines: string[], repere: string][] = [
  [["creation-affiche", "creation-identite", "creation-infographie", "creation-siteweb", "creation-application", "creation-presentation", "metiers-graphiste", "metiers-uxdesigner"], "contraste entre texte et fond d'au moins 4,5 pour 1, ou 3 pour 1 pour un grand texte (18 points, ou 14 en gras). Source : W3C, https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html"],
  [["creation-video", "creation-podcast", "creation-podcastfiction", "creation-voixoff", "creation-documentaire", "metiers-monteur"], "pour la radio et la télévision en Europe, niveau sonore moyen de −23 LUFS (mesure du volume ressenti) ; les plateformes en ligne ont leurs propres valeurs, à vérifier chez elles. Source : UER, https://tech.ebu.ch/publications/r128"],
  [["creation-presentation"], "un titre sur chaque diapositive, un en-tête aux tableaux, un texte de remplacement aux images, des sous-titres aux vidéos. Source : Microsoft, https://support.microsoft.com/en-us/accessibility/powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities"],
  [["creation-emballage", "creation-application", "metiers-uxdesigner", "metiers-chefproduit"], "quatre temps, découvrir, définir, développer, livrer : comprendre le problème avant de chercher des solutions. Source : Design Council, https://www.designcouncil.org.uk/resources/the-double-diamond/"],
  [["creation-modelisation", "metiers-ingenieur"], "suivre un cycle, besoins, conception, réalisation, avec un contrôle à chaque étape. Source : NASA, https://www.nasa.gov/reference/systems-engineering-handbook/"],
];
export const reperes = (id: string): string => { const d = id.split("-").slice(0, 2).join("-"), r = REPERES.filter(([l]) => l.includes(d)).map(([, t]) => `- ${t}`); return r.length ? `\nRepères vérifiés du domaine : applique-les quand ils servent la demande ; si tu en cites un, donne sa source.\n${r.join("\n")}` : ""; };
export function* toutes(): Generator<Fiche> {
  for (const [f, s] of Object.entries(SAVOIR)) for (const d of s.d) for (const m of s.m) yield composer(f, d, m);
}
/** Premiers titres qui conviennent : les compétences ajoutées ou modifiées d'abord, puis les autres. S'arrête dès que le compte est bon. */
export function premiersTitres(ajoutees: Fiche[], convient: (titre: string) => boolean, max = 5): string[] {
  const vues = new Set(ajoutees.map((f) => f.id)), trouves = ajoutees.filter((f) => f.actif && convient(f.titre)).slice(0, max).map((f) => f.titre);
  if (trouves.length < max) for (const f of toutes()) if (!vues.has(f.id) && convient(f.titre)) { trouves.push(f.titre); if (trouves.length === max) break; }
  return trouves;
}
export function trouver(id: string): Fiche | null {
  const [f, di, mi] = id.split("-"), s = Object.hasOwn(SAVOIR, f) ? SAVOIR[f] : undefined;
  const d = s?.d.find((x) => x[0] === di), m = s?.m.find((x) => x[0] === mi);
  return d && m && id === `${f}-${di}-${mi}` ? composer(f, d, m) : null;
}
export const nombre = () => Object.values(SAVOIR).reduce((n, s) => n + s.d.length * s.m.length, 0);

/** Singulier approché, appliqué des deux côtés : « les tables » et « la table » se reconnaissent. */
const singulier = (t: string) => t.replace(/([a-z0-9]{3,})[sx](?= |$)/g, "$1");
const memo = new WeakMap<string[], string[]>();
const formes = (mots: string[]) => { let f = memo.get(mots); if (!f) memo.set(mots, f = mots.map(singulier)); return f; };

/** Longueur du meilleur mot trouvé (plus il est long, plus il est précis) et petit bonus par mot supplémentaire ; 0 si aucun. */
export function force(texte: string, mots: string[]): number {
  let max = 0, n = 0;
  for (const m of formes(mots)) {
    // Un mot court (« bd », « chat ») doit être entier : « chat » ne reconnaît pas « château ».
    // De même pour la fin d'une expression : « mon ex » ne reconnaît pas « mon examen ».
    const trouve = m.length <= 4 || / [a-z0-9]{1,2}$/.test(m) ? texte.includes(` ${m} `) : texte.includes(` ${m}`);
    if (trouve) { n++; max = Math.max(max, m.length); }
  }
  return n ? max + 2 * (n - 1) : 0;
}

/** Demande d'aide claire mais sans méthode nommée (« comment avoir un prêt ? ») : on prend la méthode générale de la famille. */
const DEMANDE = / (comment|aide|aidez|aider|fais|faites|donne|donnez|redige|redigez|ecris|ecrire|trouve|propose|prepare|cree|corrige|apprendre|programme|je veux|je voudrais|j aimerais|je cherche|je dois|peux tu|pouvez vous|explique|raconte|conseil|conseille|que faire|how to|help) /;
/** Ordre de fabriquer, en tête de message (« Construis… », « Construit… », « Développe… ») : « le pont construit en 1990 » n'en est pas un. */
const FABRIQUE = /^ (bonjour |salut |aura |stp |s il te plait |s il vous plait )*(tu peux |peux tu |pouvez vous |il faut )?(me |nous )?(construi(s|t|re|sez)|developpe[rsz]?|concevoir|concois|concoit|concevez|realise[rsz]?|fabrique[rsz]?|genere[rsz]?|code[rz]?( moi)?|build|create|make|develop) /;
/** Problème raconté sans question (« mon patron ne me paie pas ») : c'est aussi une demande d'aide. */
const PROBLEME = / (mon|ma|mes|notre|nos|on|il|elle) .*(ne|n) .*(pas|plus|jamais|rien) | (mon|ma|mes|notre|nos) .*(trop|sans arret|tout le temps) /;
const GENERALE: Record<string, string> = { metiers: "realiser", etudes: "expliquer", administration: "etapes", creation: "ecrire", quotidien: "debuter" };
/** Question de culture générale : une réponse courte suffit, aucune méthode n'est nécessaire. */
const CULTURE = /^ (qui (a|est|etait|sont|fut)|quand|en quelle annee|quel(le)? est (la|le) (capitale|population|superficie|date|prix|cours|taux)|le prix|le cours) /;

/** Mots trop généraux pour désigner seuls le sujet : ils comptent, mais un mot précis (« baptême », « assurance ») passe devant. */
const GENERAUX = new Set(["entretien d embauche", "mon enfant", "mes enfants", "mon fils", "ma fille", "parent", "famille", "ami", "mon ami", "mon mari", "ma femme", "couple", "acheter", "achat", "choisir un", "voyage", "sejour a", "sejour en", "aller a", "visiter", "population", "carte", "telephone", "plat", "gestion", "equipe rh", "projet", "declaration", "message pour ma", "message pour mon", "entrepr", "mon entreprise", "business", "independant", "decoration", "photo", "plante", "planter", "nettoyer", "eleves", "classe", "maquette", "tenue", "article", "film", "serie", "video"].map(singulier));
const precisDe = new WeakMap<string[], string[]>();
function forceDomaine(texte: string, mots: string[]): number {
  let precis = precisDe.get(mots);
  if (!precis) precisDe.set(mots, precis = mots.filter((m) => !GENERAUX.has(singulier(m))));
  return Math.max(force(texte, precis), Math.min(3, force(texte, mots)));
}

/** Changements de l'administrateur, par identifiant : une fiche modifiée prend la place de l'originale, une fiche désactivée disparaît. */
export type Reglages = Map<string, Fiche>;
export const reglages = (lignes: Fiche[]): Reglages => new Map(lignes.map((l) => [l.id, l]));

function forceMethode(famille: string, id: string, mots: string[], texte: string, demande: boolean): number {
  let n = force(texte, mots);
  // La méthode générale ne l'emporte que si aucune méthode précise (devis, recours, quiz…) n'est reconnue.
  if (id === GENERALE[famille]) n = n ? Math.min(n, 4) : demande ? 1 : 0;
  return n && id === "danger" ? n + 6 : n;   // un signe de danger passe avant la méthode ordinaire
}

/** Le message tel quel, puis tel qu'Aura le comprend s'il est mal écrit : la lecture la plus nette l'emporte. */
export function choisirCompetence(message: string, r?: Reglages): Fiche | null {
  const direct = chercher(message, r), compris = comprendre(message);
  if (compris === null) return direct.fiche;
  if (CULTURE.test(compris)) return null;
  const corrige = chercher(compris, r);
  return corrige.top > direct.top ? corrige.fiche : direct.fiche;
}

function chercher(message: string, r?: Reglages): { top: number; fiche: Fiche | null } {
  const brut = plat(message.slice(0, 1500));
  if (CULTURE.test(brut)) return { top: 0, fiche: null };
  const demande = DEMANDE.test(brut) || FABRIQUE.test(brut) || PROBLEME.test(brut), texte = singulier(brut);
  const logiciel = LOGICIEL.test(message.slice(0, 1500)) ? 20 : 0;   // « une appli pour mon restaurant » : le métier est développeur
  let top = 0, choix: (() => Fiche) | null = null;
  for (const [famille, s] of Object.entries(SAVOIR)) {
    const ds = s.d.map((d) => [d, forceDomaine(texte, d[2]) + (famille === "metiers" && d[0] === "developpeur" ? logiciel : 0)] as const).filter((x) => x[1]);
    if (!ds.length) continue;
    const ms = s.m.map((m) => [m, forceMethode(famille, m[0], m[2], texte, demande)] as const).filter((x) => x[1]);
    for (const [d, nd] of ds) for (const [m, nm] of ms) {
      if (nd * 2 + nm > top && !r?.has(`${famille}-${d[0]}-${m[0]}`)) { top = nd * 2 + nm; choix = () => composer(famille, d, m); }
    }
  }
  for (const f of r?.values() ?? []) {
    if (!f.actif) continue;
    const origine = trouver(f.id), nd = forceDomaine(texte, f.mots_domaine);
    // Fiche ajoutée à la main : le mot déclencheur suffit si aucun mot de tâche n'est demandé.
    const nm = origine ? forceMethode(f.famille, f.id.split("-")[2], f.mots_methode, texte, demande) : f.mots_methode.length ? force(texte, f.mots_methode) : 6;
    // À égalité, la fiche de l'administrateur est préférée.
    if (nd && nm && nd * 2 + nm + 0.5 > top) { top = nd * 2 + nm + 0.5; choix = () => f; }
  }
  return { top, fiche: (choix as (() => Fiche) | null)?.() ?? null };
}
