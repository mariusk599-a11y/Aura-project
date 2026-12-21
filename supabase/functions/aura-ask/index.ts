// Point d'entrée de la fonction Edge « aura-ask ».
// Secrets requis : ANTHROPIC_API_KEY ; recommandés : BRAVE_API_KEY ou TAVILY_API_KEY, VOYAGE_API_KEY.
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";
import { loadConfig } from "../_shared/config.ts";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { handleAsk } from "./ask.ts";

const config = loadConfig();
const store = new SupabaseStore(adminClient());
const anthropic = new Anthropic({ maxRetries: 2, timeout: 120_000 }); // lit ANTHROPIC_API_KEY dans les secrets

const aiReady = Boolean(Deno.env.get("ANTHROPIC_API_KEY"));
Deno.serve((req) => handleAsk(req, { store, anthropic, config, aiReady }));
