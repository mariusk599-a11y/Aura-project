import { assert, assertEquals } from "jsr:@std/assert@1";
import { SupabaseStore } from "../_shared/store.ts";
import { sansModele, traiteLeSujet } from "../aura-fiches/fiches.ts";
import { messageAttente } from "../_shared/langue.ts";
import { hostedChat, resetCatalog } from "../_shared/heberge.ts";

const src = (title: string) => [{ n: 1, type: "news", title, url: "https://x.org", publisher: "X", snippet: "", date: "", trust: 2 }] as never[];

Deno.test("limite du jour : une question personnelle ne reçoit plus une actualité ou une fiche sans rapport", () => {
  const q = "Estce que MA2E NE VAS PAS ME POURSUIVRE A LA JUSTICE OU NE VONT PAS DEMANDER que je finisse de rembourser le credit avant de parti ?";
  const a = { text: "- **Macron demande au président iranien de cesser les actions hostiles** [1]", sources: src("Macron demande au président iranien de cesser") };
  assertEquals(sansModele(a, "actualites", q, "français").text, messageAttente("français"));
  assertEquals(sansModele(a, "actualites", q, "français").sources, []);
  const portail = { text: "**Démarches des particuliers**\nLe portail Service Public de Côte d'Ivoire (servicepublic.gouv.ci) regroupe les démarches administratives des particuliers : état civil, identité, passeport, justice, travail et emploi.", sources: src("Portails officiels des démarches en Côte d'Ivoire") };
  const d = "Je veux demissionné, deja je travail a Atinkou une centrale thermique situé en côte d’ivoire et io ya une organisation surnomé MA2E qui fais la gestion de l’epargne des travailleurs du secteur de l’energie appartenant a Eranove j’aimerais prendre un pret a MA2E et aller au canada avec mais je fais comment ?";
  assert(!traiteLeSujet(d, portail));
  assert(traiteLeSujet("Comment obtenir un passeport ?", { text: "Pour obtenir un passeport, prenez rendez-vous.", sources: src("Passeport") }));
  assert(traiteLeSujet("Quelles sont les actualités du jour ?", a));
});

function magasin(limites: Record<string, number>) {
  const n = new Map<string, number>();
  const db = { rpc: async (_: string, p: { p_key: string; p_limit: number }) => { const k = p.p_key, v = (n.get(k) ?? 0) + 1; n.set(k, v); const max = limites[k.split(":")[0]]; return { data: v <= (max ?? p.p_limit) }; } };
  const s = Object.create(SupabaseStore.prototype);
  Object.assign(s, { db, isAdmin: async () => false, premiumUntil: async () => null, regles: async () => ({ v: { minute: 1000 }, web: true }), surveiller: async () => {} });
  return { s, n };
}

Deno.test("limite du jour : la voix ne prend plus sur l'écrit, puis une réserve plus légère prend le relais", async () => {
  const { s, n } = magasin({ conversation: 2, eco: 3 });
  for (let i = 0; i < 5; i++) assertEquals(await s.hostedQuota("u", true), true);
  assert(![...n.keys()].some((k) => k.startsWith("conversation")), "la voix ne touche pas les questions écrites");
  const suite = []; for (let i = 0; i < 6; i++) suite.push(await s.hostedQuota("u"));
  assertEquals(suite, [true, true, "eco", "eco", "eco", false]);
});

