// « aura-production » : Aura productrice audiovisuelle.
//  - action « scenario » : écrit le scénario (titre, personnages, scènes, narration, plans) avec le modèle de conversation ;
//  - action « image »    : dessine une scène (FLUX via Cloudflare) et renvoie l'image ; rien n'est conservé sur le serveur ;
//  - action « photo »    : photo existante (Pixabay) pour une scène, quand la réserve d'images du jour est vide.
// La voix et le montage se font ensuite dans le navigateur (Piper + Studio). Session obligatoire, quotas, garde-fous.
import { z } from "npm:zod@4.6.7";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { hostedAvailable, hostedChat } from "../_shared/heberge.ts";
import { ImagesEpuisees, forbiddenRequest, generateImage, imagesAvailable } from "../_shared/images.ts";
import { chercherClip, chercherPhoto, photosDisponibles } from "../_shared/photos.ts";
import { parseScenario, SCENARIO_SYSTEM, STYLES } from "../_shared/production.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("scenario"), demande: z.string().trim().min(5).max(1500), style: z.string().default("dessin-anime-3d"), langue: z.string().max(30).default("français"), duree: z.number().int().min(20).max(180).default(60) }),
  z.object({ action: z.literal("image"), prompt: z.string().trim().min(10).max(1500), style: z.string().default("dessin-anime-3d") }),
  z.object({ action: z.enum(["photo", "clip"]), prompt: z.string().trim().min(3).max(1500), recherche: z.string().max(80).optional(), format: z.string().max(6).optional(), exclure: z.array(z.string().max(20)).max(20).optional() }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json({ error: "Requête invalide." }, 400, cors); }

  if (body.action === "scenario") {
    if (!hostedAvailable()) return json({ error: "La production n'est pas disponible pour le moment." }, 503, cors);
    if (forbiddenRequest(body.demande)) return json({ error: "Je ne peux pas produire ce type de contenu." }, 422, cors);
    if (!(await store.dailyLimit("scenario", user.id))) return json({ error: "Limite de scénarios atteinte pour aujourd'hui. Revenez demain !" }, 429, cors);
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
  if (body.action === "image" && !imagesAvailable()) return json({ error: "La création d'images n'est pas disponible pour le moment." }, 503, cors);
  if (forbiddenRequest(body.prompt)) return json({ error: "Image refusée par les garde-fous." }, 422, cors);
  if (!(await store.dailyLimit("prodimage", user.id))) {
    return json({ error: "Limite d'images de production atteinte pour aujourd'hui. Revenez demain !" }, 429, cors);
  }
  const enDonnees = (bytes: Uint8Array) => { let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return `data:image/jpeg;base64,${btoa(bin)}`; };
  if (body.action !== "image") {
    if (!photosDisponibles()) return json({ error: "Les photos ne sont pas disponibles pour le moment." }, 503, cors);
    try {
      if (body.action === "clip") {
        const c = await chercherClip({ recherche: body.recherche, prompt: body.prompt, exclure: body.exclure, memoire: store });
        if (!c) return json({ error: "Aucun extrait filmé ne correspond à cette scène.", code: "aucune" }, 404, cors);
        return new Response(c.octets as unknown as BodyInit, { headers: { ...cors, "Content-Type": "video/mp4", "Access-Control-Expose-Headers": "X-Aura-Clip", "X-Aura-Clip": encodeURIComponent(JSON.stringify({ id: c.id, auteur: c.auteur, page: c.page })) } });
      }
      const p = await chercherPhoto({ recherche: body.recherche, prompt: body.prompt, vertical: body.format === "9:16" ? true : body.format === "16:9" ? false : null, exclure: body.exclure, memoire: store });
      if (!p) return json({ error: "Aucune photo ne correspond à cette scène. Modifiez le scénario, ou revenez demain pour des images créées.", code: "aucune" }, 404, cors);
      return json({ image: enDonnees(p.octets), id: p.id, auteur: p.auteur, page: p.page }, 200, cors);
    } catch (e) {
      console.error("aura-production photo", e instanceof Error ? e.message : e);
      return json({ error: "La recherche de photos n'a pas répondu. Réessayez." }, 502, cors);
    }
  }
  try {
    const bytes = await generateImage(`${body.prompt}. ${STYLES[body.style] ?? STYLES["dessin-anime-3d"]}. No text, no watermark.`);
    return json({ image: enDonnees(bytes) }, 200, cors);
  } catch (e) {
    console.error("aura-production image", e instanceof Error ? e.message : e);
    if (e instanceof ImagesEpuisees) return json({ error: "Limite atteinte : toutes les images du jour ont déjà été créées. Votre scénario reste ici, revenez demain pour fabriquer la vidéo.", code: "reserve", photos: photosDisponibles() }, 429, cors);
    return json({ error: "Cette image n'a pas pu être créée. Réessayez." }, 502, cors);
  }
});
