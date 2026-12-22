// « aura-media » : transcription d'un audio ou d'une vidéo envoyé(e) par la personne (Whisper, via Groq, offre gratuite).
// Le texte obtenu est renvoyé au navigateur, qui le joint à la question suivante. Le fichier n'est pas conservé.
// Sécurité : session obligatoire, 25 Mo au plus, formats audio et vidéo seulement, quota par personne et pour le site.
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { safeFetch } from "../_shared/ssrf.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const MAX = 25 * 1024 * 1024;
const OK_EXT = /\.(mp3|mp4|mpeg|mpga|m4a|wav|webm|ogg|oga|opus|flac|aac|mov)$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  const key = (Deno.env.get("GROQ_API_KEY") ?? "").trim();
  if (!key) return json({ error: "La transcription n'est pas disponible pour le moment." }, 503, cors);

  let file: File | null = null;
  try { const form = await req.formData(); const f = form.get("file"); file = f instanceof File ? f : null; } catch { /* corps illisible */ }
  if (!file) return json({ error: "Aucun fichier reçu." }, 400, cors);
  if (file.size > MAX) return json({ error: "Fichier trop lourd : 25 Mo au maximum pour un audio ou une vidéo." }, 413, cors);
  if (!(/^(audio|video)\//.test(file.type) || OK_EXT.test(file.name))) return json({ error: "Format non pris en charge : envoyez un audio (mp3, m4a, wav, ogg…) ou une vidéo (mp4, webm, mov)." }, 415, cors);

  const day = new Date().toISOString().slice(0, 10);
  const hit = async (k: string, max: number) => (await store.db.rpc("hit_rate", { p_key: k, p_limit: max, p_window_seconds: 86400 })).data === true;
  if (!(await hit(`media:user:${user.id}:${day}`, Number(Deno.env.get("AURA_MEDIA_PER_USER_DAY") ?? 15))) || !(await hit(`media:jour:${day}`, Number(Deno.env.get("AURA_MEDIA_DAILY_CAP") ?? 150)))) {
    return json({ error: "Limite de transcriptions atteinte pour aujourd'hui. Revenez demain." }, 429, cors);
  }

  const form = new FormData();
  form.append("file", file, file.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "media.mp3");
  form.append("model", Deno.env.get("GROQ_WHISPER_MODEL") ?? "whisper-large-v3-turbo");
  form.append("response_format", "json");
  form.append("temperature", "0");
  try {
    const res = await safeFetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form }, ["api.groq.com"], undefined, 120_000);
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return json({ error: res.status === 429 ? "Le service de transcription est très sollicité. Réessayez dans un moment." : "La transcription a échoué. Vérifiez que le fichier contient bien du son." }, 502, cors);
    }
    const text = String((await res.json())?.text ?? "").trim();
    if (!text) return json({ error: "Aucune parole détectée dans ce fichier." }, 422, cors);
    return json({ text: text.slice(0, 40000), name: file.name.slice(0, 200) }, 200, cors);
  } catch (e) {
    console.error("aura-media", e instanceof Error ? e.message : e);
    return json({ error: "La transcription a échoué. Réessayez dans un instant." }, 502, cors);
  }
});
