// « aura-emploi » : veille emploi automatique.
//  - « alerte_creer » / « alerte_supprimer » : alertes de la personne (métier, lieu, télétravail) ;
//  - « chercher » : recherche immédiate pour ses alertes ;
//  - « tournee » (tâche planifiée du matin) : toutes les alertes pas encore traitées depuis 20 h, par lots.
// Sources : Remotive (télétravail, sans clé, une récupération par jour, lien et mention de la source), Jooble (si JOOBLE_API_KEY),
// et la recherche web pour les offres locales (dans la limite du quota web).
import { z } from "npm:zod@4.6.7";
import { adminClient, SupabaseStore } from "../_shared/store.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { safeFetch } from "../_shared/ssrf.ts";
import { webSearch, webSearchAvailable } from "../_shared/web.ts";
import { type Alerte, CANDIDATURE_SYSTEM, contactEmail, fromJooble, fromRemotive, fromWeb, matches, type Offre, parseCandidature, webQuery } from "../_shared/emploi.ts";
import { hostedAvailable, hostedChat } from "../_shared/heberge.ts";
import { type Digest, digestHtml, digestSubject, emailAvailable, hasContent, sendEmail, SITE } from "../_shared/courriel.ts";

const store = new SupabaseStore(adminClient());
const db = store.db;
const cors = corsHeaders(Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const JOOBLE = (Deno.env.get("JOOBLE_API_KEY") ?? "").trim();
type AlerteRow = Alerte & { id: string; user_id: string };

async function remoteJobs(): Promise<Offre[]> {
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await db.from("remote_jobs_cache").select("jobs").eq("day", day).maybeSingle();
  if (data?.jobs) return data.jobs as Offre[];
  try {
    const res = await safeFetch("https://remotive.com/api/remote-jobs?limit=1500", { headers: { Accept: "application/json" } }, ["remotive.com"], undefined, 40_000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const jobs = ((await res.json())?.jobs ?? []).map((j: Record<string, unknown>) => fromRemotive(j)).filter(Boolean) as Offre[];
    await db.from("remote_jobs_cache").upsert({ day, jobs });
    await db.from("remote_jobs_cache").delete().lt("day", day);
    return jobs;
  } catch (e) { console.error("aura-emploi remotive", e instanceof Error ? e.message : e); return []; }
}

async function jooble(a: Alerte): Promise<Offre[]> {
  if (!JOOBLE || !/^[A-Za-z0-9-]{10,80}$/.test(JOOBLE)) return [];
  try {
    const res = await safeFetch(`https://jooble.org/api/${JOOBLE}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keywords: a.metier, location: a.lieu || undefined }) }, ["jooble.org"], undefined, 20_000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return ((await res.json())?.jobs ?? []).slice(0, 25).map((j: Record<string, unknown>) => fromJooble(j)).filter(Boolean) as Offre[];
  } catch (e) { console.error("aura-emploi jooble", e instanceof Error ? e.message : e); return []; }
}

async function webOffers(a: AlerteRow): Promise<Offre[]> {
  if (!webSearchAvailable() || !(await store.dailyLimit("emploiweb", a.user_id))) return [];
  try { return (await webSearch(webQuery(a), { max: 8 })).map(fromWeb).filter(Boolean) as Offre[]; }
  catch (e) { console.error("aura-emploi web", e instanceof Error ? e.message : e); return []; }
}

/** Cherche les offres d'une alerte et enregistre les nouvelles ; renvoie le nombre d'offres nouvelles. */
async function runAlert(a: AlerteRow, remote: Offre[]): Promise<number> {
  const found: Offre[] = [];
  if (a.teletravail) found.push(...remote.filter((o) => matches(o, a.metier)).slice(0, 15));
  const j = await jooble(a); found.push(...j);   // Jooble filtre déjà par mots-clés et lieu
  if (!a.teletravail || j.length < 3) found.push(...await webOffers(a));
  const rows = [...new Map(found.map((o) => [o.url, o])).values()].slice(0, 30).map((o) => ({ ...o, user_id: a.user_id, alert_id: a.id }));
  let added = 0;
  if (rows.length) {
    const { data, error } = await db.from("job_offers").upsert(rows, { onConflict: "user_id,url", ignoreDuplicates: true }).select("id");
    if (error) console.error("aura-emploi enregistrement", error.message); else added = data?.length ?? 0;
  }
  await db.from("job_alerts").update({ last_run_at: new Date().toISOString() }).eq("id", a.id);
  return added;
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("alerte_creer"), metier: z.string().trim().min(2).max(120), lieu: z.string().trim().max(120).default(""), teletravail: z.boolean().default(false) }),
  z.object({ action: z.literal("alerte_supprimer"), id: z.string().uuid() }),
  z.object({ action: z.literal("chercher") }),
  z.object({ action: z.literal("candidature"), offer_id: z.string().uuid() }),
  z.object({ action: z.literal("tournee") }),
  z.object({ action: z.literal("courriels") }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  // Désinscription en un clic (lien de l'e-mail, ou en-tête List-Unsubscribe) : retour sur le site avec un message.
  const desabo = new URL(req.url).searchParams.get("desabonner");
  if (desabo !== null) {
    if (/^[0-9a-f-]{36}$/i.test(desabo)) await db.from("profiles").update({ email_digest: false }).eq("digest_token", desabo);
    return req.method === "POST" ? json({ ok: true }, 200, cors) : new Response(null, { status: 303, headers: { Location: `${SITE()}/#desabonne` } });
  }
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch { return json({ error: "Requête invalide." }, 400, cors); }

  if (body.action === "courriels") {
    const secret = req.headers.get("x-cron-secret") ?? "";
    if (secret.length !== 64 || (await db.rpc("aura_cron_secret_ok", { p_given: secret })).data !== true) return json({ error: "Interdit." }, 403, cors);
    if (!emailAvailable()) return json({ ok: true, envoyes: 0, note: "envoi d'e-mails non configuré" }, 200, cors);
    const since = new Date(Date.now() - 20 * 3600e3).toISOString();
    const { data: abonnes } = await db.from("profiles").select("id,display_name,digest_token,digest_sent_at").eq("email_digest", true).or(`digest_sent_at.is.null,digest_sent_at.lt.${since}`).limit(60);
    let envoyes = 0; const started = Date.now();
    for (const p of abonnes ?? []) {
      if (Date.now() - started > 110_000) break;
      try {
        const { data: u } = await db.auth.admin.getUserById(p.id);
        const email = u?.user?.email; if (!email || !u?.user?.email_confirmed_at) continue;
        const depuis = p.digest_sent_at ?? new Date(Date.now() - 24 * 3600e3).toISOString();
        const fin = new Date(Date.now() + 36 * 3600e3).toISOString(), now = new Date().toISOString();
        const [offres, rappels, relances] = await Promise.all([
          db.from("job_offers").select("title,company,location,url").eq("user_id", p.id).eq("is_new", true).gt("created_at", depuis).order("created_at", { ascending: false }).limit(30),
          db.from("reminders").select("title,due_at").eq("user_id", p.id).eq("status", "active").lte("due_at", fin).order("due_at").limit(10),
          db.from("job_applications").select("title,company").eq("user_id", p.id).in("status", ["envoyee", "relancee"]).lte("follow_up_at", now).limit(10),
        ]);
        const d: Digest = { prenom: p.display_name, offres: offres.data ?? [], rappels: rappels.data ?? [], relances: relances.data ?? [] };
        if (!hasContent(d)) continue;
        const unsub = `${Deno.env.get("SUPABASE_URL")}/functions/v1/aura-emploi?desabonner=${p.digest_token}`;
        await sendEmail(email, digestSubject(d), digestHtml(d, unsub), unsub);
        await db.from("profiles").update({ digest_sent_at: new Date().toISOString() }).eq("id", p.id);
        envoyes++;
      } catch (e) { console.error("aura-emploi courriel", e instanceof Error ? e.message : e); }
    }
    return json({ ok: true, envoyes }, 200, cors);
  }

  if (body.action === "tournee") {
    const secret = req.headers.get("x-cron-secret") ?? "";
    if (secret.length !== 64 || (await db.rpc("aura_cron_secret_ok", { p_given: secret })).data !== true) return json({ error: "Interdit." }, 403, cors);
    const since = new Date(Date.now() - 20 * 3600e3).toISOString();
    const { data } = await db.from("job_alerts").select("id,user_id,metier,lieu,teletravail").eq("active", true).or(`last_run_at.is.null,last_run_at.lt.${since}`).order("last_run_at", { ascending: true, nullsFirst: true }).limit(25);
    const list = (data ?? []) as AlerteRow[];
    const remote = list.some((a) => a.teletravail) ? await remoteJobs() : [];
    let total = 0; const started = Date.now();
    for (const a of list) { if (Date.now() - started > 120_000) break; total += await runAlert(a, remote); }
    return json({ ok: true, alertes: list.length, nouvelles: total }, 200, cors);
  }

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ error: "Session expirée. Rechargez la page." }, 401, cors);

  if (body.action === "alerte_creer") {
    const [premium, admin] = await Promise.all([store.premiumUntil(user.id).catch(() => null), store.isAdmin(user.id)]);
    const max = admin ? 50 : premium ? 10 : 2;
    const { count } = await db.from("job_alerts").select("id", { count: "exact", head: true }).eq("user_id", user.id);
    if ((count ?? 0) >= max) return json({ error: premium || admin ? `Vous avez déjà ${max} alertes : supprimez-en une pour en créer une autre.` : "Le service gratuit permet 2 alertes. Passez à Aura Premium pour en créer jusqu'à 10." }, 409, cors);
    const { data, error } = await db.from("job_alerts").insert({ user_id: user.id, metier: body.metier, lieu: body.lieu, teletravail: body.teletravail }).select("id,user_id,metier,lieu,teletravail").single();
    if (error || !data) return json({ error: "Alerte non enregistrée." }, 500, cors);
    // Première recherche tout de suite, pour ne pas attendre le lendemain.
    const added = await runAlert(data as AlerteRow, body.teletravail ? await remoteJobs() : []).catch(() => 0);
    return json({ ok: true, id: data.id, nouvelles: added }, 200, cors);
  }
  if (body.action === "alerte_supprimer") {
    await db.from("job_alerts").delete().eq("id", body.id).eq("user_id", user.id);
    return json({ ok: true }, 200, cors);
  }
  if (body.action === "candidature") {
    if (!hostedAvailable()) return json({ error: "La préparation des candidatures est indisponible pour le moment." }, 503, cors);
    const { data: o } = await db.from("job_offers").select("id,title,company,location,url,source,snippet").eq("id", body.offer_id).eq("user_id", user.id).maybeSingle();
    if (!o) return json({ error: "Offre introuvable." }, 404, cors);
    if (!(await store.dailyLimit("candidature", user.id))) return json({ error: "Limite de dossiers de candidature atteinte pour aujourd'hui. Revenez demain, ou passez à Aura Premium !" }, 429, cors);
    const { data: prof } = await db.from("profiles").select("job_profile,display_name").eq("id", user.id).maybeSingle();
    const offre = `Poste : ${o.title}\nEntreprise : ${o.company ?? "non précisée"}\nLieu : ${o.location ?? "non précisé"}\nDescription : ${o.snippet ?? "non précisée"}\nLien : ${o.url}`;
    const profil = `Prénom et nom : ${prof?.display_name ?? "[à compléter]"}\nProfil : ${prof?.job_profile ?? "non renseigné (laisse des [crochets])"}`;
    for (let essai = 0; essai < 2; essai++) {
      try {
        const out = await hostedChat([{ role: "system", content: CANDIDATURE_SYSTEM }, { role: "user", content: `OFFRE :\n${offre}\n\nPROFIL :\n${profil}` }], () => {}, { timeoutMs: 60000, maxChars: 14000, maxTokens: 2500 });
        return json({ ...parseCandidature(out.text), contact_email: contactEmail(o.snippet), offre: o }, 200, cors);
      } catch (e) { console.error("aura-emploi candidature", e instanceof Error ? e.message : e); }
    }
    return json({ error: "Je n'ai pas réussi à préparer ce dossier. Réessayez dans un instant." }, 502, cors);
  }
  // chercher maintenant
  if (!(await store.dailyLimit("emploi", user.id))) return json({ error: "Vous avez déjà lancé plusieurs recherches aujourd'hui. Aura cherche aussi pour vous chaque matin." }, 429, cors);
  const { data } = await db.from("job_alerts").select("id,user_id,metier,lieu,teletravail").eq("user_id", user.id).eq("active", true).limit(10);
  const list = (data ?? []) as AlerteRow[];
  if (!list.length) return json({ error: "Créez d'abord une alerte (métier et lieu)." }, 400, cors);
  const remote = list.some((a) => a.teletravail) ? await remoteJobs() : [];
  let total = 0; for (const a of list) total += await runAlert(a, remote);
  return json({ ok: true, nouvelles: total }, 200, cors);
});
