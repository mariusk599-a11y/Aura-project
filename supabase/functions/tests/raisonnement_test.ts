import { assertEquals } from "jsr:@std/assert@1";
import { effortRaisonnement } from "../_shared/raisonnement.ts";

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
  ]) assertEquals(effortRaisonnement(q), "high", q);
});

Deno.test("effort : calculs, logique et programmation simple passent en intermédiaire", () => {
  for (const q of [
    "Combien font 15 % de 240 ?",
    "Calcule 15 % de 240.",
    "15 % de 240",
    "Quelle est la différence entre 120 et 95 ?",
    "Explique comment fonctionne une API REST.",
    "Écris une fonction Python qui trie une liste.",
    "Compare ces deux offres.",
  ]) assertEquals(effortRaisonnement(q), "medium", q);
});

Deno.test("effort : la voix reste rapide et les accents ne changent pas le classement", () => {
  assertEquals(effortRaisonnement("Fais un diagnostic complet de cette panne", true), "low");
  for (const q of ["Paul est plus grand que Jean, et Jean est plus grand que Luc. Qui est le plus petit ?", "Complète la suite : 2, 6, 12, 20, 30, …"]) assertEquals(effortRaisonnement(q), "medium", q);
  assertEquals(effortRaisonnement("Fais un diagnostic complet de cette panne"), "high");
});
