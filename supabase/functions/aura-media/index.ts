// « aura-media » : transcription d'un audio ou d'une vidéo envoyé(e) par la personne (Whisper, via Groq, offre gratuite).
// Le texte obtenu est renvoyé au navigateur, qui le joint à la question suivante. Le fichier n'est pas conservé.
// Sécurité : session obligatoire, 25 Mo au plus, formats audio et vidéo seulement, quota par personne et pour le site.
import { amorceEcoute, apostrophes, contexteEcoute, deuxEcoutes, ecouter, estBruit, incertaine, lireEcoute, malEntendus, sansEspagnol, repeteContexte } from "../_shared/ecoute.ts";
import { parseWaitMs } from "../_shared/heberge.ts";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { safeFetch } from "../_shared/ssrf.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
/** Modèles de transcription saturés → heure de reprise : la phrase suivante passe directement au service libre. */
const enPause = new Map<string, number>();
const base64 = (o: Uint8Array) => { let s = ""; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000)); return btoa(s); };
const MAX = 25 * 1024 * 1024;
const OK_EXT = /\.(mp3|mp4|mpeg|mpga|m4a|wav|webm|ogg|oga|opus|flac|aac|mov)$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method === "GET") return new Response(null, { status: 204, headers: cors });   // réveil à l'ouverture de la conversation orale
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  const key = (Deno.env.get("GROQ_API_KEY") ?? "").trim();
  if (!key) return json({ error: "La transcription n'est pas disponible pour le moment." }, 503, cors);

  let file: File | null = null; let language = ""; let oral = false; let usuelles: string[] = [], contexte = "";
  try {
    const form = await req.formData(); const f = form.get("file"); file = f instanceof File ? f : null;
    // Langue de la conversation orale (code ISO à 2 lettres) : rend la transcription plus fiable.
    const l = String(form.get("language") ?? ""); if (/^[a-z]{2}$/.test(l)) language = l;
    usuelles = String(form.get("usuelles") ?? "").split(",").filter((x) => /^[a-z]{2}$/.test(x)).slice(0, 4);   // langues de la personne, la principale en premier
    contexte = contexteEcoute(String(form.get("contexte") ?? ""));   // dernière réponse d'Aura : aide à écrire les noms propres
    contexte = amorceEcoute(contexte, usuelles[0]);
    oral = form.get("mode") === "oral";   // conversation orale : phrases courtes, quota dédié, langue détectée
  } catch { /* corps illisible */ }
  if (!file) return json({ error: "Aucun fichier reçu." }, 400, cors);
  if (file.size > MAX) return json({ error: "Fichier trop lourd : 25 Mo au maximum pour un audio ou une vidéo." }, 413, cors);
  if (!(/^(audio|video)\//.test(file.type) || OK_EXT.test(file.name))) return json({ error: "Format non pris en charge : envoyez un audio (mp3, m4a, wav, ogg…) ou une vidéo (mp4, webm, mov)." }, 415, cors);

  if (oral && file.size > 3 * 1024 * 1024) return json({ error: "Phrase trop longue." }, 413, cors);
  if (!(await store.dailyLimit(oral ? "oral" : "media", user.id))) {
    return json({ error: oral ? "Limite de conversation orale atteinte pour aujourd'hui. Revenez demain, ou passez à Aura Premium !" : "Limite de transcriptions atteinte pour aujourd'hui. Revenez demain." }, 429, cors);
  }

  const nom = file.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "media.mp3", son = file;
  // Phrase parlée : le modèle le plus précis d'abord ; l'autre prend le relais s'il est saturé.
  const choisi = Deno.env.get("GROQ_WHISPER_MODEL"), modeles = [...new Set(oral ? [choisi ?? "whisper-large-v3", "whisper-large-v3-turbo"] : [choisi ?? "whisper-large-v3-turbo", "whisper-large-v3"])];
  let statut = 0;
  let servi = "";   // modèle qui a répondu
  const transcrire = async (langue?: string, seul?: string) => {
    for (const modele of seul ? [seul] : modeles) {
      if ((enPause.get(modele) ?? 0) > Date.now()) { statut = 429; continue; }
      const form = new FormData();
      form.append("file", son, nom); form.append("model", modele); form.append("temperature", "0");
      form.append("response_format", "verbose_json");   // donne aussi la langue détectée et la fiabilité
      if (langue) form.append("language", langue);
      if (oral && contexte) form.append("prompt", contexte);
      const res = await safeFetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form }, ["api.groq.com"], undefined, seul ? 3_000 : oral ? 12_000 : 120_000).catch(() => null);
      if (!res) { statut = 504; continue; }
      if (res.ok) { servi = modele; return await res.json(); }
      if (res.status === 429) enPause.set(modele, Date.now() + Math.min(3_600_000, Math.max(5_000, parseWaitMs(res.headers) ?? 60_000)));
      statut = res.status; await res.body?.cancel().catch(() => {});
      if (statut !== 429 && statut < 500) break;
    }
    if (seul) throw new Error("seconde écoute indisponible");
    // Service principal saturé ou en panne : même modèle d'écoute chez Cloudflare (déjà utilisé par Aura), pour les sons courts.
    const compte = (Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "").trim(), jeton = (Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "").trim();
    if (statut !== 400 && /^[a-f0-9]{32}$/i.test(compte) && jeton.length > 10 && son.size <= 3 * 1024 * 1024) {
      const res = await safeFetch(`https://api.cloudflare.com/client/v4/accounts/${compte}/ai/run/@cf/openai/whisper-large-v3-turbo`, { method: "POST", headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
        body: JSON.stringify({ audio: base64(new Uint8Array(await son.arrayBuffer())), ...(langue ? { language: langue } : {}), ...(oral && contexte ? { initial_prompt: contexte } : {}) }) }, ["api.cloudflare.com"], undefined, 20_000).catch(() => null);
      console.log("aura-media-secours", res?.status ?? "injoignable");
      if (res?.ok) { const r = (await res.json())?.result; if (typeof r?.text === "string") return { ...r, language: r.transcription_info?.language }; }
      else await res?.body?.cancel().catch(() => {});
    }
    throw new Error(`transcription ${statut}`);
  };
  try {
    if (oral) {
      const premiere = await ecouter(async (l) => lireEcoute(await transcrire(l)), usuelles);
      // Mal entendue : l'autre modèle réécoute la même phrase. Aura reçoit les deux versions et comprend d'après le sens.
      const second = modeles.find((m) => m !== servi), relire = Boolean(premiere.text) && Boolean(servi) && Boolean(second) && incertaine(premiere) && !estBruit(premiere);
      const e = deuxEcoutes(premiere, relire ? await transcrire(premiere.code ?? usuelles[0], second).then(lireEcoute).catch(() => null) : null);
      // Fiabilité mesurée, sans le texte écarté : sert à régler les seuils et à comprendre une phrase mal entendue.
      const mesure = { confiance: +e.confiance.toFixed(2), silence: +e.silence.toFixed(3), duree: +e.duree.toFixed(1) };
      console.log("aura-ecoute", JSON.stringify({ ...mesure, octets: file.size, code: e.code, relue: relire }));   // jamais le texte
      if (estBruit(e) || contexte && repeteContexte(e, contexte)) return json({ text: "", language: null, mesure }, 200, cors);
      return json({ text: sansEspagnol(malEntendus(e.text), e.code).slice(0, 40000), name: file.name.slice(0, 200), language: e.language, code: e.code, sure: e.sure, incertaine: incertaine(e), ...(e.autre && !(contexte && repeteContexte({ ...e, text: e.autre }, contexte)) ? { autre: sansEspagnol(malEntendus(e.autre), e.code).slice(0, 600) } : {}), mesure }, 200, cors);
    }
    const out = await transcrire(language || undefined), text = apostrophes(String(out?.text ?? "")).trim();
    if (!text) return json({ error: "Aucune parole détectée dans ce fichier." }, 422, cors);
    return json({ text: text.slice(0, 40000), name: file.name.slice(0, 200), language: typeof out?.language === "string" ? out.language.toLowerCase().slice(0, 30) : null }, 200, cors);
  } catch (e) {
    console.error("aura-media", e instanceof Error ? e.message : e);
    return json({ error: statut === 429 ? "Le service de transcription est très sollicité. Réessayez dans un moment." : statut === 400 ? "La transcription a échoué. Vérifiez que le fichier contient bien du son." : "La transcription a échoué. Réessayez dans un instant." }, 502, cors);
  }
});
