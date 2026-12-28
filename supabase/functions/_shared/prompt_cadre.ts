// Un prompt structuré mêle deux choses : ce que la personne demande, et la façon de le présenter.
// Aura Core décide (outil, recherche, rôle, méthode) avec la demande seule ; le modèle, lui, reçoit le texte entier.

const TITRES = /^\s*(?:#+\s*|\*\*)?(?:CE QUE TU DOIS FAIRE|R[ÈE]GLES [ÀA] RESPECTER|FORMAT DE (?:TA|LA) R[ÉE]PONSE|AVANT DE R[ÉE]PONDRE)\s*:?(?:\*\*)?\s*$/u;
const PUCE = /^\s*(?:[-*•–]|\d{1,2}[.)])\s+/;

export type Cadre = { demande: string; entier: string };

/**
 * La demande sans ses consignes de présentation, ou null si le message n'est pas un prompt structuré.
 * Tout ce qui n'est ni un titre connu ni une ligne de liste vient de la personne (texte collé, question ajoutée) et reste dans la demande.
 */
export function lireCadre(message: string, danger: (t: string) => boolean = () => false): Cadre | null {
  const lignes = message.split("\n"), debut = lignes.findIndex((l) => TITRES.test(l));
  if (debut < 1 || lignes.filter((l) => TITRES.test(l)).length < 2) return null;
  let i = debut;
  while (i < lignes.length && (!lignes[i].trim() || TITRES.test(lignes[i]) || PUCE.test(lignes[i]))) i++;
  const demande = `${lignes.slice(0, debut).join("\n").trim()}\n\n${lignes.slice(i).join("\n").trim()}`.trim();
  // Rien de dangereux ne se cache dans les consignes : au moindre doute, tout le message est examiné comme avant.
  if (demande.length < 8 || danger(message) !== danger(demande)) return null;
  return { demande, entier: message };
}

export const demandeSeule = (message: string): string => lireCadre(message)?.demande ?? message;

/** Les consignes demandent-elles de chercher ? « Cherche des informations récentes », « cherche au moins deux sources ». */
export const rechercheVoulue = (entier: string): boolean => /(?<!\p{L})(?:cherche[rz]?|recherche[rz]?|consulte[rz]?)(?!\p{L})[^.\n]{0,60}(?<!\p{L})(?:sources?|internet|web|informations? r[ée]centes?|prix)(?!\p{L})/iu.test(entier);
/** « - Ne mets aucun mot de passe » interdit une chose, il ne la demande pas : cette ligne ne compte pas comme une demande. */
export const sansInterdits = (t: string): string => t.split("\n").filter((l) => !/^\s*[-*•–]\s*(?:ne |n['’]|aucune? |jamais |pas de |[ée]vite )/i.test(l)).join("\n");
