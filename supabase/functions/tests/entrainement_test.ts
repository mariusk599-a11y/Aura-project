import { bilanDemande, entrainementDemande, estEntrainement, suiteEntrainement } from "../_shared/entrainement.ts";
import { consigneRole } from "../_shared/roles.ts";
import { choisirConseils } from "../_shared/conseils.ts";
import { COMPETENCES } from "../_shared/competences_core.ts";
import { sujetANoter } from "../_shared/sujets.ts";
const ok = (v: unknown, m: string) => { if (!v) throw new Error(m); };
const CLAIRS: [string, string][] = [
  ["Entraîne-moi à un entretien d'embauche", "Recruteur"], ["Simule un entretien pour un poste de vendeur", "Recruteur"], ["Fais-moi passer un entretien", "Recruteur"], ["Je veux m'entraîner pour mon entretien de demain", "Recruteur"],
  ["Fais comme si tu étais un client difficile", "Client difficile"], ["Entraîne-moi à vendre", "Client difficile"], ["Simule une négociation avec mon bailleur", "Négociation"], ["Simule le jury de ma soutenance", "Soutenance et questions du jury"],
  ["Entraîne-moi au TOEFL", "Examen de langue"], ["Fais-moi parler anglais", "Partenaire de langue"], ["Je veux m'entraîner à l'oral en anglais", "Partenaire de langue"], ["Interroge-moi sur l'histoire", "Quiz d’entraînement"], ["Fais-moi réviser le bac", "Quiz d’entraînement"],
  ["Contredis-moi, on fait un débat", "Débat pour tester mes idées"], ["Jouons à une aventure", "Maître du jeu"], ["Entraîne-moi à faire une remarque à un collègue", "Remarque délicate"], ["Mock job interview please", "Recruteur"],
];
const FLOUS: [string, string][] = [["Aide-moi pour mon entretien", "Recruteur"], ["J'ai un entretien demain", "Recruteur"], ["Prépare-moi à la soutenance", "Soutenance et questions du jury"], ["Je prépare une négociation", "Négociation"]];
const RIEN = ["Bonjour", "Comment réussir un entretien ?", "Donne-moi des conseils pour mon entretien", "Écris une lettre à mon client", "Simule un prêt de 2 millions", "Simulation de crédit pour un salaire de 300 000", "Fais un script qui simule des clients", "J'ai un client en retard de paiement", "J'ai mal au dos", "Le jury a rendu son verdict", "Quel est le salaire d'un maçon ?", "Fais un quiz de 10 questions avec corrigé", "Raconte l'histoire du Ghana", "Entraînement de football", "Prépare un message pour mon client", "J'ai un examen de sang", "Aide-moi à payer mon loyer", "Fais le bilan de mon année"];
Deno.test("entraînement : clair, il commence ; flou, une question ; sinon rien", () => {
  const rate: string[] = [];
  for (const [m, r] of CLAIRS) { const e = entrainementDemande(m); if (!(e?.clair && e.role === r)) rate.push(`clair « ${m} » : ${JSON.stringify(e)}`); }
  for (const [m, r] of FLOUS) { const e = entrainementDemande(m); if (!(e && !e.clair && e.role === r)) rate.push(`flou « ${m} » : ${JSON.stringify(e)}`); }
  for (const m of RIEN) { const e = entrainementDemande(m); if (e) rate.push(`rien « ${m} » : ${JSON.stringify(e)}`); }
  ok(!rate.length, "\n" + rate.join("\n"));
});
Deno.test("entraînement : la réponse à la question, le bilan, la méthode du rôle", () => {
  for (const m of ["Un entraînement", "Entraînement", "Oui, je préfère un entraînement stp"]) ok(suiteEntrainement(m, "Aide-moi pour mon entretien")?.role === "Recruteur", m);
  for (const m of ["Des conseils", "Non", "L'entraînement de foot est à 18 h"]) ok(!suiteEntrainement(m, "Aide-moi pour mon entretien"), m); ok(!suiteEntrainement("Un entraînement", "Quel temps fait-il ?"), "sans demande d'avant");
  for (const m of ["Bilan", "bilan.", "Fais le bilan", "Ok, bilan s'il te plaît"]) ok(bilanDemande(m), m); for (const m of ["Fais le bilan de mon année", "Un bilan de santé", "Bilan comptable"]) ok(!bilanDemande(m), m);
  for (const [, r] of CLAIRS) {
    ok(COMPETENCES.some((c) => c.titre === r), `${r} n'est pas une compétence`); ok(estEntrainement(r) && /une seule question/.test(consigneRole(r)), r);
    ok(choisirConseils({ message: "J'ai travaillé trois ans dans un magasin", role: r }).some((c) => (c as { titre?: string }).titre === r), `${r} : méthode perdue en cours de route`);
  }
  ok(!/une seule question/.test(consigneRole("un pirate")), "rôle libre inchangé");
});
Deno.test("sujets à ajouter : quelques mots courants, jamais un nom, un numéro, ni un sujet intime", () => {
  const s = sujetANoter("Fabrique-moi une cabane en bois pour Fatou Zoulabra au 0701020304"); ok(s && /bois/.test(s) && !/fatou|zoulabra|\d/i.test(s) && s.length <= 80, String(s));
  for (const m of ["Bonjour", "Quelle est la capitale du Ghana ?", "Écris une lettre à mon avocat", "Aide-moi, mon mari me frappe", "Prépare un repas pour mon cancer", "Aide-moi à rompre avec Awa", "Écris à awa@exemple.test pour le bois", "Fais-moi Zoulabra Kassandé"]) ok(sujetANoter(m) === null, `${m} : ${sujetANoter(m)}`);
});
