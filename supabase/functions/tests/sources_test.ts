import { assert, assertEquals } from "jsr:@std/assert@1";
import { briques } from "../_shared/registre.ts";
import { GROUPES } from "../_shared/metiers_revue.ts";
import { ORGANISMES, PREUVES } from "../_shared/sources_pilote.ts";

Deno.test("lots 1 à 7 : 610 briques, chacune avec un organisme reconnu", () => {
  const b = new Map(briques().map((x) => [x.id, x]));
  assertEquals([PREUVES.length, new Set(PREUVES.map((p) => p.id)).size], [610, 610]);
  for (const p of PREUVES) {
    assert(b.has(p.id), p.id);
    assert(p.url.startsWith("https://") && ORGANISMES[new URL(p.url).hostname], `${p.id} : site non reconnu`);
    assert(p.organisme && p.extrait.length >= 10 && p.extrait.length <= 400 && p.confirme.length >= 5 && p.titre.length >= 3 && p.licence.length >= 2, p.id);
  }
  assert(!Object.keys(ORGANISMES).some((h) => /wiki|blog/.test(h)), "ni encyclopédie ouverte ni blog");
});

Deno.test("risque élevé : les 65 briques ont une source et un métier pour les relire", () => {
  const eleve = briques().filter((x) => x.risque === "eleve").map((x) => x.id).sort(), relues = GROUPES.flatMap((g) => g.fiches.map((f) => f.id)).sort();
  assertEquals([eleve.length, relues], [65, eleve]);
  const sourcees = new Set(PREUVES.map((p) => p.id)); assertEquals(eleve.filter((id) => !sourcees.has(id)), []);
  assertEquals(new Set(GROUPES.map((g) => g.cle)).size, 18);
});
