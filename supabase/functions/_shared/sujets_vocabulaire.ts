// Les mots courants qu'un sujet peut contenir : ceux des compétences et des fiches d'Aura, avec leurs accents. Construit à la première demande.
import { plat } from "./comprendre.ts";
import { COMPETENCES } from "./competences_core.ts";
import { CONSEILS } from "./conseils.ts";
import { toutes } from "./competences.ts";
export { plat };

let mots: Map<string, string> | null = null;
export function SAVOIR_MOTS(): Map<string, string> {
  if (mots) return mots;
  mots = new Map();
  const vus = new Set<string>();
  // Un mot à majuscule est peut-être un nom : il n'entre pas dans la liste.
  const lire = (t: string) => { for (const m of t.split(/[^A-Za-zÀ-ÖØ-öø-ÿœŒ0-9]+/)) if (m.length > 3 && !vus.has(m)) { vus.add(m); if (/^[a-zß-öø-ÿœ]+$/.test(m)) { const c = plat(m).trim(); if (!mots!.has(c)) mots!.set(c, m); } } };
  for (const c of [...CONSEILS, ...COMPETENCES]) lire(c.dire);
  for (const f of toutes()) { lire(f.fiche); lire(f.mots_domaine.join(" ")); }
  return mots;
}
