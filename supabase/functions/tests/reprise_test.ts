import { assert, assertEquals } from "jsr:@std/assert@1";
import { z } from "npm:zod@4.6.7";
import { type Contexte, ErreurOutil, outil, type Outil, ouvrir, type Resultat } from "../_shared/executeur.ts";
import { OUTILS } from "../_shared/outils.ts";
import { diagnostiquer, type Limites, LIMITES, reprendre } from "../_shared/reprise.ts";
import type { Store } from "../_shared/store.ts";

const ctx = (store: Record<string, unknown> = {}, o: Partial<Contexte> = {}): Contexte => ({ user: { id: "u1", is_anonymous: true }, store: store as unknown as Store, admin: false, fichiers: true, ...o });
const base = { titre: "t", entree: z.strictObject({ n: z.number() }), sortie: z.object({ v: z.number() }), effet: "lecture" as const, delai: 40, max: 9 };
const lancer = (o: Record<string, Outil>, c = ctx(), limites?: Limites, arrete?: () => boolean) => reprendre(ouvrir(o, c), o, { limites, arrete, pause: () => Promise.resolve() });
const v = (r: Resultat) => r.ok ? (r.donnees as { v: number }).v : r.erreur.code;
/** Échoue `k` fois, puis réussit. */
const apres = (k: number, e: () => Error, plus: Partial<Outil> = {}) => { const s = { n: 0 }; return { s, o: { ...outil({ ...base, faire: ({ n }) => { if (s.n++ < k) throw e(); return { v: n }; } }), ...plus } as Outil }; };

