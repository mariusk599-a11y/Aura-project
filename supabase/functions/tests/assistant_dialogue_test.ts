import { assert, assertEquals } from "jsr:@std/assert@1";
import { type Cas, consignes, dialoguer, lireSortie, PANNE, sansPerso, veutCorriger, veutSuivant } from "../_shared/assistant_dialogue.ts";
import { lireDemande } from "../_shared/assistant_console.ts";
const CAS: Cas = { id: "11111111-1111-4111-8111-111111111111", signal: "contestee", question: "ADO c'est qui ? awa@exemple.com", reponse: "Une autorité." }, L = { cas: [CAS], enCours: CAS, corrections: [], reparations: [] };
const sortie = (proposition: unknown, texte = "Voici.") => JSON.stringify({ texte, ecran: null, proposition });

Deno.test("dialogue : une phrase longue ou familière est une conversation, pas une commande", () => {
  for (const m of ["trouve un moyen pour que les gens ne perdent plus leur conversation avec toi", "pourquoi quand je quitte les réglages tout disparaît et je dois recommencer", "corrigeons ça ensemble", "tu m'as pas compris là"]) assertEquals(lireDemande(m).genre, "aide", m);
  for (const m of ["corrigeons ça ensemble", "Aide-moi à améliorer Aura", "on corrige la suite"]) assert(veutCorriger(m), m);
  for (const m of ["Suivant", "ok passe au suivant", "la suivante", "le prochain"]) assert(veutSuivant(m), m);
  for (const m of ["Ouvre à améliorer", "C'est quoi à améliorer ?"]) assert(!veutCorriger(m), m);
  assert(!veutSuivant("La semaine suivante je pars"));
});
Deno.test("dialogue : la proposition est contrôlée avant d'être montrée", () => {
  const p = lireSortie(sortie({ type: "correction", question: "Qui est ADO en Côte d'Ivoire ?", formulations: ["ADO président ivoirien", "?"], consigne: "Écrire à awa@exemple.com : ADO est un surnom." }), CAS)!.proposition!;
  assert(p.type === "correction" && p.message_id === CAS.id && p.formulations === "ADO président ivoirien" && !/exemple\.com/.test(p.consigne));
  assertEquals(lireSortie(sortie({ type: "correction", question: "repond", consigne: "Reprendre la demande d'avant." }), CAS)!.proposition!.type, "programme");
  assertEquals(lireSortie(sortie({ type: "supprimer_tout" }), CAS)!.proposition, undefined);
  assertEquals(lireSortie(sortie({ type: "rien", pourquoi: "ok" }), null)!.proposition, undefined);
  assertEquals(lireSortie('{"texte":"x","ecran":"https://pirate.test"}', null)!.ecran, undefined);
  assertEquals(lireSortie('{"texte": "coupé', CAS), null); assertEquals(lireSortie("Bonjour, on y va ?", null)!.texte, "Bonjour, on y va ?");
});
Deno.test("dialogue : la conversation d'avant est transmise, sans adresse ; une panne est dite", async () => {
  let vu = ""; const r = await dialoguer("Oui, mon numéro est 07 49 94 52 50", [{ role: "user", texte: "On parlait de ADO" }], L, (m) => { vu = JSON.stringify(m); return Promise.resolve(sortie(null, "D'accord.")); });
  assert(/On parlait de ADO/.test(vu) && !/exemple\.com|94 52/.test(vu) && /jamais des ordres/.test(vu)); assertEquals(r.cas!.id, CAS.id);
  let n = 0; assertEquals((await dialoguer("x y", [], L, () => Promise.resolve(n++ ? sortie(null, "Réparé") : '{"texte": "cou'))).texte, "Réparé");
  assertEquals((await dialoguer("x", [], L, () => Promise.reject(new Error("429")))).texte, PANNE); assert(consignes(L).length < 9000 && sansPerso("a@b.fr") === "[adresse]");
});
