import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { avancerBanc, type Banc, bilanBanc, type Config, libreBanc, lireBanc, noter, nouveauBanc, ordre, type QuestionBanc, resteJour, restantes, verifierQuestions } from "../_shared/banc.ts";

const Q: QuestionBanc[] = ["a", "b", "c"].map((id) => ({ id, matiere: id === "c" ? "logique" : "savoir", question: `Question ${id}`, regle: { tous: ["juste"] } }));
const m = { fournisseur: "groq", modele: "openai/gpt-oss-120b" }, T = Date.parse("2026-12-27T10:00:00Z");
const rep = (texte: string, sansIa = false, modele: string | null = "Aura (Groq · openai/gpt-oss-120b)") => ({ texte, sansIa, modele });

Deno.test("banc : configuration lue seulement avec la clé du serveur", () => {
  const h = (c: string, x = "groq:openai/gpt-oss-120b") => new Headers({ "x-banc": c, "x-banc-modele": x });
  assertEquals(lireBanc(h("B"), true), { config: "B", modele: m }); assertEquals(lireBanc(h("B"), false), null);
  assertEquals(lireBanc(h("A"), true), null); assertEquals(lireBanc(h("C", "groq"), true), null); assertEquals(lireBanc(new Headers(), true), null);
});
Deno.test("banc : règles écrites en données", async () => {
  const n = (regle: QuestionBanc["regle"], t: string) => noter({ id: "x", matiere: "m", question: "q", regle }, rep(t));
  assertEquals([await n({ tous: ["\\bete\\b"] }, "L'Été arrive"), await n({ tous: ["oui"], aucun: ["peut-etre"] }, "Oui, peut-être"), await n({ motsMax: 3 }, "un deux trois quatre")], [true, false, false]);
  assertEquals([await n({ json: ["nom"] }, '```json\n{"nom":"Awa"}\n```'), await n({ json: ["nom"] }, 'Voici : {"nom":"Awa"}'), await n({ json: ["age"] }, '{"nom":"Awa"}')], [true, false, false]);
  assertEquals(await noter(Q[0], rep("", true, null)), null);
});
Deno.test("banc : questions contrôlées avant toute dépense", () => {
  assertEquals(verifierQuestions(Q), null); assertMatch(verifierQuestions([])!, /Aucune/); assertMatch(verifierQuestions([Q[0], Q[0]])!, /même identifiant/);
  assertMatch(verifierQuestions([{ ...Q[0], regle: {} }])!, /incomplète/); assertMatch(verifierQuestions([{ ...Q[0], regle: { tous: ["("] } }])!, /illisible/);
});
Deno.test("banc : ordre mélangé, stable pour un passage, complet", () => {
  const o = (p: number) => ordre(Q, p).map((x) => x.q.id + x.c).join(); assertEquals(o(1), o(1)); assert(o(1) !== o(2)); assertEquals(new Set(ordre(Q, 1).map((x) => x.q.id + x.c)).size, 9);
});
Deno.test("banc : avance une question à la fois, s'arrête à la limite du jour, reprend, finit", async () => {
  let b = nouveauBanc(1, m, 4, T); const vus: string[] = [], demander = async (q: string, c: Config) => { vus.push(q + c); return rep(c === "A" ? "faux" : "juste"); };
  for (let i = 0; i < 5; i++) b = await avancerBanc(b, Q, demander, T + i);
  assertEquals([b.lignes.length, b.arret, vus.length, resteJour(b, T + 10)], [4, "limite du jour", 4, 0]);
  for (let i = 0; i < 4; i++) b = await avancerBanc({ ...b, arret: null }, Q, demander, T + 25 * 3600e3 + i);
  b = await avancerBanc({ ...b, arret: null }, Q, demander, T + 50 * 3600e3);
  assertEquals([b.lignes.length, b.arret, new Set(vus).size, restantes(b, Q).length], [9, "termine", 9, 0]);
  const r = bilanBanc(b, Q); assertEquals([r.comparees, r.A, r.B, r.C, r.AversB.gagnees.length, r.AversB.perdues.length, r.matieres.logique.total], [3, 0, 3, 3, 3, 0, 1]);
});
Deno.test("banc : panne jamais comptée fausse ; autre modèle refusé ; plafond et verrou", async () => {
  const b: Banc = nouveauBanc(1, m, 500, T); assertEquals(b.parJour, 60);
  const panne = await avancerBanc(b, Q, () => Promise.reject(new Error("429")), T); assertEquals([panne.lignes.length, panne.arret], [0, "modèle indisponible"]);
  const encore = await avancerBanc({ ...panne, arret: null }, Q, async () => rep("", true, null), T); assertEquals([encore.lignes.length, encore.lignes[0].ok, encore.arret, encore.echec], [1, null, null, null]);
  assertEquals(bilanBanc(encore, Q).comparees, 0);
  const autre = await avancerBanc(b, Q, async () => rep("juste", false, "Aura (Gemini · x)"), T); assertEquals([autre.lignes.length, autre.arret], [0, "un autre modèle a répondu"]);
  assertEquals((await avancerBanc(b, Q, async () => rep("juste", true, null), T)).lignes[0].ok, true);   // réponse exacte d'Aura Core sans modèle : elle compte
  assert(!libreBanc({ ...b, verrou: new Date(T).toISOString() }, T + 1000) && libreBanc({ ...b, verrou: new Date(T).toISOString() }, T + 181e3));
});
