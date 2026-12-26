/**
 * Aura Recovery : que faire quand un outil échoue. Identifier, comprendre, décider, adapter, réessayer, ou s'arrêter proprement.
 * Décidé par ce code, jamais par un modèle. Un refus, un danger ou une limite n'est jamais contourné ; une action qui modifie
 * quelque chose n'est jamais relancée seule (elle pourrait avoir déjà eu lieu).
 */
import type { Agir, CodeErreur, Demande, Outil, Resultat } from "./executeur.ts";

export type Cause = "passagere" | "surcharge" | "lente" | "entree" | "indisponible" | "limite" | "interdit" | "defaut";
/** Ce que la personne peut lire : la raison, sans détail interne. */
export const RAISON: Record<Cause, string> = {
  passagere: "le service n'a pas répondu", surcharge: "le service est surchargé", lente: "le service a mis trop de temps", entree: "la demande n'a pas pu être lue",
  indisponible: "le service est indisponible", limite: "la limite du jour est atteinte", interdit: "ce n'est pas autorisé", defaut: "le résultat obtenu n'était pas utilisable",
};
export function diagnostiquer(e: { code: CodeErreur; statut?: number }): Cause {
  if (e.code === "limite") return "limite";
  if (e.code === "refuse" || e.code === "inconnu") return "interdit";
  if (e.code === "entree") return "entree";
  if (e.code === "delai") return "lente";
  if (e.code === "sortie") return "defaut";
  if (e.statut === 429) return "surcharge";
  // 408, 5xx ou pas de réponse du tout : la même demande peut réussir un instant plus tard. Une clé ou une offre refusée, non.
  return e.statut && e.statut !== 408 && e.statut < 500 ? "indisponible" : "passagere";
}
const PAUSE: Partial<Record<Cause, number>> = { passagere: 250, surcharge: 900 };
const REPRISE = new Set<Cause>(["passagere", "surcharge", "lente", "entree", "defaut"]);

export type Reprise = { outil: string; cause: Cause; essais: number; issue: "reparee" | "adaptee" | "remplacee" | "arretee"; ms: number };
export type Limites = { /** Essais par appel, le premier compris. */ essais: number; /** Reprises pour toute la mission. */ reprises: number; /** Temps ajouté au total, en millisecondes. */ temps: number };
export const LIMITES: Limites = { essais: 2, reprises: 4, temps: 8_000 }, LIMITES_ORAL: Limites = { essais: 2, reprises: 1, temps: 1_500 };
export type AgirRepris = Agir & { /** Ce qui a échoué puis comment cela s'est terminé, dans l'ordre. */ reprises: Reprise[] };

export function reprendre(agir: Agir, outils: Record<string, Outil>, o: { limites?: Limites; arrete?: () => boolean; pause?: (ms: number) => Promise<void> } = {}): AgirRepris {
  const l = o.limites ?? LIMITES, pause = o.pause ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms))), reprises: Reprise[] = [];
  let depense = 0, faites = 0;
  /** L'échec d'un appel, y compris quand l'outil a répondu « je n'ai pas pu ». */
  const echec = (id: string, r: Resultat): { code: CodeErreur; statut?: number } | null => {
    if (!r.ok) return r.erreur;
    const code = outils[id]?.echec?.(r.donnees); return code ? { code } : null;
  };
  const f = (async (id: string, entree: unknown, d: Demande = {}): Promise<Resultat> => {
    let r = await agir(id, entree, d), e = echec(id, r); if (!e) return r;
    const premiere = diagnostiquer(e), u = Object.hasOwn(outils, id) ? outils[id] : undefined, debut = Date.now(); let cause = premiere, essais = 1, issue: Reprise["issue"] = "arretee", envoi = entree;
    const reste = () => l.temps - depense - (Date.now() - debut);
    const permis = () => faites < l.reprises && reste() > 300 && !o.arrete?.();
    // Un modèle connecté n'a droit à aucune reprise : il redemande s'il le souhaite, dans la limite de l'outil.
    if (u && u.effet !== "modifie" && d.origine !== "modele") {
      while (e && essais < l.essais && REPRISE.has(cause) && u.max > 1 && permis()) {
        const autre = u.adapter?.(envoi, cause) ?? null;
        // Même demande, même refus : sans rien changer, il ne sert à rien de recommencer.
        if (!autre && (cause === "entree" || cause === "defaut")) break;
        await pause(PAUSE[cause] ?? 0); if (!permis()) break;
        faites++; essais++; envoi = autre ?? envoi;
        const neuf = await agir(id, envoi, { ...d, reprise: true, delai: Math.min(d.delai ?? u.delai, u.delai, Math.max(300, reste())) }), raison = echec(id, neuf);
        if (!raison) { r = neuf; e = null; issue = autre ? "adaptee" : "reparee"; } else { e = raison; cause = diagnostiquer(raison); if (r.ok === neuf.ok) r = neuf; }
      }
      const s = e && cause !== "interdit" && cause !== "limite" && permis() ? u.secours?.(entree) ?? null : null;
      if (s) {
        faites++; const x = await agir(s.outil, s.entree, { delai: Math.max(300, Math.min(4_000, reste())) }), sortie = x.ok ? s.lire(x.donnees) : null;
        if (sortie !== null) { r = { ok: true, outil: id, donnees: sortie, ms: Date.now() - debut }; issue = "remplacee"; }
      }
    }
    const ms = Date.now() - debut; depense += ms; reprises.push({ outil: id, cause: issue === "arretee" ? cause : premiere, essais, issue, ms });
    console.log("aura-reprise", JSON.stringify(reprises.at(-1)));   // ni la demande ni le résultat
    return r;
  }) as AgirRepris;
  f.faits = agir.faits; f.direct = agir.direct; f.reprises = reprises;
  return f;
}
