// « aura-sante » : vérification quotidienne de tout ce dont Aura dépend (domaine, e-mails, Brevo, vecteurs, base, IA, web).
// Lancée chaque matin par pg_cron (secret conservé dans Vault) ; le résultat s'affiche dans la console d'administration.
import { adminClient } from "../_shared/store.ts";
import { verifierEtEnregistrer } from "../_shared/sante.ts";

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
  const r = await verifierEtEnregistrer(db);
  return json({ verifie_le: r.verifie_le, pannes: r.controles.filter((c) => c.niveau === "panne").length, attention: r.controles.filter((c) => c.niveau === "attention").length });
});
