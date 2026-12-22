// Modèles de langage hébergés à offre gratuite, tous au format « chat completions » compatible OpenAI.
// Chaque clé est un secret Supabase posé par l'administrateur : jamais dans le code, jamais renvoyée au navigateur.
// Les services sont essayés dans l'ordre ; quand l'un a épuisé son quota ou échoue, le suivant prend le relais.
// Les modèles sont découverts au démarrage (liste publiée par chaque service) : aucun nom de modèle figé dans le code.
// Les appels passent par safeFetch (HTTPS, hôte autorisé unique par service, adresses internes refusées, sans redirection).
import { safeFetch } from "./ssrf.ts";
import type { ChatMessage } from "./ollama.ts";

export class QuotaEpuise extends Error { constructor() { super("quotas gratuits des services hébergés épuisés"); } }

export type Provider = {
  id: string; label: string; keyEnv: string; host: string;
  chat: (env: (k: string) => string) => string;
  models: (env: (k: string) => string) => string | null;
  /** Seuls les modèles gratuits (ex. « :free » chez OpenRouter). */
  freeOnly?: RegExp;
  /** Modèles proposés si la liste du service est illisible. */
  fallback: string[];
  extraEnv?: string;
};

// Ordre : modèles ouverts sans réutilisation des conversations d'abord ; Mistral et Gemini (offres gratuites qui peuvent
// réutiliser les conversations) en dernier recours.
export const PROVIDERS: Provider[] = [
  { id: "groq", label: "Groq", keyEnv: "GROQ_API_KEY", host: "api.groq.com", chat: () => "https://api.groq.com/openai/v1/chat/completions", models: () => "https://api.groq.com/openai/v1/models", fallback: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"] },
  { id: "cerebras", label: "Cerebras", keyEnv: "CEREBRAS_API_KEY", host: "api.cerebras.ai", chat: () => "https://api.cerebras.ai/v1/chat/completions", models: () => "https://api.cerebras.ai/v1/models", fallback: ["gpt-oss-120b", "llama-3.3-70b"] },
  { id: "sambanova", label: "SambaNova", keyEnv: "SAMBANOVA_API_KEY", host: "api.sambanova.ai", chat: () => "https://api.sambanova.ai/v1/chat/completions", models: () => "https://api.sambanova.ai/v1/models", fallback: ["gpt-oss-120b", "Meta-Llama-3.3-70B-Instruct"] },
  { id: "nvidia", label: "NVIDIA", keyEnv: "NVIDIA_API_KEY", host: "integrate.api.nvidia.com", chat: () => "https://integrate.api.nvidia.com/v1/chat/completions", models: () => "https://integrate.api.nvidia.com/v1/models", fallback: ["openai/gpt-oss-120b", "meta/llama-3.3-70b-instruct"] },
  { id: "openrouter", label: "OpenRouter", keyEnv: "OPENROUTER_API_KEY", host: "openrouter.ai", chat: () => "https://openrouter.ai/api/v1/chat/completions", models: () => "https://openrouter.ai/api/v1/models", freeOnly: /:free$/, fallback: ["openai/gpt-oss-120b:free", "meta-llama/llama-3.3-70b-instruct:free"] },
  { id: "huggingface", label: "Hugging Face", keyEnv: "HF_API_KEY", host: "router.huggingface.co", chat: () => "https://router.huggingface.co/v1/chat/completions", models: () => "https://router.huggingface.co/v1/models", fallback: ["openai/gpt-oss-120b", "meta-llama/Llama-3.3-70B-Instruct"] },
  { id: "cloudflare", label: "Cloudflare", keyEnv: "CLOUDFLARE_API_TOKEN", extraEnv: "CLOUDFLARE_ACCOUNT_ID", host: "api.cloudflare.com",
    chat: (env) => `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env("CLOUDFLARE_ACCOUNT_ID"))}/ai/v1/chat/completions`, models: () => null,
    fallback: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"] },
  { id: "mistral", label: "Mistral", keyEnv: "MISTRAL_API_KEY", host: "api.mistral.ai", chat: () => "https://api.mistral.ai/v1/chat/completions", models: () => "https://api.mistral.ai/v1/models", fallback: ["mistral-small-latest"] },
  { id: "gemini", label: "Gemini", keyEnv: "GEMINI_API_KEY", host: "generativelanguage.googleapis.com", chat: () => "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", models: () => "https://generativelanguage.googleapis.com/v1beta/openai/models", fallback: ["gemini-flash-latest"] },
];

/** Préférences de choix parmi les modèles publiés (dans l'ordre) ; les modèles spécialisés sont écartés. */
const PREFER = [/gpt-oss-120b/i, /llama-3\.3-70b/i, /llama-4-(maverick|scout)/i, /qwen3[\w.-]*(235b|32b|27b)/i, /deepseek-v3/i, /mistral-(small|medium)-latest/i, /^(models\/)?gemini-[\d.]*-?flash(-latest)?$/i, /gpt-4\.1-mini|gpt-4o-mini/i, /gpt-oss-20b/i];
const EXCLUDE = /guard|safeguard|embed|whisper|tts|audio|image|vision|rerank|ocr|moderation|orpheus|transcri|lite|preview|thinking/i;

export function chooseModels(ids: string[], p: Pick<Provider, "freeOnly">, max = 2): string[] {
  const ok = ids.filter((id) => !EXCLUDE.test(id) && (!p.freeOnly || p.freeOnly.test(id)));
  const out: string[] = [];
  for (const re of PREFER) for (const id of ok) if (re.test(id) && !out.includes(id)) { out.push(id); if (out.length >= max) return out; }
  return out;
}

const realEnv = (k: string) => (Deno.env.get(k) ?? "").trim();
const configured = (p: Provider, env: (k: string) => string) => env(p.keyEnv).length > 10 && (!p.extraEnv || env(p.extraEnv).length > 3);

export const hostedAvailable = (env = realEnv) => PROVIDERS.some((p) => configured(p, env));
/** Noms des fournisseurs de conversation configurés (pour la console d'administration uniquement). */
export const hostedProviderNames = (env = realEnv) => PROVIDERS.filter((p) => configured(p, env)).map((p) => p.label);

type Opts = { signal?: AbortSignal; timeoutMs?: number; maxChars?: number; maxTokens?: number; fetchImpl?: typeof fetch; env?: (k: string) => string; effort?: "low" | "medium" | "high"; temperature?: number; firstByteMs?: number; deadlineMs?: number };
const fetcherFor = (p: Provider, opts: Opts, timeoutMs: number) =>
  opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, [p.host], undefined, timeoutMs));

