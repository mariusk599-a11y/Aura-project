// « Peux-tu relever un défi ? » : une phrase adressée à Aura n'appelle aucune recherche (photo du 24/12/2026).
import { assert } from "jsr:@std/assert@1";
import { entreNous } from "../aura-fiches/fiches.ts";
Deno.test("phrases adressées à Aura : conversation, sans recherche", () => {
  for (const m of ["peux tu relevé un defis ?", "Peux-tu relever un défi ?", "J'ai un défi pour toi", "On joue ?", "tu aimes la musique ?", "Tu m'entends ?", "Est-ce que tu es là ?", "Peux-tu m'aider ?", "Tu connais une blague ?"]) assert(entreNous(m), m);
});
Deno.test("vraies questions : la recherche reste active", () => {
  for (const m of ["Quels sont les défis de Xi Jinping ?", "Peux-tu m'expliquer la photosynthèse ?", "Quels sont les défis de l'économie chinoise ?", "Tu sais comment refaire un passeport ?", "Qui a inventé le jeu d'échecs ?", "Peux-tu m'aider à comprendre la Constitution de Côte d'Ivoire ?", "Tu penses quoi du match de Didier Drogba ?", "Tu connais les dernières actualités du jeu vidéo ?"]) assert(!entreNous(m), m);
});
