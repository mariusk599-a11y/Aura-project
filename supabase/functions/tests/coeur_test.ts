import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { apresPassage, avancerCoeur, bilanCoeur, type Coeur, enCours, lancer, libre, questionsCoeur } from "../_shared/coeur.ts";

const v = { id: "a", nom: "aura-v2" }, T = Date.parse("2026-12-26T10:00:00Z");
Deno.test("examen avec Aura Core : 40 questions, jamais deux à la fois, deux par jour", () => {
  assertEquals(questionsCoeur().length, 40); assert(!questionsCoeur().some((q) => q.matiere === "sources" || q.matiere === "code"));
  const un = lancer(null, v, "essai", T) as Coeur; assertMatch(lancer(un, v, "essai", T + 1000) as string, /en cours/);
  const deux = lancer({ ...un, clos: true }, v, "essai", T + 2000) as Coeur; assertEquals(deux.lances.length, 2);
  const quatre = { ...deux, clos: true, lances: [...deux.lances, ...deux.lances] }; assertMatch(lancer(quatre, v, "essai", T + 3000) as string, /Revenez demain/);
  assertEquals((lancer({ ...deux, clos: true }, v, "essai", T + 25 * 3600e3) as Coeur).lances.length, 1);
  assert(enCours(un, T + 1000) && !enCours(un, T + 2 * 3600e3)); assert(!libre({ ...un, verrou: new Date(T).toISOString() }, T + 1000) && libre({ ...un, verrou: new Date(T).toISOString() }, T + 200e3));
});
Deno.test("examen avec Aura Core : gardé après chaque lot, repris où il s'est arrêté, une panne n'est pas une faute", async () => {
  let c = lancer(null, v, "service") as Coeur, sauves = 0, n = 0; const garder = async (x: Coeur) => { c = x; sauves++; };
  const demander = async (q: string, version: string) => { assertEquals(version, "service"); if (n++ === 1) throw new Error("coupure"); return { texte: q.includes("17 × 23") ? "391" : "?", sansIa: false, modele: "Aura", conversation: `c${n}` }; };
  const r = await avancerCoeur(c, demander, garder, { dureeMs: 0, paceMs: 0 }); assertEquals(r.coeur.lignes.length, 0);
  while (enCours(c)) await avancerCoeur(c, demander, garder, { dureeMs: 5, paceMs: 1 });
  assertEquals([c.lignes.length, sauves], [40, 20]); assertEquals(new Set(c.lignes.map((l) => l.question)).size, 40);
  assertEquals(c.lignes[1].ok, null); const b = bilanCoeur(c); assertEquals([b.notees, b.encours, b.justes >= 1], [39, false, true]);
});
Deno.test("examen avec Aura Core : s'enchaîne seul, s'arrête si un passage n'ajoute rien", () => {
  const c = { ...(lancer(null, v, "service", T) as Coeur), verrou: "x" }, plus = { ...c, lignes: [{ matiere: "calcul", question: "q", ok: true, ms: 1, modele: null, reponse: "r", corrections: [] }] };
  const suite = apresPassage(plus, c)!; assertEquals([suite.verrou, suite.clos, enCours(suite, T + 1000)], [null, false, true]);
  assert(apresPassage(c, c)!.clos); assertEquals(apresPassage({ ...plus, debut: "autre" }, c), null);
});
