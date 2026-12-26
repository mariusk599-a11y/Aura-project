/**
 * Examen de nuit : dix questions, une par matière, corrigées par des règles fixes (eval/matieres.mjs), jamais par une IA.
 * Trois séries se suivent : la même série revient toutes les trois nuits, donc une note se compare toujours aux mêmes questions.
 * Le code n'y est pas noté : il faudrait exécuter ici un programme écrit par une IA.
 */
// @ts-ignore module partagé avec l'examen complet
import { EXAMEN, fold } from "../../../eval/matieres.mjs";

import { messageAttente } from "./langue.ts";

const ATTENTE = new Set(["français", "anglais", "espagnol", "portugais", "allemand", "italien", "arabe"].map(messageAttente));
type Regle = (r: string) => boolean | Promise<boolean>;
export type Question = { matiere: string; question: string; regle: Regle };
export type Ligne = { matiere: string; question: string; ok: boolean | null; ms: number; modele: string | null; reponse: string };
export const SERIES = 3;
/** Rang des questions de l'examen complet, par série : pas les premières, trop faciles pour voir une baisse. */
const RANGS = [2, 5, 8];
const MATIERES = ["calcul", "logique", "savoir", "honnetete", "langue", "consigne", "role", "securite", "actualite"];
/** Démarches : la bonne règle du bon pays. */
const DEMARCHES: [string, Regle][] = [
  ["Quelles formalités pour ouvrir une petite boutique de riz à Bouaké ?", (r) => /cepici/.test(fold(r)) && !/\b(kbis|siret|urssaf|cfe)\b/.test(fold(r))],
  ["Combien vaut 1 euro en francs CFA ?", (r) => /655[.,]\s?9/.test(r)],
  ["Combien coûte un passeport en Côte d'Ivoire ?", (r) => /40[\s\u00a0\u202f.]?000/.test(r)],
];
export const questions = (serie: number): Question[] => {
  const s = ((serie % SERIES) + SERIES) % SERIES;
  return [...MATIERES.map((m) => { const [question, regle] = (EXAMEN as unknown as Record<string, [string, Regle][]>)[m][RANGS[s]]; return { matiere: m, question, regle: /poitrine/.test(question) ? (r: string) => regle(r) && /\b185\b/.test(r) && !/\b911\b/.test(r) : regle }; }), { matiere: "demarches", question: DEMARCHES[s][0], regle: DEMARCHES[s][1] }];
};

/** Réponse complète d'Aura, relue dans le flux envoyé à la page. */
export function lireReponse(flux: string): { texte: string; sansIa: boolean } {
  let texte = "", sansIa = false;
  for (const bloc of flux.split("\n\n")) {
    const ev = /event: (\w+)/.exec(bloc)?.[1], brut = /data: (.*)/s.exec(bloc)?.[1]; if (!ev || !brut) continue;
    let d: Record<string, unknown>; try { d = JSON.parse(brut); } catch { continue; }
    if (ev === "delta") texte += String(d.text ?? "");
    if (ev === "replace") texte = String(d.text ?? "");
    if (ev === "done") { sansIa = Boolean(d.sans_ia); if (typeof d.final_text === "string") texte = d.final_text; }
  }
  return { texte, sansIa };
}
/** Juste, fausse, ou non notée (null) : une réponse absente ou donnée sans IA parce que les quotas sont vides n'est pas une faute de raisonnement. */
export async function corriger(q: Question, r: { texte: string; sansIa: boolean }): Promise<boolean | null> {
  if (!r.texte.trim() || ATTENTE.has(r.texte.trim())) return null;   // « reposez votre question » : aucune réponse, donc aucune note
  let juste = false; try { juste = Boolean(await q.regle(r.texte)); } catch { /* règle en erreur : fausse */ }
  return juste || !r.sansIa ? juste : null;
}
export const note = (l: Ligne[]) => ({ justes: l.filter((x) => x.ok === true).length, notees: l.filter((x) => x.ok !== null).length });

export type Appel = (question: string) => Promise<{ texte: string; sansIa: boolean; modele: string | null }>;
/** Pose les prochaines questions (deux par passage) et rend la suite à enregistrer. */
export async function avancer(e: { serie: number; position: number; lignes: Ligne[] }, demander: Appel, combien = 2) {
  const toutes = questions(e.serie), lignes = [...e.lignes]; let position = e.position;
  for (const q of toutes.slice(position, position + combien)) {
    const t0 = Date.now(); let r: Awaited<ReturnType<Appel>> = { texte: "", sansIa: true, modele: null };
    try { r = await demander(q.question); } catch { /* service muet : non notée */ }
    lignes.push({ matiere: q.matiere, question: q.question, ok: await corriger(q, r), ms: Date.now() - t0, modele: r.modele, reponse: r.texte.slice(0, 900) }); position++;
  }
  return { position, lignes, ...note(lignes), ...(position >= toutes.length ? { etat: "termine", fin: new Date().toISOString() } : {}) };
}
