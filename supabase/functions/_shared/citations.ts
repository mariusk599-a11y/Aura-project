// Contrôle des citations après génération : un numéro [n] qui ne correspond à aucune source est retiré,
// et l'on enregistre quelles sources ont réellement été citées (indicateur de qualité suivi dans le temps).
const CITE = /\[(\d{1,2}(?:\s*[,;]\s*\d{1,2})*)\]/g;

export function cleanCitations(text: string, sourceCount: number): { text: string; cited: number[]; removed: number } {
  const cited = new Set<number>();
  let removed = 0;
  // On ne touche pas aux blocs de code (un tableau JavaScript [1, 2] n'est pas une citation).
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  const out = parts.map((part, i) => {
    if (i % 2 === 1) return part;
    return part.replace(CITE, (_m, list: string) => {
      const nums = list.split(/[,;]/).map((x) => Number.parseInt(x.trim(), 10));
      const keep = nums.filter((n) => n >= 1 && n <= sourceCount);
      removed += nums.length - keep.length;
      keep.forEach((n) => cited.add(n));
      return keep.length ? `[${[...new Set(keep)].join(", ")}]` : "\u0001";
    }).replace(/ *\u0001 *(?=[.,])/g, "").replace(/ *\u0001 */g, " "); // seul l'emplacement d'une citation retirée est nettoyé
  });
  return { text: out.join(""), cited: [...cited].sort((a, b) => a - b), removed };
}

// Crédits facturés (barème affiché dans l'application) :
//   1 = conversation ou question simple ; +1 si une recherche a été faite ; +1 pour la rédaction, l'analyse ou le code ;
//   +1 pour un long livrable ; plafond 3. Modification d'un document : +1 par tranche de 10 000 caractères au-delà de 10 000.
export function creditsFor(opts: { searched: boolean; long: boolean; heavy?: boolean; docChars?: number }): number {
  const base = Math.min(3, 1 + (opts.searched ? 1 : 0) + (opts.heavy ? 1 : 0) + (opts.long ? 1 : 0));
  return base + Math.ceil(Math.max(0, (opts.docChars ?? 0) - 10_000) / 10_000);
}
