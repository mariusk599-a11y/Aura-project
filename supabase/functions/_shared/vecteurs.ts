// Vecteurs de sens (« embeddings ») calculés par Cloudflare Workers AI (offre gratuite), modèle multilingue bge-m3 (1024 dimensions).
// Clés : secrets CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID ; jamais dans le code, jamais renvoyées au navigateur.
import { safeFetch } from "./ssrf.ts";

export const EMBED_MODEL = "@cf/baai/bge-m3";
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
export const embeddingsAvailable = () => env("CLOUDFLARE_API_TOKEN").length > 10 && /^[a-f0-9]{32}$/i.test(env("CLOUDFLARE_ACCOUNT_ID"));

/** Calcule un vecteur par texte (au plus 50 textes par appel). */
export async function embed(texts: string[], opts: { fetchImpl?: typeof fetch; timeoutMs?: number } = {}): Promise<number[][]> {
  if (!texts.length) return [];
  const url = `https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${EMBED_MODEL}`;
  const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["api.cloudflare.com"], undefined, opts.timeoutMs ?? 20_000));
  const res = await doFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("CLOUDFLARE_API_TOKEN")}` },
    body: JSON.stringify({ text: texts.map((t) => t.slice(0, 2000)) }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
  });
  if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`vecteurs : HTTP ${res.status}`); }
  const data = (await res.json())?.result?.data;
  if (!Array.isArray(data) || data.length !== texts.length || !data.every((v) => Array.isArray(v) && v.length === 1024)) throw new Error("vecteurs : réponse inattendue");
  return data as number[][];
}

/** Format accepté par pgvector. */
export const toPgVector = (v: number[]) => `[${v.map((x) => Number(x).toFixed(6)).join(",")}]`;
