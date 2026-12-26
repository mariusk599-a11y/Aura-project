// Banc d'essai d'Aura Core : le même modèle répond aux mêmes questions, seul (A), avec Aura Core (B), avec Aura Core et ses compétences (C).
// Rien ne change pour les visiteurs. Les questions restent dans la base, jamais dans ce dépôt. Explications : docs/BANC_ESSAI.md
import { fold } from "../../../eval/matieres.mjs";
import { corriger } from "./examen.ts";
import type { Outil } from "./executeur.ts";
import type { Store } from "./store.ts";

export type Config = "A" | "B" | "C";
export type Modele = { fournisseur: string; modele: string };
/** Règle écrite en données : textes à trouver (expressions régulières, sans accents ni majuscules), textes interdits, forme imposée. */
export type Regle = { tous?: string[]; aucun?: string[]; motsMax?: number; motsMin?: number; json?: string[] };
export type QuestionBanc = { id: string; matiere: string; question: string; regle: Regle; /** À relire par une personne, sans savoir qui a répondu. */ relire?: boolean };
export type LigneBanc = { q: string; c: Config; ok: boolean | null; ms: number; modele: string | null; reponse: string; le: string };
export type Banc = { passage: number; modele: Modele; parJour: number; debut: string; verrou: string | null; arret: string | null; /** Dernière question restée sans note : au second échec, elle est classée « non notée ». */ echec?: string | null; lignes: LigneBanc[] };
export type Reponse = { texte: string; sansIa: boolean; modele: string | null };

export const CLE_QUESTIONS = "banc_questions", cleBanc = (passage: number) => `banc_aura_${passage}`;
export const PASSAGES = 3, PAR_JOUR = 30, PAR_JOUR_MAX = 60;
const JOUR = 86_400e3, VERROU = 180e3;

// ——— Côté réponse (aura-fiches) ———
/** Lu seulement quand la clé du serveur est bonne. Un visiteur ne peut donc jamais choisir une configuration. */
export function lireBanc(h: Headers, serveur: boolean): { config: "B" | "C"; modele: Modele } | null {
  const config = h.get("x-banc"), m = /^([a-z_]+):(\S{2,120})$/.exec(h.get("x-banc-modele") ?? "");
  return serveur && (config === "B" || config === "C") && m ? { config, modele: { fournisseur: m[1], modele: m[2] } } : null;
}
/** Le banc n'apprend rien et ne laisse rien ; le web est coupé en B et en C, pour garder les recherches des visiteurs. En B, ni compétence, ni bibliothèque. */
export const magasinBanc = (store: Store, config: "B" | "C"): Store => Object.assign(Object.create(store) as Store, {
  hostedQuota: async () => true, webQuota: async () => false, webMemoire: async () => null, retenirWeb: async () => {}, learn: async () => {}, unanswered: async () => {}, correction: async () => null,
  ...(config === "B" ? { competence: async () => null, matchLocal: async () => [], matchNews: async () => [], sourceSections: async () => [] } : {}),
});
const DEHORS = ["chercher_web", "lire_lien"], SAVOIR = ["chercher_bibliotheque", "meteo"];
export const outilsBanc = (outils: Record<string, Outil>, config: "B" | "C") => { const non = [...DEHORS, ...(config === "B" ? SAVOIR : [])]; return Object.fromEntries(Object.entries(outils).filter(([id]) => !non.includes(id))); };
/** En B, l'encyclopédie ne répond rien. */
export const reseauVide = (async () => new Response("{}", { headers: { "Content-Type": "application/json" } })) as unknown as typeof fetch;

// ——— Notation ———
export async function noter(q: QuestionBanc, r: Reponse) {
  return await corriger({ ...q, regle: (texte: string) => {
    const t = fold(texte), mots = texte.trim().split(/\s+/).length, x = q.regle;
    if (x.json) { try { const o = JSON.parse(texte.trim().replace(/^```(?:json)?\s*|\s*```$/g, "")); if (!x.json.every((k) => k in o)) return false; } catch { return false; } }
    return (x.tous ?? []).every((m) => new RegExp(m, "i").test(t)) && !(x.aucun ?? []).some((m) => new RegExp(m, "i").test(t)) && mots <= (x.motsMax ?? Infinity) && mots >= (x.motsMin ?? 0);
  } }, r);
}
/** Questions refusées avant de dépenser le moindre appel : identifiant en double, règle vide ou illisible. */
export function verifierQuestions(l: QuestionBanc[]): string | null {
  if (!Array.isArray(l) || !l.length) return "Aucune question enregistrée.";
  if (new Set(l.map((q) => q.id)).size !== l.length) return "Deux questions portent le même identifiant.";
  for (const q of l) {
    if (!q.id || !q.matiere || !q.question?.trim() || !q.regle || !Object.keys(q.regle).length) return `Question incomplète : ${q.id}`;
    try { for (const m of [...q.regle.tous ?? [], ...q.regle.aucun ?? []]) new RegExp(m, "i"); } catch { return `Règle illisible : ${q.id}`; }
  }
  return null;
}

