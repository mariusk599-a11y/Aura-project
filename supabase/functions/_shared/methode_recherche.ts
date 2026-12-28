/**
 * La méthode de recherche d'Aura, la même pour tous les sujets. Aucun modèle n'est appelé ici.
 * 1. choisir ses mots ; 2. vérifier que les pages parlent de la question, sinon chercher autrement une seule fois ;
 * 3. ouvrir et lire les meilleures ; 4. comparer ce qu'elles disent ; 5. répondre avec elles, ou dire ce qui manque.
 * Constaté le 28/12/2026 : Aura répondait avec les extraits du moteur, sans ouvrir une page, et gardait « Banque centrale » pour une centrale électrique.
 */
import { rechercheDuFil, surLeSujet, termes } from "./recherche.ts";
import type { Juge } from "./jugement.ts";

const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'");
/** Ce qui adresse la question à Aura et ne sert pas au moteur. */
const ADRESSE = /^\s*(?:(?:aura|bonjour|bonsoir|salut|stp|svp|dis(?![- ]moi)|alors|ok|bon|s['’]il (?:te|vous) pla[iî]t)(?!\p{L})[\s,!.]*)*(?:(?:est[- ]ce que )?(?:tu (?:sais|connais|peux me dire|pourrais me dire)|(?:peux|pourrais|sais)[- ]tu(?: me dire)?|pouvez[- ]vous me dire|vous savez|dis[- ]moi|dites[- ]moi|explique[- ]moi|je (?:veux|voudrais|souhaite|cherche [àa]) (?:savoir|conna[iî]tre)|j['’]aimerais (?:savoir|conna[iî]tre))(?!\p{L})\s*)?/iu;
/** La phrase ne se comprend pas sans la précédente : « et combien ça coûte ? », « non, celui de Jacqueville ». */
const SUITE = /^\s*(?:et|non|oui|mais|sinon|lequel|laquelle|lesquel(?:le)?s)(?!\p{L})|(?<!\p{L})(?:[çc]a|cela|celui|celle|ceux|celles|l[àa][- ]bas|son|sa|ses|leurs?|ils?|elles?|lui|y|en)(?!\p{L})/iu;

/** 1. Les mots de la recherche : la question seule si elle se suffit, le sujet du fil sinon. Un nouveau sujet n'est plus mélangé au précédent. */
export function choisirMots(message: string, questions: string[], base: string): string {
  const nue = message.replace(ADRESSE, "").replace(/\s+/g, " ").trim(), n = termes(message).length;
  if (n >= 4 || n >= 2 && !SUITE.test(message)) return nue.length >= 8 ? nue : base;
  return rechercheDuFil(message, questions) ?? base;
}

type Page = { title: string; content: string };
/** 2. Assez de pages parlent-elles de la question ? */
export const aCote = (demande: string, l: Page[]): boolean => termes(demande).length >= 2 && l.filter((h) => surLeSujet(demande, h)).length < 2;
/** Une autre façon de demander, vraiment différente de la première ; `null` s'il n'y en a pas. */
export function autrement(demande: string, message: string, questions: string[], pays: string | null): string | null {
  const cle = (t: string) => termes(t).map(plat).sort().join(" "), deja = cle(demande), t = termes(demande);
  const fil = SUITE.test(message) || t.length < 3 ? rechercheDuFil(message, questions) : null, situe = pays && !termes(pays).every((x) => t.some((y) => plat(y) === plat(x))) ? `${t.slice(0, 8).join(" ")} ${pays}` : null;
  // Une phrase longue noie le moteur : ses mots les plus longs portent presque toujours le sujet.
  const court = t.length > 4 ? t.filter((x) => [...t].sort((a, b) => b.length - a.length).slice(0, 4).includes(x)).join(" ") : null;
  return [fil, court, situe].find((x): x is string => Boolean(x) && cle(x!) !== deja) ?? null;
}
/** Une page sans aucun mot du sujet s'en va quand deux autres au moins en parlent. Jamais tout : une page étrangère peut le dire autrement. */
export function garderSujet<T extends Page>(demande: string, l: T[]): { gardees: T[]; aCote: T[] } {
  const bons = l.filter((h) => surLeSujet(demande, h)); if (bons.length < 2) return { gardees: l, aCote: [] };
  const mots = termes(demande).map(plat), rien = (h: T) => { const p = plat(`${h.title} ${h.content}`); return !mots.some((m) => p.includes(m.replace(/s$/, ""))); };
  return { gardees: l.filter((h) => !rien(h)), aCote: l.filter(rien) };
}

