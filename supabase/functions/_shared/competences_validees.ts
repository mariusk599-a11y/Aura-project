// Une compétence ne sert que si ses deux parties (domaine et méthode) sont validées au registre. Le registre commande, le code propose.
import { type Fiche, trouver } from "./competences.ts";
import { briques } from "./registre.ts";

export type Retenue = "sensible" | "ordinaire";
/** Parties validées au registre ; null : registre illisible. */
export type Publiees = ReadonlySet<string> | null;
let sensibles: Set<string> | null = null;
/** Null : utilisable. Sinon la compétence n'est pas donnée au modèle. Une fiche écrite entièrement à la main par l'administrateur n'est pas au registre : elle reste sa décision. */
export function retenue(id: string, publiees: Publiees): Retenue | null {
  if (!trouver(id)) return null;
  sensibles ??= new Set(briques().filter((b) => b.risque === "eleve").map((b) => b.id));
  const [famille, domaine, methode] = id.split("-"), parties = [`domaine-${famille}-${domaine}`, `methode-${famille}-${methode}`], sensible = parties.some((p) => sensibles!.has(p));
  // Registre illisible : les sujets sensibles sont retenus par prudence, les autres continuent.
  if (publiees ? parties.every((p) => publiees.has(p)) : !sensible) return null;
  return sensible ? "sensible" : "ordinaire";
}
/** Le sujet reste reconnu (une démarche garde sa recherche de source officielle), mais le contenu non validé ne quitte pas la base. */
export const retenir = (f: Fiche, publiees: Publiees): Fiche & { retenue?: Retenue } => { const r = retenue(f.id, publiees); return r ? { ...f, fiche: "", retenue: r } : f; };
export const CONSIGNE_RETENUE = "Sujet sensible (santé, sécurité, droit ou argent). S'il y a un danger immédiat, commence par le numéro d'urgence du pays. Sinon aide vraiment, avec ce qui est établi : explique simplement, propose la prochaine étape sûre, dis ce qui dépend du pays ou de la situation. N'indique un délai, un prix, un taux, une dose ou un article de loi que s'il figure dans une source citée. Aucun geste technique dangereux à faire seul. Termine en nommant le professionnel ou l'organisme à consulter pour confirmer.";

/** Lit toutes les parties validées, par pages : au-delà de mille, aucune n'est oubliée. */
// deno-lint-ignore no-explicit-any
export async function lirePubliees(db: any): Promise<Set<string>> {
  const s = new Set<string>();
  for (let i = 0; i < 100_000; i += 1000) {
    const { data, error } = await db.from("aura_skill_catalog").select("id").eq("statut", "PUBLIEE").order("id").range(i, i + 999);
    if (error) throw new Error(String(error.message)); for (const l of data ?? []) s.add(l.id); if ((data ?? []).length < 1000) break;
  }
  return s;
}
