import { assert, assertEquals } from "jsr:@std/assert@1";
import { briques, ELEVE, METHODES_ELEVEES } from "../_shared/registre.ts";
import { nombre } from "../_shared/competences.ts";

Deno.test("registre : 616 briques uniques, bien formées, qui redonnent les 16 813 combinaisons", () => {
  const b = briques(), par = (f: string, t: string) => b.filter((x) => x.famille === f && x.type === t).length;
  assertEquals([b.length, new Set(b.map((x) => x.id)).size], [616, 616]);
  assert(b.every((x) => /^(domaine|methode)-[a-z0-9]+-[a-z0-9-]+$/.test(x.id) && x.nom.length >= 2 && x.nom.length <= 200));
  assertEquals([...new Set(b.map((x) => x.famille))].reduce((n, f) => n + par(f, "domaine") * par(f, "methode"), 0), nombre());
});
Deno.test("registre : chaque sujet sensible existe et demande une personne du métier", () => {
  const b = new Map(briques().map((x) => [x.id, x.risque]));
  for (const [type, l] of [["domaine", ELEVE], ["methode", METHODES_ELEVEES]] as const) for (const [f, ids] of Object.entries(l)) for (const id of ids) assertEquals(b.get(`${type}-${f}-${id}`), "eleve", `${type}-${f}-${id}`);
  assert(briques().every((x) => x.famille !== "administration" || x.risque !== "faible"));
});
