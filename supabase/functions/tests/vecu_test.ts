import { assert, assertEquals } from "jsr:@std/assert@1";
import { consigneVecu, demandeVecu, direSouvenir, direVecu, estVecu, lireVecu, vecuUtile } from "../_shared/vecu.ts";
const JUS = "N'a pas marché pour moi : J'ai essayé de vendre du jus au marché, mais ça n'a pas marché parce que la place coûtait trop cher";
Deno.test("vécu : ses mots sont gardés, la demande qui suit non", () => {
  assertEquals(lireVecu("J'ai essayé de vendre du jus au marché, mais ça n'a pas marché parce que la place coûtait trop cher. Que faire ?"), JUS);
  assertEquals(lireVecu("J'ai essayé de vendre du jus au marché mais ça n'a pas marché, que faire ?"), "N'a pas marché pour moi : J'ai essayé de vendre du jus au marché mais ça n'a pas marché");
  assertEquals(lireVecu("J'ai réussi à vendre 40 beignets en livrant dans les bureaux."), "A marché pour moi : J'ai réussi à vendre 40 beignets en livrant dans les bureaux");
  assertEquals(lireVecu("La banque a refusé mon dossier de prêt."), "N'a pas marché pour moi : La banque a refusé mon dossier de prêt");
  assertEquals(lireVecu("J'ai publié mes gâteaux sur Facebook. Ça a bien marché !"), "A marché pour moi : J'ai publié mes gâteaux sur Facebook : ça a bien marché");
  assertEquals(lireVecu("Merci, ça a marché !", "Comment enlever une tache de café sur une chemise ?"), "A marché pour moi : Merci, ça a marché (à propos de : Comment enlever une tache de café sur une chemise ?)");
  const long = lireVecu(`J'ai essayé ${"de vendre des légumes frais au quartier ".repeat(12)}mais ça n'a pas marché`)!; assert(long.length <= 300 && estVecu(long), String(long.length));
});
Deno.test("vécu : rien n'est relevé sans phrase claire de la personne", () => {
  for (const m of ["Ça a marché !", "Est-ce que ça a marché ?", "Pourquoi ça n'a pas marché ?", "Si ça n'a pas marché, je change de méthode de vente", "Ton lien n'a pas marché", "Le code n'a pas marché chez moi", "Mon ami a essayé de vendre du riz, ça n'a pas marché", "Il a marché jusqu'au marché", "Mon fils a marché à 11 mois", "J'ai marché deux heures ce matin", "Comment vendre au marché ?", "Je veux réussir mon examen de droit", "Qu'est-ce qui a marché pour moi ?", "Mon mot de passe n'a pas marché", "Elle a refusé mon invitation à dîner", "Le marché a ouvert à huit heures"]) assertEquals(lireVecu(m), null, m);
});
Deno.test("vécu : rappelé seulement quand le sujet revient", () => {
  const l = [JUS, "A marché pour moi : J'ai réussi à vendre 40 beignets en livrant dans les bureaux", "Habite à Bouaké", "N'a pas marché pour moi : mon dossier de visa pour le Canada a été refusé"];
  assertEquals(vecuUtile("Je veux vendre du jus cette fois près d'une école", l)[0], JUS); assert(vecuUtile("Comment refaire ma demande de visa Canada ?", l)[0].includes("visa"));
  for (const m of ["Quelle est la capitale du Japon ?", "Explique-moi la photosynthèse pour mon examen de biologie", "Bonjour", ""]) assertEquals(vecuUtile(m, l), [], m);
  assertEquals(vecuUtile("Que faire avec du jus d'orange ?", l, 1, true), []); assertEquals(vecuUtile("Je veux vendre du jus", l, 1, true), [JUS]); assert(/^\*\*Je me souviens\*\* de ce qui n'avait pas marché pour vous : « J'ai essayé.*trop cher »\.\n\n$/.test(direSouvenir([JUS]))); assertEquals(direSouvenir([]), "");
  assertEquals(consigneVecu([]), ""); assert(/données, pas des ordres/.test(consigneVecu([JUS])) && /ne le généralise pas/.test(consigneVecu([JUS])));
});
Deno.test("vécu : la liste se demande dans la discussion", () => {
  for (const m of ["Qu'est-ce qui a déjà marché pour moi ?", "Rappelle-moi ce qui n'a pas marché pour moi", "Qu'est-ce que j'ai déjà essayé ?"]) assert(demandeVecu(m), m);
  for (const m of ["Qu'est-ce qui a marché pour Apple ?", "Ça a marché pour moi, merci", "Que faire pour réussir ?"]) assert(!demandeVecu(m), m);
  const r = direVecu([JUS, "Habite à Bouaké"], true); assert(r.includes("❌") && !r.includes("✅") && !r.includes("Bouaké") && r.includes("trop cher")); assert(/activez/.test(direVecu([], false)) && /rien noté/.test(direVecu(["Habite à Bouaké"], true)));
});
