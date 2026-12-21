// Configuration lue dans les secrets de la fonction (jamais dans le code du navigateur).
const env = (k: string) => (typeof Deno !== "undefined" ? Deno.env.get(k) : undefined) ?? "";
const int = (k: string, d: number) => { const n = Number.parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };

export type SearchProvider = "brave" | "tavily" | "none";

export function loadConfig() {
  const brave = env("BRAVE_API_KEY"), tavily = env("TAVILY_API_KEY");
  const wanted = env("AURA_SEARCH");
  const search: SearchProvider = wanted === "tavily" && tavily ? "tavily" : wanted === "brave" && brave ? "brave" : brave ? "brave" : tavily ? "tavily" : "none";
  return {
    model: env("AURA_MODEL") || "claude-opus-5-5",            // modèle principal (configurable : claude-sonnet-5-5 pour réduire le coût)
    routerModel: env("AURA_ROUTER_MODEL") || "claude-haiku-5-5", // routeur rapide et peu coûteux
    freeModel: env("AURA_FREE_MODEL") || "",                     // facultatif : modèle des questions gratuites (vide = même modèle)
    freePerDay: int("AURA_FREE_PER_DAY", 3),
    // Plafond de dépense quotidienne (USD) au-delà duquel les questions GRATUITES sont suspendues jusqu'au lendemain. 0 = sans plafond.
    dailyFreeBudgetUsd: Number.parseFloat(env("AURA_DAILY_BUDGET_FREE_USD")) || 0,
    maxPerMinute: int("AURA_MAX_PER_MINUTE", 8),
    search, braveKey: brave, tavilyKey: tavily,
    voyageKey: env("VOYAGE_API_KEY"),
    allowedOrigin: env("AURA_ALLOWED_ORIGIN") || "*",
  };
}
export type AuraConfig = ReturnType<typeof loadConfig>;

// Prix publics par million de jetons (USD) — à mettre à jour si les tarifs changent.
export const MODEL_PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  "claude-opus-4-8": { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
};
export const SEARCH_PRICE_USD: Record<SearchProvider, number> = { brave: 0.005, tavily: 0.008, none: 0 };
export const EMBED_PRICE_PER_MTOK = 0.02; // Voyage voyage-3.5-lite

export interface Usage { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null }

export function costUsd(model: string, u: Usage | null | undefined): number {
  if (!u) return 0;
  const p = MODEL_PRICES[model] ?? MODEL_PRICES["claude-opus-5-5"];
  return ((u.input_tokens ?? 0) * p.input + (u.output_tokens ?? 0) * p.output +
    (u.cache_read_input_tokens ?? 0) * p.cacheRead + (u.cache_creation_input_tokens ?? 0) * p.cacheWrite) / 1e6;
}

// Modèles proposés dans la console d'administration.
export const ALLOWED_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5"] as const;

/** Applique les réglages modifiés dans la console (table app_settings) par-dessus la configuration des secrets. */
export function applySettings(base: AuraConfig, s: Record<string, unknown>): AuraConfig & { maintenance: { active: boolean; message: string } } {
  const num = (v: unknown, d: number, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : d);
  const model = typeof s.model === "string" && (ALLOWED_MODELS as readonly string[]).includes(s.model) ? s.model : base.model;
  const freeModel = typeof s.free_model === "string" && (s.free_model === "" || (ALLOWED_MODELS as readonly string[]).includes(s.free_model)) ? s.free_model : base.freeModel;
  const m = (s.maintenance ?? {}) as { active?: unknown; message?: unknown };
  return {
    ...base, model, freeModel,
    freePerDay: Math.round(num(s.free_per_day, base.freePerDay, 0, 50)),
    dailyFreeBudgetUsd: num(s.daily_free_budget_usd, base.dailyFreeBudgetUsd, 0, 10000),
    maxPerMinute: Math.round(num(s.max_per_minute, base.maxPerMinute, 1, 60)),
    search: s.web_search === false ? "none" : base.search,
    maintenance: { active: m.active === true, message: typeof m.message === "string" ? m.message.slice(0, 300) : "" },
  };
}
