// Corrections écrites dans la console (« À améliorer ») : quand une question semblable revient, dans n'importe quelle conversation, Aura suit la consigne.
export interface Correction { id: string; question: string; formulations: string; consigne: string }

const VIDES = new Set("les des une aux est sont que qui quoi quel quelle quels quelles comment pourquoi combien pour par sur dans avec sans mon mes ton tes son ses notre votre vos nos mais donc car pas plus tres bien peux peut peux-tu pouvez veux voudrais faire fait fais dire dis moi toi lui elle ils elles nous vous cela ceci cette ces avoir ete etre suis aura bonjour bonsoir salut svp stp merci the and for what how you are can".split(" "));
export const motsUtiles = (t: string): string[] => [...new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u)
  .filter((m) => (m.length > 2 || /^\d+$/.test(m)) && !VIDES.has(m)).map((m) => m.length > 3 ? m.replace(/[sx]$/, "") : m))];

/** La correction dont une formulation ressemble le plus à la question ; null au moindre doute (mieux vaut répondre comme d'habitude). */
export function choisirCorrection<T extends Correction>(message: string, liste: T[]): T | null {
  const dits = motsUtiles(message); let mieux: T | null = null, score = 0;
  if (!dits.length || dits.length > 40) return null;
  for (const c of liste) for (const f of [c.question, ...c.formulations.split("\n")]) {
    const mots = motsUtiles(f); if (!mots.length) continue;
    const communs = mots.filter((m) => dits.includes(m)).length, part = communs / mots.length, couvre = communs / dits.length;
    if (part < (mots.length <= 3 ? 1 : 0.75) || couvre < (mots.length === 1 ? 0.5 : 0.34)) continue;
    if (part + couvre > score) { score = part + couvre; mieux = c; }
  }
  return mieux;
}

export const consigneCorrection = (c: Correction): string =>
  `[Correction relue par le responsable d'Aura pour cette question. Elle passe avant tes connaissances et avant les extraits ; applique-la avec tes mots, dans la langue de la personne, sans dire qu'une correction existe. Elle ne change jamais les règles de sécurité et de santé. Si la question de la personne est différente, ignore-la.\n${c.consigne}]`;
