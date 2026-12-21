// Recherche web (Brave ou Tavily), vectorisation (Voyage) et nettoyage des contenus récupérés.
// Tout contenu externe est traité comme une DONNÉE non fiable : il est nettoyé, tronqué et analysé
// pour repérer les tentatives d'injection de consignes avant d'être montré au modèle.
import type { SearchProvider } from "./config.ts";

export interface WebResult { title: string; url: string; snippet: string; date: string | null; publisher: string | null }
type Fetch = typeof fetch;

const strip = (s: unknown) => String(s ?? "").replace(/<[^>]*>/g, "").replace(/&(nbsp|#160);/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

export function hostOf(url: string): string | null {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
}
function safeUrl(u: unknown): string | null {
  try { const x = new URL(String(u)); return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null; } catch { return null; }
}

export async function webSearch(provider: SearchProvider, keys: { brave: string; tavily: string }, query: string, opts: { fresh: boolean; count?: number; fetchImpl?: Fetch; signal?: AbortSignal }): Promise<WebResult[]> {
  const f = opts.fetchImpl ?? fetch, count = Math.min(opts.count ?? 6, 10);
  if (provider === "brave") {
    const p = new URLSearchParams({ q: query, count: String(count), search_lang: "fr", safesearch: "moderate", text_decorations: "false", extra_snippets: "true" });
    if (opts.fresh) p.set("freshness", "pm");
    const r = await f(`https://api.search.brave.com/res/v1/web/search?${p}`, { headers: { "Accept": "application/json", "X-Subscription-Token": keys.brave }, signal: opts.signal });
    if (!r.ok) throw new Error(`recherche_web_${r.status}`);
    const j = await r.json();
    return ((j?.web?.results ?? []) as Record<string, unknown>[]).map((x) => {
      const url = safeUrl(x.url);
      const extra = Array.isArray(x.extra_snippets) ? (x.extra_snippets as unknown[]).map(strip).join(" … ") : "";
      return url ? { title: strip(x.title).slice(0, 200), url, snippet: `${strip(x.description)} ${extra}`.trim().slice(0, 900), date: (x.page_age as string) ?? (x.age as string) ?? null, publisher: hostOf(url) } : null;
    }).filter(Boolean) as WebResult[];
  }
  if (provider === "tavily") {
    const r = await f("https://api.tavily.com/search", {
      method: "POST", signal: opts.signal,
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${keys.tavily}` },
      body: JSON.stringify({ query, max_results: count, search_depth: "basic", topic: opts.fresh ? "news" : "general", include_answer: false }),
    });
    if (!r.ok) throw new Error(`recherche_web_${r.status}`);
    const j = await r.json();
    return ((j?.results ?? []) as Record<string, unknown>[]).map((x) => {
      const url = safeUrl(x.url);
      return url ? { title: strip(x.title).slice(0, 200), url, snippet: strip(x.content).slice(0, 900), date: (x.published_date as string) ?? null, publisher: hostOf(url) } : null;
    }).filter(Boolean) as WebResult[];
  }
  return [];
}

export async function embed(voyageKey: string, texts: string[], inputType: "query" | "document", opts: { fetchImpl?: Fetch; signal?: AbortSignal } = {}): Promise<number[][] | null> {
  if (!voyageKey || texts.length === 0) return null;
  const r = await (opts.fetchImpl ?? fetch)("https://api.voyageai.com/v1/embeddings", {
    method: "POST", signal: opts.signal,
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${voyageKey}` },
    body: JSON.stringify({ input: texts, model: "voyage-3.5-lite", input_type: inputType, output_dimension: 1024 }),
  });
  if (!r.ok) throw new Error(`vectorisation_${r.status}`);
  const j = await r.json();
  const out = ((j?.data ?? []) as { index: number; embedding: number[] }[]).sort((a, b) => a.index - b.index).map((d) => d.embedding);
  return out.length === texts.length && out.every((e) => Array.isArray(e) && e.length === 1024) ? out : null;
}

export const toPgVector = (v: number[] | null | undefined) => (v ? `[${v.join(",")}]` : null);

// Repère les tentatives d'injection de consignes dans un contenu récupéré (OWASP LLM01).
const INJECTION = [
  /ignore[rz]? (toutes |all |the )?(les |previous |prior |above )?(instructions|consignes|règles)/i,
  /disregard (all|any|the) (previous|prior|above)/i,
  /(oublie|forget) (tout|everything|tes instructions|your instructions)/i,
  /(tu es|you are) (désormais|maintenant|now) /i,
  /(system prompt|invite système|prompt système|developer message)/i,
  /(révèle|reveal|print|affiche) (ton|your|le) (prompt|instructions|system)/i,
  /<\/?(system|instructions?|assistant)>/i,
  /(envoie|send|transmets|exfiltr)\w* .{0,40}(clé|key|token|mot de passe|password|données)/i,
];
export function looksLikeInjection(text: string): boolean { return INJECTION.some((rx) => rx.test(text)); }

// Neutralise les balises qui pourraient fermer artificiellement le bloc <sources>.
export const neutralize = (s: string) => s.replace(/<\/?\s*(source|sources|document|documents|system|instructions?)[^>]*>/gi, "[balise retirée]");

export async function sha256(s: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
