import { assert, assertEquals } from "jsr:@std/assert@1";
import { type Bilan, bilansDe, budgetLibre, coutDe, lirePrix, meilleur, resetMesures } from "../_shared/mesures.ts";
import { ordonner } from "../_shared/routeur.ts";
import { configure, PROVIDERS } from "../_shared/fournisseurs.ts";
import { hostedChat, resetCatalog } from "../_shared/heberge.ts";

const b = (x: Partial<Bilan> = {}): Bilan => ({ n: 50, reussite: 0.95, premier: 1000, qualite: null, notees: 0, ...x });
const L: Record<string, string[]> = { groq: ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"], cloudflare: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"], gemini: ["gemini-flash-latest"], openai: ["modele-openai"] };
const ordre = (c: Record<string, unknown>, ids = Object.keys(L)) => ordonner(PROVIDERS.filter((p) => ids.includes(p.id)), { liste: (p: { id: string }) => L[p.id], ...c } as never).flatMap((e) => e.noms.map((m) => `${e.p.id}/${m}`));

Deno.test("mesures : un modèle ne passe devant que s'il est nettement meilleur, sur assez d'essais", () => {
  assert(meilleur(b({ reussite: 0.98 }), b({ reussite: 0.6 }))); assert(!meilleur(b({ reussite: 0.98, n: 19 }), b({ reussite: 0.6 }))); assert(!meilleur(null, b())); assert(!meilleur(b({ reussite: 0.97 }), b()));
  assert(meilleur(b({ premier: 500 }), b({ premier: 2000 }))); assert(!meilleur(b({ premier: 900 }), b({ premier: 1000 }))); assert(!meilleur(b({ premier: 100, reussite: 0.8 }), b()));
  assert(!meilleur(b({ premier: 200, qualite: 0.5, notees: 40 }), b({ qualite: 0.7, notees: 40 })), "plus rapide mais moins juste : non"); assert(meilleur(b({ qualite: 0.9, notees: 40 }), b({ qualite: 0.7, notees: 40 })));
  const t = bilansDe([{ metier: "code", fournisseur: "groq", modele: "openai/gpt-oss-120b", ok: 8, coupe: 1, quota: 90, panne: 1, lent: 0, vide: 0, premier_ms: 9000, total_ms: 1 }], [{ modele: "openai/gpt-oss-120b", notees: 4, justes: 3 }]).get("code|groq/openai/gpt-oss-120b")!;
  assertEquals([t.n, t.reussite, t.premier, t.qualite], [10, 0.9, 1000, 0.75]);   // un quota plein n'est pas un échec du modèle
});
Deno.test("mesures : l'ordre change entre modèles de même rang, jamais contre la confidentialité, la taille ou la prudence", () => {
  const fixe = ordre({ metier: "redaction" }), rien = ordre({ metier: "redaction", mesure: () => null }); assertEquals(rien, fixe);
  const vite = (cle: string) => b(cle.includes("llama") ? { premier: 200 } : { premier: 3000 }); const o = ordre({ metier: "redaction", mesure: vite }); assertEquals(o[0], "cloudflare/@cf/meta/llama-3.3-70b-instruct-fp8-fast"); assertEquals([...o].sort(), [...fixe].sort());
  for (const g of ["gemini", "oss-20b"]) { const x = ordre({ metier: "redaction", mesure: (c: string) => b(c.includes(g) ? { premier: 50, reussite: 1 } : { reussite: 0.5 }) }); assert(!x[0].includes(g), x.join()); }
  assertEquals(ordre({ metier: "raisonnement", effort: "high", mesure: (c: string) => b(c.includes("qwen") ? { reussite: 1, premier: 50 } : { reussite: 0.6 }) }).indexOf("groq/qwen/qwen3.8-27b") > 0, true);
});
Deno.test("services payants : éteints sans clé, modèle, prix et budget ; derniers par défaut", () => {
  for (const id of ["openai", "anthropic"]) {
    const p = PROVIDERS.find((x) => x.id === id)!, N = id.toUpperCase(), tout: Record<string, string> = { [`${N}_API_KEY`]: "cle-de-test-0123456789", [`${N}_MODELS`]: "modele-x", [`${N}_PRIX`]: "1/5", PAYANT_BUDGET_JOUR: "2", PAYANT_BUDGET_MOIS: "50" };
    assert(configure(p, (k) => tout[k] ?? "")); for (const k of Object.keys(tout)) assert(!configure(p, (x) => x === k ? "" : tout[x] ?? ""), k);
  }
  assertEquals(ordre({ metier: "redaction" }).at(-1), "openai/modele-openai"); assertEquals(ordre({ metier: "code", confies: () => ["code"] })[0], "openai/modele-openai");
  assertEquals(ordre({ metier: "redaction", mesure: (c: string) => b(c.startsWith("openai/m") ? { reussite: 1, premier: 10 } : { reussite: 0.5 }) }).at(-1), "openai/modele-openai", "une bonne mesure n'autorise pas une dépense");
  assertEquals(lirePrix("1.5/6"), { entree: 1.5, sortie: 6 }); for (const x of ["", "gratuit", "0/0", "-1/2"]) assertEquals(lirePrix(x), null); assertEquals(coutDe({ entree: 1, sortie: 5 }, 1e6, 2e5), 2);
  resetMesures(); assert(!budgetLibre(5, 50), "dépense inconnue : on ne paie pas"); resetMesures(new Map(), 1); assert(budgetLibre(5, 50)); assert(!budgetLibre(5, 0), "sans budget du mois, on ne paie pas"); resetMesures(new Map(), 5); assert(!budgetLibre(5, 50)); resetMesures(new Map(), 1, 50); assert(!budgetLibre(5, 50), "budget du mois atteint"); resetMesures(new Map(), 0, Infinity); assert(!budgetLibre(5, 50), "dépense du mois inconnue"); resetMesures();
});
Deno.test("Anthropic : requête et flux dans son propre format, coût compté, arrêt au budget", async () => {
  const E: Record<string, string> = { ANTHROPIC_API_KEY: "cle-de-test-0123456789", ANTHROPIC_MODELS: "modele-x", ANTHROPIC_PRIX: "1000/5000", PAYANT_BUDGET_JOUR: "1", PAYANT_BUDGET_MOIS: "20" }, vus: { url: string; h: Headers; corps: Record<string, unknown> }[] = [];
  const flux = [{ type: "message_start", message: { usage: { input_tokens: 500, output_tokens: 1 } } }, { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "secret" } }, { type: "content_block_delta", delta: { type: "text_delta", text: "Bon" } }, { type: "content_block_delta", delta: { type: "text_delta", text: "jour" } }, { type: "message_delta", delta: { stop_reason: "max_tokens" }, usage: { output_tokens: 100 } }].map((j) => `event: ${j.type}\ndata: ${JSON.stringify(j)}\n\n`).join("");
  const fetchImpl = ((u: string, i: RequestInit) => { vus.push({ url: String(u), h: new Headers(i.headers), corps: JSON.parse(String(i.body)) }); return Promise.resolve(new Response(flux)); }) as typeof fetch;
  const demander = () => hostedChat([{ role: "system", content: "Règles" }, { role: "user", content: "a" }, { role: "user", content: "b" }], () => {}, { env: (k) => E[k] ?? "", fetchImpl });
  try {
    resetCatalog(); resetMesures(new Map(), 0); const r = await demander();
    assertEquals([r.text, r.coupe, vus[0].url, vus[0].h.get("x-api-key"), vus[0].h.get("authorization")], ["Bonjour", true, "https://api.anthropic.com/v1/messages", E.ANTHROPIC_API_KEY, null]);
    assertEquals([vus[0].corps.system, vus[0].corps.messages, "temperature" in vus[0].corps], ["Règles", [{ role: "user", content: "a\n\nb" }], false]);
    // 500 jetons à 1000 $ + 100 à 5000 $ par million = 1 $ : le budget du jour est atteint, plus aucun appel.
    let erreur = ""; await demander().catch((e) => { erreur = e.message; }); assertEquals([vus.length, erreur !== ""], [1, true]);
  } finally { resetCatalog(); resetMesures(); }
});