/** 3. Place donnée à chaque page : trois passages courts tiennent dans la limite par minute des services gratuits. */
export const LECTURE = { pages: 3, passage: 900, extrait: 250, nonLue: 380 };

const VALEUR = /(?<![\d.,])\d+(?:[ \u00a0\u202f.]\d{3})*(?:,\d+)?[ \u00a0\u202f]?(?:%|MW|GW|kW|km²|km|m²|m[èe]tres?|m|kg|ha|tonnes?|milliards?|millions?|ans?|jours?|mois|heures?|habitants?|FCFA|F ?CFA|euros?|€|\$|dollars?)(?![\p{L}\d])|(?<!\d)(?:1[89]|20)\d\d(?!\d)/giu;
const uni = (x: string) => plat(x).replace(/[ \u00a0\u202f.](?=\d{3}(?!\d))/g, "").replace(/[ \u00a0\u202f]/g, "").replace(/(?<=[a-z]{2})s$/, "");
/** 4. Les valeurs lues dans plusieurs sources indépendantes, avec leurs numéros. */
export function concordances(l: (Pick<Juge, "niveau" | "copieDe"> & { n: number; texte: string })[]): { valeur: string; n: number[] }[] {
  const vus = new Map<string, { valeur: string; n: Set<number> }>();
  for (const s of l) if (!s.copieDe && s.niveau !== "faible") for (const [x] of s.texte.matchAll(VALEUR)) { const k = uni(x), v = vus.get(k) ?? { valeur: x.trim(), n: new Set<number>() }; v.n.add(s.n); vus.set(k, v); }
  return [...vus.values()].filter((v) => v.n.size >= 2).sort((a, b) => b.n.size - a.n.size).slice(0, 6).map((v) => ({ valeur: v.valeur, n: [...v.n] }));
}

/** 5. Ce que le modèle doit faire de ces lectures. */
export function consigneMethode(o: { lues: number; total: number; accord: { valeur: string; n: number[] }[]; horsSujet: boolean }): string {
  if (!o.total) return "";
  return `[Méthode de recherche. ${o.horsSujet ? "Attention : ces pages semblent parler d'autre chose. Vérifie d'abord qu'elles répondent à la question ; sinon, dis simplement que ta recherche n'a rien donné de sûr et demande une précision, sans deviner. " : ""}${o.lues ? `Tu as ouvert et lu ${o.lues} page${o.lues > 1 ? "s" : ""} : appuie-toi d'abord sur elles. ` : "Aucune page n'a pu être ouverte : tu n'as que des extraits, ne dis pas que tu as lu ces pages. "}${o.accord.length ? `Lu dans plusieurs sources indépendantes : ${o.accord.map((a) => `${a.valeur} ${a.n.map((n) => `[${n}]`).join("")}`).join(", ")} (vérifie que chacune parle bien de la même chose). ` : ""}Réponds à la question exacte, numéro de source après chaque fait. Si une partie de la réponse manque dans les sources, dis laquelle en une phrase.]`;
}

