// Aura Response Engine : dernier regard avant de remettre la réponse. Ce qui a réussi et ce qui a échoué viennent du journal des outils, jamais du modèle.
// Clarté, structure et complétude : coherence.ts et parties.ts. Sources : jugement.ts. Fausses actions : verificateur.ts. Ici : l'échec que la réponse tait.
import { direFiche, ficheDe, type Reste } from "./mission.ts";
import { RAISON, type Reprise } from "./reprise.ts";

const RESTE: Record<string, { quoi: string; en: string }> = {
  chercher_web: { quoi: "vérifier les informations récentes sur internet", en: "checking recent information online" },
  lire_fichier: { quoi: "lire votre fichier", en: "reading your file" },
  analyser_tableau: { quoi: "contrôler votre tableau ligne par ligne", en: "checking your table line by line" },
};
const DEJA_DIT = /n['’](?:ai|a|ont) pas (?:pu|abouti|réussi|répondu)|pas (?:réussi|arrivée?) à|impossible d|indisponible|réessay|fait en partie|à vérifier|limite (?:du jour|de recherches)|could ?n['’]?o?t|unable to|unavailable|try again/i;
/** Outils arrêtés sur un échec et jamais réussis ensuite. La recherche web ne compte que si la réponse dépend d'une information récente. */
export function echecsTus(texte: string, o: { reprises: Reprise[]; faits: string[]; recent: boolean }): Reste[] {
  if (DEJA_DIT.test(texte)) return [];
  const vus = new Map<string, Reste>();
  for (const r of o.reprises) if (r.issue === "arretee" && r.cause !== "interdit" && RESTE[r.outil] && !o.faits.includes(r.outil) && (r.outil !== "chercher_web" || o.recent)) vus.set(r.outil, { quoi: RESTE[r.outil].quoi, pourquoi: RAISON[r.cause] });
  return [...vus.values()];
}
/** Une seule ligne simple sous la réponse : ce qui reste à faire, et pourquoi. */
export function direEchecs(restent: Reste[], francais: boolean): string {
  if (!restent.length) return "";
  if (!francais) return `**Partly done.** Not completed: ${restent.map((r) => Object.values(RESTE).find((x) => x.quoi === r.quoi)?.en ?? "one step").join("; ")}. Please try again in a moment.`;
  return direFiche(ficheDe("réponse", { faites: ["réponse"], restent, suite: restent.some((r) => r.pourquoi === RAISON.limite) ? "Réessayez demain" : "Réessayez dans un instant" }));
}
