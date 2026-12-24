// « aura-document » : traduire, corriger ou résumer un document envoyé par passages. Rien n'est enregistré.
// Sécurité : session obligatoire, taille et nombre de passages limités, quota par personne et pour le site.
import { z } from "npm:zod@4.6.7";
import { hostedAvailable, hostedChat } from "../_shared/heberge.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { consigne, langueValide, MAX_LOT, MAX_NOTES, MAX_PASSAGES, relever } from "../_shared/traduction.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const Body = z.object({
  action: z.enum(["traduire", "corriger", "notes"]),
  passages: z.array(z.string().min(1).max(MAX_NOTES)).min(1).max(MAX_PASSAGES),
  langue: z.string().trim().refine(langueValide).optional(),
  avant: z.string().max(1000).optional(), max: z.number().int().min(150).max(1500).optional(),
}).refine((b) => b.action !== "traduire" || Boolean(b.langue)).refine((b) => b.passages.reduce((n, p) => n + p.length, 0) <= (b.action === "notes" ? MAX_NOTES : MAX_LOT));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Demande invalide." }, 400, cors);
  const b = p.data;
  if (!hostedAvailable()) return json({ error: "Ce service n'est pas disponible pour le moment." }, 503, cors);
  const gate = await store.guard(req, user.is_anonymous);
  if (!gate.ok) return json({ code: "attendre", error: gate.reason }, gate.status, cors);
  if (!(await store.rateOk(user.id, 30))) return json({ code: "attendre", error: "Trop de demandes en une minute." }, 429, cors);
  if (!(await store.dailyLimit("document", user.id))) return json({ code: "quota", error: "La limite de traduction de documents est atteinte pour aujourd'hui. Reprenez demain : le début est gardé tant que cette page reste ouverte." }, 429, cors);
  try {
    const taille = b.passages.reduce((n, x) => n + x.length, 0);
    const r = await hostedChat(consigne(b.action, b.passages, b), () => {}, { signal: req.signal, timeoutMs: 55_000, deadlineMs: 55_000, maxChars: 16_000, effort: "low", temperature: 0.1, maxTokens: b.action === "notes" ? 900 : Math.min(6000, 700 + Math.round(taille * 1.5)) });
    if (b.action === "notes") return json({ notes: r.text.trim().slice(0, 2000) }, 200, cors);
    return json(relever(r.text, b.passages, b.action), 200, cors);
  } catch (e) {
    console.error("aura-document", e instanceof Error ? e.message.slice(0, 200) : "erreur");
    return json({ code: "attendre", error: "Le service est très sollicité." }, 503, cors);
  }
});
