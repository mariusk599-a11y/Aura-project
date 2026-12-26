import { assert, assertEquals } from "jsr:@std/assert@1";
import { cadenceDite, jourLocal, lireLongue, lireTache, prochaineFois, type Tache } from "../_shared/taches.ts";
import { avancerLongue, BUDGET, type Longue, type Moyens } from "../_shared/mission_longue.ts";
import { type Base, faire, magasinDeTache } from "../aura-taches/passage.ts";
import type { Store } from "../_shared/store.ts";

Deno.test("tâches : l'horaire et la consigne sont lus, sans modèle", () => {
  const cas: [string, string, string][] = [
    ["Chaque matin à 7h, résume-moi l'actualité de la Côte d'Ivoire", "chaque jour à 7 h", "Résume-moi l'actualité de la Côte d'Ivoire"],
    ["Tous les lundis à 8h30, donne-moi trois idées de publication pour ma boutique.", "chaque lundi à 8 h 30", "Donne-moi trois idées de publication pour ma boutique."],
    ["Résume-moi les nouvelles du football tous les jours à 18 h", "chaque jour à 18 h", "Résume-moi les nouvelles du football"],
    ["Aura, peux-tu me donner… ", "", ""],
    ["Chaque soir, donne-moi une phrase en anglais à apprendre", "chaque jour à 19 h", "Donne-moi une phrase en anglais à apprendre"],
    ["Demain à 9h, prépare-moi une liste de questions pour mon entretien", "une seule fois à 9 h", "Prépare-moi une liste de questions pour mon entretien"],
    ["Tous les jours à 8 heures du matin, envoie-moi un conseil santé", "chaque jour à 8 h", ""]];
  for (const [m, quand, consigne] of cas) { const h = lireTache(m); if (!quand) { assertEquals(h, null, m); continue; } if (!consigne) continue; assert(h, m); assertEquals([cadenceDite(h), h.consigne], [quand, consigne], m); }
  for (const m of ["Comment faire du sport chaque matin ?", "Je me lève chaque matin à 6h et je suis fatigué, que faire ?", "Fais-moi un programme de sport pour chaque matin", "Donne-moi un menu équilibré pour tous les jours à midi", "Écris un poème sur demain", "Que faire demain à 8h à Abidjan ?", "Chaque jour est une chance", "Rédige un message : la boutique ouvre tous les jours à 8h et ferme tard", "Bonjour", "Demain, prépare-moi un plan"]) assertEquals(lireTache(m), null, m);
});
Deno.test("tâches : la prochaine fois est juste dans chaque fuseau, changement d'heure compris", () => {
  const p = (o: Partial<Parameters<typeof prochaineFois>[0]>, a: string) => prochaineFois({ cadence: "jour", minutes: 420, jour: null, fuseau: "Africa/Abidjan", ...o }, new Date(a)).toISOString();
  assertEquals(p({}, "2026-12-26T06:59:00Z"), "2026-12-26T07:00:00.000Z"); assertEquals(p({}, "2026-12-26T07:00:00Z"), "2026-12-27T07:00:00.000Z");
  assertEquals(p({ fuseau: "Europe/Paris" }, "2027-03-27T07:00:00Z"), "2027-03-28T05:00:00.000Z"); assertEquals(p({ fuseau: "America/Montreal" }, "2026-12-26T23:00:00Z"), "2026-12-27T12:00:00.000Z");
  assertEquals(p({ cadence: "semaine", jour: 1 }, "2026-12-26T10:00:00Z"), "2026-12-28T07:00:00.000Z"); assertEquals(p({ cadence: "une_fois", decalage: 1 }, "2026-12-26T01:00:00Z"), "2026-12-27T07:00:00.000Z");
  assertEquals(jourLocal(new Date("2026-12-26T23:30:00Z"), "Asia/Tokyo"), 0);
});
Deno.test("mission longue : seul un travail trop grand la déclenche", () => {
  assertEquals(lireLongue("Fais une recherche approfondie sur le marché du cacao en Afrique de l'Ouest"), { parties: 5, recherche: true, format: "docx" });
  assertEquals(lireLongue("Écris un guide sur l'élevage de poulets en 8 chapitres, en PDF"), { parties: 8, recherche: false, format: "pdf" }); assertEquals(lireLongue("Rédige un rapport de 10 pages sur l'eau potable")?.parties, 7);
  for (const m of ["Écris une lettre de motivation", "Fais un exposé en 3 parties sur la forêt", "Comment faire une recherche approfondie ?", "Rédige un article de 2 pages sur le riz", "J'ai lu 200 pages hier"]) assertEquals(lireLongue(m), null, m);
});
const PLAN = JSON.stringify({ titre: "Le cacao", parties: [{ titre: "1. La culture", objet: "a", recherche: "culture cacao" }, { titre: "Le prix", objet: "b", recherche: "" }, { titre: "Le commerce", objet: "c", recherche: "export cacao" }] });
const texte = (s: string, fin = "") => `${Array.from({ length: 100 }, (_, i) => `${s}${i}`).join(" ")} ${fin}`;
function moyens(o: Partial<Moyens> = {}) {
  const vu = { appels: 0, recherches: 0, gardes: [] as string[] };
  const m: Moyens = { demander: (x) => { vu.appels++; const u = x[1].content; return Promise.resolve({ coupe: false, texte: !/Partie à écrire/.test(u) ? PLAN : /écrire : 1/.test(u) ? texte("plant", "[2].") : /écrire : 2/.test(u) ? texte("prix", ".") : texte("port", "[1] [3].") }); },
    chercher: (q) => { vu.recherches++; return Promise.resolve([{ title: "Commune", url: "https://a.org/x", content: "c", date: null }, { title: q, url: `https://b.org/${q.length}`, content: "d", date: null }]); }, garder: (d) => { vu.gardes.push(JSON.stringify(d)); return Promise.resolve(); }, continuer: () => true, ...o };
  return { m, vu };
}
const neuve = (): Longue => ({ parties: 3, recherche: true, format: "docx" });
Deno.test("mission longue : plan, parties, sources renumérotées, fichier et preuve", async () => {
  const { m, vu } = moyens(), r = await avancerLongue("Le cacao", neuve(), m); assert(r.fini && r.reussi);
  assertEquals([vu.appels, vu.recherches], [4, 2]); assert(r.message.includes("```fichier\ndocx | ") && r.message.includes("C'est fait") && r.message.includes("3 parties sur 3"), r.message.slice(-300));
  assertEquals(r.sources.map((s) => s.url), ["https://b.org/13", "https://a.org/x", "https://b.org/12"]); assert(/plant99 \[1\]/.test(r.message) && /port99 \[2\] \[3\]/.test(r.message));
});
Deno.test("mission longue : un arrêt reprend sans refaire ; une partie refusée deux fois est annoncée", async () => {
  let n = 0; const a = moyens({ continuer: () => n++ < 1 }), d = neuve(), r1 = await avancerLongue("x", d, a.m); assertEquals(r1.fini, false); assertEquals(a.vu.appels, 2);
  const b = moyens(), r2 = await avancerLongue("x", JSON.parse(a.vu.gardes.at(-1)!), b.m); assert(r2.fini && r2.reussi); assertEquals(b.vu.appels, 2);
  const c = moyens(), vrai = c.m.demander; c.m.demander = async (x, o) => /écrire : 2/.test(x[1].content) ? (c.vu.appels++, { coupe: false, texte: "trop court" }) : await vrai(x, o);
  const r3 = await avancerLongue("x", neuve(), c.m); assert(r3.fini && r3.reussi && /Fait en partie/.test(r3.message) && /Le prix/.test(r3.message) && /2 parties sur 3/.test(r3.message)); assertEquals(c.vu.appels, 5);
});
Deno.test("mission longue : le budget arrête, les parties faites sont rendues", async () => {
  const { m, vu } = moyens(), d = { ...neuve(), appels: BUDGET.appels - 2 }, r = await avancerLongue("x", d, m); assert(r.fini && r.reussi); assertEquals(vu.appels, 2); assert(/1 partie sur 3/.test(r.message) && /Fait en partie/.test(r.message));
  const t = moyens(), q = await avancerLongue("x", { ...neuve(), plan: [{ titre: "Une", objet: "o", recherche: "", etat: "a_faire", texte: "", essais: 0 }], titre: "T", temps: BUDGET.travailMs }, t.m); assert(q.fini && !q.reussi && /pas pu/.test(q.message)); assertEquals(t.vu.appels, 0);
});
const UID = "11111111-1111-4111-8111-111111111111", CID = "22222222-2222-4222-8222-222222222222", MAINTENANT = Date.parse("2026-12-26T07:00:30Z");
const tache = (x: Partial<Tache> = {}): Tache => ({ id: "t", user_id: UID, conversation_id: CID, genre: "programmee", titre: "Le calcul", consigne: "Combien font 12 × 12 ?", cadence: "jour", minutes: 420, jour_semaine: null, fuseau: "Africa/Abidjan", prochaine: "2026-12-26T07:00:00Z", etat: "active", donnees: {}, essais: 0, created_at: "2026-12-26T06:00:00Z", ...x });
function monde(o: { active?: boolean; personne?: boolean } = {}) {
  const ecrits: Record<string, unknown>[] = [], modifs: Record<string, unknown>[] = [];
  const store = { conversation: (u: string) => Promise.resolve(u === UID ? { id: CID, project_id: null } : null), project: () => Promise.resolve(null), createConversation: () => Promise.resolve("neuve"), insertMessage: (r: Record<string, unknown>) => { ecrits.push(r); return Promise.resolve("m"); }, insertSources: () => Promise.resolve(), touchConversation: () => Promise.resolve(), isAdmin: () => Promise.resolve(true), matchLocal: () => Promise.resolve([]), matchNews: () => Promise.resolve([]), profile: () => Promise.resolve(null) } as unknown as Store;
  const base: Base = { modifier: (_, c) => { modifs.push(c); return Promise.resolve(); }, encore: () => Promise.resolve(o.active !== false), personne: () => Promise.resolve(o.personne === false ? null : { id: UID, is_anonymous: false }) };
  return { ecrits, modifs, store, base };
}
Deno.test("aura-taches : la tâche est faite pour sa personne, déposée une fois, puis reprogrammée", async () => {
  const w = monde(), r = await faire(tache(), { ...w, finA: Date.now() + 60_000, maintenant: () => MAINTENANT }); assertEquals(r, "faite", JSON.stringify(w.modifs));
  assertEquals(w.ecrits.length, 1); assert(String(w.ecrits[0].content).startsWith("**⏰ Le calcul**") && String(w.ecrits[0].content).includes("144")); assertEquals([w.ecrits[0].user_id, w.ecrits[0].conversation_id], [UID, CID]);
  assertEquals([w.modifs[0].etat, w.modifs[0].prochaine, w.modifs[0].verrou], ["active", "2026-12-27T07:00:00.000Z", null]);
  const s = magasinDeTache(w.store, { id: UID, is_anonymous: false }); assertEquals(await s.store.isAdmin?.(UID), false);
});
Deno.test("aura-taches : une panne reporte, la troisième est dite ; une tâche arrêtée ne dépose rien", async () => {
  const w = monde({ personne: false }), o = { ...w, finA: Date.now() + 60_000, maintenant: () => MAINTENANT };
  assertEquals(await faire(tache(), o), "reportee"); assertEquals([w.ecrits.length, w.modifs[0].essais, w.modifs[0].prochaine], [0, 1, "2026-12-26T07:05:30.000Z"]);
  assertEquals(await faire(tache({ essais: 2, cadence: "une_fois" }), o), "echec"); assert(/pas pu le faire/.test(String(w.ecrits[0].content))); assertEquals(w.modifs[1].etat, "echec");
  const p = monde({ active: false }); assertEquals(await faire(tache(), { ...p, finA: Date.now() + 60_000, maintenant: () => MAINTENANT }), "arretee"); assertEquals(p.ecrits.length, 0); assertEquals(p.modifs, [{ verrou: null }]);
});
Deno.test("tâches dans la conversation : créée une fois, limites et panne dites, jamais reprogrammée par elle-même", async () => {
  const { handleFiches } = await import("../aura-fiches/fiches.ts"), { ecrits, store } = monde(), crees: Record<string, unknown>[] = [];
  const dire = async (message: string, o: { anonyme?: boolean; rend?: () => Promise<{ id?: string; refus?: string }>; tache?: boolean } = {}) => {
    ecrits.length = 0; const s = Object.assign(Object.create(store), { isAdmin: () => Promise.resolve(false), premiumUntil: () => Promise.resolve("2030-01-01"), userFromJwt: () => Promise.resolve({ id: UID, is_anonymous: o.anonyme ?? false }), rateOk: () => Promise.resolve(true), history: () => Promise.resolve([]), creerTache: (_: string, l: Record<string, unknown>) => { crees.push(l); return (o.rend ?? (() => Promise.resolve({ id: "x" })))(); } });
    await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok", "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: CID, tz: "Africa/Abidjan" }) }), { store: s, allowedOrigin: "*", tache: o.tache })).text();
    return String(ecrits.findLast((x) => x.role === "assistant")?.content ?? "");
  };
  const m = "Chaque matin à 7h, résume-moi l'actualité de la Côte d'Ivoire";
  assert(/C'est programmé.*chaque jour à 7 h \(heure de Abidjan|C'est programmé.*heure d'Abidjan/s.test(await dire(m))); assertEquals([crees.length, crees[0].consigne, crees[0].fuseau, crees[0].conversation_id], [1, "Résume-moi l'actualité de la Côte d'Ivoire", "Africa/Abidjan", CID]);
  assert(/Aura Premium/.test(await dire(m, { anonyme: true }))); assertEquals(crees.length, 1);
  assert(/rien n'est programmé/.test(await dire(m, { rend: () => Promise.reject(new Error("panne")) }))); assert(/déjà 5 tâches/.test(await dire(m, { rend: () => Promise.resolve({ refus: "nombre" }) })));
  assert(/C'est parti/.test(await dire("Fais une recherche approfondie sur le marché du cacao en Afrique de l'Ouest", { anonyme: true }))); assertEquals(crees.at(-1)!.genre, "longue");
  const n = crees.length; await dire("Combien font 12 × 12 ?", { tache: true }); await dire("Combien font 12 × 12 ?"); assertEquals(crees.length, n);
});
Deno.test("e-mail demandé dans la conversation : écrit puis relu, compté une fois", async () => {
  const { handleFiches } = await import("../aura-fiches/fiches.ts"), { resetCatalog } = await import("../_shared/heberge.ts"), { ecrits, store } = monde(), avant = globalThis.fetch; let appels = 0, comptes = 0, contenu = "";
  Deno.env.set("GROQ_API_KEY", "gsk_essai_0000000000000000"); resetCatalog();
  globalThis.fetch = ((u: string | URL | Request, i?: RequestInit) => { const url = String(u instanceof Request ? u.url : u); if (/\/models/.test(url)) return Promise.resolve(Response.json({ data: [{ id: "openai/gpt-oss-120b" }] })); if (!/chat\/completions/.test(url)) return Promise.resolve(new Response("", { status: 503 })); appels++; void i;
    return Promise.resolve(new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: contenu }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`, { headers: { "Content-Type": "text/event-stream" } })); }) as typeof fetch;
  try {
    contenu = "OBJET : Demande de congé vendredi\n\nMonsieur Koné,\n\nJe vous demande un jour de congé vendredi.\n\nCordialement,\n\nMANQUE : rien"; ecrits.length = 0;
    const s = Object.assign(Object.create(store), { isAdmin: () => Promise.resolve(false), userFromJwt: () => Promise.resolve({ id: UID, is_anonymous: true }), rateOk: () => Promise.resolve(true), history: () => Promise.resolve([]), hostedQuota: () => { comptes++; return Promise.resolve(true); } });
    await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok", "Content-Type": "application/json" }, body: JSON.stringify({ message: "Écris un e-mail à mon responsable, Monsieur Koné, pour demander un congé vendredi", conversation_id: CID, tz: "Africa/Abidjan" }) }), { store: s, allowedOrigin: "*" })).text();
    const dit = String(ecrits.findLast((x) => x.role === "assistant")?.content ?? ""); assert(dit.startsWith("**Objet : Demande de congé vendredi**") && !/À vérifier/.test(dit), dit); assertEquals([appels, comptes], [2, 1]);
  } finally { globalThis.fetch = avant; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
});