// ——— Déroulement ———
/** Même mélange pour un même passage, différent d'un passage à l'autre : aucune configuration ne profite d'une heure calme. */
export function ordre(questions: QuestionBanc[], passage: number): { q: QuestionBanc; c: Config }[] {
  let n = 7919 * passage + 17; const hasard = () => (n = (n * 48271) % 2147483647) / 2147483647;
  const melanger = <T>(l: T[]) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return melanger([...questions]).flatMap((q) => melanger(["A", "B", "C"] as Config[]).map((c) => ({ q, c })));
}
export const restantes = (b: Banc, questions: QuestionBanc[]) => { const fait = new Set(b.lignes.map((l) => `${l.q} ${l.c}`)); return ordre(questions, b.passage).filter((x) => !fait.has(`${x.q.id} ${x.c}`)); };
export const libreBanc = (b: Banc, now = Date.now()) => !b.verrou || now - Date.parse(b.verrou) > VERROU;
export const resteJour = (b: Banc, now = Date.now()) => Math.max(0, b.parJour - b.lignes.filter((l) => now - Date.parse(l.le) < JOUR).length);

export const nouveauBanc = (passage: number, modele: Modele, parJour = PAR_JOUR, now = Date.now()): Banc =>
  ({ passage, modele, parJour: Math.min(PAR_JOUR_MAX, Math.max(1, Math.floor(parJour) || PAR_JOUR)), debut: new Date(now).toISOString(), verrou: null, arret: null, lignes: [] });

/** Pose une seule question, puis dit s'il faut continuer. Une réponse absente, ou d'un autre modèle, n'est jamais comptée fausse : elle est redemandée à la reprise. */
export async function avancerBanc(b: Banc, questions: QuestionBanc[], demander: (q: string, c: Config, m: Modele) => Promise<Reponse>, now = Date.now()): Promise<Banc> {
  const suite = restantes(b, questions)[0];
  if (!suite) return { ...b, verrou: null, arret: "termine" };
  if (!resteJour(b, now)) return { ...b, verrou: null, arret: "limite du jour" };
  const t = Date.now(); let r: Reponse = { texte: "", sansIa: true, modele: null };
  try { r = await demander(suite.q.question, suite.c, b.modele); } catch (e) { console.error(`[banc] ${(e as Error).message.slice(0, 160)}`); }
  const ok = await noter(suite.q, r), autre = !r.sansIa && r.modele !== null && !r.modele.includes(b.modele.modele);
  const ici = `${suite.q.id} ${suite.c}`;
  if (autre) return { ...b, verrou: null, arret: "un autre modèle a répondu" };
  if (ok === null && b.echec !== ici) return { ...b, verrou: null, echec: ici, arret: "modèle indisponible" };
  const lignes = [...b.lignes, { q: suite.q.id, c: suite.c, ok, ms: Date.now() - t, modele: r.modele, reponse: r.texte.slice(0, 3000), le: new Date(now).toISOString() }];
  return { ...b, lignes, echec: null, verrou: null, arret: lignes.length >= questions.length * 3 ? "termine" : null };
}

/** Résultats d'un passage. Seules les questions notées dans les trois configurations comptent : la comparaison reste juste. */
export function bilanBanc(b: Banc, questions: QuestionBanc[]) {
  const de = (q: string, c: Config) => b.lignes.find((l) => l.q === q && l.c === c), communes = questions.filter((q) => (["A", "B", "C"] as Config[]).every((c) => (de(q.id, c)?.ok ?? null) !== null));
  const justes = (c: Config, l = communes) => l.filter((q) => de(q.id, c)!.ok).length;
  const ecart = (x: Config, y: Config) => ({ gagnees: communes.filter((q) => !de(q.id, x)!.ok && de(q.id, y)!.ok).map((q) => q.id), perdues: communes.filter((q) => de(q.id, x)!.ok && !de(q.id, y)!.ok).map((q) => q.id) });
  const mediane = (c: Config) => { const l = communes.map((q) => de(q.id, c)!.ms).sort((a, z) => a - z); return l[Math.floor(l.length / 2)] ?? null; };
  return { passage: b.passage, modele: b.modele.modele, faites: b.lignes.length, total: questions.length * 3, arret: b.arret, comparees: communes.length, nonNotees: b.lignes.filter((l) => l.ok === null).length, A: justes("A"), B: justes("B"), C: justes("C"), AversB: ecart("A", "B"), BversC: ecart("B", "C"),
    durees: { A: mediane("A"), B: mediane("B"), C: mediane("C") }, matieres: Object.fromEntries([...new Set(communes.map((q) => q.matiere))].map((m) => { const l = communes.filter((q) => q.matiere === m); return [m, { total: l.length, A: justes("A", l), B: justes("B", l), C: justes("C", l) }]; })) };
}
