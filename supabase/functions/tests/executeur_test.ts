import { assert, assertEquals } from "jsr:@std/assert@1";
import { z } from "npm:zod@4.6.7";
import { type Contexte, ErreurOutil, outil, ouvrir, type Resultat } from "../_shared/executeur.ts";
import { OUTILS } from "../_shared/outils.ts";
import type { Store } from "../_shared/store.ts";

const ctx = (store: Record<string, unknown> = {}, o: Partial<Contexte> = {}): Contexte => ({ user: { id: "u1", is_anonymous: true }, store: store as unknown as Store, admin: false, fichiers: true, ...o });
const code = (r: Resultat) => r.ok ? "ok" : r.erreur.code;

Deno.test("exécuteur : entrée stricte, délai, panne et résultat contrôlés, limite par question", async () => {
  const E = z.strictObject({ n: z.number() }), S = z.object({ v: z.number() }), base = { titre: "t", entree: E, sortie: S, effet: "lecture" as const, delai: 40, max: 9 };
  const agir = ouvrir({
    bon: outil({ ...base, max: 2, faire: ({ n }) => ({ v: n }) }), lent: outil({ ...base, faire: () => new Promise<{ v: number }>(() => {}) }),
    casse: outil({ ...base, faire: () => { throw new Error("mot de passe interne"); } }), faux: outil({ ...base, faire: () => ({ v: "x" }) as unknown as { v: number } }),
    prevu: outil({ ...base, faire: () => { throw new ErreurOutil("limite", "Trop pour aujourd'hui."); } }),
  }, ctx());
  assertEquals((await agir("bon", { n: 1 }) as { donnees: unknown }).donnees, { v: 1 });
  assertEquals(code(await agir("bon", { n: 1, user: "autre" })), "entree"); assertEquals(code(await agir("bon", { n: 1 })), "limite");
  assertEquals([code(await agir("lent", { n: 1 })), code(await agir("faux", { n: 1 })), code(await agir("prevu", { n: 1 })), code(await agir("rien", {})), code(await agir("constructor", {}))], ["delai", "sortie", "limite", "inconnu", "inconnu"]);
  const p = await agir("casse", { n: 1 }); assertEquals(code(p), "panne"); assert(!JSON.stringify(p).includes("mot de passe"));   // le détail interne ne sort pas
});
Deno.test("exécuteur : un modèle n'a droit qu'au calcul ; une modification exige l'administrateur et sa confirmation", async () => {
  const agir = ouvrir(OUTILS, ctx());
  assertEquals(Object.entries(OUTILS).filter(([, o]) => o.modele).map(([id]) => id), ["calculer"]); assertEquals(Object.values(OUTILS).filter((o) => o.effet === "modifie").length, 0);
  assertEquals((agir.direct("calculer", { operation: "40*(15000-13500)" }, { origine: "modele" }) as { donnees: unknown }).donnees, { resultat: 60000 });
  for (const id of Object.keys(OUTILS).filter((x) => x !== "calculer")) assertEquals(code(await agir(id, {}, { origine: "modele" })), "refuse", id);
  for (const operation of ["Deno.exit()", "1;2", "x+1", "9".repeat(300)]) assertEquals(code(agir.direct("calculer", { operation })), "entree", operation);
  let fait = 0; const m = { effacer: outil({ titre: "e", entree: z.strictObject({}), sortie: z.null(), effet: "modifie", delai: 50, max: 9, faire: () => { fait++; return null; } }) };
  assertEquals(code(await ouvrir(m, ctx())("effacer", {})), "refuse"); assertEquals(code(await ouvrir(m, ctx({}, { admin: true }))("effacer", {})), "refuse"); assertEquals(code(await ouvrir(m, ctx({}, { confirme: true }))("effacer", {})), "refuse");
  assertEquals(code(await ouvrir(m, ctx({}, { admin: true, confirme: true }))("effacer", {}, { origine: "modele" })), "refuse"); assertEquals(fait, 0);
  assertEquals(code(await ouvrir(m, ctx({}, { admin: true, confirme: true }))("effacer", {})), "ok"); assertEquals(fait, 1);
});
Deno.test("exécuteur : les fichiers et la bibliothèque ne sont lus que pour la bonne personne, avec sa permission", async () => {
  const vus: unknown[] = [], store = { recentFile: (u: string, n: number) => { vus.push([u, n]); return Promise.resolve({ name: "a.pdf", text: "texte" }); }, matchLocal: () => Promise.resolve([{ title: "t", content: "c" }]) };
  assertEquals(code(await ouvrir(OUTILS, ctx(store))("lire_fichier", { max: 200 })), "ok"); assertEquals(vus, [["u1", 200]]);
  assertEquals(code(await ouvrir(OUTILS, ctx(store))("lire_fichier", { max: 200, user: "u2" })), "entree");
  assertEquals(code(await ouvrir(OUTILS, ctx(store, { fichiers: false }))("lire_fichier", { max: 200 })), "refuse"); assertEquals(vus.length, 1);
  assertEquals(code(await ouvrir(OUTILS, ctx(store))("chercher_bibliotheque", { mots: "x", sens: null, max: 500 })), "entree");
});
Deno.test("exécuteur : recherche web, mémoire d'abord, quota ensuite ; fichier vide refusé", async () => {
  const vrai = Deno.env.get("TAVILY_API_KEY"), f = globalThis.fetch; let appels = 0; Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); globalThis.fetch = (() => { appels++; return Promise.reject(new Error("aucun appel attendu")); }) as typeof fetch;
  try {
    const garde = [{ title: "t", url: "https://a.org", content: "c", date: null }];
    const r = await ouvrir(OUTILS, ctx({ webMemoire: () => Promise.resolve(garde), webQuota: () => { throw new Error("non"); } }))("chercher_web", { demande: "prix du riz" }); assert(r.ok); assertEquals((r.donnees as { resultats: unknown }).resultats, garde);
    assertEquals(code(await ouvrir(OUTILS, ctx({ webMemoire: () => Promise.resolve(null), webQuota: () => Promise.resolve(false) }))("chercher_web", { demande: "prix du riz" })), "limite"); assertEquals(appels, 0);
  } finally { globalThis.fetch = f; if (vrai) Deno.env.set("TAVILY_API_KEY", vrai); else Deno.env.delete("TAVILY_API_KEY"); }
  const agir = ouvrir(OUTILS, ctx()); assertEquals(code(await agir("fabriquer_fichier", { format: "exe", contenu: "x".repeat(50) })), "entree"); assertEquals(code(await agir("fabriquer_fichier", { format: "pdf", contenu: "" })), "entree");
});
