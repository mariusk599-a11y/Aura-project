// Point d'entrée de « aura-fiches » : Aura sans IA (fiches vérifiées + outils intégrés). Aucun secret requis.
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { handleFiches } from "./fiches.ts";

const store = new SupabaseStore(adminClient());
const allowedOrigin = Deno.env.get("AURA_ALLOWED_ORIGIN") || "*";
Deno.serve((req) => handleFiches(req, { store, allowedOrigin }));
