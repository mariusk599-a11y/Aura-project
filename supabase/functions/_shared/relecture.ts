// Contrôle de fidélité : noms et chiffres d'une réponse absents de ses sources. La correction est faite par Aura Rewriter (redacteur.ts).
// @ts-ignore module partagé avec le navigateur
import { unfaithfulParts } from "../../../web/src/local-ai.js";

const SANS_CITATION = "aucune source citée";
export const elementsDouteux = (texte: string, extraits: string, question: string): string[] =>
  (unfaithfulParts(texte, extraits, question) as string[]).filter((b) => b !== SANS_CITATION);
