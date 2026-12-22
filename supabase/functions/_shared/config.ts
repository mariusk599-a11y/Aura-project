// Configuration lue dans les secrets de la fonction (jamais dans le code du navigateur).
const env = (k: string) => (typeof Deno !== "undefined" ? Deno.env.get(k) : undefined) ?? "";

export type SearchProvider = "brave" | "tavily" | "none";

export function loadConfig() {
  const brave = env("BRAVE_API_KEY"), tavily = env("TAVILY_API_KEY");
  const wanted = env("AURA_SEARCH");
  const search: SearchProvider = wanted === "tavily" && tavily ? "tavily" : wanted === "brave" && brave ? "brave" : brave ? "brave" : tavily ? "tavily" : "none";
  return { search, braveKey: brave, tavilyKey: tavily, voyageKey: env("VOYAGE_API_KEY"), allowedOrigin: env("AURA_ALLOWED_ORIGIN") || "*" };
}
export type AuraConfig = ReturnType<typeof loadConfig>;
