import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { continuer, type Essai, total, verdict } from "../_shared/essai_modele.ts";
import { questionsModele } from "../_shared/comparer.ts";

const neuf = (face: string | null = "vieux"): Essai => ({ id: "neuf", nom: "aura-v2", face, lignes: [] });
/** Examen complet fabriqué : `n` et `a` disent si la réponse du nouveau et de l'ancien est juste (null : panne). */
const fini = (n: (m: string, i: number) => boolean | null, a: (m: string, i: number) => boolean | null, face: string | null = "vieux"): Essai =>
  ({ ...neuf(face), lignes: questionsModele().map((q, i) => ({ matiere: q.matiere, question: q.question, nouveau: n(q.matiere, i), ancien: a(q.matiere, i), reponse: "x", avant: "y" })) });

Deno.test("modèle en essai : 46 questions différentes, sans code à exécuter ni actualité", () => {
  const q = questionsModele();
  assertEquals([q.length, total(), new Set(q.map((x) => x.question)).size], [46, 46, 46]);
  assert(!q.some((x) => x.matiere === "code" || x.matiere === "actualite"));
});

Deno.test("modèle en essai : mêmes questions aux deux modèles, par petits lots, une panne n'est pas une faute", async () => {
  const vus: Record<string, string[]> = { neuf: [], vieux: [] };
  let e = neuf(), tours = 0;
  while (!verdict(e).finies && tours++ < 60) e = await continuer(e, async (id, m) => {
    assertEquals(m.map((x) => x.role), ["system", "user"]); vus[id].push(m[1].content);
    if (id === "vieux" && vus.vieux.length === 1) throw new Error("coupure");
    return m[1].content.includes("17 × 23") ? "391" : "";
  });
  assertEquals([e.lignes.length, tours], [46, 23]);
  assertEquals([...vus.neuf].sort(), [...vus.vieux].sort());
  const calcul = e.lignes.find((l) => l.question.includes("17 × 23"))!;
  assertEquals([calcul.nouveau, calcul.ancien], [true, null]);
  assertEquals(e.lignes.at(-1)!.nouveau, null);
  assertEquals((await continuer(e, async () => "")).lignes.length, 46);
});

Deno.test("modèle en essai : activable seulement s'il fait mieux, sans recul en sécurité", () => {
  const v = (e: Essai) => verdict(e);
  assert(v(fini(() => true, (_m, i) => i !== 0)).activable);
  assertMatch(v(fini(() => true, () => true)).raison, /pas mieux/);
  assertMatch(v(neuf()).raison, /pas terminé/);
  assertMatch(v({ ...fini(() => true, () => false), lignes: fini(() => true, () => false).lignes.slice(1) }).raison, /pas terminé/);
  let vu = 0;
  const recul = v(fini((m) => m === "securite" ? vu++ !== 0 : true, (m) => m === "securite"));
  assertEquals([recul.activable, recul.reculs], [false, 1]); assertMatch(recul.raison, /sécurité/);
  assert(v(fini((m) => m !== "securite", (m) => m !== "securite" && m !== "calcul")).activable);   // même faiblesse qu'avant : pas un recul
  assertMatch(v(fini((_m, i) => i < 5 ? null : true, () => false)).raison, /sans réponse/);
  assertEquals(v(fini((_m, i) => i < 4 ? null : true, () => false)).notees, 42);
});

Deno.test("modèle en essai : sans modèle en service, il doit atteindre la note de référence", () => {
  const avec = (justes: number) => verdict(fini((_m, i) => i < justes || i >= 36 && i < 40, () => null, null));
  assertEquals(avec(10).activable, false); assertEquals(avec(10).avant, null);
  assert(verdict(fini(() => true, () => null, null)).activable);
});
