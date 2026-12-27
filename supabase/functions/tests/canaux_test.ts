// Une même demande, à l'écrit et à l'oral : Aura Core doit passer par les mêmes étapes. Seule la forme change.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { estSerieux, handleFiches, reasoningEffort } from "../aura-fiches/fiches.ts";
import { resetCatalog } from "../_shared/heberge.ts";
import type { Store } from "../_shared/store.ts";
import { codeErreur, ouvrirTrace, type TraceDemande } from "../_shared/trace.ts";

const RIZ = "J'ai 640 000 francs, j'achète 25 sacs de riz à 18 400 francs et je paie 35 000 francs de transport. Combien me reste-t-il ?";
const PLAN = JSON.stringify({ but: "Trouver l’argent restant", difficulte: 2, recherches: [], points: [], calculs: [{ nom: "reste", operation: "640000 - 25*18400 - 35000" }] });
type Vu = { trace: TraceDemande; texte: string; deltas: string; envois: { messages: { role: string; content: string }[]; reasoning_effort?: string }[]; brut: string };
async function demander(message: string, voice: boolean, repondre: (n: number, corps: string) => string | null, panne = false, fiche: unknown = null): Promise<Vu> {
  const vrai = globalThis.fetch, dns = Deno.resolveDns, envois: Vu["envois"] = []; let trace: TraceDemande | null = null, n = 0;
  Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog(); Deno.resolveDns = (async () => ["93.184.216.34"]) as unknown as typeof Deno.resolveDns;
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    const corps = String(init?.body ?? "{}"); envois.push(JSON.parse(corps));
    const plan = /calculs/.test(JSON.parse(corps).messages[0].content) && /JSON/.test(JSON.parse(corps).messages[0].content), r = plan ? PLAN : repondre(n++, corps);
    if (r === null) return new Response("{}", { status: 500 });
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: r } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  const s = { userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), isAdmin: async () => false, rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => "c1", insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => fiche, hostedQuota: async () => true, webQuota: async () => false, history: async () => [{ role: "user", content: message }], profile: async () => null, memories: async () => [], safety: async () => {}, tracer: async (_c: string, _m: string, d: TraceDemande) => { trace = d; if (panne) throw new Error("table absente"); return "AURA-TRACE-2026-000001"; } } as unknown as Store;
  try {
    const res = await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, ...(voice ? { voice, lang: "français" } : {}) }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch });
    const brut = await res.text(), lire = (e: string) => [...brut.matchAll(new RegExp(`^event: ${e}\\ndata: (.+)$`, "gm"))].map((m) => JSON.parse(m[1]));
    return { trace: trace!, brut, envois, deltas: lire("delta").map((x) => x.text).join(""), texte: lire("done").at(-1)?.final_text ?? lire("texte").at(-1)?.text ?? lire("delta").map((x) => x.text).join("") };
  } finally { globalThis.fetch = vrai; Deno.resolveDns = dns; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
}

