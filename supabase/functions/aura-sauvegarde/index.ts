// « aura-sauvegarde » : copie la base dans l'espace privé « aura-sauvegardes », quelques pages par appel, chaque page relue et essayée.
// Réservée au serveur (secret pg_cron ou clé de service). Mode d'emploi et restauration : docs/SAUVEGARDE.md
import { adminClient } from "../_shared/store.ts";
import { aEffacer, avancer, type Coffre, type Fichier } from "../_shared/sauvegarde.ts";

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
      if (suite.etat === "terminee") await ranger();
    }
  } catch (e) {
    // La page n'est pas comptée : le prochain appel la reprend. L'erreur reste visible jusqu'à ce qu'elle passe.
    await db.from("sauvegardes").update({ erreur: String((e as Error).message).slice(0, 500) }).eq("id", id);
  } finally { await db.from("sauvegardes").update({ verrou: null }).eq("id", id); }
}
/** Efface les fichiers puis la ligne des copies trop anciennes : trois copies restent toujours. */
async function ranger() {
  for (const c of aEffacer(must(await db.from("sauvegardes").select("id,etat,fichiers").order("debut", { ascending: false })) as { id: string; etat: string; fichiers: Fichier[] }[])) {
    const noms = [...c.fichiers.map((f) => f.nom), `${c.id}/liste.json.gz`];
    for (let i = 0; i < noms.length; i += 500) must(await seau().remove(noms.slice(i, i + 500)));
    must(await db.from("sauvegardes").delete().eq("id", c.id));
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const cron = req.headers.get("x-cron-secret") ?? "", service = cle.length > 20 && req.headers.get("Authorization") === `Bearer ${cle}`;
  if (!service && !(cron.length === 64 && (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data === true)) return json({ error: "Accès refusé." }, 401);
  // Sans précision, on continue la sauvegarde en cours ; { "nouvelle": true } en commence une.
  const nouvelle = (await req.json().catch(() => ({})) as { nouvelle?: boolean }).nouvelle === true;
  // Une copie bloquée depuis douze heures est abandonnée : la console le signale et la suivante repart de zéro.
  await db.from("sauvegardes").update({ etat: "echec", fin: new Date().toISOString() }).eq("etat", "en_cours").lt("debut", new Date(Date.now() - 12 * 3600e3).toISOString());
  const enCours = must(await db.from("sauvegardes").select("id").eq("etat", "en_cours").order("debut", { ascending: false }).limit(1).maybeSingle()) as { id: string } | null;
  if (!enCours && !nouvelle) return json({ termine: true });
  const id = enCours?.id ?? (must(await db.from("sauvegardes").insert({ tables: must(await db.rpc("aura_sauvegarde_tables")) }).select("id").single()) as { id: string }).id;
  const libre = must(await db.from("sauvegardes").update({ verrou: new Date().toISOString() }).eq("id", id).or(`verrou.is.null,verrou.lt.${new Date(Date.now() - 180e3).toISOString()}`).select("id"));
  if (!libre?.length) return json({ id, occupe: true }, 202);
  (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(copier(id));
  return json({ id }, 202);
});