Deno.test("recovery : chaque erreur a sa cause, et la cause décide", () => {
  assertEquals([{ code: "panne", statut: 503 }, { code: "panne" }, { code: "panne", statut: 429 }, { code: "panne", statut: 401 }, { code: "panne", statut: 432 }, { code: "delai" }, { code: "limite" }, { code: "refuse" }, { code: "inconnu" }, { code: "entree" }, { code: "sortie" }].map((e) => diagnostiquer(e as never)),
    ["passagere", "passagere", "surcharge", "indisponible", "indisponible", "lente", "limite", "interdit", "interdit", "entree", "defaut"]);
});
Deno.test("recovery : panne passagère réparée au second essai ; panne durable arrêtée après deux essais", async () => {
  const a = apres(1, () => new Error("service : HTTP 503")), b = apres(9, () => new Error("coupure réseau")), agir = lancer({ a: a.o, b: b.o });
  assertEquals(v(await agir("a", { n: 5 })), 5); assertEquals(v(await agir("b", { n: 5 })), "panne"); assertEquals([a.s.n, b.s.n], [2, 2]);
  assertEquals(agir.reprises.map((r) => [r.outil, r.cause, r.essais, r.issue]), [["a", "passagere", 2, "reparee"], ["b", "passagere", 2, "arretee"]]); assertEquals(agir.faits, ["a"]);
});
Deno.test("recovery : refus, limite, clé refusée et demande identique ne sont jamais relancés", async () => {
  for (const e of [() => new ErreurOutil("refuse", "non"), () => new ErreurOutil("limite", "demain"), () => new Error("x : HTTP 401"), () => new ErreurOutil("entree", "illisible")]) { const a = apres(9, e), agir = lancer({ a: a.o }); assert(!(await agir("a", { n: 1 })).ok); assertEquals(a.s.n, 1); assertEquals(agir.reprises[0].issue, "arretee"); }
  const m = apres(9, () => new Error("HTTP 503")), unique = apres(9, () => new Error("HTTP 503"), { max: 1 });
  await reprendre(ouvrir({ a: { ...m.o, modele: true } }, ctx()), { a: m.o })("a", { n: 1 }, { origine: "modele" }); await lancer({ a: unique.o })("a", { n: 1 }); assertEquals([m.s.n, unique.s.n], [1, 1]);
});
Deno.test("recovery : une action qui modifie n'est jamais faite deux fois", async () => {
  const a = apres(9, () => new Error("HTTP 503"), { effet: "modifie", secours: () => ({ outil: "a", entree: { n: 2 }, lire: () => ({ v: 1 }) }) }), agir = lancer({ a: a.o }, ctx({}, { admin: true, confirme: true }));
  assertEquals(v(await agir("a", { n: 1 })), "panne"); assertEquals(a.s.n, 1);
});
Deno.test("recovery : demande adaptée, puis autre outil, sans jamais passer outre un refus", async () => {
  const vus: number[] = [], lent = { ...outil({ ...base, faire: ({ n }) => { vus.push(n); return n > 3 ? new Promise<{ v: number }>(() => {}) : { v: n }; } }), adapter: (e: { n: number }, c: string) => c === "lente" ? { n: 2 } : null } as unknown as Outil;
  const agir = lancer({ lent }); assertEquals(v(await agir("lent", { n: 9 })), 2); assertEquals(vus, [9, 2]); assertEquals([agir.reprises[0].cause, agir.reprises[0].issue], ["lente", "adaptee"]);
  const secours = () => ({ outil: "b", entree: { n: 7 }, lire: (s: unknown) => s }), b = apres(0, () => new Error()), mort = apres(9, () => new Error("HTTP 403"), { secours } as Partial<Outil>), non = apres(9, () => new ErreurOutil("refuse", "non"), { secours } as Partial<Outil>);
  const x = lancer({ mort: mort.o, non: non.o, b: b.o }); assertEquals(v(await x("mort", { n: 1 })), 7); assertEquals(x.reprises[0].issue, "remplacee"); assertEquals(v(await x("non", { n: 1 })), "refuse"); assertEquals(b.s.n, 1);
});
Deno.test("recovery : nombre de reprises, temps total et arrêt demandé sont respectés", async () => {
  const a = apres(99, () => new Error("HTTP 500")), agir = lancer({ a: a.o }, ctx(), { essais: 2, reprises: 2, temps: 5000 }); for (let i = 0; i < 4; i++) await agir("a", { n: 1 }); assertEquals(a.s.n, 6);   // 4 appels + 2 reprises
  const b = apres(99, () => new Error("HTTP 500")); await lancer({ b: b.o }, ctx(), { essais: 5, reprises: 9, temps: 0 })("b", { n: 1 }); assertEquals(b.s.n, 1);
  const c = apres(99, () => new Error("HTTP 500")); await lancer({ c: c.o }, ctx(), LIMITES, () => true)("c", { n: 1 }); assertEquals(c.s.n, 1);
  const lent = outil({ ...base, delai: 5000, faire: () => new Promise<{ v: number }>(() => {}) }), t = Date.now(); assert(!(await lancer({ lent }, ctx(), { essais: 2, reprises: 2, temps: 500 })("lent", { n: 1 }, { delai: 100 })).ok); assert(Date.now() - t < 900);
});
Deno.test("recovery : vraie recherche web, quota compté une fois, bibliothèque en remplacement sauf actualité", async () => {
  const cle = Deno.env.get("TAVILY_API_KEY"), f = globalThis.fetch, dns = Deno.resolveDns; Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); Deno.resolveDns = (() => Promise.resolve(["93.184.216.34"])) as typeof Deno.resolveDns;
  let appels = 0, quota = 0, casse = 1; const store = { webQuota: () => { quota++; return Promise.resolve(true); }, matchLocal: () => Promise.resolve([{ title: "Karité", url: "https://a.org/k", content: "Le karité pousse au nord." }]) };
  globalThis.fetch = (() => { appels++; return Promise.resolve(appels <= casse ? new Response("", { status: 503 }) : Response.json({ results: [{ title: "T", url: "https://b.org/x", content: "c" }] })); }) as typeof fetch;
  const chercher = async (plus = {}) => { appels = 0; quota = 0; const agir = lancer(OUTILS, ctx(store)), r = await agir("chercher_web", { demande: "où pousse le karité", memoire: false, ...plus }); return { urls: r.ok ? (r.donnees as { resultats: { url: string }[] }).resultats.map((x) => x.url) : r.erreur.code, issue: agir.reprises[0]?.issue }; };
  try {
    assertEquals(await chercher(), { urls: ["https://b.org/x"], issue: "reparee" }); assertEquals([appels, quota], [2, 1]);
    casse = 99; assertEquals(await chercher(), { urls: ["https://a.org/k"], issue: "remplacee" });
    assertEquals(await chercher({ changeant: true }), { urls: "panne", issue: "arretee" }); assertEquals([appels, quota], [2, 1]);
  } finally { globalThis.fetch = f; Deno.resolveDns = dns; if (cle) Deno.env.set("TAVILY_API_KEY", cle); else Deno.env.delete("TAVILY_API_KEY"); }
});
