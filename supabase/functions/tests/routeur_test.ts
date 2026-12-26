import { assert, assertEquals } from "jsr:@std/assert@1";
import { comprendreDemande } from "../_shared/intention.ts";
import { aiguiller, ordonner, type Signaux, webInutile } from "../_shared/routeur.ts";
import { configure, hoteDe, PROVIDERS, SERVEUR } from "../_shared/fournisseurs.ts";
import { hostedChat, resetCatalog } from "../_shared/heberge.ts";

const base = (message: string, o: Partial<Signaux> = {}): Signaux => ({ message, intention: comprendreDemande(message), voix: false, choisi: false, reflexion: false, code: false, maquette: false, document: false, sante: false, decision: false, demarche: false, oeuvre: false, calcul: false, faitPrecis: false, delicat: false, effort: "low", effortCourt: "low", difficulte: null, outils: [], ...o });
const LISTES: Record<string, string[]> = { groq: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"], cloudflare: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"], gemini: ["gemini-flash-latest"], [SERVEUR]: ["aura-v2"] };
const ordre = (ids: string[], c: Record<string, unknown>) => ordonner(PROVIDERS.filter((p) => ids.includes(p.id)), { liste: (p) => LISTES[p.id], ...c } as never).flatMap((e) => e.noms.map((m) => `${e.p.id}:${m.split("/").at(-1)}`));

Deno.test("routeur : chaque demande reçoit le bon métier", () => {
  const m = (t: string, o: Partial<Signaux> = {}) => aiguiller(base(t, o)).metier;
  assertEquals(m("Merci beaucoup !"), "rapide"); assertEquals(m("Traduis en anglais : je serai en retard demain"), "rapide");
  assertEquals(m("Pourquoi le ciel est bleu ?"), "redaction");
  assertEquals(m("Démontre que la racine de 2 est irrationnelle", { effort: "high" }), "raisonnement");
  assertEquals(m("Écris un programme Python", { code: true, effort: "medium" }), "code");
  // Une demande délicate n'est jamais confiée au modèle rapide, même demandée « rapide ».
  for (const o of [{ sante: true }, { faitPrecis: true }, { delicat: true }] as Partial<Signaux>[]) { assert(m("Merci beaucoup !", o) !== "rapide"); assert(m("Merci beaucoup !", { ...o, allure: "rapide" }) !== "rapide"); }
  assertEquals(aiguiller(base("x", { allure: "approfondi" })).reglages.effort, "high");
  assertEquals(aiguiller(base("x", { calcul: true })).reglages.epargne, false);
});
Deno.test("routeur : pas de recherche web pour un texte fourni, toujours pour un fait", () => {
  const w = (t: string) => webInutile(t, comprendreDemande(t));
  for (const t of ["Cherche l'erreur dans ma phrase : je suis allé", "Traduis bonjour en espagnol", "Résume ce texte : la pluie tombe", "Corrige mon message"]) assertEquals(w(t), true, t);
  const l = (t: string) => webInutile(t, comprendreDemande(t), true); assertEquals([l("Que contient cette page ? https://example.com"), l("Ce site est-il fiable ? https://example.com"), l("Compare https://a.org avec ses concurrents")], [true, false, false]);
  for (const t of ["Cherche sur internet le prix du cacao aujourd'hui", "Qui est le président du Sénégal ?", "Résume l'histoire du Ghana", "Compare Orange et MTN actuellement", "Explique la photosynthèse"]) assertEquals(w(t), false, t);
});
Deno.test("routeur : l'ordre des exécutants suit le métier", () => {
  const deux = ["groq", "cloudflare"];
  assertEquals(ordre(deux, {}), ["groq:gpt-oss-120b", "groq:qwen3.8-27b", "cloudflare:gpt-oss-120b", "cloudflare:llama-3.3-70b-instruct-fp8-fast", "groq:gpt-oss-20b"]);
  // Rapide : le petit modèle rapide prend le relais avant un service lent.
  assertEquals(ordre(deux, { metier: "rapide", leger: true, epargne: true }).slice(0, 3), ["groq:qwen3.8-27b", "groq:gpt-oss-120b", "groq:gpt-oss-20b"]);
  // Problème difficile : un modèle qui réfléchit, ailleurs, avant un modèle qui ne réfléchit pas ; le petit en dernier.
  const dur = ordre(deux, { metier: "raisonnement", effort: "high" }); assertEquals(dur.slice(0, 2), ["groq:gpt-oss-120b", "cloudflare:gpt-oss-120b"]); assertEquals(dur.at(-1), "groq:gpt-oss-20b");
  assertEquals(ordre(deux, { metier: "code" }).slice(0, 2), ["groq:gpt-oss-120b", "cloudflare:gpt-oss-120b"]);
  assertEquals(ordre(deux, { metier: "code", choisi: { fournisseur: "groq", modele: "openai/gpt-oss-20b" }, seul: true }), ["groq:gpt-oss-20b"]);
});
Deno.test("routeur : le serveur propre à Aura se branche par des secrets, sans changer le code", async () => {
  const tous = ["groq", "gemini", SERVEUR];
  assertEquals(ordre(tous, { metier: "redaction" }).at(-1), `${SERVEUR}:aura-v2`);
  assertEquals(ordre(tous, { metier: "redaction", metiersServeur: ["redaction"] })[0], `${SERVEUR}:aura-v2`);
  assertEquals(ordre(tous, { metier: "code", metiersServeur: ["redaction"] }).at(-1), `${SERVEUR}:aura-v2`);
  const p = PROVIDERS.find((x) => x.id === SERVEUR)!, secrets = (url: string) => (k: string) => ({ AURA_SERVEUR_KEY: "cle-de-test-0123456789", AURA_SERVEUR_URL: url, AURA_SERVEUR_MODELS: "aura-v2" } as Record<string, string>)[k] ?? "";
  assertEquals([configure(p, secrets("https://ia.exemple.org/v1/")), configure(p, secrets("http://ia.exemple.org/v1")), configure(p, secrets("n'importe quoi"))], [true, false, false]);
  const env = secrets("https://ia.exemple.org/v1/"); assertEquals([hoteDe(p, env), p.chat(env)], ["ia.exemple.org", "https://ia.exemple.org/v1/chat/completions"]);
  const vus: string[] = []; resetCatalog();
  const r = await hostedChat([{ role: "user", content: "a" }], () => {}, { env, metier: "redaction", fetchImpl: ((u: string, o?: RequestInit) => { vus.push(`${u} ${JSON.parse(String(o!.body)).model}`); return Promise.resolve(new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Bonjour" } }] })}\n\ndata: [DONE]\n\n`)); }) as typeof fetch });
  resetCatalog(); assertEquals(vus, ["https://ia.exemple.org/v1/chat/completions aura-v2"]); assertEquals(r.text, "Bonjour");
});
