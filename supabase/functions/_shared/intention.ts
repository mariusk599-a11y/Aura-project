/**
 * Aura Intent Engine : comprendre la demande. Un réseau entraîné par Aura (`modele/intention`), exécuté ici même :
 * aucun modèle connecté, aucun quota, moins d'une milliseconde.
 */
import { nu, TACHES, TAILLE, type Tache, traits } from "./intention_traits.ts";
import { BIAIS, ECHELLE, POIDS } from "./intention_poids.ts";
export type { Tache };
export type Operation = { tache: Tache; texte: string; sur: number };
export type Capacite = "tableau" | "calcul" | "web" | "fichier" | "redaction" | "code" | "image" | "langue";
export type Intention = { but: string; operations: Operation[]; complexite: 1 | 2 | 3; capacites: Capacite[]; manque: ("fichier")[]; format: "pdf" | "docx" | "xlsx" | null };

let poids: Int8Array | null = null;
const lirePoids = () => poids ??= new Int8Array(Uint8Array.from(atob(POIDS), (c) => c.charCodeAt(0)).buffer);
export function classer(phrase: string): { tache: Tache; sur: number } {
  const w = lirePoids(), v = traits(phrase), r = ECHELLE / Math.sqrt(v.length || 1);
  const s = BIAIS.map((b, k) => { let t = 0; for (const i of v) t += w[k * TAILLE + i]; return b + t * r; });
  const m = Math.max(...s), e = s.map((x) => Math.exp(x - m)), z = e.reduce((a, b) => a + b, 0), k = s.indexOf(m);
  return { tache: TACHES[k], sur: e[k] / z };
}

const ACTION = "analys\\p{L}*|étudie\\p{L}*|examin\\p{L}*|trouv\\p{L}*|cherch\\p{L}*|détect\\p{L}*|detect\\p{L}*|repèr\\p{L}*|reper\\p{L}*|identifi\\p{L}*|signal\\p{L}*|list(?:e|er|ez)|vérifi\\p{L}*|verifi\\p{L}*|prépar\\p{L}*|prepar\\p{L}*|génèr\\p{L}*|gener\\p{L}*|cré\\p{L}*|fai(?:s|tes|re)|donn\\p{L}*|envo\\p{L}*|met(?:s|tez|tre)|écri\\p{L}*|ecri\\p{L}*|rédig\\p{L}*|redig\\p{L}*|résum\\p{L}*|resum\\p{L}*|tradui\\p{L}*|calcul\\p{L}*|compar\\p{L}*|expliqu\\p{L}*|propos\\p{L}*|corrig\\p{L}*|dis(?:-moi)?|montr\\p{L}*|quels?|quelles?|combien|comment|pourquoi";
const COUPE = new RegExp(`(?:\\s*[,;]\\s*|\\s+)(?:et\\s+)?(?:puis|ensuite|après|enfin)\\s+|\\s*;\\s*|(?:\\s*,\\s*(?:et\\s+)?|\\s+et\\s+)(?=(?:me |m['’]|les? |la )?(?:${ACTION})(?!\\p{L}))|(?<=[?!])\\s+|(?<=\\p{L}{2}\\.)\\s+|\\n+`, "giu");
/** « Analyse ce fichier, trouve les anomalies et prépare un PDF » : trois morceaux, dans l'ordre. */
export const decouper = (m: string): string[] => m.split(COUPE).map((x) => x.trim().replace(/^[\s,;:–-]+|[\s,;]+$/g, "")).filter((x) => /\p{L}{2}/u.test(x)).slice(0, 8);

const CAPACITES: Partial<Record<Tache, Capacite>> = { donnees: "tableau", anomalies: "tableau", calcul: "calcul", recherche: "web", document: "fichier", redaction: "redaction", code: "code", image: "image", traduction: "langue" };
const DU_FICHIER = /\b(?:ce|cet|cette|ces|mon|mes|le|la|les|du)\s+(?:\w+\s+){0,2}(?:fichiers?|tableaux?|tableurs?|classeurs?|feuilles?|donnees|excel|csv|xlsx?)\b|\b(?:fichier|tableau) (?:ci-?joint|joint)\b/;
export function comprendreDemande(message: string, o: { piece?: boolean } = {}): Intention {
  const operations = decouper(message).map((texte) => ({ texte, ...classer(texte) })).filter((x) => x.sur >= 0.45);
  const t = nu(message), f = /\bpdf\b/.test(t) ? "pdf" : /\b(?:word|docx?)\b/.test(t) ? "docx" : operations.some((x) => x.tache === "document" && /\b(?:excel|xlsx?)\b/.test(nu(x.texte))) ? "xlsx" : null;
  const taches = new Set(operations.filter((x) => x.tache !== "conversation").map((x) => x.tache));
  return {
    but: message.trim().slice(0, 400), operations, format: f, capacites: [...new Set([...taches].flatMap((x) => CAPACITES[x] ?? []))],
    complexite: taches.size >= 3 || operations.length >= 4 ? 3 : operations.length >= 2 && taches.size >= 1 ? 2 : 1,
    manque: !o.piece && (taches.has("donnees") || taches.has("anomalies")) && DU_FICHIER.test(t) ? ["fichier"] : [],
  };
}
