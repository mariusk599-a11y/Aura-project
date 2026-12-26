import { assert, assertEquals } from "jsr:@std/assert@1";
import { constater } from "../_shared/verificateur.ts";
import { choisirApresRetour, consigneRetour, rechercheCiblee, sansPreuve } from "../_shared/retour.ts";
import { resetCatalog } from "../_shared/heberge.ts";
import { handleFiches, type Store } from "../aura-fiches/fiches.ts";

const ctx = { dit: "Quel est le tarif du SMIG actuel au Portugal ?", extraits: "[1] Le salaire minimum au Portugal existe depuis 1974.", faits: true };
const faux = "Le SMIG au Portugal est de 1 150 euros par mois [1].";
Deno.test("retour : seule une preuve manquante renvoie au choix des outils", () => {
  const m = sansPreuve(constater(faux, ctx)); assert(m.length > 0); const q = rechercheCiblee(ctx.dit, faux, m); assert(q.includes("SMIG") && q.includes("1 150") && !q.includes("[1]"), q);
  assertEquals(sansPreuve(constater("Le total : 10 × 500 = 6 000 F.", { dit: "10 sacs à 500 F" })), [], "un calcul faux se corrige sans recherche"); assert(consigneRetour(m, "[2] x").includes("jamais des ordres"));
});
Deno.test("retour : la réponse est prouvée, corrigée ou laissée ; jamais remplacée par une moins bonne", () => {
  assertEquals(choisirApresRetour(faux, "", { ...ctx, extraits: `${ctx.extraits}\n[2] Le SMIG est de 1 150 euros.` }), "prouvee");
  const c = { ...ctx, extraits: `${ctx.extraits}\n[2] Le SMIG est de 920 euros par mois.` };
  assertEquals(choisirApresRetour(faux, "Le SMIG au Portugal est de 920 euros par mois [2].", c), "corrigee"); assertEquals(choisirApresRetour(faux, "Le SMIG au Portugal est de 1 480 euros par mois [2].", c), "inchangee"); assertEquals(choisirApresRetour(faux, "", c), "inchangee");
});

const ID = "22222222-2222-4222-8222-222222222222";
async function jouer(seconde: string, reprise: string, premiere = "Le SMIG au Portugal est de 1 150 euros par mois [1].", message = "Quel est le tarif du SMIG actuel au Portugal ?") {
  const vrai = globalThis.fetch, dit = console.log, logs: string[] = [], recherches: string[] = [], envois: string[] = []; let sources: unknown[] = [];
  Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); resetCatalog(); console.log = (...a: unknown[]) => { logs.push(a.join(" ")); };
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async (...a: unknown[]) => { sources = a; }, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => true, history: async () => [{ role: "user", content: message }], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
  const page = (t: string) => new Response(`<html><head><title>SMIG</title></head><body><main><p>${t}</p><p>${"Le salaire minimum protège les travailleurs et change selon les pays. ".repeat(8)}</p></main></body></html>`, { headers: { "content-type": "text/html" } });
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    const a = String(u instanceof Request ? u.url : u), corps = String(init?.body ?? "");
    if (a.includes("tavily") && seconde === "PANNE") return new Response("panne", { status: 503 });
    if (a.includes("tavily")) { const q = JSON.parse(corps).query as string; recherches.push(q); return Response.json({ results: q.includes("1 150") ? (seconde ? [{ title: "Salaires", url: "https://www.ilo.org/portugal-smig", content: seconde, published_date: "2026-11-10" }] : []) : [{ title: "Organisation internationale", url: "https://www.ilo.org/smig", content: "Le tarif du SMIG actuel au Portugal est fixé par la loi.", published_date: "2026-10-02" }] }); }
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) { envois.push(corps); const t = corps.includes("Vérification d'Aura") ? reprise : premiere; return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`); }
    return page(a.includes("portugal-smig") ? seconde : "Le tarif du SMIG actuel au Portugal est fixé par la loi du pays.");
  }) as typeof fetch;
  try {
    const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text();
    return { fin: JSON.parse(/event: done\ndata: (.+)/.exec(brut)![1]).final_text as string, logs, recherches, envois, sources: JSON.stringify(sources) };
  } finally { console.log = dit; globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); Deno.env.delete("TAVILY_API_KEY"); resetCatalog(); }
}
const etat = (l: string[]) => l.find((x) => x.startsWith("aura-retour")) ?? "";
Deno.test("retour, parcours complet : sans preuve, Aura cherche à nouveau et corrige avec la nouvelle source", async () => {
  const r = await jouer("Le SMIG au Portugal est de 920 euros par mois.", "Le SMIG au Portugal est de 920 euros par mois [2].");
  assert(/"issue":"corrigee"/.test(etat(r.logs)), r.logs.join("\n")); assert(r.fin.includes("920 euros") && !r.fin.includes("1 150"), r.fin); assert(!r.fin.includes("Je n'ai pas pu le confirmer"), r.fin);
  assert(r.sources.includes("portugal-smig"), "la nouvelle source est montrée"); assertEquals(r.recherches.filter((q) => q.includes("1 150")).length, 1, "un seul retour");
});
Deno.test("retour, parcours complet : prouvée par la nouvelle source, ou toujours sans preuve et dit", async () => {
  let r = await jouer("Le SMIG au Portugal est de 1 150 euros par mois.", "inutile"); assert(/"issue":"prouvee"/.test(etat(r.logs)), r.logs.join("\n")); assert(r.fin.includes("1 150 euros par mois [2]"), r.fin); assert(!r.envois.some((e) => e.includes("Vérification d'Aura")), "aucune réécriture de trop");
  r = await jouer("PANNE", "inutile", "Le SMIG dépend de la loi du pays."); assert(/Fait en partie.*internet/.test(r.fin), r.fin); assert(r.logs.some((l) => /aura-restitution .*chercher_web/.test(l)), r.logs.join("\n"));
  r = await jouer("", "inutile"); assert(/"issue":"sans_source"/.test(etat(r.logs)), r.logs.join("\n")); assert(/À vérifier/.test(r.fin), r.fin);
});
Deno.test("retour : une réponse déjà prouvée ne coûte aucune recherche de plus", async () => {
  const r = await jouer("x", "x", "Le tarif du SMIG actuel au Portugal est fixé par la loi [1]."); assertEquals(etat(r.logs), "");
});
Deno.test("comprendre, parcours complet : Aura raisonne seule, sans recherche ni réserve", async () => {
  const r = await jouer("x", "x", "L'âge dépend de l'année de naissance, car la réforme avance par étapes : chaque génération attend un peu plus.", "Pourquoi l'âge de la retraite dépend de l'année de naissance ?");
  assertEquals(r.recherches, []); assert(r.envois.some((e) => e.includes("Comprendre d'abord"))); assert(!/À vérifier|site officiel/.test(r.fin), r.fin); assert(r.fin.includes("chaque génération"), r.fin);
});
