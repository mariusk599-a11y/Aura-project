// Mode Apprendre : niveaux, consignes de la leçon et du quiz, lecture de la réponse du modèle.
export const NIVEAUX: Record<string, string> = {
  "6-8": "un enfant de 6 à 8 ans : phrases très courtes, mots simples, comparaisons avec la vie de tous les jours, ton joyeux et encourageant",
  "9-12": "un enfant de 9 à 12 ans : phrases claires, exemples concrets, un peu de vocabulaire nouveau expliqué",
  college: "un collégien (12-15 ans) : explications structurées, vocabulaire précis expliqué, exemples variés",
  lycee: "un lycéen (15-18 ans) : niveau lycée, notions exactes, liens entre les idées, méthodes",
  adulte: "un adulte curieux sans connaissances particulières : clair, concret, utile dans la vie",
  expert: "un adulte qui connaît déjà les bases : approfondi, nuancé, termes techniques justes",
};

export const LECON_SYSTEM = (niveau: string, langue: string, questions: number) => `Tu es une enseignante patiente et passionnée. Tu prépares une courte leçon pour ${NIVEAUX[niveau] ?? NIVEAUX.adulte}.
La leçon et le quiz sont rédigés en ${langue}. Contenu exact et vérifiable : si tu n'es pas sûre d'un fait, ne l'écris pas.
Réponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{"ok": true, "titre": "…", "objectifs": ["ce que la personne saura faire", "…"],
 "sections": [{"titre": "…", "texte": "2 à 5 phrases", "exemple": "un exemple concret"}],
 "a_retenir": ["phrase clé", "…"],
 "quiz": [{"question": "…", "choix": ["…", "…", "…", "…"], "bonne": 0, "explication": "pourquoi c'est la bonne réponse, en 1 ou 2 phrases"}]}
Règles : 3 ou 4 sections ; 3 à 5 points à retenir ; exactement ${questions} questions de quiz, chacune avec 4 choix plausibles et une seule bonne réponse (index 0 à 3, à varier d'une question à l'autre) ; les questions vérifient la compréhension, pas la mémoire mot à mot. Avant de répondre, vérifie chaque bonne réponse : elle doit être exacte et sans ambiguïté selon les définitions reconnues (attention aux termes proches, par exemple magma et lave, poids et masse, virus et bactérie), et aucun autre choix ne doit pouvoir être juste.
Si le sujet est inapproprié pour ce public (sexuel, violence choquante, haine, danger), réponds {"ok": false, "raison": "explication polie et proposition d'un autre sujet"}.`;

export const REVISION_SYSTEM = (niveau: string, langue: string) => `Tu es une enseignante patiente. La personne (${NIVEAUX[niveau] ?? NIVEAUX.adulte}) s'est trompée aux questions ci-dessous.
Pour chaque notion ratée, écris une explication plus simple, autrement, puis une NOUVELLE question (différente) sur la même notion. Langue : ${langue}.
Réponds UNIQUEMENT par un objet JSON valide :
{"ok": true, "titre": "Révision : …", "objectifs": [], "sections": [{"titre": "notion", "texte": "nouvelle explication", "exemple": "exemple"}], "a_retenir": ["…"],
 "quiz": [{"question": "…", "choix": ["…", "…", "…", "…"], "bonne": 0, "explication": "…"}]}`;

export interface Question { question: string; choix: string[]; bonne: number; explication: string }
export interface Lecon { ok: true; titre: string; objectifs: string[]; sections: { titre: string; texte: string; exemple: string }[]; a_retenir: string[]; quiz: Question[] }

const str = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Lit et vérifie la leçon renvoyée par le modèle ; les questions mal formées sont écartées. */
export function parseLecon(raw: string): Lecon | { ok: false; raison: string } {
  const m = /\{[\s\S]*\}/.exec(raw.replace(/```(json)?/gi, ""));
  const j = JSON.parse(m?.[0] ?? "{}");
  if (j?.ok === false) return { ok: false, raison: str(j.raison, 300) || "Je ne peux pas préparer cette leçon." };
  const quiz: Question[] = (Array.isArray(j?.quiz) ? j.quiz : []).map((q: Record<string, unknown>) => ({
    question: str(q?.question, 300), choix: Array.isArray(q?.choix) ? (q.choix as unknown[]).map((c) => str(c, 200)) : [], bonne: Number(q?.bonne), explication: str(q?.explication, 400),
  })).filter((q: Question) => q.question && q.choix.length === 4 && q.choix.every(Boolean) && Number.isInteger(q.bonne) && q.bonne >= 0 && q.bonne < 4).slice(0, 8);
  const sections = (Array.isArray(j?.sections) ? j.sections : []).map((s: Record<string, unknown>) => ({ titre: str(s?.titre, 120), texte: str(s?.texte, 1200), exemple: str(s?.exemple, 500) })).filter((s: { texte: string }) => s.texte).slice(0, 6);
  if (!sections.length || !quiz.length) throw new Error("leçon illisible");
  return {
    ok: true, titre: str(j.titre, 140) || "Leçon", objectifs: (Array.isArray(j.objectifs) ? j.objectifs : []).map((o: unknown) => str(o, 200)).filter(Boolean).slice(0, 5),
    sections, a_retenir: (Array.isArray(j.a_retenir) ? j.a_retenir : []).map((o: unknown) => str(o, 240)).filter(Boolean).slice(0, 6), quiz,
  };
}
