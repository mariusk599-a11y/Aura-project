/**
 * Estime le niveau de réflexion utile avant d'appeler un modèle.
 * Heuristique déterministe, sans appel réseau : elle privilégie la réflexion
 * pour les tâches complexes sans ralentir les échanges simples ou la voix.
 */
export type EffortRaisonnement = "low" | "medium" | "high";

const normaliser = (texte: string): string => texte
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[’']/g, " ")
  .replace(/[^\p{L}\p{N}]+/gu, " ")
  .trim();

const FORT = [
  /\b(demontre|prouve|preuve formelle|raisonnement formel|optimise|optimisation|complexite algorithmique|algorithme|architecture logicielle|audit de securite|revue de securite|analyse de risques|cause racine|debug|debogue|refactorise|concurrence|scalabilite)\b/,
  /\b(etape par etape|pas a pas|plusieurs etapes|plusieurs scenarios|sous contraintes|en tenant compte de|avec ces contraintes|compare .* et recommande|diagnostic complet|plan d execution|plan d action detaille)\b/,
  /\b(consequences|compromis|arbitrage|dependances|interactions|hypotheses|cas limites|edge cases|regression|panne intermittente)\b/,
];

const MOYEN = [
  /\b(combien font|combien fait|combien vaut|calculer|calcule|calcul)\b/,
  /(?:\d|\b)(?:[.,]\d+)?\s*(?:[%+*/×÷=-])\s*(?:\d|\b)/,
  /\b(calcul|calcule|pourcentage|probabilite|equation|integrale|derivee|suite logique|complete la suite|suite|enigme|devinette|syllogisme|deduire|conclure|logique|peut on en conclure|plus grand que)\b/,
  /\b(compare|comparaison|analyse|analyses|explique|expliquer|comment fonctionne|comment marche|planifie|planifier|strategie|strategique|estime|estimation)\b/,
  /\b(code|programme|fonction|script|requete sql|typescript|javascript|python|docker|api|base de donnees|debogage|bug)\b/,
];

export function effortRaisonnement(message: string, voice = false): EffortRaisonnement {
  // En conversation vocale, la latence prime ; les demandes explicitement longues
  // peuvent être reprises à l'écrit pour une analyse approfondie.
  if (voice) return "low";

  const m = normaliser(message);
  if (!m) return "low";

  const forts = FORT.filter((signal) => signal.test(m)).length;
  const moyens = MOYEN.filter((signal) => signal.test(m)).length;
  const calculNumerique = /\\b\\d+(?:[.,]\\d+)?\\s*(?:%|\\+|\\-|\\*|\\/|×|÷)\\s*(?:de\\s*)?\\d+(?:[.,]\\d+)?\\b/i.test(message);
  const mots = m.split(/\s+/).length;

  // Les tâches explicitement complexes ou longues méritent le meilleur budget.
  if (forts >= 1 || (moyens >= 2 && mots >= 18) || message.length > 1200) return "high";

  // Un calcul, une explication technique ou une tâche de programmation simple
  // justifie un niveau intermédiaire, sans surclasser la conversation ordinaire.
  if (moyens >= 1 || calculNumerique || mots > 180) return "medium";
  return "low";
}