/** Modèles retenus par service (découverts une fois par instance). */
let catalog: Promise<Map<string, string[]>> | null = null;
export function resetCatalog() { catalog = null; }

async function discover(opts: Opts): Promise<Map<string, string[]>> {
  const env = opts.env ?? realEnv;
  const result = new Map<string, string[]>();
  const report: Record<string, string> = {};
  await Promise.all(PROVIDERS.filter((p) => configured(p, env)).map(async (p) => {
    const override = env(`${p.id.toUpperCase()}_MODELS`).split(",").map((m) => m.trim()).filter(Boolean);
    if (override.length) { result.set(p.id, override); report[p.id] = `modèles imposés : ${override.join(", ")}`; return; }
    const url = p.models(env);
    let models: string[] = [];
    if (url) {
      try {
        const res = await fetcherFor(p, opts, 8000)(url, { headers: { Authorization: `Bearer ${env(p.keyEnv)}`, Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const body = await res.json();
          const list = Array.isArray(body) ? body : (body?.data ?? body?.models ?? []);
          // Groq : quatre modèles, chacun avec son propre quota du jour (capacité multipliée quand l'un est épuisé).
          models = chooseModels(list.map((m: { id?: string; name?: string }) => String(m?.id ?? m?.name ?? "")).filter(Boolean), p, p.id === "groq" ? 4 : 2);
          report[p.id] = `liste lue (${list.length} modèles) → ${models.join(", ") || "aucun retenu"}`;
        } else { await res.body?.cancel().catch(() => {}); report[p.id] = `liste illisible (HTTP ${res.status})`; if (res.status === 401 || res.status === 403) { report[p.id] += " : clé refusée"; return; } }
      } catch (e) { report[p.id] = `liste injoignable (${e instanceof Error ? e.message.slice(0, 60) : "erreur"})`; }
    } else report[p.id] = "pas de liste publiée";
    result.set(p.id, models.length ? models : p.fallback);
  }));
  // Noms (jamais les valeurs) des secrets qui ressemblent à une clé mais ne correspondent à aucun service connu.
  try {
    const known = new Set(PROVIDERS.flatMap((p) => [p.keyEnv, p.extraEnv ?? ""]));
    const odd = Object.keys(Deno.env.toObject()).filter((k) => /KEY|TOKEN|API|GROQ|NVIDIA|GEMINI|MISTRAL|CEREBRAS|SAMBA|OPENROUTER|HUGGING|HF_|GITHUB|CLOUDFLARE/i.test(k) && !known.has(k) && !/^SUPABASE_|^SB_|^DENO_|^AURA_/.test(k));
    if (odd.length) report["noms_non_reconnus"] = odd.join(", ");
  } catch { /* lecture de l'environnement refusée */ }
  // Journal du serveur : noms des services et des modèles seulement, jamais de clé.
  console.log("aura-fournisseurs", JSON.stringify(report));
  return result;
}

/** Réglages propres à chaque famille : raisonnement court et invisible, seule la réponse finale est diffusée. */
/** Niveau de réflexion : bas par défaut (rapide) ; moyen ou élevé pour un calcul, une énigme, du code ou une analyse. */
export function modelOptions(p: Provider, model: string, effort: "low" | "medium" | "high" = "low"): Record<string, unknown> {
  if (p.id === "groq" && /gpt-oss/.test(model)) return { reasoning_effort: effort, include_reasoning: false };
  if (p.id === "groq" && /qwen3/.test(model)) return { reasoning_effort: "none", include_reasoning: false };
  if (/gpt-oss/.test(model) && ["cerebras", "openrouter", "nvidia", "huggingface", "sambanova"].includes(p.id)) return { reasoning_effort: effort };
  return {};
}

/** Retire un éventuel raisonnement laissé entre balises <think> (certains modèles l'écrivent dans la réponse). */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").replace(/^\s+/, "");
}

/** Lit le flux SSE (« data: {...} ») et transmet chaque morceau de texte, sans le raisonnement. */
async function readStream(res: Response, onDelta: (t: string) => void, maxChars: number): Promise<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "", out = "", shown = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return out;
      let piece = "";
      try { piece = JSON.parse(payload)?.choices?.[0]?.delta?.content ?? ""; } catch { continue; }
      if (!piece) continue;
      out += piece;
      if (out.length > maxChars) { await reader.cancel().catch(() => {}); throw new Error("réponse du modèle trop longue"); }
      const visible = stripThinking(out);
      const inThink = /<think>(?![\s\S]*<\/think>)/i.test(out);
      if (!inThink && visible.length > shown) { onDelta(visible.slice(shown)); shown = visible.length; }
    }
  }
  return out;
}

