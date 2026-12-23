// Vecteurs de sens (« embeddings ») : Voyage (voyage-3.5-lite) si sa clé existe, sinon Cloudflare Workers AI (bge-m3, gratuit). 1024 dimensions.
// Clés : secrets VOYAGE_API_KEY, ou CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID ; jamais dans le code, jamais renvoyées au navigateur.
import { safeFetch } from "./ssrf.ts";

export const EMBED_MODEL = "@cf/baai/bge-m3";
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const cloudflareReady = () => env("CLOUDFLARE_API_TOKEN").length > 10 && /^[a-f0-9]{32}$/i.test(env("CLOUDFLARE_ACCOUNT_ID"));
const voyageReady = () => env("VOYAGE_API_KEY").length >= 20;

/**
 * Service de vecteurs utilisé partout (bibliothèque, fichiers, questions) : Voyage dès que VOYAGE_API_KEY existe, sinon Cloudflare.
 * Les deux ne « parlent » pas la même langue : chaque passage garde le nom du modèle qui l'a calculé (embedding_model),
 * et la recherche ne compare une question qu'aux passages du même modèle. aura-vecteurs recalcule les autres.
 */
export const embedModel = (): "voyage-3.5-lite" | "bge-m3" | null => voyageReady() ? "voyage-3.5-lite" : cloudflareReady() ? "bge-m3" : null;
export const embeddingsAvailable = () => embedModel() !== null;

/** Calcule un vecteur de 1024 dimensions par texte. « query » pour une question, « document » pour un passage à ranger. */
export async function embed(texts: string[], opts: { fetchImpl?: typeof fetch; timeoutMs?: number; inputType?: "query" | "document" } = {}): Promise<number[][]> {
  if (!texts.length) return [];
  const model = embedModel();
  if (!model) throw new Error("vecteurs : aucun service configuré");
  const timeout = opts.timeoutMs ?? 20_000;
  let res: Response, data: unknown;
  if (model === "voyage-3.5-lite") {
    const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["api.voyageai.com"], undefined, timeout));
    res = await doFetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("VOYAGE_API_KEY")}` },
      body: JSON.stringify({ input: texts.map((t) => t.slice(0, 4000)), model, input_type: opts.inputType ?? "document", output_dimension: VOYAGE_DIMS }),
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`vecteurs : HTTP ${res.status}`); }
    data = ((await res.json())?.data as { embedding: number[]; index: number }[] | undefined)?.sort((x, y) => x.index - y.index).map((d) => d.embedding);
  } else {
    const url = `https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${EMBED_MODEL}`;
    const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["api.cloudflare.com"], undefined, timeout));
    res = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("CLOUDFLARE_API_TOKEN")}` },
      body: JSON.stringify({ text: texts.map((t) => t.slice(0, 2000)) }),
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`vecteurs : HTTP ${res.status}`); }
    data = (await res.json())?.result?.data;
  }
  const dims = model === "voyage-3.5-lite" ? VOYAGE_DIMS : 1024;
  if (!Array.isArray(data) || data.length !== texts.length || !data.every((v) => Array.isArray(v) && v.length === dims)) throw new Error("vecteurs : réponse inattendue");
  return data as number[][];
}

/**
 * Voyage en 512 dimensions : deux fois moins de place que bge-m3 (1024), qualité de recherche quasi identique.
 * Ses vecteurs vont dans la colonne embedding_v (halfvec 512) ; l'ancienne colonne embedding (1024) est vidée au passage,
 * ce qui libère la place des vecteurs Cloudflare au fil du recalcul.
 */
export const VOYAGE_DIMS = 512;

/** Colonnes à écrire pour un vecteur calculé par le modèle courant. */
export function vectorColumns(v: number[]): Record<string, string | null> {
  const model = embedModel();
  return model === "voyage-3.5-lite"
    ? { embedding_v: toPgVector(v), embedding: null, embedding_model: model }
    : { embedding: toPgVector(v), embedding_v: null, embedding_model: model };
}

/** Filtre PostgREST des passages à (re)calculer pour le modèle courant. */
export function staleFilter(): string {
  const model = embedModel();
  if (!model) return "embedding.is.null";
  const col = model === "voyage-3.5-lite" ? "embedding_v" : "embedding";
  return `${col}.is.null,embedding_model.is.null,embedding_model.neq.${model}`;
}

/** Format accepté par pgvector. */
export const toPgVector = (v: number[]) => `[${v.map((x) => Number(x).toFixed(6)).join(",")}]`;
