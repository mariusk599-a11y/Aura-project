// Conversation orale : interruption et phrase complétée (consignes et historique).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { amorceEcoute, estBruit, repeteContexte } from "../_shared/ecoute.ts";
import { filOral, oralStyle, sansDernierTour, systemOral } from "../aura-fiches/fiches.ts";

Deno.test("interrompue : Aura sait ce qui a été entendu et ne recommence pas", () => {
  const o = oralStyle({ voice: true, interrompu: "Choisissez un quartier passant." });
  assert(o.includes("couper la parole") && o.includes("Choisissez un quartier passant.") && o.includes("Ne répète pas"));
  assert(!oralStyle({ voice: true }).includes("couper la parole"));
  assert(!oralStyle({ interrompu: "x" }).includes("couper la parole"));   // jamais à l'écrit
});
Deno.test("à l'oral, la réponse suit le fil et accepte d'être corrigée", () => {
  const o = oralStyle({ voice: true });
  for (const r of [/Suis le fil/, /Si elle te corrige/, /je ne sais pas/, /j'aimerais/, /Aucune liste/, /35 mots/, /Ne redis jamais/]) assert(r.test(o), String(r));
});
Deno.test("phrase complétée : la première moitié et sa réponse sortent de l'historique", () => {
  const h = [{ role: "user", c: "a" }, { role: "assistant", c: "b" }, { role: "user", c: "Je voudrais ouvrir" }, { role: "assistant", c: "Ouvrir quoi ?" }];
  assertEquals(sansDernierTour(h), h.slice(0, 2));
  assertEquals(sansDernierTour(h.slice(0, 3)), h.slice(0, 2));
  assertEquals(sansDernierTour([]), []);
});
Deno.test("noms locaux : donnés à la transcription en français seulement, jamais pris pour une phrase", () => {
  assert(amorceEcoute("On parle du riz.", "fr").includes("Bouaké") && amorceEcoute("On parle du riz.", "fr").endsWith("On parle du riz."));
  assertEquals(amorceEcoute("Rice.", "en"), "Rice.");
  const recopie = { text: "Abidjan, Yopougon, Cocody", code: "fr", language: "french", confiance: -0.4, silence: 0.3, duree: 2, repetition: 1 };
  assert(estBruit(recopie) || repeteContexte(recopie, amorceEcoute("", "fr")));
});
Deno.test("consignes orales courtes : le grand modèle gratuit tient plusieurs phrases par minute", () => {
  const n = (systemOral() + oralStyle({ voice: true, tone: "amical", lang: "français" })).length;
  assert(n < 4300, `${n} caractères`);
});
Deno.test("fil de l'échange : plus de bonjour, tutoiement constant, questions déjà posées rappelées", () => {
  const h = [{ role: "user", content: "Salut" }, { role: "assistant", content: "Salut ! Quoi de neuf ?" }, { role: "user", content: "Tu peux m'aider ?" }, { role: "assistant", content: "Oui. À quoi servira ton application ?" }];
  const f = filOral(h, "Allô ?", "professionnel");
  assert(f.includes("ne dis plus bonjour") && f.includes("Tutoie") && f.includes("À quoi servira ton application ?") && f.includes("Quoi de neuf ?"));
  assert(filOral([], "Bonjour, pouvez-vous m'aider ?", "professionnel").includes("Vouvoie")); assert(!filOral([], "Bonjour").includes("déjà commencée"));
});
