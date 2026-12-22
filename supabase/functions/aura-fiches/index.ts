// Point d'entrée de « aura-fiches » : réponses sourcées, calculs exacts et modèle facultatif. Aucun secret requis.
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { handleFiches } from "./fiches.ts";

const store = new SupabaseStore(adminClient());
const allowedOrigin = Deno.env.get("AURA_ALLOWED_ORIGIN") || "*";
Deno.serve(async (req) => {
  try { return await handleFiches(req, { store, allowedOrigin }); }
  catch (e) {
    // Erreur imprévue : message générique et réessayable, sans détail interne ; le détail reste dans les journaux du serveur.
    console.error("aura-fiches", e instanceof Error ? e.message : e);
    return new Response(JSON.stringify({ code: "serveur", error: "Une erreur est survenue. Réessayez dans un instant." }), { status: 500, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": allowedOrigin } });
  }
});
