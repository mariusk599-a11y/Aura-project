// AURA — client du serveur de modèles de l'administrateur (Ollama : logiciel libre, modèles ouverts).
// L'adresse et le mot de passe d'accès sont enregistrés depuis la console d'administration (réglage privé « llm_server »),
// jamais visibles des utilisateurs ni présents dans le code.
export type LlmServer = { url: string; token: string };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

import { modelServerHosts, safeFetch } from "./ssrf.ts";

/** Appel protégé vers le serveur de modèles : adresses internes refusées après résolution DNS, aucune redirection suivie. */
export const guardedFetch = (s: LlmServer, timeoutMs = 15_000): typeof fetch =>
  ((input: string | URL | Request, init?: RequestInit) => safeFetch(String(input instanceof Request ? input.url : input), init ?? {}, modelServerHosts(s.url), undefined, timeoutMs)) as typeof fetch;

export const MODEL_TAG = /^[a-z0-9][a-z0-9._/-]{0,80}(:[a-z0-9._-]{1,40})?$/;

function headers(s: LlmServer): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (s.token) h.Authorization = `Bearer ${s.token}`;
  return h;
}
const base = (s: LlmServer) => s.url.replace(/\/+$/, "");

/** Lit un flux NDJSON (une ligne JSON par événement) et appelle onLine pour chacune. */
async function readNdjson(res: Response, onLine: (o: Record<string, unknown>) => boolean | void) {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      if (onLine(JSON.parse(line)) === false) { await reader.cancel().catch(() => {}); return; }
    }
  }
  if (buf.trim()) onLine(JSON.parse(buf));
}

export async function ollamaVersion(s: LlmServer, fetchImpl: typeof fetch = guardedFetch(s)): Promise<string | null> {
  const r = await fetchImpl(`${base(s)}/api/version`, { headers: headers(s), signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!r?.ok) return null;
  return String((await r.json().catch(() => ({})))?.version ?? "?");
}

export async function ollamaTags(s: LlmServer, fetchImpl: typeof fetch = guardedFetch(s)): Promise<{ name: string; size: number }[]> {
  const r = await fetchImpl(`${base(s)}/api/tags`, { headers: headers(s), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Serveur de modèles : HTTP ${r.status}`);
  return ((await r.json())?.models ?? []).map((m: { name: string; size: number }) => ({ name: m.name, size: m.size }));
}

/** Télécharge un modèle sur le serveur, au plus pendant `budgetMs` (le téléchargement reprend à l'appel suivant). */
export async function ollamaPull(s: LlmServer, tag: string, budgetMs: number, fetchImpl: typeof fetch = guardedFetch(s, budgetMs + 5000)): Promise<{ done: boolean; progress: number; error?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), budgetMs);
  let progress = 0, done = false, error: string | undefined;
  try {
    const r = await fetchImpl(`${base(s)}/api/pull`, { method: "POST", headers: headers(s), body: JSON.stringify({ model: tag, stream: true }), signal: ctrl.signal });
    if (!r.ok) return { done: false, progress: 0, error: `HTTP ${r.status} : ${(await r.text()).slice(0, 200)}` };
    await readNdjson(r, (o) => {
      if (o.error) { error = String(o.error); return false; }
      if (typeof o.total === "number" && o.total > 0 && typeof o.completed === "number") progress = Math.max(progress, Math.min(0.99, o.completed / o.total));
      if (o.status === "success") { done = true; progress = 1; return false; }
    });
  } catch (e) {
    if (!(e instanceof DOMException && e.name === "AbortError")) error = e instanceof Error ? e.message : String(e);
  } finally { clearTimeout(timer); }
  return { done, progress, error };
}

export async function ollamaDelete(s: LlmServer, tag: string, fetchImpl: typeof fetch = guardedFetch(s)): Promise<void> {
  const r = await fetchImpl(`${base(s)}/api/delete`, { method: "DELETE", headers: headers(s), body: JSON.stringify({ model: tag }) });
  if (!r.ok && r.status !== 404) throw new Error(`Suppression refusée par le serveur : HTTP ${r.status}`);
}

/** Conversation en flux : appelle onToken pour chaque morceau de texte, renvoie le texte complet. */
export async function ollamaChat(s: LlmServer, tag: string, messages: ChatMessage[], onToken: (t: string) => void, opts: { fetchImpl?: typeof fetch; timeoutMs?: number; maxTokens?: number; signal?: AbortSignal; maxChars?: number } = {}): Promise<string> {
  const r = await (opts.fetchImpl ?? guardedFetch(s, (opts.timeoutMs ?? 120000) + 5000))(`${base(s)}/api/chat`, {
    method: "POST", headers: headers(s),
    signal: opts.signal ? AbortSignal.any([opts.signal, AbortSignal.timeout(opts.timeoutMs ?? 120000)]) : AbortSignal.timeout(opts.timeoutMs ?? 120000),
    body: JSON.stringify({ model: tag, messages, stream: true, options: { temperature: 0.3, repeat_penalty: 1.15, num_predict: opts.maxTokens ?? 900, num_ctx: 8192 } }),
  });
  if (!r.ok) throw new Error(`Serveur de modèles : HTTP ${r.status}`);
  let text = "";
  await readNdjson(r, (o) => {
    if (o.error) throw new Error(String(o.error));
    const t = (o.message as { content?: string } | undefined)?.content ?? "";
    if (t) { text += t; onToken(t); }
    if (text.length > (opts.maxChars ?? 20000)) throw new Error("réponse du modèle trop longue");   // flux borné
  });
  return text;
}
