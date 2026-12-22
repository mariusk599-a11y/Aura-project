// « aura-production » : Aura productrice audiovisuelle.
//  - action « scenario » : écrit le scénario (titre, personnages, scènes, narration, plans) avec le modèle de conversation ;
//  - action « image »    : dessine une scène (FLUX via Cloudflare) et renvoie l'image ; rien n'est conservé sur le serveur.
// La voix et le montage se font ensuite dans le navigateur (Piper + Studio). Session obligatoire, quotas, garde-fous.
import { z } from "npm:zod@4.6.7";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { hostedAvailable, hostedChat } from "../_shared/heberge.ts";
import { forbiddenRequest, generateImage, imagesAvailable } from "../_shared/images.ts";
import { parseScenario, SCENARIO_SYSTEM, STYLES } from "../_shared/production.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("scenario"), demande: z.string().trim().min(5).max(1500), style: z.string().default("dessin-anime-3d"), langue: z.string().max(30).default("français"), duree: z.number().int().min(20).max(180).default(60) }),
  z.object({ action: z.literal("image"), prompt: z.string().trim().min(10).max(1500), style: z.string().default("dessin-anime-3d") }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json({ error: "Requête invalide." }, 400, cors); }
  const day = new Date().toISOString().slice(0, 10);
  const hit = async (k: string, max: number) => (await store.db.rpc("hit_rate", { p_key: k, p_limit: max, p_window_seconds: 86400 })).data === true;

  if (body.action === "scenario") {
    if (!hostedAvailable()) return json({ error: "La production n'est pas disponible pour le moment." }, 503, cors);
    if (forbiddenRequest(body.demande)) return json({ error: "Je ne peux pas produire ce type de contenu." }, 422, cors);
    if (!(await hit(`prod:scenario:${user.id}:${day}`, Number(Deno.env.get("AURA_SCENARIOS_PER_USER_DAY") ?? 10)))) return json({ error: "Limite de scénarios atteinte pour aujourd'hui. Revenez demain !" }, 429, cors);
    const scenes = Math.min(10, Math.max(3, Math.round(body.duree / 8)));
    try {
      const out = await hostedChat([{ role: "system", content: SCENARIO_SYSTEM(STYLES[body.style] ? body.style : "dessin-anime-3d", body.langue, scenes) }, { role: "user", content: body.demande }], () => {}, { timeoutMs: 60000, maxChars: 12000, maxTokens: 2500 });
      const sc = parseScenario(out.text);
      if (!sc.ok) return json({ error: sc.raison }, 422, cors);
      return json(sc, 200, cors);
    } catch (e) {
      console.error("aura-production scenario", e instanceof Error ? e.message : e);
      return json({ error: "Je n'ai pas réussi à écrire ce scénario. Réessayez ou reformulez l'idée." }, 502, cors);
    }
  }

  // Image d'une scène
  if (!imagesAvailable()) return json({ error: "La création d'images n'est pas disponible pour le moment." }, 503, cors);
  if (forbiddenRequest(body.prompt)) return json({ error: "Image refusée par les garde-fous." }, 422, cors);
  if (!(await hit(`prod:image:${user.id}:${day}`, Number(Deno.env.get("AURA_PROD_IMAGES_PER_USER_DAY") ?? 40))) || !(await hit(`prod:image:jour:${day}`, Number(Deno.env.get("AURA_PROD_IMAGES_DAILY_CAP") ?? 400)))) {
    return json({ error: "Limite d'images de production atteinte pour aujourd'hui. Revenez demain !" }, 429, cors);
  }
  try {
    const bytes = await generateImage(`${body.prompt}. ${STYLES[body.style] ?? STYLES["dessin-anime-3d"]}. No text, no watermark.`);
    let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return json({ image: `data:image/jpeg;base64,${btoa(bin)}` }, 200, cors);
  } catch (e) {
    console.error("aura-production image", e instanceof Error ? e.message : e);
    return json({ error: "Cette image n'a pas pu être créée. Réessayez." }, 502, cors);
  }
});
