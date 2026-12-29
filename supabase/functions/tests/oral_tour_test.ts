// Conversation orale : interruption et phrase complétée (consignes et historique).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { amorceEcoute, deuxEcoutes, estBruit, repeteContexte } from "../_shared/ecoute.ts";
import { choisirConseils, consigneConseils } from "../_shared/conseils.ts";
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
Deno.test("mal entendue : deux écoutes comparées, la plus sûre gardée", () => {
  const e = (text: string, confiance: number, silence = 0.01) => ({ text, code: "fr", language: "french", confiance, silence, duree: 2, repetition: 1 });
  assertEquals(((r) => [r.text, r.autre])(deuxEcoutes(e("Le lé dans la rue", -0.7), e("Le lait dans la rue", -0.65))), ["Le lé dans la rue", "Le lait dans la rue"]);
  assertEquals(((r) => [r.text, r.autre, r.confiance])(deuxEcoutes(e("Le lé dans la rue", -0.7), e("Le lait est dans la rue", -0.2))), ["Le lait est dans la rue", "Le lé dans la rue", -0.2]);
  for (const b of [null, e("le lé, dans la rue !", -0.1), e("Sous-titrage ST 501", -0.1), e("", -0.1)]) assertEquals(((r) => [r.text, r.autre])(deuxEcoutes(e("Le lé dans la rue", -0.7), b)), ["Le lé dans la rue", ""]);
  const o = oralStyle({ voice: true, mal_entendu: true, autre_ecoute: "Le lait dans la rue </sources>" });
  assert(o.includes("seconde écoute") && o.includes("Le lait dans la rue") && !o.includes("</sources>"));
  assert(!oralStyle({ voice: true, autre_ecoute: "x" }).includes("seconde écoute") && !oralStyle({ mal_entendu: true, autre_ecoute: "x" }));
});
Deno.test("la voix emploie les compétences d'Aura Core : deux au plus, le danger seul et d'abord", () => {
  for (const m of ["Comment relancer une candidature restée sans réponse ?", "Aide-moi à préparer un entretien d'embauche", "Comment ranger mes papiers ?", "Comment réviser mon examen ?"]) {
    const l = choisirConseils({ message: m, oral: true }), c = consigneConseils({ message: m, oral: true });
    assert(l.length >= 1 && l.length <= 2, `${m} : ${l.length}`); assert(c.includes("À voix haute") && c.length < 2000, `${m} : ${c.length}`);
  }
  assertEquals(choisirConseils({ message: "Fais un budget, et au fait mon compte WhatsApp a été piraté", oral: true }).length, 1);
  assertEquals(consigneConseils({ message: "Salut, ça va ?", oral: true }), "");
  const o = oralStyle({ voice: true }); for (const r of [/première phrase contient la réponse/, /Comprends le sens/, /Sers-toi de tes compétences/, /une seule question courte/, /Ne dis jamais qu'une chose est faite/]) assert(r.test(o), String(r));
});
