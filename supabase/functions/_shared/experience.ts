// L'expérience de recherche d'Aura Core : ce que ses recherches passées lui ont appris sur chaque site.
// Elle aide à choisir les pages à ouvrir, jamais à juger si un site est fiable : le classement A à E reste seul maître.
import type { Juge } from "./jugement.ts";

export type Vecu = { hote: string; lues: number; refus: number; citees: number };
export const NON_LISIBLE = "page non lisible";
const ASSEZ = 5, REFUS = 3;
export const hote = (url: string): string => { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };

/**
 * L'ordre d'ouverture des pages. Un site qui refuse toujours la lecture n'est plus ouvert (son extrait reste utilisé).
 * À classement égal seulement, le site dont les pages ont le plus souvent servi passe devant ; il faut cinq lectures pour compter.
 */
export function parExperience(l: Juge[], vecus: Vecu[]): Juge[] {
  if (!vecus.length) return l;
  const v = new Map(vecus.map((x) => [x.hote, x])), utile = (x: Juge) => { const e = v.get(hote(x.url)); return e && e.lues >= ASSEZ ? Math.min(1, e.citees / e.lues) : 0.5; };
  const ouvrables = l.filter((x) => { const e = v.get(hote(x.url)); return !(e && !e.lues && e.refus >= REFUS); });
  // Seules les pages voisines de même valeur s'échangent : l'ordre voulu par la question n'est pas bouleversé.
  const r = [...ouvrables], pareil = (a: Juge, b: Juge) => a.niveau === b.niveau && a.classe.rang === b.classe.rang;
  for (let i = 0; i < r.length; i++) for (let k = 0; k < r.length - 1; k++) if (pareil(r[k], r[k + 1]) && utile(r[k + 1]) - utile(r[k]) >= 0.2) [r[k], r[k + 1]] = [r[k + 1], r[k]];
  return r;
}
