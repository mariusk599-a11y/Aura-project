// « aura-examen » : l'examen de nuit. Réservée au serveur (secret pg_cron ou clé de service). Explications : docs/EXAMEN.md
import { adminClient } from "../_shared/store.ts";
import { avancer, lireReponse, SERIES, type Ligne } from "../_shared/examen.ts";

const db = adminClient(), cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", base = Deno.env.get("SUPABASE_URL") ?? "", publique = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
type Examen = { id: string; serie: number; position: number; lignes: Ligne[] };

async function passer(e: Examen) {
  let invite = "";
  try {
    // Un visiteur d'essai, sans aucun droit particulier, effacé avec ses conversations dès la fin du passage.
    const s = await (await fetch(`${base}/auth/v1/signup`, { method: "POST", headers: { apikey: publique, "Content-Type": "application/json" }, body: '{"data":{}}', signal: AbortSignal.timeout(10_000) })).json();
    invite = s?.user?.id ?? ""; if (!s?.access_token || !invite) throw new Error("compte d'essai refusé");
    const suite = await avancer(e, async (message) => {
      const r = await fetch(`${base}/functions/v1/aura-fiches`, { method: "POST", signal: AbortSignal.timeout(50_000), headers: { apikey: publique, Authorization: `Bearer ${s.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ message, conversation_id: null, tz: "Africa/Abidjan" }) });
      const lu = lireReponse(await r.text());
      const m = await db.from("messages").select("model").eq("user_id", invite).eq("role", "assistant").order("created_at", { ascending: false }).limit(1).maybeSingle();
      return { ...lu, modele: lu.texte ? (m.data as { model: string | null } | null)?.model ?? null : null };
    });
    must(await db.from("examens").update({ ...suite, erreur: null }).eq("id", e.id).eq("position", e.position));
  } catch (x) {
    await db.from("examens").update({ erreur: String((x as Error).message).slice(0, 300) }).eq("id", e.id);
  } finally {
    if (invite) await db.auth.admin.deleteUser(invite).catch(() => {});
    await db.from("examens").update({ verrou: null }).eq("id", e.id);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const cron = req.headers.get("x-cron-secret") ?? "", service = cle.length > 20 && req.headers.get("Authorization") === `Bearer ${cle}`;
  if (!service && !(cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true)) return json({ error: "Accès refusé." }, 401);
  const nouveau = (await req.json().catch(() => ({})) as { nouveau?: boolean }).nouveau === true;
  // Resté ouvert plus d'une heure : il est clos tel quel, et la console dit qu'il est incomplet.
  await db.from("examens").update({ etat: "incomplet", fin: new Date().toISOString() }).eq("etat", "en_cours").lt("debut", new Date(Date.now() - 3600e3).toISOString());
  const lire = async () => must(await db.from("examens").select("id,serie,position,lignes").eq("etat", "en_cours").limit(1).maybeSingle()) as Examen | null;
  let e = await lire();
  if (!e && nouveau) {
    const avant = must(await db.from("examens").select("serie").order("debut", { ascending: false }).limit(1).maybeSingle()) as { serie: number } | null;
    must(await db.from("examens").insert({ serie: avant ? (avant.serie + 1) % SERIES : 0 })); e = await lire();
    await db.from("examens").delete().lt("debut", new Date(Date.now() - 365 * 86400e3).toISOString());   // un an de résultats
  }
  if (!e) return json({ termine: true });
  const libre = must(await db.from("examens").update({ verrou: new Date().toISOString() }).eq("id", e.id).or(`verrou.is.null,verrou.lt.${new Date(Date.now() - 180e3).toISOString()}`).select("id"));
  if (!libre?.length) return json({ occupe: true }, 202);
  (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(passer((await lire()) ?? e));
  return json({ ok: true }, 202);
});
