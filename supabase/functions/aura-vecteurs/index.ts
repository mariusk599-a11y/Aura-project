// « aura-vecteurs » : calcule les vecteurs de sens des passages qui n'en ont pas encore (par lots), appelé par pg_cron.
// Seuls la tâche planifiée (secret conservé dans Vault) et le serveur (clé de service) peuvent le lancer.
import { adminClient } from "../_shared/store.ts";
import { embed, embeddingsAvailable, embedModel, toPgVector } from "../_shared/vecteurs.ts";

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
  if (!embeddingsAvailable()) return json({ error: "Aucun service de vecteurs configuré (VOYAGE_API_KEY, ou CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID)." }, 503);

  // Quota gratuit de Cloudflare épuisé (HTTP 429) : pause d'une heure, pour laisser le quota à la conversation et aux images.
  const { data: pause } = await db.from("app_settings").select("value").eq("key", "vecteurs_pause_until").maybeSingle();
  if (pause?.value && Date.parse(String(pause.value)) > Date.now()) return json({ en_pause_jusqua: pause.value });

  // Passages sans vecteur, ou calculés par un autre modèle (passage de Cloudflare à Voyage) : recalculés par lots.
  const model = embedModel()!;
  const perRun = model === "voyage-3.5-lite" ? 600 : 120;   // Voyage est rapide et peu coûteux ; Cloudflare a un petit quota gratuit
  const stale = `embedding.is.null,embedding_model.is.null,embedding_model.neq.${model}`;
  let done = 0;
  const run = async (table: "knowledge_chunks" | "file_chunks") => {
    const cols = table === "knowledge_chunks" ? "id,heading,content,knowledge_sources(title)" : "id,content";
    const { data: rows, error } = await db.from(table).select(cols).or(stale).limit(perRun - done);
    if (error) throw new Error(error.message);
    for (let i = 0; i < (rows ?? []).length; i += 40) {
      const batch = rows!.slice(i, i + 40) as unknown as { id: string; heading?: string | null; content: string; knowledge_sources?: { title: string } | null }[];
      const vectors = await embed(batch.map((r) => table === "knowledge_chunks" ? `${r.knowledge_sources?.title ?? ""} — ${r.heading ?? ""}\n${r.content}` : r.content), { inputType: "document" });
      for (let k = 0; k < batch.length; k++) {
        const { error: e } = await db.from(table).update({ embedding: toPgVector(vectors[k]), embedding_model: model }).eq("id", batch[k].id);
        if (!e) done++;
      }
    }
  };
  try {
    await run("knowledge_chunks");
    if (done < perRun) await run("file_chunks");
  } catch (e) {
    if (e instanceof Error && /429/.test(e.message)) {
      const until = new Date(Date.now() + (model === "voyage-3.5-lite" ? 300e3 : 3600e3)).toISOString();
      await db.from("app_settings").upsert({ key: "vecteurs_pause_until", value: until, updated_at: new Date().toISOString() });
      return json({ calcules: done, pause_jusqua: until });
    }
    return json({ calcules: done, error: e instanceof Error ? e.message.slice(0, 200) : "erreur" }, 500);
  }
  const { count } = await db.from("knowledge_chunks").select("id", { count: "exact", head: true }).or(stale);
  return json({ modele: model, calcules: done, restants: count ?? null });
});