/** Envoie la conversation au premier service disponible et diffuse la réponse ; passe au suivant en cas de quota ou d'échec. */
export async function hostedChat(messages: ChatMessage[], onDelta: (t: string) => void, opts: Opts = {}): Promise<{ text: string; model: string; provider: string }> {
  const env = opts.env ?? realEnv;
  const active = PROVIDERS.filter((p) => configured(p, env));
  if (!active.length) throw new Error("aucun service hébergé configuré");
  catalog ??= discover(opts);
  const models = await catalog;
  let quota = false, lastError = "";
  // Délai total (jamais plus de 40 s d'attente) et délai de démarrage par fournisseur : un service qui ne commence pas
  // à répondre en 12 s est abandonné pour le suivant, au lieu de faire attendre la personne.
  const deadline = Date.now() + Math.min(opts.deadlineMs ?? 40_000, opts.timeoutMs ?? 60_000);
  const firstByteMs = opts.firstByteMs ?? 12_000;
  for (const p of active) {
    for (const model of models.get(p.id) ?? p.fallback) {
      if (opts.signal?.aborted) throw new Error("conversation interrompue");
      const left = deadline - Date.now();
      if (left < 1500) { lastError ||= "délai total dépassé"; break; }
      const total = AbortSignal.timeout(left);
      const start = new AbortController();
      // Dernier fournisseur de la liste : plus de patience (sinon la personne n'aurait aucune réponse rédigée).
      const lastResort = p === active[active.length - 1];
      const startTimer = setTimeout(() => start.abort(new Error("pas de réponse à temps")), Math.min(lastResort ? firstByteMs * 2.5 : firstByteMs, left));
      let res: Response;
      try {
        res = await fetcherFor(p, opts, left + 5_000)(p.chat(env), {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${env(p.keyEnv)}` },
          signal: AbortSignal.any([total, start.signal, ...(opts.signal ? [opts.signal] : [])]),
          body: JSON.stringify({ model, messages, stream: true, temperature: opts.temperature ?? 0.6, max_tokens: opts.maxTokens ?? 1200, ...modelOptions(p, model, opts.effort) }),
        });
      } catch (e) { clearTimeout(startTimer); if (opts.signal?.aborted) throw e; lastError = `${p.id} : ${e instanceof Error ? e.message.slice(0, 80) : "erreur"}`; break; }
      clearTimeout(startTimer);
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        quota ||= res.status === 429 || res.status === 402;
        lastError = `${p.id}/${model} : HTTP ${res.status}`;
        if (res.status === 401 || res.status === 403) break;   // clé refusée : service suivant
        continue;                                               // modèle indisponible ou quota : modèle suivant
      }
      let text = "";
      try { text = stripThinking(await readStream(res, onDelta, opts.maxChars ?? 20_000)).trim(); }
      catch (e) { if (opts.signal?.aborted) throw e; lastError = `${p.id} : ${e instanceof Error ? e.message.slice(0, 80) : "flux"}`; throw e; }
      if (!text) { lastError = `${p.id}/${model} : réponse vide`; continue; }
      return { text, model, provider: p.label };
    }
  }
  console.log("aura-fournisseurs-echec", lastError);
  throw quota ? new QuotaEpuise() : new Error(`aucun service hébergé disponible (${lastError})`);
}
