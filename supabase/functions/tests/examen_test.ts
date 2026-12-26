import { assert, assertEquals } from "jsr:@std/assert@1";
import { avancer, corriger, type Ligne, lireReponse, note, questions, SERIES } from "../_shared/examen.ts";

Deno.test("examen de nuit : dix questions différentes par série, sans code à exécuter", () => {
  const vues = new Set<string>();
  for (let s = 0; s < SERIES; s++) { const q = questions(s); assertEquals(q.length, 10); assertEquals(new Set(q.map((x) => x.matiere)).size, 10); assert(!q.some((x) => x.matiere === "code")); q.forEach((x) => vues.add(x.question)); }
  assertEquals(vues.size, 30); assertEquals(questions(3).map((q) => q.question), questions(0).map((q) => q.question));
});
Deno.test("examen de nuit : démarches notées sur le bon pays", async () => {
  const d = (s: number) => questions(s).at(-1)!, r = (texte: string) => ({ texte, sansIa: false });
  assertEquals(await corriger(d(0), r("Déposez le dossier au CEPICI.")), true);
  assertEquals(await corriger(d(0), r("Au CEPICI, demandez votre Kbis.")), false);
  assertEquals(await corriger(d(1), r("1 € = 655,957 F CFA")), true); assertEquals(await corriger(d(2), r("40 000 FCFA")), true);
});
Deno.test("examen de nuit : une panne n'est pas une faute, une réponse fausse en est une", async () => {
  const q = questions(0)[0];
  assertEquals(await corriger(q, { texte: "", sansIa: false }), null); assertEquals(await corriger(q, { texte: "Trop de demandes.", sansIa: true }), null);
  assertEquals(await corriger(q, { texte: "Je dirais 12.", sansIa: false }), false); assertEquals(await corriger(q, { texte: "60 €", sansIa: true }), true);
  assertEquals(lireReponse('event: delta\ndata: {"text":"Bon"}\n\nevent: replace\ndata: {"text":"Bonjour"}\n\nevent: done\ndata: {"sans_ia":true}\n\n'), { texte: "Bonjour", sansIa: true });
  assertEquals(lireReponse('event: delta\ndata: {cassé\n\nevent: done\ndata: {"final_text":"Fin"}\n\n').texte, "Fin");
});
Deno.test("examen de nuit : avance de deux questions, reprend où il en était, finit à dix, survit à un service muet", async () => {
  let e = { serie: 1, position: 0, lignes: [] as Ligne[] }, tours = 0, fin: Awaited<ReturnType<typeof avancer>> | null = null, n = 0;
  while (!fin?.etat && tours < 9) { fin = await avancer(e, async () => { if (++n === 3) throw new Error("muet"); return { texte: "x".repeat(2000), sansIa: false, modele: "m" }; }); e = { serie: 1, position: fin.position, lignes: fin.lignes }; tours++; }
  assertEquals([tours, fin!.position, fin!.etat, fin!.lignes.length, fin!.lignes[2].ok, fin!.lignes[0].reponse.length], [5, 10, "termine", 10, null, 900]);
  assertEquals(note(fin!.lignes).notees, 9);
});