Deno.test("canaux : même calcul à l'écrit et à l'oral → même plan, même calculateur, même effort", async () => {
  const [e, o] = [await demander(RIZ, false, () => "Il te reste 145 000 francs."), await demander(RIZ, true, () => "Il te reste 145 000 francs.")];
  assertEquals([e.trace.canal, o.trace.canal], ["ecrit", "oral"]);
  for (const k of ["intentions", "plan", "effort", "metier", "outils", "chemin", "issue"] as const) assertEquals(o.trace[k], e.trace[k], k);
  assertEquals(o.trace.plan?.calculs, 1); assert(o.trace.outils.includes("calculer"));
  assert(o.envois.some((x) => x.messages.some((m) => /145\s?000/.test(m.content))), "le résultat exact n'est pas donné au modèle");
});
Deno.test("canaux : à l'oral, un résultat faux n'est jamais prononcé", async () => {
  const corrige = await demander(RIZ, true, (n) => n === 0 ? "Il te reste 150 000 francs." : "Il te reste 145 000 francs.");
  assert(/145 000/.test(corrige.texte) && !/150 000/.test(corrige.brut), corrige.brut);
  const tetu = await demander(RIZ, true, () => "Il te reste 150 000 francs."); assert(/145 000/.test(tetu.texte) && !/150 000/.test(tetu.brut), tetu.brut);
});
Deno.test("canaux : la conversation simple garde sa vitesse à l'oral", async () => {
  for (const m of ["Je suis content de te parler ce soir", "Raconte-moi ta journée"]) assert(!estSerieux(m), m);
  for (const m of [RIZ, "Un escargot monte 4 mètres le jour et glisse de 3 mètres la nuit. Le puits fait 12 mètres. Quel jour sort-il ?"]) assert(estSerieux(m), m);
  assertEquals(reasoningEffort("Entre 1990, 2000 et 2010, que s'est-il passé en Afrique ?"), "low");
  const r = await demander("Je suis content de te parler ce soir", true, () => "Moi aussi, vraiment !"); assertEquals(r.envois.length, 1); assert(r.deltas.includes("Moi aussi"), "réponse simple retenue");
});
Deno.test("trace : ni texte, ni nombre, ni secret de la conversation ; erreurs réduites à un code", async () => {
  const r = await demander("Je m'appelle Zoulabra et je vends 25 sacs à 18 400 francs, 35 000 francs de transport. Combien au total ?", true, (n) => n ? "Zoulabra, 145 000." : null);
  const t = JSON.stringify(r.trace); assert(!/Zoulabra|18\s?400|35\s?000|transport|sacs/i.test(t), t); assert(r.trace.erreurs.every((x) => /^(modele|outil):[a-z_0-9 ]+$/.test(x)), t);
  assert(r.trace.appels.length > 0 && r.trace.ressources.jetons > 0 && r.trace.ressources.ms >= 0, t);
  assertEquals([codeErreur(new Error("groq/x : HTTP 429")), codeErreur(new Error("Awa a dit bonjour")), codeErreur(new Error("délai total dépassé"))], ["http_429", "panne", "delai"]);
  const s = ouvrirTrace("ecrit"); s.infos.constats.push({ controle: "calculs", etat: "reserve" }, { controle: "calculs", etat: "ok" }); const c = s.clore({ chemin: "x", competence: null, modele: "Aura (Groq · y)", sources: 0, durees: {}, ms: 1 }); assertEquals([c.verifications.calculs, c.issue], ["reserve", "reserve"]);
});
Deno.test("trace : si son enregistrement échoue, la réponse part quand même", async () => {
  const r = await demander(RIZ, true, () => "Il te reste 145 000 francs.", true); assert(r.trace && r.brut.includes("event: done") && /145 000/.test(r.texte), r.brut);
  const ok = await demander(RIZ, true, () => "Il te reste 145 000 francs."); assert(!ok.brut.includes("AURA-TRACE"), "numéro montré à un visiteur");
});
Deno.test("cache : la partie fixe des consignes vient en premier, ce qui change vient après", async () => {
  const { messagesPlan } = await import("../_shared/noyau.ts"), { systemConversation, systemOral } = await import("../aura-fiches/fiches.ts");
  const commun = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i / Math.min(a.length, b.length); }, j1 = new Date("2026-01-02T03:04:05Z"), j2 = new Date("2027-11-23T16:17:18Z");
  assert(commun(messagesPlan("a", [], { jour: "lundi", pays: "le Sénégal" })[0].content, messagesPlan("b", [], { jour: "mardi", pays: null })[0].content) > 0.95);
  for (const f of [systemConversation, systemOral]) assert(commun(f(j1, "UTC"), f(j2, "Africa/Abidjan")) > 0.9, f.name);
});
Deno.test("cache : le texte déjà lu est relevé, dans les deux formes connues", async () => {
  const { hostedChat } = await import("../_shared/heberge.ts"), envois: { cache?: number; entree: number }[] = [], g = globalThis as { EdgeRuntime?: unknown }, vrai = globalThis.fetch, attente: Promise<unknown>[] = [];
  Deno.env.set("SUPABASE_URL", "https://x.supabase.co"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "cle"); g.EdgeRuntime = { waitUntil: (p: Promise<unknown>) => { attente.push(p); } };
  globalThis.fetch = (async (_u: unknown, i?: RequestInit) => { const c = JSON.parse(String(i?.body)); if (c.m) envois.push(c.m); return Response.json({ lignes: [], notes: [], depense_jour: 0 }); }) as typeof fetch;
  try {
    for (const usage of [{ usage: { prompt_tokens: 2000, completion_tokens: 9, prompt_tokens_details: { cached_tokens: 1500 } } }, { x_groq: { usage: { prompt_tokens: 2000, completion_tokens: 9, prompt_tokens_details: { cached_tokens: 1500 } } } }]) {
      resetCatalog(); await hostedChat([{ role: "user", content: "bonjour" }], () => {}, { env: (k) => k === "GROQ_API_KEY" ? "cle-test-groq-123456" : "", fetchImpl: (async (u: string) => String(u).endsWith("/models") ? Response.json({ data: [{ id: "openai/gpt-oss-120b" }] }) : new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Salut" } }] })}\n\ndata: ${JSON.stringify({ choices: [], ...usage })}\n\ndata: [DONE]\n\n`)) as typeof fetch });
    }
    await Promise.all(attente); assertEquals(envois.map((x) => [x.entree, x.cache]), [[2000, 1500], [2000, 1500]]);
  } finally { globalThis.fetch = vrai; delete g.EdgeRuntime; Deno.env.delete("SUPABASE_URL"); Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY"); resetCatalog(); }
});
Deno.test("compétence en attente de validation : prudence au lieu du contenu, à l'écrit comme à l'oral", async () => {
  const q = "Comment contester une hausse de loyer ?", f = { id: "administration-bail-conseil", titre: "Bail : conseil" };
  for (const voix of [false, true]) {
    const lire = async (x: unknown) => { const r = await demander(q, voix, () => "Garde ton contrat et écris-lui.", false, x), consignes = r.envois.map((e) => e.messages[0].content).join("\n"); return { consignes, r }; };
    const attente = await lire({ ...f, fiche: "CONTENU-NON-VALIDE", retenue: "sensible" }); assert(/Sujet sensible/.test(attente.consignes) && !/CONTENU-NON-VALIDE|Méthode à suivre/.test(attente.consignes), "contenu non validé transmis");
    assertEquals(attente.r.trace.competence, null); assert(attente.r.brut.includes('"competence":null') && attente.r.texte.length > 5, attente.r.brut);
    const ordinaire = await lire({ ...f, fiche: "", retenue: "ordinaire" }); assert(!/Sujet sensible|Méthode à suivre/.test(ordinaire.consignes));
    const validee = await lire({ ...f, fiche: "CONTENU-VALIDE" }); assert(/Méthode à suivre/.test(validee.consignes) && /CONTENU-VALIDE/.test(validee.consignes) && !/Sujet sensible/.test(validee.consignes)); assertEquals(validee.r.trace.competence, f.id);
  }
});