Deno.test("réserve légère : le petit modèle répond d'abord, un grand prend le relais s'il échoue", async () => {
  const appels: string[] = [];
  const f = ((u: string, o?: RequestInit) => {
    if (String(u).endsWith("/models")) return Promise.resolve(Response.json({ data: [{ id: "openai/gpt-oss-120b" }, { id: "openai/gpt-oss-20b" }] }));
    const m = JSON.parse(String(o!.body)).model; appels.push(m);
    if (/-20b/.test(m) && appels.length > 1) return Promise.resolve(new Response("", { status: 500 }));
    return Promise.resolve(new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "ok" } }] })}\n\ndata: [DONE]\n\n`, { headers: { "Content-Type": "text/event-stream" } }));
  }) as typeof fetch;
  const env = (k: string) => k === "GROQ_API_KEY" ? "cle-de-test-0123456789" : "";
  resetCatalog();
  try {
    await hostedChat([{ role: "user", content: "a" }], () => {}, { env, fetchImpl: f, eco: true } as never); assert(/-20b/.test(appels[0]), appels.join());
    appels.length = 1; await hostedChat([{ role: "user", content: "a" }], () => {}, { env, fetchImpl: f, eco: true } as never); assert(/120b/.test(appels.at(-1)!), appels.join());
  } finally { resetCatalog(); }
});

Deno.test("décision personnelle : la situation est raisonnée, sans lettre toute faite ; les demandes ordinaires ne changent pas", async () => {
  const { decisionPersonnelle } = await import("../_shared/prudence.ts");
  for (const q of ["Je veux demissionné, deja je travail a Atinkou, j’aimerais prendre un pret a MA2E et aller au canada avec mais je fais comment ?", "Estce que MA2E NE VAS PAS ME POURSUIVRE A LA JUSTICE OU NE VONT PAS DEMANDER que je finisse de rembourser le credit avant de parti ?", "Mon propriétaire veut me faire partir, est-ce que je peux refuser ? j'ai un bail", "Should I quit my job before I pay my loan?"]) assert(decisionPersonnelle(q), q);
  for (const q of ["Rédige une lettre de démission pour mon employeur, je fais comment ?", "Qu'est-ce qu'un crédit ?", "Comment faire un gâteau au chocolat pour mon fils ?", "Bonjour, tu vas bien ?", "Quelle est la capitale du Canada ?"]) assert(!decisionPersonnelle(q), q);
});

Deno.test("modèle le plus fort : gardé pour les questions difficiles, dernier recours d'une question simple quand il est presque épuisé", async () => {
  const appels: string[] = []; let reste = "80", panne = false;
  const f = ((u: string, o?: RequestInit) => {
    if (String(u).endsWith("/models")) return Promise.resolve(Response.json({ data: [{ id: "openai/gpt-oss-120b" }, { id: "qwen/qwen3.8-27b" }, { id: "openai/gpt-oss-20b" }] }));
    const m = JSON.parse(String(o!.body)).model; appels.push(`${/cloudflare/.test(String(u)) ? "cf:" : ""}${m}`);
    if (panne && !(m === "openai/gpt-oss-120b")) return Promise.resolve(new Response("", { status: 404 }));
    return Promise.resolve(new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "ok" } }] })}\n\ndata: [DONE]\n\n`, { headers: { "Content-Type": "text/event-stream", ...(m === "openai/gpt-oss-120b" ? { "x-ratelimit-remaining-requests": reste } : {}) } }));
  }) as typeof fetch;
  const env = (k: string) => ["GROQ_API_KEY", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"].includes(k) ? "cle-de-test-0123456789" : "";
  const dire = async (o: Record<string, unknown>) => { appels.length = 0; await hostedChat([{ role: "user", content: "a" }], () => {}, { env, fetchImpl: f, ...o } as never); return appels.join(" "); };
  resetCatalog();
  try {
    assertEquals(await dire({ effort: "low", epargne: true }), "qwen/qwen3.8-27b");
    assertEquals(await dire({ effort: "high" }), "openai/gpt-oss-120b");
    panne = true; assertEquals(await dire({ epargne: true }), "qwen/qwen3.8-27b openai/gpt-oss-120b");   // il en reste beaucoup : il prend le relais aussitôt
    reste = "10"; panne = false; await dire({ effort: "high" });
    panne = true; const s = await dire({ epargne: true }); assert(s.endsWith(" openai/gpt-oss-120b") && s.includes("cf:@cf/openai/gpt-oss-120b"), s);   // presque épuisé : après tous les autres, mais jamais refusé
    assertEquals(await dire({ effort: "high" }), "openai/gpt-oss-120b");
  } finally { resetCatalog(); }
});