/** Ce qu'une réponse à cette question contient presque toujours. Constaté sur de vraies pages : « combien de temps vit une tortue » lisait le chapitre de la ponte. */
const ATTENDU: [RegExp, RegExp][] = [
  [/combien de temps|duree|depuis quand|quel age|longevite|esperance de vie/, /\d+ ?(?:ans?|annees?|mois|semaines?|jours?|heures?|years?|months?|days?|hours?)(?![a-z])|longevite|esperance de vie|duree|lifespan/],
  [/(?<![a-z])qui (?:a|est|sont|dirige|preside|possede)/, /(?:architecte|ingenieur|fonde|concu|construit|realise|dirige|preside|invente|ecrit|cree|dessine|designed|built|founded|led)[a-z]* (?:[a-z,'-]+ ){0,6}(?:par|by|de|of) |architecte|fondateur|inventeur|president|directeur/],
  [/(?<![a-z])(?:quand|date|en quelle annee)(?![a-z])/, /(?<!\d)(?:1\d|20)\d\d(?!\d)/],
  [/(?<![a-z])(?:combien|population|superficie|production|prix|cout|hauteur|longueur|puissance|capacite|nombre|taux|salaire)(?![a-z])/, /\d[\d ,.]*(?: ?(?:%|mw|km|m|tonnes?|tons?|millions?|milliards?|billion|habitants?|fcfa|francs?|euros?|dollars?|€|\$))/],
  [/tonnes?|production|recolte/, /\d[\d ,.]*(?:million |thousand |milliers de |millions de )?(?:metric )?(?:tonnes?|tons?)(?![a-z])/],
  [/(?<![a-z])ou (?:se |est|sont|trouve)/, /situe|localise|pres de|au (?:nord|sud)|a l'(?:est|ouest)|located/],
  [/symptome|signe/, /symptome|fievre|douleur|fatigue|symptoms?/],
];
/** « Les symptômes comprennent : » ne vaut rien sans la liste qui suit : ses lignes courtes la rejoignent. */
function avecSaListe(l: string[], ligne: string): string[] {
  const t = ligne.trim(), d = l.at(-1); if (!t) return l;
  if (d && t.length < 160 && !/^#/.test(t) && d.length + t.length < 410 && (/:$/.test(d) || /: [^\n]*;$/.test(d))) l[l.length - 1] = `${d} ${t.replace(/^[-*•]\s*/, "").replace(/[;.,]$/, "")};`; else l.push(t);
  return l;
}
const VIDES = new Set("temps combien quel quelle quels quelles comment pourquoi quand est sont une des les qui que dans pour avec sur par".split(" "));
/** Les extraits de la page qui répondent, pris là où ils sont (deux ou trois endroits), dans l'ordre de la page ; `null` si elle n'en parle pas. */
export function extraitsUtiles(page: string, question: string, max = LECTURE.passage): string | null {
  const q = plat(question), cles = [...new Set([...termes(question).map(plat)].filter((x) => !VIDES.has(x)).map((x) => x.length > 6 ? x.slice(0, 6) : x.replace(/s$/, "")))], attendu = ATTENDU.filter(([r]) => r.test(q)).map(([, a]) => a);
  const blocs = page.replace(/\[ ?(?:\d+|modifier[^\]]*) ?\]/g, "").split(/\n+/).reduce<string[]>(avecSaListe, []).flatMap((b) => b.length <= 420 ? [b] : b.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]?\s*/g)?.reduce<string[]>((l, s) => { if (l.length && l[l.length - 1].length + s.length <= 420) l[l.length - 1] += s; else l.push(s.slice(0, 420)); return l; }, []) ?? [b.slice(0, 420)]).map((b) => b.replace(/\s+/g, " ").trim()).filter((b) => b.length > 30 || /\d/.test(b) && b.length > 4);
  if (!cles.length || !blocs.length) return null;
  const p = blocs.map(plat), porte = (t: string, c: string) => new RegExp(`(?<![a-z0-9])${c.replace(/[^a-z0-9]/g, ".")}`).test(t);
  // Un mot présent partout (le nom de la page) ne distingue rien ; un mot rare désigne le bon endroit.
  const rare = new Map(cles.map((c) => { const n = p.filter((t) => porte(t, c)).length; return [c, n ? Math.log(1 + p.length / n) : 0]; }));
  // « Dessiné par » répond à « qui a construit » : un seul mot suffit si une ligne qui le porte, ou sa voisine, a la forme de la réponse.
  const connus = cles.filter((c) => rare.get(c)), repond = p.some((t, i) => attendu.some((a) => a.test(t)) && [p[i - 1] ?? "", t, p[i + 1] ?? ""].some((v) => connus.some((c) => porte(v, c))));
  if (connus.length < (repond ? 1 : Math.min(2, cles.length))) return null;
  const note = p.map((t, i) => cles.reduce((s, c) => s + (porte(t, c) ? rare.get(c)! : 0), 0) + attendu.filter((a) => a.test(t)).length * 4 + (i < 4 ? 0.8 : 0) - (/^(?:articles? |voir aussi|references|liens externes|isbn|consulte le|archive)/.test(t) ? 3 : 0));
  const pris: number[] = []; let n = 0;
  for (const i of note.map((_, i) => i).sort((a, b) => note[b] - note[a] || a - b)) { if (note[i] <= 0 || pris.length >= 4) break; if (n + blocs[i].length > max) continue; pris.push(i); n += blocs[i].length; }
  return pris.length ? pris.sort((a, b) => a - b).map((i, k) => `${k && pris[k - 1] !== i - 1 ? "[…] " : ""}${blocs[i]}`).join("\n") : null;
}
