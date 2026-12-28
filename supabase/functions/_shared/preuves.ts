/**
 * Suivi des preuves : ce qu'Aura a trouvé, ce qui a été écarté et pourquoi, ce que le modèle a reçu, ce que la réponse cite.
 * Il sert à dire OÙ une réponse a échoué. Aucun mot de la conversation n'est gardé ici : seulement l'adresse et le titre des pages.
 */
import type { Rang } from "./classement.ts";

export type Etat = "ecartee" | "retenue" | "utilisee";
export type Preuve = { url: string | null; titre: string; origine: "web" | "bibliotheque"; rang: Rang | null; raison: string; etat: Etat; motif: string | null; lue: boolean };
const ORDRE: Record<Etat, number> = { ecartee: 0, retenue: 1, utilisee: 2 };

export function suivrePreuves() {
  const l = new Map<string, Preuve>(), cle = (url: string | null, titre: string) => url || `titre:${titre}`;
  return {
    /** Une page déjà notée ne recule jamais : retenue, elle ne redevient pas écartée. */
    noter(x: { url: string | null; titre: string; origine?: Preuve["origine"]; rang?: Rang | null; raison?: string; etat: Etat; motif?: string; lue?: boolean }) {
      const k = cle(x.url, x.titre), a = l.get(k); if (a && ORDRE[a.etat] > ORDRE[x.etat]) return;
      l.set(k, { url: x.url?.slice(0, 500) ?? null, titre: x.titre.slice(0, 200), origine: x.origine ?? a?.origine ?? "web", rang: x.rang ?? a?.rang ?? null, raison: (x.raison ?? a?.raison ?? "").slice(0, 120), etat: x.etat, motif: x.etat === "ecartee" ? (x.motif ?? "").slice(0, 120) : null, lue: x.lue ?? a?.lue ?? false });
    },
    /** Les sources citées par le texte. À appeler avant de masquer des sources à l'écran : masquée ne veut pas dire inutilisée. */
    citer(sources: { url: string | null; title: string }[]) { for (const s of sources) { const x = l.get(cle(s.url, s.title)); if (x?.etat === "retenue") x.etat = "utilisee"; } },
    liste(): Preuve[] {
      return [...l.values()].sort((a, b) => ORDRE[b.etat] - ORDRE[a.etat]).slice(0, 30);
    },
  };
}

export type Panne = "rien_trouve" | "mauvaises_sources" | "non_utilisees" | "a_comparer";
const SOLIDE = (x: Preuve) => x.origine === "bibliotheque" || x.rang === "A" || x.rang === "B" || x.rang === "C";
/** À quelle étape chercher la cause. C'est une piste, pas un verdict : dire si la réponse est juste demande de la comparer aux pages. */
export function ouChercher(l: Preuve[]): { panne: Panne; dit: string } {
  const garde = l.filter((x) => x.etat !== "ecartee"), utile = l.filter((x) => x.etat === "utilisee");
  if (!garde.length) return { panne: "rien_trouve", dit: l.length ? "Aura a trouvé des pages, mais toutes ont été écartées : la recherche est à revoir." : "Aucune page n'a été consultée : Aura a répondu de mémoire." };
  if (!garde.some(SOLIDE)) return { panne: "mauvaises_sources", dit: "Aura n'avait que des sites peu sûrs ou non évalués : il faut de meilleures sources." };
  if (!utile.some(SOLIDE)) return { panne: "non_utilisees", dit: "Aura avait de bonnes sources, mais la réponse ne les cite pas : c'est leur utilisation qui est à revoir." };
  return { panne: "a_comparer", dit: "La réponse cite de bonnes sources : il faut comparer ce qu'elle dit avec ces pages." };
}
