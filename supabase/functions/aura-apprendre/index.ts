// « aura-apprendre » : mode Apprendre.
//  - « lecon »    : leçon adaptée au niveau, avec points à retenir et quiz corrigé ;
//  - « revision » : nouvelle explication et nouvelles questions sur les notions ratées ;
//  - « resultat » : enregistre le score (suivi des progrès de la personne, visible par elle seule).
import { z } from "npm:zod@4.6.7";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { hostedAvailable, hostedChat } from "../_shared/heberge.ts";
import { forbiddenRequest } from "../_shared/images.ts";
import { LECON_SYSTEM, NIVEAUX, parseLecon, REVISION_SYSTEM } from "../_shared/apprendre.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const Niveau = z.enum(Object.keys(NIVEAUX) as [string, ...string[]]);
const Langue = z.string().trim().max(30).regex(/^[\p{L} ()-]+$/u).default("français");
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("lecon"), sujet: z.string().trim().min(2).max(300), niveau: Niveau, langue: Langue, questions: z.number().int().min(3).max(8).default(5) }),
  z.object({ action: z.literal("revision"), niveau: Niveau, langue: Langue, sujet: z.string().trim().max(300).default(""),
    erreurs: z.array(z.object({ question: z.string().max(300), bonne_reponse: z.string().max(200), reponse_donnee: z.string().max(200) })).min(1).max(8) }),
  z.object({ action: z.literal("resultat"), sujet: z.string().trim().min(1).max(300), titre: z.string().trim().max(140), niveau: Niveau,
    score: z.number().int().min(0).max(8), total: z.number().int().min(1).max(8), revision: z.boolean().default(false),
    erreurs: z.array(z.object({ question: z.string().max(300), bonne_reponse: z.string().max(200), reponse_donnee: z.string().max(200) })).max(8).default([]) }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json({ error: "Requête invalide." }, 400, cors); }

  if (body.action === "resultat") {
    if (body.score > body.total) return json({ error: "Score invalide." }, 400, cors);
    const { error } = await store.db.from("learning_progress").insert({ user_id: user.id, sujet: body.sujet, titre: body.titre || body.sujet, niveau: body.niveau, score: body.score, total: body.total, revision: body.revision, erreurs: body.erreurs });
    if (error) { console.error("aura-apprendre resultat", error.message); return json({ error: "Résultat non enregistré." }, 500, cors); }
    return json({ ok: true }, 200, cors);
  }

  if (!hostedAvailable()) return json({ error: "Le mode Apprendre n'est pas disponible pour le moment." }, 503, cors);
  const texte = body.action === "lecon" ? body.sujet : body.erreurs.map((e) => e.question).join(" ");
  if (forbiddenRequest(texte)) return json({ error: "Je ne peux pas préparer une leçon sur ce sujet. Choisissez-en un autre." }, 422, cors);
  if (!(await store.dailyLimit("lecon", user.id))) return json({ error: "Limite de leçons atteinte pour aujourd'hui. Revenez demain, ou passez à Aura Premium !" }, 429, cors);

  const messages = body.action === "lecon"
    ? [{ role: "system" as const, content: LECON_SYSTEM(body.niveau, body.langue, body.questions) }, { role: "user" as const, content: `Sujet de la leçon : ${body.sujet}` }]
    : [{ role: "system" as const, content: REVISION_SYSTEM(body.niveau, body.langue) }, { role: "user" as const, content: `${body.sujet ? `Sujet : ${body.sujet}\n` : ""}Erreurs :\n${body.erreurs.map((e, i) => `${i + 1}. ${e.question} — bonne réponse : ${e.bonne_reponse} — réponse donnée : ${e.reponse_donnee}`).join("\n")}` }];
  for (let essai = 0; essai < 2; essai++) {
    try {
      const out = await hostedChat(messages, () => {}, { timeoutMs: 60000, maxChars: 16000, maxTokens: 3000 });
      const lecon = parseLecon(out.text);
      if (!lecon.ok) return json({ error: lecon.raison }, 422, cors);
      return json(lecon, 200, cors);
    } catch (e) { console.error("aura-apprendre", e instanceof Error ? e.message : e); }
  }
  return json({ error: "Je n'ai pas réussi à préparer cette leçon. Réessayez dans un instant." }, 502, cors);
});
