// Point d'entrée de « aura-veille » : relevé des fils d'actualité. Appelé par pg_cron toutes les 30 minutes.
import { adminClient } from "../_shared/store.ts";
import { type FeedItem, runVeille } from "./veille.ts";

const db = adminClient();
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

/** Comparaison à temps constant (pas de fuite d'information par la durée). */
function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée.", { status: 405 });
  // Seuls la tâche planifiée (secret conservé dans Vault) et le serveur lui-même (clé de service) peuvent lancer un relevé.
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const cron = req.headers.get("x-cron-secret") ?? "";
  const isService = sameSecret(bearer, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const isCron = !isService && cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true;
  if (!isService && !isCron) return new Response(JSON.stringify({ error: "Accès refusé." }), { status: 401, headers: { "Content-Type": "application/json" } });
  const force = isService && new URL(req.url).searchParams.get("force") === "1";
  const result = await runVeille({
    feeds: async () => must(await db.from("news_feeds").select("id,url,last_fetched_at").eq("enabled", true)) ?? [],
    saveItems: async (feedId: string, items: FeedItem[]) => {
      const rows = items.map((i) => ({ feed_id: feedId, ...i }));
      const { data, error } = await db.from("news_items").upsert(rows, { onConflict: "url", ignoreDuplicates: true }).select("id");
      if (error) throw new Error(error.message);
      return data?.length ?? 0;
    },
    markFeed: async (feedId: string, error: string | null) => { await db.from("news_feeds").update({ last_fetched_at: new Date().toISOString(), last_error: error }).eq("id", feedId); },
    purge: async (days: number) => { await db.from("news_items").delete().lt("published_at", new Date(Date.now() - days * 86400e3).toISOString()); },
    recluster: async () => Number(must(await db.rpc("aura_news_recluster", { p_days: 4 })) ?? 0),
  }, fetch, force);
  return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json; charset=utf-8" } });
});
