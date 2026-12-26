// « aura-demarches » : démarches pas à pas. Plan (documents à réunir, étapes, coûts, délais, pièges) construit à partir
// des fiches officielles vérifiées et de pages officielles trouvées sur le web, enregistré comme dossier à cocher.
import { z } from "npm:zod@4.6.7";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { hostedAvailable, hostedChat } from "../_shared/heberge.ts";
import { forbiddenRequest } from "../_shared/images.ts";
import { embed, embeddingsAvailable, toPgVector } from "../_shared/vecteurs.ts";
import { type WebHit, webSearchAvailable } from "../_shared/web.ts";
import { ouvrir } from "../_shared/executeur.ts";
import { direFiche, enregistrer, ficheDemarche } from "../_shared/mission.ts";
import { OUTILS } from "../_shared/outils.ts";
import { reprendre } from "../_shared/reprise.ts";
import { keywords, sanitizeSourceText } from "../aura-fiches/fiches.ts";
import { type Extrait, parsePlan, PLAN_SYSTEM } from "../_shared/demarches.ts";

const store = new SupabaseStore(adminClient());
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const Body = z.object({ action: z.literal("plan"), demande: z.string().trim().min(5).max(600), pays: z.string().trim().max(80).default("") });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json({ error: "Décrivez votre démarche en une phrase." }, 400, cors); }
  if (!hostedAvailable()) return json({ error: "Les démarches pas à pas ne sont pas disponibles pour le moment." }, 503, cors);
  if (forbiddenRequest(body.demande)) return json({ error: "Je ne peux pas aider pour cette demande." }, 422, cors);
  if (!(await store.dailyLimit("demarche", user.id))) return json({ error: "Limite de plans atteinte pour aujourd'hui. Revenez demain, ou passez à Aura Premium !" }, 429, cors);

  const question = `${body.demande}${body.pays ? ` (${body.pays})` : ""}`;
  // 1. Fiches officielles vérifiées (confiance ≥ 4), par les mots et par le sens.
  const words = keywords(question);
  const qvec = embeddingsAvailable() ? await embed([question], { timeoutMs: 4000, inputType: "query" }).then((v) => toPgVector(v[0])).catch(() => null) : null;
  const local = [...new Map((await store.matchLocal(words.join(" or ") || question, qvec, 10, null).catch(() => [])).filter((c) => c.trust_level >= 4).map((c) => [c.source_id, c])).values()].slice(0, 3);
  // 2. Pages officielles sur le web (si le quota le permet).
  const agir = reprendre(ouvrir(OUTILS, { user, store, admin: false, fichiers: false }), OUTILS, { arrete: () => req.signal.aborted });
  const r = webSearchAvailable() ? await agir("chercher_web", { demande: `${question} démarche documents à fournir site officiel du gouvernement`, max: 5, changeant: true }) : null;
  const web = r?.ok ? (r.donnees as { resultats: WebHit[] }).resultats.slice(0, 5) : [];
  const extraits: Extrait[] = [
    // Fiche officielle : toutes ses sections (prix, délais et pièces sont souvent plus bas que le passage trouvé).
    ...await Promise.all(local.map(async (c) => ({ title: c.title, url: c.url, publisher: c.publisher, content: (await store.sourceSections(c.source_id).then((r) => (r as { content: string }[]).map((x) => x.content).join("\n")).catch(() => "")) || c.content }))),
    ...web.map((w) => ({ title: w.title, url: w.url, publisher: new URL(w.url).hostname.replace(/^www\./, ""), content: w.content })),
  ].map((x, i) => ({ ...x, n: i + 1 }));
  const texte = extraits.map((x) => `[${x.n}] ${sanitizeSourceText(x.title).slice(0, 160)} — ${x.publisher ?? ""}\n${sanitizeSourceText(x.content).slice(0, x.n <= local.length ? 6000 : 2500)}`).join("\n\n");

  const debut = Date.now();
  for (let essai = 0; essai < 2 && !(essai && Date.now() - debut > 45_000); essai++) {   // un second essai, jamais après une attente déjà longue
    try {
      const out = await hostedChat([{ role: "system", content: PLAN_SYSTEM }, { role: "user", content: `Demande : ${question}\n\nEXTRAITS :\n${texte || "(aucun extrait trouvé : reste général et indique ce qui est à vérifier)"}` }], () => {}, { timeoutMs: 60000, maxChars: 16000, maxTokens: 3000 });
      const plan = parsePlan(out.text, extraits);
      if (!plan.ok) return json({ error: plan.raison }, 422, cors);
      const id = crypto.randomUUID(), champs = "id,titre,plan,checked,deadline,created_at";
      const { data, erreur } = await enregistrer({
        ecrire: async () => await store.db.from("procedures").insert({ id, user_id: user.id, demande: question.slice(0, 600), titre: plan.titre, plan }).select(champs).single(),
        relire: async () => await store.db.from("procedures").select(champs).eq("id", id).eq("user_id", user.id).maybeSingle(),
      });
      if (erreur) console.error("aura-demarches enregistrement", erreur);
      // Un plan prêt n'est jamais perdu : non enregistré, il est montré et dit tel quel.
      const f = ficheDemarche(plan, Boolean(data)); console.log("aura-mission", JSON.stringify({ etat: f.etat, demarche: true, restent: f.restent.length }));
      return json({ ...(data ?? { id: null, titre: plan.titre, plan, checked: [], deadline: null }), mission: { etat: f.etat, texte: direFiche(f) } }, 200, cors);
    } catch (e) { console.error("aura-demarches", e instanceof Error ? e.message : e); }
  }
  return json({ error: "Je n'ai pas réussi à préparer ce plan. Réessayez dans un instant." }, 502, cors);
});
