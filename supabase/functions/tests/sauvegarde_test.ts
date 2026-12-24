import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { aEffacer, avancer, type Coffre, decompresser, type Etat } from "../_shared/sauvegarde.ts";

const faux = (o: Partial<Coffre> = {}) => {
  const f = new Map<string, Uint8Array>();
  const c: Coffre = {
    page: (t, b) => Promise.resolve(t === "vide" ? { n: 0, lignes: null, blocs: 0 } : { n: 2, lignes: `{"b":${b}}\n{"é":"ligne"}`, blocs: 400 }),
    essai: (_t, l) => Promise.resolve(l.split("\n").length), ecrire: (n, o) => { f.set(n, o); return Promise.resolve(); }, lire: (n) => Promise.resolve(f.get(n)!), ...o,
  };
  return { c, f };
};
const debut = (): Etat => ({ id: "x", tables: ["messages", "vide"], position: 0, bloc: 0, fichiers: [] });

Deno.test("sauvegarde : toutes les pages de toutes les tables, puis la liste", async () => {
  const { c, f } = faux(); let s = debut(), n = 0, etat = "";
  do { const r = await avancer(c, s); s = { ...s, ...r }; etat = r.etat; } while (etat === "en_cours" && ++n < 10);
  assertEquals([etat, s.fichiers.map((x) => x.nom)], ["terminee", ["x/messages/0000000.jsonl.gz", "x/messages/0000300.jsonl.gz"]]);
  assertEquals(await decompresser(f.get("x/messages/0000300.jsonl.gz")!), '{"b":300}\n{"é":"ligne"}');
  assertEquals(JSON.parse(await decompresser(f.get("x/liste.json.gz")!)).length, 2);
});
Deno.test("sauvegarde : un fichier abîmé ou non restaurable arrête tout", async () => {
  await assertRejects(() => avancer(faux({ lire: () => Promise.resolve(new Uint8Array([1])) }).c, debut()), Error, "différent");
  await assertRejects(() => avancer(faux({ essai: () => Promise.resolve(1) }).c, debut()), Error, "1 lignes restaurables sur 2");
});
Deno.test("sauvegarde : trois copies restent, rien n'est effacé sans copie terminée", () => {
  const c = (etats: string) => etats.split("").map((x, i) => ({ id: i, etat: ({ t: "terminee", e: "echec", c: "en_cours" } as Record<string, string>)[x] })), ids = (s: string) => aEffacer(c(s)).map((x) => x.id);
  assertEquals([ids("tttt"), ids("ctette"), ids("ttt"), ids("ee"), ids("c")], [[3], [2, 5], [], [], []]);
});
