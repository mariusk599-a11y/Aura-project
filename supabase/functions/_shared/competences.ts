// Choix de la compétence adaptée à une demande : le domaine ET la méthode doivent être reconnus. Une simple question de
// culture ou un bavardage n'ouvre aucune fiche. Les mots se comparent au début des mots de la demande, sans accents.
export type EntreeIndex = [id: string, motsDomaine: string[], motsMethode: string[]];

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

export function choisirCompetence(message: string, index: EntreeIndex[]): string | null {
  const texte = plat(message.slice(0, 1500));
  if (CULTURE.test(texte)) return null;
  const demande = DEMANDE.test(texte);
  const domaines = new Map<string, number>(), methodes = new Map<string, number>();
  const note = (cache: Map<string, number>, mots: string[]) => {
    const k = mots.join(";"); let v = cache.get(k);
    if (v === undefined) cache.set(k, v = force(texte, mots));
    return v;
  };
  let meilleur: string | null = null, top = 0;
  for (const [id, d, m] of index) {
    const nd = note(domaines, d); if (!nd) continue;
    let nm = m.length ? note(methodes, m) : 6;
    // La méthode générale ne l'emporte que si aucune méthode précise (devis, recours, quiz…) n'est reconnue.
    if (m.length && GENERALE.test(id)) nm = nm ? 2 : demande ? 1 : 0;
    if (!nm) continue;   // fiche sans mots de méthode (ajoutée à la main) : le domaine suffit
    const total = nd * 2 + nm;
    if (total > top) { top = total; meilleur = id; }
  }
  return meilleur;
}
