// Modèle de langage hébergé (Groq, offre gratuite, modèles ouverts), au format « chat completions » compatible OpenAI.
// La clé GROQ_API_KEY est un secret Supabase posé par l'administrateur : jamais dans le code, jamais renvoyée au navigateur.
// Les appels passent par safeFetch (HTTPS, hôte autorisé unique, adresses internes refusées, sans redirection).
import { safeFetch } from "./ssrf.ts";
import type { ChatMessage } from "./ollama.ts";

const HOST = "api.groq.com";
const URL_CHAT = `https://${HOST}/openai/v1/chat/completions`;
/** Modèles essayés dans l'ordre : quand l'un a épuisé son quota gratuit (429), le suivant prend le relais. */
const DEFAULT_MODELS = "openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b";

export class QuotaEpuise extends Error { constructor() { super("quota gratuit du service hébergé épuisé"); } }

export const hostedKey = () => (Deno.env.get("GROQ_API_KEY") ?? "").trim();
export const hostedModels = () => (Deno.env.get("GROQ_MODELS") ?? DEFAULT_MODELS).split(",").map((m) => m.trim()).filter((m) => /^[a-z0-9][a-z0-9._/-]{1,80}$/i.test(m));
export const hostedAvailable = () => hostedKey().length > 10 && hostedModels().length > 0;

/** Réglages propres à chaque famille : raisonnement court et invisible, seule la réponse finale est diffusée. */
function modelOptions(model: string): Record<string, unknown> {
  if (/gpt-oss/.test(model)) return { reasoning_effort: "low", include_reasoning: false };
  if (/qwen3/.test(model)) return { reasoning_effort: "none", include_reasoning: false };
  return {};
}

/** Retire un éventuel raisonnement laissé entre balises <think> (certains modèles l'écrivent dans la réponse). */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").replace(/^\s+/, "");
}

type Opts = { signal?: AbortSignal; timeoutMs?: number; maxChars?: number; maxTokens?: number; fetchImpl?: typeof fetch };

/** Lit le flux SSE (« data: {...} ») et transmet chaque morceau de texte, sans le raisonnement. */
async function readStream(res: Response, onDelta: (t: string) => void, maxChars: number): Promise<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "", out = "", shown = 0, inThink = false;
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
      // Diffusion : on n'envoie jamais ce qui se trouve entre <think> et </think>.
      const visible = stripThinking(out);
      inThink = /<think>(?![\s\S]*<\/think>)/i.test(out);
      if (!inThink && visible.length > shown) { onDelta(visible.slice(shown)); shown = visible.length; }
    }
  }
  return out;
}

/** Envoie la conversation au service hébergé et diffuse la réponse ; essaie le modèle suivant si le quota est atteint. */
export async function hostedChat(messages: ChatMessage[], onDelta: (t: string) => void, opts: Opts = {}): Promise<{ text: string; model: string }> {
  const key = hostedKey();
  if (!key) throw new Error("service hébergé non configuré");
  const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, [HOST], undefined, (opts.timeoutMs ?? 60_000) + 5_000));
  let quota = false;
  for (const model of hostedModels()) {
    const timeout = AbortSignal.timeout(opts.timeoutMs ?? 60_000);
    const res = await doFetch(URL_CHAT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      signal: opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout,
      body: JSON.stringify({ model, messages, stream: true, temperature: 0.6, max_completion_tokens: opts.maxTokens ?? 1200, ...modelOptions(model) }),
    });
    if (res.status === 429 || res.status === 503 || res.status === 404) { quota ||= res.status === 429; await res.body?.cancel().catch(() => {}); continue; }
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`service hébergé : HTTP ${res.status}`); }
    const text = stripThinking(await readStream(res, onDelta, opts.maxChars ?? 20_000)).trim();
    if (!text) throw new Error("réponse vide du service hébergé");
    return { text, model };
  }
  throw quota ? new QuotaEpuise() : new Error("aucun modèle hébergé disponible");
}
