// « aura-reserve » : relevé quotidien de la réserve d'apprentissage. Appelé par pg_cron (secret conservé dans Vault) ou par le serveur.
import { adminClient } from "../_shared/store.ts";
import { relever } from "../_shared/reserve.ts";

const db = adminClient();
function memeSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const service = memeSecret((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const cron = req.headers.get("x-cron-secret") ?? "";
  if (!service && !(cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true)) return json({ error: "Accès refusé." }, 401);
  // Une page d'archives précise peut être demandée pour remplir la réserve plus vite.
  const page = Number((await req.json().catch(() => null))?.page);
  try { return json(await relever(db, undefined, Number.isInteger(page) && page >= 2 && page <= 500 ? page : undefined)); }
  catch (e) { console.error(`[reserve] ${(e as Error).message}`); return json({ error: "Relevé impossible." }, 500); }
});
