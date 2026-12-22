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

  let file: File | null = null; let language = ""; let oral = false;
  try {
    const form = await req.formData(); const f = form.get("file"); file = f instanceof File ? f : null;
    // Langue de la conversation orale (code ISO à 2 lettres) : rend la transcription plus fiable.
    const l = String(form.get("language") ?? ""); if (/^[a-z]{2}$/.test(l)) language = l;
    oral = form.get("mode") === "oral";   // conversation orale : phrases courtes, quota dédié, langue détectée
  } catch { /* corps illisible */ }
  if (!file) return json({ error: "Aucun fichier reçu." }, 400, cors);
  if (file.size > MAX) return json({ error: "Fichier trop lourd : 25 Mo au maximum pour un audio ou une vidéo." }, 413, cors);
  if (!(/^(audio|video)\//.test(file.type) || OK_EXT.test(file.name))) return json({ error: "Format non pris en charge : envoyez un audio (mp3, m4a, wav, ogg…) ou une vidéo (mp4, webm, mov)." }, 415, cors);

  if (oral && file.size > 3 * 1024 * 1024) return json({ error: "Phrase trop longue." }, 413, cors);
  if (!(await store.dailyLimit(oral ? "oral" : "media", user.id))) {
    return json({ error: oral ? "Limite de conversation orale atteinte pour aujourd'hui. Revenez demain, ou passez à Aura Premium !" : "Limite de transcriptions atteinte pour aujourd'hui. Revenez demain." }, 429, cors);
  }

  const form = new FormData();
  form.append("file", file, file.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "media.mp3");
  form.append("model", Deno.env.get("GROQ_WHISPER_MODEL") ?? "whisper-large-v3-turbo");
  form.append("response_format", "verbose_json");   // donne aussi la langue détectée
  form.append("temperature", "0");
  if (language) form.append("language", language);
  try {
    const res = await safeFetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form }, ["api.groq.com"], undefined, 120_000);
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return json({ error: res.status === 429 ? "Le service de transcription est très sollicité. Réessayez dans un moment." : "La transcription a échoué. Vérifiez que le fichier contient bien du son." }, 502, cors);
    }
    const out = await res.json();
    const text = String(out?.text ?? "").trim();
    // Conversation orale : un silence est souvent « transcrit » en formules toutes faites ; on les écarte.
    const bruit = oral && (/^(merci( d'avoir regardé)?|sous-titr|thank you( for watching)?|you\.?|\.+|♪+)[\s.!]*$/i.test(text) || (Array.isArray(out?.segments) && out.segments.every((s: { no_speech_prob?: number }) => (s.no_speech_prob ?? 0) > 0.6)));
    if (!text || bruit) return json(oral ? { text: "", language: null } : { error: "Aucune parole détectée dans ce fichier." }, oral ? 200 : 422, cors);
    return json({ text: text.slice(0, 40000), name: file.name.slice(0, 200), language: typeof out?.language === "string" ? out.language.toLowerCase().slice(0, 30) : null }, 200, cors);
  } catch (e) {
    console.error("aura-media", e instanceof Error ? e.message : e);
    return json({ error: "La transcription a échoué. Réessayez dans un instant." }, 502, cors);
  }
});
