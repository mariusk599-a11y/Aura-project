// Les « briques » d'Aura (domaines et méthodes réellement écrits) telles qu'elles sont inscrites au registre central.
import { SAVOIR } from "./competences_donnees.ts";

export type Brique = { id: string; type: "domaine" | "methode"; famille: string; nom: string; risque: "faible" | "modere" | "eleve"; contenu: Record<string, unknown> };
/** Sujets où une erreur peut blesser, coûter cher ou faire perdre un droit : la revue devra venir d'une personne du métier. */
export const ELEVE: Record<string, string[]> = {
  metiers: ["soignant", "pharmacie", "sagefemme", "kine", "ambulancier", "veterinaire", "electricien", "solaire", "frigoriste", "couvreur", "soudeur", "agentsecurite", "comptable", "assistantsocial"],
  etudes: ["etudessante"],
  administration: ["travail", "licenciement", "accidenttravail", "congematernite", "discrimination", "divorce", "filiation", "pensionalim", "tutelle", "violence", "succession", "foncier", "bail", "expropriation", "impots", "banque", "assurance",
    "surendettement", "saisie", "saisiesalaire", "faillite", "fraudebancaire", "sante", "vaccination", "handicap", "plainte", "tribunal", "litige", "sejour", "asile", "nationaliteenfant"],
  creation: [],
  quotidien: ["secours", "noyade", "bebe", "grossesse", "allergie", "tabacalcool", "dents", "yeux", "aidant", "eaupotable", "harcelement", "dettes"],
};
export const METHODES_ELEVEES: Record<string, string[]> = { administration: ["droits", "eligibilite", "conseil", "urgence"], quotidien: ["danger", "maladie", "secoursplan"] };

/** Classement prudent, choisi à la main : toute démarche administrative est au moins « modérée », comme tout sujet qui a une limite. */
const risqueDomaine = (f: string, id: string, limite: string): Brique["risque"] => ELEVE[f]?.includes(id) ? "eleve" : limite || f === "administration" ? "modere" : "faible";
const risqueMethode = (f: string, id: string): Brique["risque"] => METHODES_ELEVEES[f]?.includes(id) ? "eleve" : f === "administration" ? "modere" : "faible";
export function briques(): Brique[] {
  return Object.entries(SAVOIR).flatMap(([famille, s]) => [
    ...s.d.map(([id, nom, mots, regles, pieges, limite]): Brique => ({ id: `domaine-${famille}-${id}`, type: "domaine", famille, nom, risque: risqueDomaine(famille, id, limite), contenu: { mots, regles, pieges, limite, controle: s.controle } })),
    ...s.m.map(([id, nom, mots, etapes]): Brique => ({ id: `methode-${famille}-${id}`, type: "methode", famille, nom, risque: risqueMethode(famille, id), contenu: { mots, etapes, controle: s.controle } })),
  ]);
}
