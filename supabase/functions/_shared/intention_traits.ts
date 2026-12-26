// Aura Intent Engine : ce que le réseau regarde dans une phrase. Le même calcul sert à l'entraînement et en service.
export const TAILLE = 4096;
export const TACHES = ["conversation", "question", "conseil", "recherche", "comparaison", "calcul", "donnees", "anomalies", "resume", "traduction", "redaction", "document", "code", "image"] as const;
export type Tache = typeof TACHES[number];
export const nu = (t: string) => t.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, " ").replace(/[^a-z0-9%+*/=]+/g, " ").trim();
function rang(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % TAILLE; }
/** Mots, paires de mots et morceaux de mots : une faute de frappe ne change qu'une partie des traits. */
export function traits(phrase: string): number[] {
  const m = nu(phrase).split(" ").filter(Boolean).slice(0, 60).map((x) => /^\d+$/.test(x) ? "0" : x), v = new Set<number>();
  if (m[0]) v.add(rang(`^${m[0]}`));
  m.forEach((x, i) => {
    v.add(rang(`m:${x}`)); if (m[i + 1]) v.add(rang(`p:${x} ${m[i + 1]}`));
    if (x.length > 3) { const b = `<${x}>`; for (const n of [4, 5]) for (let k = 0; k + n <= b.length; k++) v.add(rang(`c:${b.slice(k, k + n)}`)); }
  });
  return [...v];
}
