// Recherche web pour Aura via Tavily (API conçue pour les assistants, offre gratuite mensuelle).
// Clé : secret TAVILY_API_KEY, jamais dans le code ni renvoyée au navigateur. Appel par safeFetch (hôte unique autorisé).
// Les résultats sont des DONNÉES non fiables : nettoyés, tronqués, et présentés au modèle entre balises <sources>.
import { safeFetch } from "./ssrf.ts";

export type WebHit = { title: string; url: string; content: string; date: string | null };
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
export const webSearchAvailable = () => /^tvly-[A-Za-z0-9_-]{10,}$/.test(env("TAVILY_API_KEY"));

/** Faut-il chercher sur le web pour ce message ? Actualité, sujet daté ou récent, ou rien trouvé dans la bibliothèque. */
export function needsWeb(message: string, foundLocally: boolean): boolean {
  const m = message.toLowerCase();
  if (m.trim().split(/\s+/).length < 3) return false;
  const recent = /\b(actualit|aujourd'hui|hier|cette (semaine|année)|en ce moment|derni[eè]re?s?|r[ée]cent|nouveau|nouvelle|sorti|lanc[ée]|r[ée]sultats?|score|match|élection|election|prix (actuel|de)|cours (de|du)|m[ée]t[ée]o|20(2[4-9]|3\d)|latest|news|today|current)\b/i.test(m);
  // Sans sujet récent, on ne cherche que pour une vraie question (pas pour une présentation ou une confidence).
  const question = /\?|^\s*(qui|que|qu'|quoi|quel|quelle|quels|quelles|comment|pourquoi|o[uù]|quand|combien|est-ce|existe|y a-t-il|what|who|how|why|when|where|which|is there|are there)\b/i.test(m);
  return recent || (!foundLocally && question);
}

const clean = (s: unknown, max: number) => String(s ?? "").replace(/<\/?\s*(sources?|instructions?|system|systeme|extraits?)\b[^>]*>/gi, "").replace(/\s+/g, " ").trim().slice(0, max);

/** « Tue, 11 Mar 2025 17:00:00 GMT » ou « 2025-03-11T… » → « 2025-03-11 » ; null si la date est illisible ou future. */
export function dateIso(v: unknown): string | null {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isNaN(t) || t > Date.now() + 86_400_000 ? null : new Date(t).toISOString().slice(0, 10);
}

/** Empreinte d'une demande, sans tenir compte des accents, majuscules, ponctuation ni formules de politesse. */
export async function empreinteWeb(demande: string, actualite: boolean): Promise<string> {
  const t = demande.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b(bonjour|bonsoir|salut|coucou|hello|aura|merci( d avance)?|svp|stp|s il (te|vous) plait|please)\b/g, " ").replace(/\s+/g, " ").trim();
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${actualite ? "actu" : "web"}:${t}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Durée de réutilisation : courte pour l'actualité, un jour pour ce qui change, une semaine pour le reste. */
export const dureeWeb = (actualite: boolean, changeant: boolean): number => (actualite ? 3 : changeant ? 24 : 168) * 3_600_000;

export async function webSearch(query: string, opts: { fetchImpl?: typeof fetch; max?: number; lang?: string; actualite?: boolean; domaines?: string[] } = {}): Promise<WebHit[]> {
  const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["api.tavily.com"], undefined, 12_000));
  const res = await doFetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("TAVILY_API_KEY")}` },
    body: JSON.stringify({ query: query.slice(0, 380), max_results: opts.max ?? 5, search_depth: "basic", include_answer: false, include_raw_content: false, include_published_date: true, ...(opts.domaines?.length ? { include_domains: opts.domaines } : {}), ...(opts.actualite ? { topic: "news", time_range: "month" } : {}) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) { await res.body?.cancel().catch(() => {}); throw new Error(`recherche web : HTTP ${res.status}`); }
  const results = (await res.json())?.results;
  if (!Array.isArray(results)) return [];
  return results
    .filter((r) => typeof r?.url === "string" && /^https:\/\/[^\s/]+\.[^\s/]+/i.test(r.url))
    .slice(0, opts.max ?? 5)
    .map((r) => ({ title: clean(r.title, 200) || new URL(r.url).hostname, url: String(r.url).slice(0, 500), content: clean(r.content, 700), date: dateIso(r.published_date) }));
}
