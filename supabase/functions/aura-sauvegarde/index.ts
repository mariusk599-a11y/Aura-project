// « aura-sauvegarde » : copie la base dans l'espace privé « aura-sauvegardes », une page par appel, chaque page relue et essayée.
// Réservée au serveur (secret pg_cron ou clé de service). Mode d'emploi et restauration : docs/SAUVEGARDE.md
import { adminClient } from "../_shared/store.ts";
import { avancer, type Coffre } from "../_shared/sauvegarde.ts";

const db = adminClient(), cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
const seau = () => db.storage.from("aura-sauvegardes");

const coffre: Coffre = {
  page: async (table, bloc, blocs) => (must(await db.rpc("aura_sauvegarde_page", { p_table: table, p_bloc: bloc, p_blocs: blocs })) as { n: number; lignes: string | null; blocs: number }[])[0],
  essai: async (table, lignes) => Number(must(await db.rpc("aura_sauvegarde_essai", { p_table: table, p_lignes: lignes }))),
  ecrire: async (nom, octets) => { must(await seau().upload(nom, octets, { contentType: "application/gzip", upsert: true })); },
  lire: async (nom) => new Uint8Array(await (must(await seau().download(nom)) as Blob).arrayBuffer()),
};

async function etape(id: string) {
  const s = must(await db.from("sauvegardes").select("*").eq("id", id).single());
  if (s.etat !== "en_cours") return;
  try {
    const suite = await avancer(coffre, s);
    must(await db.from("sauvegardes").update(suite).eq("id", id));
    if (suite.etat === "en_cours") {
      const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/aura-sauvegarde`, { method: "POST", headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" }, body: JSON.stringify({ suite: id }) });
      if (!r.ok) throw new Error(`Suite refusée (${r.status}).`);
    }
  } catch (e) {
    await db.from("sauvegardes").update({ etat: "echec", fin: new Date().toISOString(), erreur: String((e as Error).message).slice(0, 500) }).eq("id", id);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const cron = req.headers.get("x-cron-secret") ?? "", service = cle.length > 20 && req.headers.get("Authorization") === `Bearer ${cle}`;
  if (!service && !(cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true)) return json({ error: "Accès refusé." }, 401);
  const suite = (await req.json().catch(() => ({})) as { suite?: string }).suite;
  const id = suite ?? (must(await db.from("sauvegardes").insert({ tables: must(await db.rpc("aura_sauvegarde_tables")) }).select("id").single()) as { id: string }).id;
  // La réponse part tout de suite ; la page se copie ensuite, puis appelle la suivante.
  (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(etape(id));
  return json({ id }, 202);
});
