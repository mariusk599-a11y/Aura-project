// Trace d'une demande : ce qu'Aura Core a fait, jamais ce qui a été dit. Explications : docs/TRACES.md
// Aucun texte de la personne ni d'Aura n'entre ici : seulement des noms d'étapes, des codes, des durées et des quantités.
import { jetons } from "./mesures.ts";

export type AppelModele = { service: string; modele: string; ok: boolean; ms: number; entree: number; sortie: number };
export type TraceDemande = {
  canal: "ecrit" | "oral"; chemin: string; intentions: string[]; plan: { calculs: number; recherches: number; points: number } | null; effort: string | null; metier: string | null; competence: string | null;
  modele: string | null; appels: AppelModele[]; outils: string[]; verifications: Record<string, string>; erreurs: string[]; issue: "repondu" | "repondu_sans_modele" | "corrige" | "reserve"; durees: Record<string, number>; ressources: { appels: number; jetons: number; sources: number; ms: number };
};
const court = (x: unknown, n = 80) => String(x ?? "").replace(/[^\p{L}\p{N}@/._:·() +-]/gu, "").slice(0, n);
/** Une erreur est réduite à un code : son message d'origine peut contenir des mots de la conversation. */
export function codeErreur(e: unknown): string {
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? ""), http = /\bHTTP (\d{3})\b/.exec(m)?.[1];
  return http ? `http_${http}` : /quota|429/i.test(m) ? "quota" : /abort|interrompu/i.test(m) ? "interrompu" : /timeout|timed? ?out|délai|en pause/i.test(m) ? "delai" : "panne";
}

export function ouvrirTrace(canal: TraceDemande["canal"]) {
  const appels: AppelModele[] = [], erreurs: string[] = [], infos: { intentions: string[]; plan: TraceDemande["plan"]; effort: string | null; metier: string | null; constats: { controle: string; etat: string }[]; agir: { faits: string[]; reprises: { outil: string; issue: string }[] } | null } = { intentions: [], plan: null, effort: null, metier: null, constats: [], agir: null };
  return {
    infos, appels, erreurs,
    /** Compte chaque appel à un modèle, réussi ou non, sans rien garder de son contenu. */
    suivre<A extends unknown[], R extends { text: string; model: string; provider: string }>(appeler: (m: { content?: unknown }[], ...a: A) => Promise<R>) {
      return async (m: { content?: unknown }[], ...a: A): Promise<R> => {
        const t = Date.now(), entree = m.reduce((n, x) => n + jetons(typeof x.content === "string" ? x.content : ""), 0);
        try { const r = await appeler(m, ...a); appels.push({ service: court(r.provider, 40), modele: court(r.model), ok: true, ms: Date.now() - t, entree, sortie: jetons(r.text) }); return r; }
        catch (e) { appels.push({ service: "", modele: "", ok: false, ms: Date.now() - t, entree, sortie: 0 }); erreurs.push(`modele:${codeErreur(e)}`); throw e; }
      };
    },
    clore(o: { chemin: string; competence: string | null; modele: string; sources: number; durees: Record<string, number>; ms: number }): TraceDemande {
      const verifications: Record<string, string> = {}; const rang = ["ok", "corrige", "reserve"];
      for (const c of infos.constats) if (rang.indexOf(c.etat) > rang.indexOf(verifications[c.controle] ?? "")) verifications[c.controle] = c.etat;
      const reprises = infos.agir?.reprises ?? [], etats = Object.values(verifications), sans = o.modele.startsWith("aucun");
      return {
        canal, chemin: court(o.chemin, 60), intentions: infos.intentions.map((x) => court(x, 40)).slice(0, 8), plan: infos.plan, effort: infos.effort, metier: infos.metier, competence: o.competence ? court(o.competence) : null,
        modele: sans ? null : court(o.modele, 100), appels: appels.slice(0, 20), outils: (infos.agir?.faits ?? []).map((x) => court(x, 40)).slice(0, 20), verifications,
        erreurs: [...erreurs, ...reprises.filter((r) => r.issue === "arretee").map((r) => `outil:${court(r.outil, 40)}`)].slice(0, 20),
        issue: sans ? "repondu_sans_modele" : etats.includes("reserve") ? "reserve" : etats.includes("corrige") ? "corrige" : "repondu",
        durees: Object.fromEntries(Object.entries(o.durees).slice(0, 20).map(([k, v]) => [court(k, 30), Math.round(v)])), ressources: { appels: appels.length, jetons: appels.reduce((n, a) => n + a.entree + a.sortie, 0), sources: o.sources, ms: Math.round(o.ms) },
      };
    },
  };
}
