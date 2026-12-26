import { assertEquals } from "jsr:@std/assert@1";
import { reasoningEffort as effortRaisonnement } from "../aura-fiches/fiches.ts";

Deno.test("effort : conversation simple et salutations restent rapides", () => {
  for (const q of ["Bonjour, comment vas-tu ?", "Merci beaucoup", "Tu es là ?", "C'est quoi Aura ?"]) {
    assertEquals(effortRaisonnement(q), "low", q);
  }
});

Deno.test("effort : raisonnement complexe et demandes à contraintes passent en approfondi", () => {
  for (const q of [
    "Démontre pourquoi cette équation possède une solution unique.",
    "Compare ces architectures et recommande la meilleure en tenant compte du coût, de la sécurité et de la maintenance.",
    "Fais un diagnostic complet de cette panne intermittente, identifie la cause racine et propose un plan d'action étape par étape.",
    "Optimise cet algorithme et explique sa complexité algorithmique ainsi que ses cas limites.",
    "Réalise un audit de sécurité de cette API et analyse les risques et les dépendances.",
    "Élabore une stratégie de déploiement et une feuille de route pour cette architecture.",
    "Construis plusieurs scénarios de migration et compare leurs risques.",
    "Fais une analyse approfondie de cette architecture et un plan d’exécution détaillé.",
    "Élabore un plan d’action pour mon commerce",
    "Construis-moi une feuille de route pour lancer ma boutique",
  ]) assertEquals(effortRaisonnement(q), "high", q);
});

Deno.test("effort : calculs, logique et programmation simple passent en intermédiaire", () => {
  for (const q of [
    "Combien font 15 % de 240 ?",
    "Calcule 15 % de 240.",
    "15 % de 240",
    "Écris une fonction Python qui trie une liste.",
    "Compare ces deux offres.",
  ]) assertEquals(effortRaisonnement(q), "medium", q);
});

Deno.test("effort : la voix reste rapide et les accents ne changent pas le classement", () => {
  assertEquals(effortRaisonnement("Fais un diagnostic complet de cette panne", true), "low");
  for (const q of ["Paul est plus grand que Jean, et Jean est plus grand que Luc. Qui est le plus petit ?", "Complète la suite : 2, 6, 12, 20, 30, …"]) assertEquals(effortRaisonnement(q), "medium", q);
  assertEquals(effortRaisonnement("Fais un diagnostic complet de cette panne"), "high");
});

Deno.test("effort : un mot isolé ne déclenche pas une réflexion coûteuse", () => {
  for (const q of ["et la suite ?", "Définis le mot stratégie", "Définis le processus de la digestion", "Propose plusieurs scénarios de vidéo pour mon anniversaire", "Prépare le repas de ce soir", "mon contrat 2024-2025", "mon numéro est 07-49-94", "quel est le code postal de Bouaké ?", "quel est le programme de la CAN ?", "quels sont les effets et interactions du paracétamol ?", "explique-moi pas à pas comment faire du riz", "quelles sont les conséquences du tabac ?", "la concurrence est forte dans mon quartier", "explique la photosynthèse", "Explique comment fonctionne une API REST.", "c'est logique", "écris un script de vidéo", "il est plus grand que moi", "ouvert du 12/05 au 14/05", "je travaille 24h/24"]) assertEquals(effortRaisonnement(q), "low", q);
});

Deno.test("effort : les vraies tâches difficiles passent en approfondi", () => {
  for (const q of ["corrige mon code", "Fais-moi un business plan pour une boulangerie", "Quelle est la probabilité d'avoir deux six ?", "Résous cette équation : 2x + 3 = 11"]) assertEquals(effortRaisonnement(q), "high", q);
  for (const q of ["il me reste combien si j'ai 5000 et que je dépense 1200, combien reste ?", "12 x 24", "compare ces deux téléphones", "écris une requête SQL"]) assertEquals(effortRaisonnement(q), "medium", q);
});
