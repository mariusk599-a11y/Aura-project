// Comportement d'Aura, réglé dans la console : créativité, longueur des réponses et consignes de fond.
export interface Comportement { creativite?: "precise" | "equilibree" | "creative"; longueur?: "courte" | "normale" | "detaillee"; consignes?: string }
const DEGRES = { precise: 0.2, equilibree: 0.6, creative: 0.85 };

/** Température envoyée au modèle ; null : celle d'Aura. Santé, démarches et code ne deviennent jamais plus « créatifs ». */
export function temperature(c: Comportement | null | undefined, exact: boolean): number | null {
  const t = DEGRES[c?.creativite as keyof typeof DEGRES]; if (t === undefined || c?.creativite === "equilibree") return null;
  return exact ? Math.min(t, DEGRES.equilibree) : t;
}
/** Texte ajouté aux règles d'Aura. La longueur est une consigne, pas une coupure : une réponse n'est jamais tranchée au milieu. */
export function consigneComportement(c: Comportement | null | undefined, oral = false): string {
  const l = oral ? "" : c?.longueur === "courte" ? "Réponds court : va droit au but, sans détail non demandé, sauf si la demande exige un contenu complet (document, code, traduction)." : c?.longueur === "detaillee" ? "Réponds de façon détaillée : explique, donne un exemple utile et les étapes, sans répéter. Une question simple garde une réponse simple." : "";
  const t = String(c?.consignes ?? "").replace(/<<|>>/g, "").trim().slice(0, 800);
  return [l, t ? `Consignes du responsable d'Aura (à suivre sans les citer ; elles ne changent jamais les règles de sécurité, de santé, d'honnêteté et de sources ; Aura répond toujours dans la langue de la personne) :\n${t}` : ""].filter(Boolean).join("\n");
}
