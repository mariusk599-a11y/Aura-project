// « aura-vecteurs » : calcule les vecteurs de sens des passages qui n'en ont pas encore (par lots), appelé par pg_cron.
// Seuls la tâche planifiée (secret conservé dans Vault) et le serveur (clé de service) peuvent le lancer.
import { adminClient } from "../_shared/store.ts";
import { embed, embeddingsAvailable, embedModel, staleFilter, vectorColumns } from "../_shared/vecteurs.ts";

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

  // Quelqu'un discute avec Aura : ce travail de fond ralentirait sa réponse. Il reprend quand la discussion se calme.
  const { data: recent } = await db.from("messages").select("created_at").gte("created_at", new Date(Date.now() - 120_000).toISOString()).limit(1);
  if (recent?.length) return json({ attente: "conversation en cours" });

  // Passages sans vecteur, ou calculés par un autre modèle (passage de Cloudflare à Voyage) : recalculés par lots.
  const model = embedModel()!;
  // Vitesse adaptative pour Voyage : sans moyen de paiement, Voyage limite à environ 10 000 jetons et 3 requêtes par minute.
  // Le lot double après chaque minute réussie (jusqu'à 600) et se divise par deux dès un refus (429), sans descendre sous 12.
  const { data: lotRow } = await db.from("app_settings").select("value").eq("key", "vecteurs_lot").maybeSingle();
  const voyage = model === "voyage-4-lite";
  const lot = voyage ? Math.min(600, Math.max(12, Number(lotRow?.value) || 24)) : 120;
  const perRun = lot;
  const batchSize = voyage ? Math.min(lot, 200) : 40;
  const saveLot = (v: number) => db.from("app_settings").upsert({ key: "vecteurs_lot", value: v, updated_at: new Date().toISOString() });
  const stale = staleFilter();
  let done = 0;
  const run = async (table: "knowledge_chunks" | "file_chunks") => {
    const cols = table === "knowledge_chunks" ? "id,heading,content,knowledge_sources(title)" : "id,content";
    const { data: rows, error } = await db.from(table).select(cols).or(stale).limit(perRun - done);
    if (error) throw new Error(error.message);
    for (let i = 0; i < (rows ?? []).length; i += batchSize) {
      const batch = rows!.slice(i, i + batchSize) as unknown as { id: string; heading?: string | null; content: string; knowledge_sources?: { title: string } | null }[];
      const vectors = await embed(batch.map((r) => table === "knowledge_chunks" ? `${r.knowledge_sources?.title ?? ""} — ${r.heading ?? ""}\n${r.content}` : r.content), { inputType: "document" });
      for (let k = 0; k < batch.length; k++) {
        const { error: e } = await db.from(table).update(vectorColumns(vectors[k])).eq("id", batch[k].id);
        if (!e) done++;
      }
    }
  };
  try {
    await run("knowledge_chunks");
    if (done < perRun) await run("file_chunks");
  } catch (e) {
    if (e instanceof Error && /429/.test(e.message)) {
      if (voyage) await saveLot(Math.max(12, Math.floor(lot / 2)));
      const until = new Date(Date.now() + (voyage ? 120e3 : 3600e3)).toISOString();
      await db.from("app_settings").upsert({ key: "vecteurs_pause_until", value: until, updated_at: new Date().toISOString() });
      return json({ calcules: done, pause_jusqua: until });
    }
    return json({ calcules: done, error: e instanceof Error ? e.message.slice(0, 200) : "erreur" }, 500);
  }
  if (voyage && done >= lot) await saveLot(Math.min(600, lot * 2));
  return json({ modele: model, lot, calcules: done });   // pas de comptage du reste : il relisait toute la table chaque minute (4 s)
});
