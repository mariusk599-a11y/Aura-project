// « aura-vecteurs » : calcule les vecteurs de sens des passages qui n'en ont pas encore (par lots), appelé par pg_cron.
// Seuls la tâche planifiée (secret conservé dans Vault) et le serveur (clé de service) peuvent le lancer.
import { adminClient } from "../_shared/store.ts";
import { embed, embeddingsAvailable, toPgVector } from "../_shared/vecteurs.ts";

const db = adminClient();
function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const cron = req.headers.get("x-cron-secret") ?? "";
  const isService = sameSecret(bearer, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const isCron = !isService && cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true;
  if (!isService && !isCron) return json({ error: "Accès refusé." }, 401);
  if (!embeddingsAvailable()) return json({ error: "Cloudflare non configuré (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID)." }, 503);

  const { data: rows, error } = await db.from("knowledge_chunks").select("id,heading,content,knowledge_sources(title)").is("embedding", null).limit(120);
  if (error) return json({ error: error.message }, 500);
  let done = 0;
  for (let i = 0; i < (rows ?? []).length; i += 40) {
    const batch = rows!.slice(i, i + 40) as unknown as { id: string; heading: string | null; content: string; knowledge_sources: { title: string } | null }[];
    const vectors = await embed(batch.map((r) => `${r.knowledge_sources?.title ?? ""} — ${r.heading ?? ""}\n${r.content}`));
    for (let k = 0; k < batch.length; k++) {
      const { error: e } = await db.from("knowledge_chunks").update({ embedding: toPgVector(vectors[k]) }).eq("id", batch[k].id);
      if (!e) done++;
    }
  }
  const { count } = await db.from("knowledge_chunks").select("id", { count: "exact", head: true }).is("embedding", null);
  return json({ calcules: done, restants: count ?? null });
});
