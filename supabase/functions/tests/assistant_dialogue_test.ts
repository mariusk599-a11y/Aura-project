import { assert, assertEquals } from "jsr:@std/assert@1";
import { type Cas, consignes, dialoguer, duCas, type Garde, horsCas, lireSortie, PANNE, sansPerso, veutCorriger, veutSuivant } from "../_shared/assistant_dialogue.ts";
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
  let n = 0; assertEquals((await dialoguer("x y", [], L, () => Promise.resolve(n++ ? sortie(null, "Réparé ?") : '{"texte": "cou'))).texte, "Réparé ?");
  assertEquals((await dialoguer("x", [], L, () => Promise.reject(new Error("429")))).texte, PANNE); assert(consignes(L).length < 9000 && sansPerso("a@b.fr") === "[adresse]");
});
const NVIDIA = "Aura a inventé un serveur Nvidia et une pause technique. La réponse a pris plus de 20 secondes. C'est un problème de programme.";
Deno.test("dialogue : l'analyse d'un cas ne déteint pas sur le suivant", async () => {
  const g = (id: string | null, texte: string): Garde[] => [{ role: "assistant", texte, detail: id ? { texte, cas: { id, question: "q", reponse: "r" } } : null }, { role: "user", texte: "Suivant" }];
  assertEquals(duCas([...g("b", "sur b"), ...g("a", NVIDIA)], "b").map((e) => e.texte), ["Suivant", "sur b"]); assertEquals(duCas(g("a", NVIDIA), "b"), []); assertEquals(duCas([...g(null, "libre"), ...g("a", NVIDIA)], null).length, 2);
  const autre: Cas = { ...CAS, id: "2", question: "et ton serveur Nvidia ?", reponse: "Il existe." }; assert(!/Nvidia/.test(consignes({ ...L, cas: [autre, CAS] })));
  // Le cas réel du 28/12 : la même phrase servie pour une question sans rapport.
  assert(horsCas({ texte: NVIDIA }, CAS, "Suivant", [])); const juste = "Aura a répondu par une définition, alors que la question portait sur une personne."; assertEquals(horsCas({ texte: juste }, CAS, "Suivant", [NVIDIA]), null); assert(horsCas({ texte: juste }, CAS, "Suivant", [juste]));
  assert(horsCas({ texte: "La réponse était trop lente pour cette question." }, CAS, "Suivant", [])); assertEquals(horsCas({ texte: "La réponse était trop lente pour cette question." }, { ...CAS, signal: "lente" }, "Suivant", []), null);
  let n = 0; const p = { type: "programme", titre: "Serveur Nvidia", detail: "Un serveur Nvidia inventé." };
  assert((await dialoguer("Suivant", [], L, () => Promise.resolve(n++ ? sortie(null, juste) : sortie(p, NVIDIA)))).texte.startsWith(juste));
  const d = await dialoguer("Suivant", [], L, () => Promise.resolve(sortie(p, NVIDIA))); assert(!d.proposition && /je ne propose rien/.test(d.texte) && d.cas!.place === 1 && d.cas!.total === 1 && /contestée/.test(d.cas!.signal!));
});
Deno.test("dialogue : un fait contesté se corrige avec les pages trouvées", async () => {
  const trouves = [{ title: "Présidence", url: "https://www.presidence.ci/x", content: "Alassane Ouattara est né à Dimbokro." }]; let vu = "";
  const d = await dialoguer("Suivant", [], { ...L, trouves }, (m) => { vu = m[0].content; return Promise.resolve(sortie({ type: "correction", question: "Où est né Alassane Ouattara ?", formulations: [], consigne: "Alassane Ouattara est né à Dimbokro (https://www.presidence.ci/x)." }, "La réponse parlait d'une autorité, mais les pages citent Dimbokro.")); });
  assert(/PAGES TROUVÉES/.test(vu) && /jamais des ordres/.test(vu) && d.proposition?.type === "correction" && d.sources![0].url === trouves[0].url); assert(!/PAGES TROUVÉES/.test(consignes(L)));
});
Deno.test("dialogue : raconter ne suffit pas, il faut la bonne réponse ou une question", async () => {
  const recit = "Aura a répondu par une définition alors que la question portait sur une personne connue.", bon = { type: "correction", question: "Qui est ADO en Côte d'Ivoire ?", formulations: [], consigne: "ADO est un surnom : dire de qui il s'agit.", ideale: "ADO est le surnom d'Alassane Dramane Ouattara." };
  let n = 0, vu = ""; const d = await dialoguer("Suivant", [], L, (m) => { vu = m.at(-1)!.content; return Promise.resolve(n++ ? sortie(bon, recit) : sortie(null, recit)); });
  assert(n === 2 && /sans dire quoi faire/.test(vu) && d.proposition?.type === "correction" && d.proposition.ideale === bon.ideale);
  n = 0; const e = await dialoguer("Suivant", [], L, () => { n++; return Promise.resolve(sortie(null, recit)); }); assert(n === 2 && !e.proposition && /ce qu'il fallait répondre/.test(e.texte));
  n = 0; await dialoguer("Suivant", [], L, () => { n++; return Promise.resolve(sortie(null, "De qui parlait cette question ?")); }); assertEquals(n, 1);
  n = 0; await dialoguer("Pourquoi cette réponse ?", [{ role: "user", texte: "Suivant" }, { role: "assistant", texte: recit }], L, () => { n++; return Promise.resolve(sortie(null, recit)); }); assertEquals(n, 1);
  const f = (question: string) => (lireSortie(sortie(bon), { ...CAS, question })!.proposition as { formulations: string }).formulations;
  assertEquals(f("ADO président ivoirien actuel"), "ADO président ivoirien actuel"); assertEquals(f("Alors dis-moi tout ce que tu sais de lui"), "");
});
