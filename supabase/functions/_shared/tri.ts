// La meilleure source en premier : le reclasseur Voyage (rerank-3-lite) lit la question et chaque passage, et les note de 0 à 1.
// Service facultatif : sans clé, en cas de lenteur ou de limite atteinte, l'ordre d'origine est gardé et la réponse n'attend pas.
import { safeFetch } from "./ssrf.ts";

const cle = () => (Deno.env.get("VOYAGE_API_KEY") ?? "").trim();
let repos = 0;   // heure avant laquelle on ne rappelle pas un service saturé
export const oublierRepos = () => { repos = 0; };

/** Notes de pertinence, dans l'ordre des documents ; null si le tri n'a pas pu être fait. */
export async function noter(question: string, documents: string[], opts: { fetchImpl?: typeof fetch; timeoutMs?: number } = {}): Promise<number[] | null> {
  if (cle().length < 20 || documents.length < 2 || Date.now() < repos) return null;
  const timeout = opts.timeoutMs ?? 1500;
  try {
    const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["api.voyageai.com"], undefined, timeout));
    const res = await doFetch("https://api.voyageai.com/v1/rerank", {
      method: "POST", signal: AbortSignal.timeout(timeout),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle()}` },
      body: JSON.stringify({ model: "rerank-3-lite", query: question.slice(0, 1000), documents: documents.map((d) => d.slice(0, 1200)) }),
    });
    if (!res.ok) { await res.body?.cancel().catch(() => {}); if (res.status === 429 || res.status === 402) repos = Date.now() + 25_000; console.log("aura-tri", res.status); return null; }
    const notes = new Array<number>(documents.length).fill(0);
    const data = (await res.json())?.data as { index: number; relevance_score: number }[] | undefined;
    if (!Array.isArray(data) || data.length !== documents.length) return null;
    for (const d of data) { if (!(d.index in notes) || typeof d.relevance_score !== "number") return null; notes[d.index] = d.relevance_score; }
    return notes;
  } catch { return null; }
}

/** Trie du plus au moins pertinent et retire ce qui est nettement hors sujet par rapport au meilleur (jamais tout). */
export async function trier<T>(question: string, items: T[], texte: (x: T) => string, max: number, opts: Parameters<typeof noter>[2] = {}): Promise<T[]> {
  const notes = await noter(question, items.map(texte), opts);
  if (!notes) return items.slice(0, max);
  const classe = items.map((x, i) => ({ x, n: notes[i] })).sort((a, b) => b.n - a.n);
  return classe.filter((c) => c.n >= classe[0].n * 0.35).slice(0, max).map((c) => c.x);
}
