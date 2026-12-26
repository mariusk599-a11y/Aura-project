// « aura-taches » : fait les tâches programmées et les missions longues. Réservée à la tâche de chaque minute (secret gardé dans Vault).
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { clePush, prevenir } from "../_shared/pousser.ts";
import type { Tache } from "../_shared/taches.ts";
import { type Base, faire } from "./passage.ts";

const db = adminClient(), store = new SupabaseStore(db);
const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
const base: Base = {
  modifier: async (id, champs) => { must(await db.from("taches").update(champs).eq("id", id).select("id")); },
  encore: async (id) => (must(await db.from("taches").select("etat").eq("id", id).maybeSingle()) as { etat: string } | null)?.etat === "active",
  personne: async (id) => { const { data } = await db.auth.admin.getUserById(id); return data?.user ? { id, is_anonymous: Boolean(data.user.is_anonymous), sansRappel: data.user.user_metadata?.rappel === false, email: data.user.email ?? null } : null; },
};
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const cron = req.headers.get("x-cron-secret") ?? "";
  if (cron.length !== 64 || (await db.rpc("aura_cron_secret_ok", { p_given: cron })).data !== true) return new Response(null, { status: 401 });
  // Crée la clé des notifications si elle manque ; ne la montre jamais.
  if (req.headers.get("x-aura-cle") === "creer") { await clePush(store.push); return Response.json({ cle: true }); }
  const taches = must(await db.rpc("aura_taches_prendre", { p_max: 2 })) as Tache[], finA = Date.now() + 75_000;
  const travail = Promise.all(taches.map((t) => faire(t, { store, base, finA, prevenir: (u) => prevenir(u, store.push) }).then((r) => console.log("aura-tache", t.genre, r)).catch((e) => console.error("aura-tache", (e as Error).message))));
  (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(travail);
  return Response.json({ taches: taches.length }, { status: 202 });
});
