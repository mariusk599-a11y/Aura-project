// « aura-sauvegarde » : copie la base dans l'espace privé « aura-sauvegardes », quelques pages par appel, chaque page relue et essayée.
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

/** Quelques pages par appel : le temps de calcul d'une fonction est limité, et Supabase borne les fonctions qui s'appellent entre elles. */
const PAGES = 8;
async function copier(id: string) {
  try {
    for (let i = 0; i < PAGES; i++) {
      const s = must(await db.from("sauvegardes").select("*").eq("id", id).single());
      if (s.etat !== "en_cours") return;
      const suite = await avancer(coffre, s);
      // Deux appels en même temps : seul le premier avance, l'autre s'arrête.
      const fait = must(await db.from("sauvegardes").update({ ...suite, erreur: null }).eq("id", id).eq("position", s.position).eq("bloc", s.bloc).select("id"));
      if (!fait?.length) return;
    }
  } catch (e) {
    // La page n'est pas comptée : le prochain appel la reprend. L'erreur reste visible jusqu'à ce qu'elle passe.
    await db.from("sauvegardes").update({ erreur: String((e as Error).message).slice(0, 500) }).eq("id", id);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const cron = req.headers.get("x-cron-secret") ?? "", service = cle.length > 20 && req.headers.get("Authorization") === `Bearer ${cle}`;
  if (!service && !(cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true)) return json({ error: "Accès refusé." }, 401);
  // Sans précision, on continue la sauvegarde en cours ; { "nouvelle": true } en commence une.
  const nouvelle = (await req.json().catch(() => ({})) as { nouvelle?: boolean }).nouvelle === true;
  const enCours = must(await db.from("sauvegardes").select("id").eq("etat", "en_cours").order("debut", { ascending: false }).limit(1).maybeSingle()) as { id: string } | null;
  if (!enCours && !nouvelle) return json({ termine: true });
  const id = enCours?.id ?? (must(await db.from("sauvegardes").insert({ tables: must(await db.rpc("aura_sauvegarde_tables")) }).select("id").single()) as { id: string }).id;
  (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(copier(id));
  return json({ id }, 202);
});
