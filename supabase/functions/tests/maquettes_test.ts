import { assert, assertEquals } from "jsr:@std/assert@1";
import { descriptionMaquette, dessinerMaquette, lireMaquette, reponseMaquette, STYLES } from "../_shared/maquettes.ts";

const base = { titre: "Console <b>", chiffres: [{ libelle: "Visites", valeur: 1204 }], styles: [{ base: "nuit" }, { base: "nuit" }, { base: "inconnue", nom: "Mode sombre" }] };
Deno.test("maquettes : le nombre demandé est toujours respecté, sans doublon", () => {
  for (const n of [1, 2, 3, 4]) { const m = lireMaquette(JSON.stringify(base), n)!; assertEquals(m.styles.length, n); assertEquals(new Set(m.styles.map((s) => s.base)).size, n); }
  assertEquals(Object.keys(STYLES).length, 6);
});
Deno.test("maquettes : texte piégé neutralisé, description relue à l'identique, réponse inutilisable refusée", () => {
  const m = lireMaquette("```maquette\n" + JSON.stringify({ ...base, titre: "</script><img src=x onerror=alert(1)>", styles: [{ base: "clair", accent: "red;}body{display:none" }] }) + ",\n```", 3)!;
  const h = dessinerMaquette(m); assert(!h.includes("<img") && !h.includes("display:none") && (h.match(/<\/script>/g) ?? []).length === 2);
  assertEquals(JSON.parse(descriptionMaquette(reponseMaquette(m))), m);
  for (const x of ["", "désolé", "{}", '{"titre":"a"}', "{casse"]) assertEquals(lireMaquette(x, 3), null);
});
