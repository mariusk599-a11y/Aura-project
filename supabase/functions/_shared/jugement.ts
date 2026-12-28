/**
 * Aura et ses sources : juger avant de croire. Aucun modèle n'est appelé ici.
 * 1. savoir ce qui a pu changer ; 2. remonter à l'origine ; 3. lire la page, pas seulement l'extrait du moteur ; 4. compter les sources vraiment
 * indépendantes ; 5. regarder la date et qui a intérêt à le dire ; 6. contrôler chaque chiffre cité dans SA source ; 7. dire ce qui n'est pas confirmé.
 * Cela complète le tri par pertinence (tri.ts), le contrôle de fidélité (relecture.ts) et la vérification des liens (verificateur.ts).
 */
import type { WebHit } from "./web.ts";
import { reconnu } from "./modeles.ts";
import { type Classe, classer, poids } from "./classement.ts";

const plat = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
/** Règle, montant ou date qui change selon les années : à confirmer par une source récente. */
const A_CONFIRMER = /\b(?:loi|legislation|reglementation|decret|smig|smic|salaire minimum|age (?:legal|limite|de la retraite)|date limite|delai (?:legal|pour)|conditions? (?:pour|d')|tarifs?|combien (?:coute|coutent|faut-il payer)|frais (?:de|d')|taux (?:de|d')|horaires?|droits? de douane|taxes?|bareme|amende|population|record|classement|encore (?:en vie|ouverte?|valable|obligatoire))\b/;
export const aConfirmer = (message: string): boolean => A_CONFIRMER.test(plat(message));

/** « Pourquoi l'âge dépend de l'année de naissance ? » : cela se comprend et s'explique, sans site à consulter. Une valeur du moment, une date ou une demande de sources se vérifie toujours. */
const COMPRENDRE = /\b(?:de quoi depend(?:ent)?|pourquoi .{0,80}\bdepend(?:ent|ait)?|(?:quelle est la|quel est le|explique[rz]?(?:[- ]moi)?(?: la| le)?) (?:logique|principe|raisonnement)|comment (?:fonctionne(?:nt)?|marche(?:nt)?)|a quoi ser(?:t|vent))\b/;
const VALEUR_DU_MOMENT = /\b(?:combien|quel(?:le)?s? (?:est|sont) (?:l'age|le (?:taux|tarif|prix|montant|delai|salaire)|la (?:date|loi))|a quel age|actuel\w*|aujourd'hui|en ce moment|cette annee|dernie\w+|nouve(?:au|lle)\w*|en vigueur|sources?|officiel\w*|verifie\w*|preuves?|liens?|(?:19|20)\d\d)\b/;
export const seComprend = (message: string): boolean => { const m = plat(message); return COMPRENDRE.test(m) && !VALEUR_DU_MOMENT.test(m); };
export const CONSIGNE_COMPRENDRE = "[Comprendre d'abord : la personne veut la logique. Explique-la avec tes propres connaissances et ton raisonnement (de quoi cela dépend, pourquoi, un exemple simple), sans renvoyer à un site officiel. Si un chiffre exact peut changer avec la loi ou l'année, ne le donne pas comme certain.]";

const domaine = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const mots = (t: string) => plat(t).match(/[a-z0-9]{3,}/g) ?? [];
const suites = (t: string) => { const m = mots(t), s = new Set<string>(); for (let i = 0; i + 5 <= m.length; i++) s.add(m.slice(i, i + 5).join(" ")); return s; };
/** Part du plus court texte présente mot pour mot dans l'autre. */
function recopie(a: Set<string>, b: Set<string>): number { const [p, g] = a.size <= b.size ? [a, b] : [b, a]; if (p.size < 8) return 0; let n = 0; for (const x of p) if (g.has(x)) n++; return n / p.size; }

export type Juge = WebHit & { niveau: "officiel" | "ordinaire" | "faible"; /** Classement de A à E (classement.ts). */ classe: Classe; /** Même texte qu'une autre source : elle ne la confirme pas. */ copieDe: string | null; /** Âge en années quand la date est connue. */ ans: number | null; /** Le site parle de lui-même. */ interesse: boolean };
/** Avis, fiabilité, meilleur produit : un site qui se juge lui-même n'est pas un avis. */
const AVIS = /\b(?:avis|fiables?|arnaque|serieux|serieuse|meilleure?s?|vaut (?:le|la) (?:coup|peine)|efficaces?|recommand\w+|faut-il acheter)\b/;

/** Classe sans rien jeter : officiel d'abord, puis l'ordre de pertinence reçu ; copies, sources intéressées et vieilles pages (si l'information change) reculent. */
export function juger(hits: WebHit[], o: { message: string; change: boolean; faible: (url: string) => boolean; now?: number }): Juge[] {
  const m = plat(o.message), now = o.now ?? Date.now(), s = hits.map((h) => suites(h.content));
  const l = hits.map((h, i): Juge & { rang: number } => {
    const d = domaine(h.url), nom = d.split(".").at(-2) ?? "", classe = classer(h.url, o.message), niveau = o.faible(h.url) || classe.rang === "E" || classe.rang === "D" && classe.connu ? "faible" as const : reconnu(h.url) && classe.competent ? "officiel" as const : "ordinaire" as const;
    const ans = h.date && !Number.isNaN(Date.parse(h.date)) ? Math.max(0, (now - Date.parse(h.date)) / 31_557_600_000) : null;
    const interesse = niveau !== "officiel" && nom.length >= 4 && AVIS.test(m) && new RegExp(`(?<![a-z0-9])${nom.replace(/[^a-z0-9]/g, ".?")}(?![a-z0-9])`).test(m);
    return { ...h, niveau, classe, ans, interesse, copieDe: null, rang: i };
  });
  // L'original d'un texte recopié : l'organisme officiel, sinon le plus ancien, sinon le premier trouvé. Un même site ne se confirme pas non plus lui-même.
  const pris = new Set<number>();
  for (let i = 0; i < l.length; i++) {
    if (pris.has(i)) continue;
    const groupe = l.map((_, j) => j).filter((j) => j === i || !pris.has(j) && j > i && (domaine(l[j].url) === domaine(l[i].url) || recopie(s[i], s[j]) >= 0.6)); groupe.forEach((j) => pris.add(j));
    if (groupe.length < 2) continue;
    const force = (j: number) => ({ officiel: 0, ordinaire: 1, faible: 2 })[l[j].niveau], origine = [...groupe].sort((a, b) => force(a) - force(b) || (l[b].ans ?? -1) - (l[a].ans ?? -1) || a - b)[0];
    for (const j of groupe) if (j !== origine) l[j].copieDe = l[origine].url;
  }
  const recul = (x: Juge & { rang: number }) => x.rang + (x.niveau === "faible" ? Math.max(100, poids(x.classe)) : x.interesse ? Math.max(0, poids(x.classe)) : poids(x.classe)) + (x.copieDe ? 2.5 : 0) + (x.interesse ? 2 : 0) + (o.change && x.ans !== null && x.ans > 2 ? 4 : 0);
  return l.sort((a, b) => recul(a) - recul(b)).map(({ rang: _, ...x }) => x);
}
/** Pages à ouvrir pour de vrai : deux sources indépendantes au plus, jamais un réseau social ni un document lourd. */
export const aOuvrir = (l: Juge[], max = 2): Juge[] => l.filter((x) => x.niveau !== "faible" && !x.copieDe && !/\.(?:pdf|docx?|xlsx?|pptx?|zip)(?:$|\?)/i.test(x.url)).slice(0, max);

const OUTILS = new Set("pour avec dans quel quelle quels quelles est sont les des une que qui comment combien pourquoi cette ces sur par plus the what how".split(" "));
/** Le passage de la page qui parle de la question ; `null` si la page n'en parle pas (page d'accueil, accès refusé). */
export function passage(page: string, question: string, max = 1500): string | null {
  const cles = [...new Set(mots(question).filter((w) => !OUTILS.has(w)).map((w) => w.slice(0, 6)))], texte = page.replace(/&#x([0-9a-f]{2,5});/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d{2,6});/g, (_, x) => String.fromCodePoint(Math.min(Number(x), 0x10ffff)));
  // « 62 ans et 9 mois » : dans un tableau, la réponse est souvent la ligne la plus courte.
  const blocs = texte.split(/\n+/).map((b) => b.trim()).filter((b) => b.length > 30 || /\d/.test(b) && b.length > 2);
  if (!cles.length || !blocs.length) return null;
  const note = blocs.map((b) => { const p = plat(b); return cles.filter((c) => p.includes(c)).length + (/\d/.test(b) ? 0.3 : 0); }), vus = new Set(cles.filter((c) => plat(page).includes(c)));
  if (vus.size < Math.min(2, cles.length)) return null;
  const i = note.indexOf(Math.max(...note)); let a = i, b = i, n = blocs[i].length;
  while (n < max && (a > 0 || b < blocs.length - 1)) { const g = a > 0 ? note[a - 1] : -1, d = b < blocs.length - 1 ? note[b + 1] : -1; if (d >= g) n += blocs[++b].length; else n += blocs[--a].length; }
  return blocs.slice(a, b + 1).join("\n").slice(0, max);
}
/** Ce que le modèle doit savoir de la source, à côté de son numéro. */
export function etiquette(x: Juge, numero: (url: string) => number | undefined, change: boolean): string {
  const de = x.copieDe ? numero(x.copieDe) : undefined;
  return [x.niveau === "faible" ? "SOURCE NON VÉRIFIÉE : réseau social ou forum" : x.niveau === "officiel" ? "organisme officiel" : x.classe.connu ? x.classe.raison : "", de ? `même origine que [${de}] : ne la confirme pas` : "", x.interesse ? "parle d'elle-même : avis intéressé" : "", change && x.ans !== null && x.ans > 2 ? `ancienne : ${Math.floor(x.ans)} ans` : ""].filter(Boolean).map((t) => ` (${t})`).join("");
}
/** Une règle (loi, âge, tarif, droit) ne se tranche pas avec des sites privés : sans organisme officiel, une recherche ciblée est faite, puis le manque est dit. */
export const sansOfficiel = (l: { url: string }[]): boolean => !l.some((x) => reconnu(x.url));
/** Un organisme officiel dont la page est datée de moins de deux ans : pour une règle, une page officielle ancienne décrit souvent la règle d'avant. */
export const officielRecent = (l: WebHit[], now = Date.now()): boolean => l.some((x) => reconnu(x.url) && x.date !== null && now - Date.parse(x.date) < 2 * 31_557_600_000);
/** Le tri par pertinence peut écarter l'organisme officiel : deux au plus reviennent, dans l'ordre où ils ont été trouvés. */
export function garderOfficiels(tri: WebHit[], tous: WebHit[], max = 2): WebHit[] {
  const deja = tri.filter((x) => reconnu(x.url)).length; if (deja >= max) return tri;
  return [...tri, ...tous.filter((x) => reconnu(x.url) && !tri.some((y) => y.url === x.url)).slice(0, max - deja)];
}
export const independantes = (l: Juge[]): number => l.filter((x) => x.niveau !== "faible" && !x.copieDe && !x.interesse).length;
export function consigneSources(l: Juge[], change: boolean, regle = false): string {
  if (!l.length) return "";
  const n = independantes(l), recentes = l.some((x) => x.niveau !== "faible" && x.ans !== null && x.ans <= 2), offi = l.some((x) => x.niveau === "officiel");
  return `[Juger les sources : préfère l'organisme officiel et la plus récente. Si deux sources donnent des valeurs différentes, dis-le en une phrase, avec les deux valeurs, et explique laquelle tu retiens. Plusieurs textes de même origine ne comptent que pour un.${n === 0 ? " Aucune source solide ici : parle au conditionnel." : change && n === 1 && !offi ? " Une seule source indépendante : n'écris pas que c'est confirmé." : ""}${change && !recentes && !offi ? " Aucune source récente : dis de quand date l'information et où la vérifier." : ""}${regle ? " Explique d'abord la logique de la règle avec ton propre raisonnement : de quoi elle dépend (année de naissance, situation, pays) ; ce qui relève du bon sens ou des connaissances communes n'a besoin d'aucune source. Les sources servent aux chiffres exacts qui changent : donne les différents cas, pas une seule valeur pour tous ; un projet, un vote ou un amendement n'est pas encore la loi : ne l'annonce pas comme acquis." : ""}]`;
}

// ─── Chaque chiffre cité doit se lire dans SA source ───
const NOMBRE = /\d+(?:[ \u00a0\u202f.]\d{3})*(?:,\d+|\.\d{1,2}(?!\d))?/g;
const net = (n: string) => n.replace(/[ \u00a0\u202f]/g, "").replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", ".");
const lus = (t: string) => new Set((t.match(NOMBRE) ?? []).map(net));
/** « Le tarif est de 40 000 F [2] » alors que ce montant n'est que dans [1] : le numéro est corrigé. Dans aucune source : signalé, pas modifié. */
export function citationsJustes(texte: string, sources: { n: number; texte: string }[]): { texte: string; corrigees: number; sansPreuve: string[] } {
  const par = new Map(sources.map((s) => [s.n, lus(s.texte)])); let corrigees = 0; const sansPreuve: string[] = [];
  const neuf = texte.split(/(```[\s\S]*?(?:```|$))/).map((bloc, i) => i % 2 ? bloc : bloc.replace(/([^\n.!?\[\]]*(?:[.,]\d[^\n.!?\[\]]*)*)((?:\s?\[\d{1,2}\])+)/g, (tout, phrase: string, cit: string) => {
    // Les petits nombres (« 2 étapes ») et les listes numérotées ne prouvent rien.
    const nums = [...new Set((phrase.replace(/^\s*\d+[.)]\s/, "").match(NOMBRE) ?? []).map(net))].filter((x) => Number(x) >= 10 || x.includes(".")), cites = [...cit.matchAll(/\d+/g)].map((m) => Number(m[0]));
    if (!nums.length || cites.some((c) => !par.has(c))) return tout;
    const manque = nums.filter((x) => !cites.some((c) => par.get(c)!.has(x))); if (!manque.length) return tout;
    const autre = [...par].filter(([, s]) => nums.every((x) => s.has(x))).map(([n]) => n);
    if (autre.length === 1) { corrigees++; return `${phrase}${/^\s/.test(cit) ? " " : ""}[${autre[0]}]`; }
    if (!autre.length) sansPreuve.push(...manque.filter((x) => ![...par.values()].some((s) => s.has(x)))); return tout;
  })).join("");
  return { texte: neuf, corrigees, sansPreuve: [...new Set(sansPreuve)] };
}
/** Une seule phrase, seulement si la réponse s'appuie sur des sources fragiles et ne l'a pas dit elle-même. */
export function reserveSources(texte: string, citees: Juge[], change: boolean, regle = false): string {
  if (!citees.length || /à (?:vérifier|confirmer)|vérifiez|confirmez|je n'ai pas pu|non confirmé|seule source|date de \d{4}|selon une seule/i.test(texte)) return "";
  if (citees.every((x) => x.niveau === "faible" || x.interesse)) return "\n\n**À vérifier :** je n'ai trouvé cette information que dans des sources peu sûres.";
  if (change && !citees.some((x) => x.niveau === "officiel") && citees.every((x) => x.ans !== null && x.ans > 2)) return `\n\n**À vérifier :** mes sources datent d'au moins ${Math.floor(Math.min(...citees.map((x) => x.ans!)))} ans, et cette information a pu changer.`;
  // Seuls des chiffres exacts appellent cette réserve ; la logique de la règle n'a pas à être confirmée.
  if (regle && sansOfficiel(citees) && /\d{2}/.test(texte.replace(/\[\d{1,2}\]/g, ""))) return "\n\n**À vérifier :** ces chiffres peuvent changer, et je ne les ai pas trouvés sur un site officiel.";
  return "";
}
