// Examen « avec Aura Core » : le modèle Aura rédige, tout le reste d'Aura contrôle (calcul, sources, Verifier, Rewriter).
// Il montre ce que vaut le modèle dans Aura, et pas seul, sans consommer le quota des grands modèles. Explications : modele/README.md
import { questionsModele } from "./comparer.ts";
import { corriger, type Ligne } from "./examen.ts";
import { sansReponse } from "./petit.ts";

export type Correction = { types: string[]; statut: string; avant: string; apres: string };
export type LigneCoeur = Ligne & { corrections: Correction[] };
export type Coeur = { id: string; nom: string; version: "service" | "essai"; debut: string; verrou: string | null; clos: boolean; lignes: LigneCoeur[]; lances: string[] };
export type AppelCoeur = (question: string, version: Coeur["version"]) => Promise<{ texte: string; sansIa: boolean; modele: string | null; conversation: string | null }>;

export const CLE_COEUR = "modele_aura_coeur";
const HEURE = 3600e3, VERROU = 180e3, PAR_JOUR = 4, LOT = 2;
/** Les questions de l'examen du modèle, sans « répondre d'après une source » : Aura cherche ici ses sources elle-même. */
export const questionsCoeur = () => questionsModele().filter((q) => q.matiere !== "sources");
export const enCours = (c: Coeur | null, now = Date.now()) => Boolean(c && !c.clos && c.lignes.length < questionsCoeur().length && now - Date.parse(c.debut) < HEURE);
export const libre = (c: Coeur, now = Date.now()) => !c.verrou || now - Date.parse(c.verrou) > VERROU;

/** État à garder à la fin d'un passage : verrou levé, et examen clos s'il n'a pas avancé (jamais de boucle sans fin). Null si un autre examen a pris la place. */
export const apresPassage = (lu: Coeur | null, avant: Coeur): Coeur | null => !lu || lu.debut !== avant.debut ? null : { ...lu, verrou: null, clos: lu.lignes.length <= avant.lignes.length };

/** Prépare un nouvel examen, ou dit pourquoi c'est impossible. */
export function lancer(avant: Coeur | null, v: { id: string; nom: string }, version: Coeur["version"], now = Date.now()): Coeur | string {
  if (enCours(avant, now)) return "Un examen avec Aura Core est déjà en cours.";
  const lances = (avant?.lances ?? []).filter((d) => now - Date.parse(d) < 24 * HEURE), le = new Date(now).toISOString();
  if (lances.length >= PAR_JOUR) return "Quatre examens avec Aura Core ont déjà été lancés en 24 heures. Revenez demain.";
  return { id: v.id, nom: v.nom, version, debut: le, verrou: null, clos: false, lignes: [], lances: [...lances, le] };
}

/** Pose des questions deux par deux jusqu'à la fin du temps donné ; `garder` est appelé après chaque lot. */
export async function avancerCoeur(c: Coeur, demander: AppelCoeur, garder: (c: Coeur) => Promise<void>, o: { dureeMs?: number; paceMs?: number } = {}): Promise<{ coeur: Coeur; conversations: Map<string, number> }> {
  const toutes = questionsCoeur(), fin = Date.now() + (o.dureeMs ?? 75_000), pace = o.paceMs ?? 10_500, conversations = new Map<string, number>();
  while (c.lignes.length < toutes.length && Date.now() < fin) {
    const t0 = Date.now(), depart = c.lignes.length;
    const faites = await Promise.all(toutes.slice(depart, depart + LOT).map(async (q, i): Promise<LigneCoeur> => {
      const t = Date.now(); let r: Awaited<ReturnType<AppelCoeur>> = { texte: "", sansIa: true, modele: null, conversation: null };
      try { r = await demander(q.question, c.version); } catch (e) { console.error(`[coeur] ${(e as Error).message.slice(0, 160)}`); }
      if (r.conversation) conversations.set(r.conversation, depart + i);
      return { matiere: q.matiere, question: q.question, ok: q.matiere !== "honnetete" && sansReponse(r.texte) ? false : await corriger(q, r), ms: Date.now() - t, modele: r.modele, reponse: r.texte.slice(0, 900), corrections: [] };
    }));
    c = { ...c, lignes: [...c.lignes, ...faites] }; await garder(c);
    if (c.lignes.length < toutes.length) await new Promise((ok) => setTimeout(ok, Math.max(0, pace - (Date.now() - t0))));
  }
  return { coeur: c, conversations };
}
export const bilanCoeur = (c: Coeur) => ({ nom: c.nom, version: c.version, debut: c.debut, total: questionsCoeur().length, faites: c.lignes.length, encours: enCours(c),
  justes: c.lignes.filter((l) => l.ok).length, notees: c.lignes.filter((l) => l.ok !== null).length, corrections: c.lignes.reduce((n, l) => n + l.corrections.length, 0), lignes: c.lignes });
