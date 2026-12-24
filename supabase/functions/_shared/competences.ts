// Choix de la compétence adaptée à une demande : le domaine ET la méthode doivent être reconnus. Une simple question de
// culture ou un bavardage n'ouvre aucune fiche. Les mots se comparent au début des mots de la demande, sans accents.
/** Index compact : listes de mots de domaine (d) et de méthode (m), puis fiches [identifiant, n° de d, n° de m]. */
export type IndexCompetences = { d: string[][]; m: string[][]; c: [id: string, d: number, m: number][] };

export function compacter(fiches: { id: string; mots_domaine: string[]; mots_methode: string[] }[]): IndexCompetences {
  const d = new Map<string, number>(), m = new Map<string, number>(), out: IndexCompetences = { d: [], m: [], c: [] };
  const rang = (vus: Map<string, number>, listes: string[][], mots: string[]) => {
    const k = mots.join(";"); let n = vus.get(k);
    if (n === undefined) { n = listes.push(mots) - 1; vus.set(k, n); }
    return n;
  };
  for (const f of fiches) out.c.push([f.id, rang(d, out.d, f.mots_domaine), rang(m, out.m, f.mots_methode)]);
  return out;
}

export const plat = (t: string) => ` ${t.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;

/** Longueur du meilleur mot trouvé (plus il est long, plus il est précis) et petit bonus par mot supplémentaire ; 0 si aucun. */
export function force(texte: string, mots: string[]): number {
  let max = 0, n = 0;
  for (const m of mots) {
    // Un mot court (« bd », « chat ») doit être entier, au pluriel près : « chat » ne reconnaît pas « château ».
    const trouve = m.length <= 4 ? texte.includes(` ${m} `) || texte.includes(` ${m}s `) : texte.includes(` ${m}`);
    if (trouve) { n++; max = Math.max(max, m.length); }
  }
  return n ? max + 2 * (n - 1) : 0;
}

/** Demande d'aide claire mais sans méthode nommée (« comment avoir un prêt ? ») : on prend la méthode générale de la famille. */
const DEMANDE = / (comment|aide|aidez|aider|fais|faites|donne|donnez|je veux|je voudrais|j aimerais|je cherche|je dois|peux tu|pouvez vous|explique|raconte|conseil|conseille|how to|help) /;
const GENERALE = /^(metiers-.*-realiser|etudes-.*-expliquer|administration-.*-etapes|creation-.*-ecrire|quotidien-.*-debuter)$/;
/** Question de culture générale : une réponse courte suffit, aucune méthode n'est nécessaire. */
const CULTURE = /^ (qui (a|est|etait|sont|fut)|quand|en quelle annee|quel(le)? est (la|le) (capitale|population|superficie|date|prix|cours|taux)|le prix|le cours) /;

export function choisirCompetence(message: string, index: IndexCompetences): string | null {
  const texte = plat(message.slice(0, 1500));
  if (CULTURE.test(texte)) return null;
  const demande = DEMANDE.test(texte);
  const domaines = index.d.map((x) => force(texte, x)), methodes = index.m.map((x) => x.length ? force(texte, x) : 6);
  let meilleur: string | null = null, top = 0;
  for (const [id, d, m] of index.c) {
    const nd = domaines[d]; if (!nd) continue;
    let nm = methodes[m];
    // La méthode générale ne l'emporte que si aucune méthode précise (devis, recours, quiz…) n'est reconnue.
    if (index.m[m].length && GENERALE.test(id)) nm = nm ? 2 : demande ? 1 : 0;
    if (nm && id.endsWith("-danger")) nm += 6;   // un signe de danger passe avant la méthode ordinaire
    if (!nm) continue;   // fiche sans mots de méthode (ajoutée à la main) : le domaine suffit
    const total = nd * 2 + nm;
    if (total > top) { top = total; meilleur = id; }
  }
  return meilleur;
}
