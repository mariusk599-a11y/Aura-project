import { assert, assertEquals } from "jsr:@std/assert@1";
import { briques } from "../_shared/registre.ts";
import { ORGANISMES, PREUVES } from "../_shared/sources_pilote.ts";

Deno.test("lots 1 et 2 : 150 briques à faible risque, chacune avec un organisme reconnu", () => {
  const b = new Map(briques().map((x) => [x.id, x]));
  assertEquals([PREUVES.length, new Set(PREUVES.map((p) => p.id)).size], [150, 150]);
  for (const p of PREUVES) {
    assertEquals(b.get(p.id)?.risque, "faible", p.id);
    assert(p.url.startsWith("https://") && ORGANISMES[new URL(p.url).hostname], `${p.id} : site non reconnu`);
    assert(p.organisme && p.extrait.length >= 10 && p.extrait.length <= 400 && p.confirme.length >= 5 && p.titre.length >= 3 && p.licence.length >= 2, p.id);
  }
  assert(!Object.keys(ORGANISMES).some((h) => /wiki|blog/.test(h)), "ni encyclopédie ouverte ni blog");
});
