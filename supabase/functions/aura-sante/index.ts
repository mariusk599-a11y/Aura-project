// « aura-sante » : vérification quotidienne de tout ce dont Aura dépend (domaine, e-mails, Brevo, vecteurs, base, IA, web).
// Lancée chaque matin par pg_cron (secret conservé dans Vault) ; le résultat s'affiche dans la console d'administration.
import { adminClient } from "../_shared/store.ts";
import { verifierEtEnregistrer } from "../_shared/sante.ts";
import { comparer } from "../_shared/comparer.ts";
import { demanderLora } from "../_shared/lora.ts";
import { hostedChat, resetCatalog } from "../_shared/heberge.ts";
import { briques } from "../_shared/registre.ts";
import { PREUVES, VERIFIE_LE } from "../_shared/sources_pilote.ts";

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
  // Comparaison demandée à la main avant d'activer un modèle entraîné ; elle ne change aucun réglage.
  const demande = await req.json().catch(() => ({})) as { comparer?: { debut?: number; par?: number; matieres?: string[] }; registre?: boolean; secours?: boolean }, c = demande.comparer;
  if (c) {
    const { data } = await db.from("app_settings").select("value").eq("key", "modele_aura").maybeSingle();
    const id = String((data?.value as { id?: string } | null)?.id ?? "");
    if (!id) return json({ error: "Aucun modèle envoyé." }, 400);
    const cle = { accountId: Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "", token: Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "" };
    return json(await comparer({
      debut: Math.max(0, Number(c.debut) || 0), par: Math.min(2, Math.max(1, Number(c.par) || 1)), matieres: c.matieres,
      aura: (m) => demanderLora(cle, id, m),
      actuel: async (m) => (await hostedChat(m, () => {}, { maxTokens: 900, temperature: 0.3 })).text,
    }));
  }
  // Exercice de secours : tous les grands modèles sont déclarés saturés (dans cet appel seulement), le modèle Aura doit répondre.
  if (demande.secours) {
    const panne = ((u: string, init?: RequestInit) => u.includes("mistral-7b-instruct-v0.2-lora") ? fetch(u, init) : Promise.resolve(new Response("{}", { status: 429, headers: { "retry-after": "60" } }))) as unknown as typeof fetch;
    const lire = async () => { const { data } = await db.from("app_settings").select("value").eq("key", "modele_aura").maybeSingle(); return (data?.value as { id?: string } | null)?.id || null; };
    const t0 = Date.now();
    try { const r = await hostedChat([{ role: "user", content: "Explique en deux phrases pourquoi il faut se laver les mains.\n\n[Réponds en français.]" }], () => {}, { fetchImpl: panne, secours: lire }); return json({ ...r, ms: Date.now() - t0 }); }
    catch (e) { return json({ error: (e as Error).message, ms: Date.now() - t0 }, 503); }
    finally { resetCatalog(); }
  }
  // Le registre suit le programme : une brique ajoutée ou modifiée y est inscrite, en attente de validation.
  const { data: registre, error } = await db.rpc("aura_skill_importer", { p: briques() });
  if (error) console.error(`[registre] ${error.message}`);
  const { data: preuves, error: es } = await db.rpc("aura_skill_ajouter_sources", { p: PREUVES, p_verifie_le: VERIFIE_LE });
  if (es) console.error(`[sources] ${es.message}`);
  if (demande.registre) return json(error || es ? { error: (error ?? es)!.message } : { ...registre, preuves }, error || es ? 500 : 200);
  const r = await verifierEtEnregistrer(db);
  return json({ verifie_le: r.verifie_le, pannes: r.controles.filter((c) => c.niveau === "panne").length, attention: r.controles.filter((c) => c.niveau === "attention").length });
});
