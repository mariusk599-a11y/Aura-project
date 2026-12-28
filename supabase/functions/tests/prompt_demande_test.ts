import { assert, assertEquals } from "jsr:@std/assert@1";
import { CADRE, demandePrompt, encadrerPrompt } from "../_shared/prompt_demande.ts";
import { demandeFichier } from "../_shared/fichiers.ts";

const VRAI = "Je voudrais ameliorer la navigation ici comment tu peux m’aider a rediger un prompt pour ameliorer certaines options du site comme les copies de mot ou phrases";
Deno.test("Prompt : demandé avec des mots de tous les jours", () => {
  for (const t of [VRAI, "Écris-moi un prompt pour créer un fichier Excel", "fais moi un prompt", "améliore ce prompt : tu es un prof", "I need a prompt to write a cover letter", "peux-tu me donner un prompt pour une affiche"]) assert(demandePrompt(t), t);
  for (const t of ["C'est quoi un prompt ?", "Donne-moi ce prompt en Word", "mets le prompt dans un fichier PDF", "Écris une lettre pour ma banque", "Bonjour"]) assert(!demandePrompt(t), t);
});
Deno.test("Prompt : « oui », « donne », « ajoute… » après un prompt ne fabriquent plus un Word", () => {
  const rep = `Voici le prompt.\n\n**Objectif**\n\n${"Empêcher la sélection de sauter à toute la conversation. ".repeat(6)}\n\n**Instructions**\n\n${"- Ajouter deux flèches sur le côté. ".repeat(6)}`;
  const fil = [{ role: "user", content: VRAI }, { role: "assistant", content: rep }];
  for (const t of ["oui", "donne", "ok envoie", "ajoute la zone d'écriture", "plus court"]) assert(demandePrompt(t, fil), t);
  assert(demandeFichier("oui", fil) !== null, "sans cette règle, « oui » donnait un fichier");
  assert(!demandePrompt("donne-le en Word", fil)); assert(!demandePrompt("Quelle est la capitale du Japon ?", fil));
});
Deno.test("Prompt : toujours un seul cadre", () => {
  const long = "Corrige la sélection du texte dans les messages du site. ".repeat(5).trim();
  const un = "Voici.\n\n```prompt\nBonjour\n```"; assertEquals(encadrerPrompt(un), un);
  const coupe = encadrerPrompt(`Voici :\n\n\`\`\`\n${long}\n\`\`\`\n\nEnsuite :\n\n\`\`\`text\nRègles : aucune.\n\`\`\`\n\nBonne journée.`);
  assertEquals((coupe.match(/^```/gm) ?? []).length, 2); assert(CADRE.test(coupe) && coupe.includes("Ensuite :") && coupe.endsWith("Bonne journée."));
  const nu = encadrerPrompt(`Voici le prompt.\n\n# Objectif\n\n${long}\n\n**Règles**\n\n- ${long}`); assert(CADRE.test(nu) && !nu.includes("**") && !nu.includes("# ") && nu.includes("Règles"));
  const q = "Quel est le but ? Pour qui ? Dans quelle langue ? Quel ton ?"; assertEquals(encadrerPrompt(q), q);
});
