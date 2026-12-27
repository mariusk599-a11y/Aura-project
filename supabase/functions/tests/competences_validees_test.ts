import { assert, assertEquals } from "jsr:@std/assert@1";
import { choisirCompetence, toutes, trouver } from "../_shared/competences.ts";
import { lirePubliees, retenir, retenue } from "../_shared/competences_validees.ts";
import { briques } from "../_shared/registre.ts";
import { SupabaseStore } from "../_shared/store.ts";

const TOUT = new Set(briques().map((b) => b.id)), sans = (...x: string[]) => new Set([...TOUT].filter((i) => !x.includes(i)));
Deno.test("compétence non validée : reconnue, mais son contenu est retiré ; validée, elle revient seule", () => {
  const f = choisirCompetence("Mon bébé a de la fièvre, que faire ?")!, [fam, d, m] = f.id.split("-");
  assertEquals(retenir(f, TOUT), f); for (const p of [`domaine-${fam}-${d}`, `methode-${fam}-${m}`]) { const r = retenir(f, sans(p)); assertEquals([r.id, r.fiche, r.retenue], [f.id, "", "sensible"]); }
});
Deno.test("registre illisible : seuls les sujets sensibles sont retenus ; registre vide : tout est retenu", () => {
  const sensibles = new Set(briques().filter((b) => b.risque === "eleve").map((b) => b.id)); let n = 0;
  for (const f of toutes()) { const [a, d, m] = f.id.split("-"), attendu = sensibles.has(`domaine-${a}-${d}`) || sensibles.has(`methode-${a}-${m}`); if (attendu) n++; if ((retenue(f.id, null) !== null) !== attendu || !retenue(f.id, new Set())) throw new Error(f.id); }
  assert(n > 0); assertEquals(retenue("ma-fiche-a-moi", new Set()), null, "fiche écrite par l'administrateur");
});
Deno.test("lecture du registre : par pages, une erreur n'est pas prise pour un registre vide", async () => {
  const ids = Array.from({ length: 2300 }, (_, i) => ({ id: `x${i}` })), db = (error: unknown) => ({ from: () => { const o: Record<string, unknown> = {}; for (const k of ["select", "eq", "order"]) o[k] = () => o; o.range = async (a: number, b: number) => error ? { data: null, error } : { data: ids.slice(a, b + 1), error: null }; return o; } });
  assertEquals((await lirePubliees(db(null))).size, 2300); let e = ""; await lirePubliees(db({ message: "panne" })).catch((x) => { e = x.message; }); assertEquals(e, "panne");
});
Deno.test("le magasin applique le registre : contenu absent quand la partie n'est pas publiée", async () => {
  const o = (lignes: unknown[]) => { const q: Record<string, unknown> = {}; for (const k of ["select", "eq", "order"]) q[k] = () => q; q.limit = q.range = async () => ({ data: lignes, error: null }); return q; };
  const f = choisirCompetence("Mon bébé a de la fièvre, que faire ?")!, d = f.id.split("-").slice(0, 2).join("-");
  // deno-lint-ignore no-explicit-any
  const s = new SupabaseStore({ from: (t: string) => o(t === "aura_skill_catalog" ? [...sans(`domaine-${d}`)].map((id) => ({ id })) : []) } as any);
  const r = await s.competence("Mon bébé a de la fièvre, que faire ?"); assertEquals([r?.id, r?.fiche, r?.retenue], [f.id, "", "sensible"]);
  const ok = await s.competence("Écris un devis pour une cliente qui veut refaire sa peinture"); assert(ok && !ok.retenue && ok.fiche.length > 50 && trouver(ok.id));
});
