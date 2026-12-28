// AURA — serveur de la console d'administration.
// Chaque requête est vérifiée : session valide ET rôle « admin » (ou « editor » pour la base de connaissances seulement).
// Toutes les modifications sont inscrites au journal admin_log.
import { ouChercher, type Preuve } from "../_shared/preuves.ts";
import { budgetJour, budgetMois, configure, envReel, PROVIDERS } from "../_shared/fournisseurs.ts";
import { lirePrix } from "../_shared/mesures.ts";
import { bilan, estQuota, plafondMois, type Regles } from "../_shared/quotas.ts";
import { lignesReserve, relever } from "../_shared/reserve.ts";
import { emailAvailable } from "../_shared/courriel.ts";
import { empreinteWeb, webSearch, webSearchAvailable } from "../_shared/web.ts";
import { aVerifier, chercherDabord, nomsPropres, sujetDuFil } from "../_shared/recherche.ts";
import { choisirCorrection, type Correction, motsUtiles } from "../_shared/corrections.ts";
import { lirePubliees, retenue } from "../_shared/competences_validees.ts";
import { choisirCompetence, type Fiche, nombre, plat, premiersTitres, reglages, toutes, trouver } from "../_shared/competences.ts";
import { demanderLora, LoraErreur, publierLora } from "../_shared/lora.ts";
import { type Compte, lireDemande, repondre, type Reponse } from "../_shared/assistant_console.ts";
import { type Cas, dialoguer, type Dit, duCas, type Garde, sansPerso, veutCorriger, veutSuivant } from "../_shared/assistant_dialogue.ts";
import { bilanCoeur, CLE_COEUR, type Coeur, lancer } from "../_shared/coeur.ts";
import { continuer, type Essai, total as totalEssai, verdict, type Version } from "../_shared/essai_modele.ts";
import { assembler, dejaRecus, effacer, type Rangement, recevoir } from "../_shared/morceaux.ts";
import { z } from "npm:zod@4.6.7";
import { lireDuSite, resoudre } from "../_shared/audit.ts";
import { SITE } from "../_shared/courriel.ts";
import { GROUPES } from "../_shared/metiers_revue.ts";
import { corsHeaders, json } from "../_shared/sse.ts";
import { Apparence, Brouillon, garder as garderFormat, lireFormats } from "../_shared/formats.ts";
import { verifierEtEnregistrer } from "../_shared/sante.ts";
import { adminClient } from "../_shared/store.ts";
import { raisonEssai, catalogueEnDirect, CLE_MODELES, ListeModeles, lireModeles } from "../_shared/modeles_ligne.ts";
import { hostedAvailable, hostedChat, hostedProviderNames } from "../_shared/heberge.ts";
import { chunkSheet } from "../_shared/chunk.ts";
import { embed as embedLibOne, embeddingsAvailable, vectorColumns } from "../_shared/vecteurs.ts";
const embedLib = async (texts: string[]) => { const out: number[][] = []; for (let i = 0; i < texts.length; i += 40) out.push(...await embedLibOne(texts.slice(i, i + 40))); return out; };
import { extractFileText, mimeFromName, sniffOk } from "../_shared/extract.ts";
import { assertPublicHttpsUrl, modelServerHosts } from "../_shared/ssrf.ts";
import { MODEL_TAG, type LlmServer, ollamaDelete, ollamaPull, ollamaTags, ollamaVersion } from "../_shared/ollama.ts";

const AVIS_REFUSES = { version_modifiee: "Cette fiche a changé : rechargez la page.", deja_traitee: "Cette fiche a déjà reçu un avis.", revue_humaine_manquante: "Cette fiche demande l'avis d'une personne du métier.", source_manquante: "Cette fiche n'a pas de source.", avis_defavorable: "Une autre personne a jugé cette fiche à corriger ou à retirer.", personne_introuvable: "Personne introuvable ou déjà retirée." };
const avisRefuse = (m: string) => Object.entries(AVIS_REFUSES).find(([k]) => m.includes(k))?.[1] ?? "Avis non enregistré.";

const db = adminClient();
const cors = corsHeaders(Deno.env.get("AURA_ADMIN_ORIGIN") || Deno.env.get("AURA_ALLOWED_ORIGIN") || "*");
const VOYAGE = Deno.env.get("VOYAGE_API_KEY") ?? "";
const seau = () => db.storage.from("aura-modele");
const rangement: Rangement = {
  lister: async (d) => (must(await seau().list(d, { limit: 1000 })) ?? []).map((f: { name: string }) => f.name),
  ecrire: async (c, b) => { must(await seau().upload(c, b, { upsert: true, contentType: "application/octet-stream" })); },
  lire: async (c) => must(await seau().download(c)) as Blob,
  effacer: async (c) => { if (c.length) must(await seau().remove(c)); },
};
const EDITOR_ACTIONS = new Set(["me", "sources_list", "source_get", "source_save", "source_status"]);
const CATEGORIES = ["demarche", "travail", "ohada", "fiscalite", "entreprise", "education", "sante", "autre"] as const;

const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
const log = (admin: string, action: string, detail: unknown) => db.from("admin_log").insert({ admin_id: admin, action, detail });

/** Avant cette date, la liste contenait aussi des questions auxquelles l'IA avait bien répondu : elles restent en base, sans être montrées. */
const SANS_REPONSE_JUSTE = "2026-12-28T02:00:00Z";
type Revoir = Cas & { created_at: string; a_moi: boolean; statut: string | null };
/** Réponses à revoir de l'administrateur lui-même, une par question : jamais la conversation d'une autre personne. */
async function aRevoir(admin: string): Promise<Revoir[]> {
  const l = (must(await db.rpc("aura_suivi", { p_admin: admin, p_jours: 30 })) as { liste: Revoir[] }).liste;
  return l.filter((r) => r.a_moi && !r.statut && r.signal !== "avis_positif").map((r) => ({ ...r, question: r.question ?? "", reponse: r.reponse ?? "" }));
}
const Reparation = z.object({ titre: z.string().trim().min(3).max(200), detail: z.string().trim().min(10).max(3000), message_id: z.string().uuid().nullish() });

const SourceSchema = z.object({
  id: z.string().uuid().nullish(),
  title: z.string().trim().min(3).max(200),
  publisher: z.string().trim().min(2).max(160),
  canonical_url: z.string().trim().regex(/^https:\/\/\S+$/, "L'adresse doit commencer par https://").max(500).nullish().or(z.literal("")),
  category: z.enum(CATEGORIES),
  trust_level: z.number().int().min(1).max(5),
  reviewed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Date de vérification obligatoire"),
  valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().or(z.literal("")),
  license_note: z.string().max(300).nullish(),
  body: z.string().trim().min(40, "Contenu trop court").max(60000),
  status: z.enum(["draft", "published", "retired"]),
});
const PlanSchema = z.object({
  code: z.string().regex(/^[a-z0-9_]{3,30}$/), name: z.string().trim().min(2).max(60), kind: z.enum(["pack", "subscription"]),
  price_xof: z.number().int().min(100).max(1_000_000).refine((v) => v % 5 === 0, "Multiple de 5 FCFA (exigence Mobile Money)"),
  credits: z.number().int().min(1).max(100_000), period_days: z.number().int().min(1).max(730), active: z.boolean(), sort_order: z.number().int().min(0).max(99),
});
async function llmServer(): Promise<LlmServer | null> {
  const v = must(await db.rpc("aura_llm_server_get")) as { url?: string; token?: string } | null;
  return v?.url ? { url: v.url, token: v.token ?? "" } : null;
}

const SettingsSchema = z.object({
  quotas: z.object({ minute: z.number().int().min(3).max(60), limites: z.record(z.string().refine(estQuota, "Type inconnu."), z.object({ free: z.number().int().min(1).max(10_000), premium: z.number().int().min(1).max(100_000), site: z.number().int().min(1).max(1_000_000) })),
    mois: z.object({ free: z.number().int().min(1).max(100_000), premium: z.number().int().min(1).max(1_000_000), site: z.number().int().min(1).max(10_000_000) }).nullable().optional() }),
  comportement: z.object({ creativite: z.enum(["precise", "equilibree", "creative"]), longueur: z.enum(["courte", "normale", "detaillee"]), consignes: z.string().trim().max(800) }),
  web_search: z.boolean(),
  maintenance: z.object({ active: z.boolean(), message: z.string().max(300) }),
  banner: z.string().max(200),
  local_ai: z.enum(["off", "admins"]),
}).partial();

/** Versions du modèle Aura : en service, en essai, précédente. */
async function version(key: string): Promise<Version | null> {
  const r = must(await db.from("app_settings").select("value").eq("key", key).maybeSingle()) as { value?: Version } | null;
  return r?.value?.id ? r.value : null;
}
const poser = async (key: string, value: Version | null) => {
  if (value) must(await db.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString() }).select("key"));
  else must(await db.from("app_settings").delete().eq("key", key).select("key"));
};

async function indexSource(id: string, title: string, body: string) {
  const chunks = chunkSheet(body);
  const vectors = embeddingsAvailable() && chunks.length ? await embedLib(chunks.map((c) => `${title} — ${c.heading ?? ""}\n${c.content}`)).catch(() => null) : null;
  must(await db.from("knowledge_chunks").delete().eq("source_id", id));
  if (chunks.length) must(await db.from("knowledge_chunks").insert(chunks.map((c, i) => ({ source_id: id, chunk_index: i, heading: c.heading, content: c.content, ...(vectors?.[i] ? vectorColumns(vectors[i]) : {}), token_count: Math.ceil(c.content.length / 4) }))));
  return { chunks: chunks.length, semantic: Boolean(vectors) };
}

/** Niveau d'authentification du jeton (déjà vérifié par le serveur d'authentification) : « aal1 » ou « aal2 ». */
export function jwtAal(jwt: string): string {
  try {
    const part = jwt.split(".")[1] ?? "";
    const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof claims.aal === "string" ? claims.aal : "aal1";
  } catch { return "aal1"; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await db.auth.getUser(jwt) : { data: null };
  const user = who?.user;
  if (!user || (user as { is_anonymous?: boolean }).is_anonymous) return json({ error: "Connectez-vous avec votre compte administrateur." }, 401, cors);
  const { data: prof } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const role = prof?.role ?? "user";
  // Envoi de fichiers (couche du modèle Aura) : formulaire multipart ; sinon JSON.
  const multipart = (req.headers.get("content-type") ?? "").includes("multipart/form-data");
  const form = multipart ? await req.formData().catch(() => null) : null;
  const body = (form ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) : await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "");
  if (role !== "admin" && !(role === "editor" && EDITOR_ACTIONS.has(action))) {
    if (action === "me") return json({ role, email: user.email }, 200, cors);
    return json({ error: "Accès réservé aux administrateurs." }, 403, cors);
  }
  // Double authentification obligatoire pour toute action d'administration (jeton de niveau « aal2 »).
  if (jwtAal(jwt) !== "aal2") {
    if (action === "me") return json({ role, email: user.email, mfa: "requise" }, 200, cors);
    return json({ code: "mfa", error: "Double authentification requise : reconnectez-vous à la console." }, 403, cors);
  }

  try {
    switch (action) {
      case "me": return json({ role, email: user.email, id: user.id }, 200, cors);

      case "status": {
        const day = new Date(); day.setUTCHours(0, 0, 0, 0);
        const month = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
        const [quality, safety, spent, users, paid, sources] = await Promise.all([
          db.from("aura_quality_daily").select("*").order("jour", { ascending: false }).limit(14),
          db.from("aura_safety_daily").select("*").order("jour", { ascending: false }).limit(30),
          db.rpc("aura_spent_today"),
          db.from("profiles").select("id", { count: "exact", head: true }),
          db.from("payments").select("amount_xof").eq("status", "paid").gte("paid_at", month.toISOString()),
          db.from("knowledge_sources").select("status"),
        ]);
        const { data: reserve } = await db.from("app_settings").select("value").eq("key", "modele_aura").maybeSingle();
        return json({
          keys: {
            modele_secours: (reserve?.value as { nom?: string } | null)?.nom ?? null,
            conversation: hostedAvailable(), fournisseurs: hostedProviderNames(),
            carte: Boolean(Deno.env.get("LEMONSQUEEZY_WEBHOOK_SECRET") && Deno.env.get("LEMONSQUEEZY_CHECKOUT_URL")),
            recherche_web: Boolean(Deno.env.get("BRAVE_API_KEY") || Deno.env.get("TAVILY_API_KEY")),
            voyage: Boolean(VOYAGE),
            cinetpay: Boolean(Deno.env.get("CINETPAY_APIKEY") && Deno.env.get("CINETPAY_SITE_ID") && Deno.env.get("AURA_SITE_URL")),
          },
          quality: quality.data ?? [], safety: safety.data ?? [], spent_today_usd: Number(spent.data ?? 0),
          users: users.count ?? 0, revenue_month_xof: (paid.data ?? []).reduce((a: number, p: { amount_xof: number }) => a + p.amount_xof, 0),
          sources: { published: (sources.data ?? []).filter((s: { status: string }) => s.status === "published").length, draft: (sources.data ?? []).filter((s: { status: string }) => s.status === "draft").length },
        }, 200, cors);
      }

      case "sante": {
        // Santé du système : dernier résultat (vérifié chaque matin), ou nouvelle vérification sur demande.
        if (body.refresh === true) return json(await verifierEtEnregistrer(db), 200, cors);
        const { data } = await db.from("app_settings").select("value").eq("key", "sante_systeme").maybeSingle();
        return json(data?.value ?? null, 200, cors);
      }

      case "export_entrainement": {
        // Bibliothèque publiée (licences libres uniquement) pour fabriquer les exemples d'entraînement du modèle Aura :
        // les deux premiers passages de chaque article, 12 000 au plus, avec leur date d'arrivée. Réservé à l'administrateur (double authentification).
        const lignes: Record<string, string>[] = [];
        for (let from = 0; from < 12000; from += 1000) {
          const { data, error } = await db.from("knowledge_chunks")
            .select("heading, content, chunk_index, knowledge_sources!inner(title, publisher, canonical_url, license_note, status, created_at)")
            .eq("knowledge_sources.status", "published").lt("chunk_index", 2).order("id").range(from, from + 999);
          if (error) throw new Error(error.message);
          for (const r of (data ?? []) as unknown as { heading: string | null; content: string; knowledge_sources: { title: string; publisher: string | null; canonical_url: string | null; license_note: string | null; created_at: string } }[]) {
            const src = r.knowledge_sources;
            if (!/CC BY|domaine public|Union européenne|rédaction originale|reformulée/i.test(src.license_note ?? "")) continue;
            lignes.push({ title: src.title, heading: r.heading ?? "", content: r.content, publisher: src.publisher ?? "", url: src.canonical_url ?? "", license: src.license_note ?? "", ajoute_le: src.created_at });
          }
          if ((data ?? []).length < 1000) break;
        }
        const reserve = await lignesReserve(db);
        return json({ lignes: [...lignes, ...reserve], reserve: reserve.length }, 200, cors);
      }

      case "competences_liste": {
        // Savoir intégré + changements de l'administrateur + usage des 30 derniers jours (sans aucun texte de conversation).
        const q = plat(String(body.q ?? "").slice(0, 80)).trim().split(" ").filter(Boolean), famille = String(body.famille ?? ""), vue = String(body.vue ?? "toutes"), page = Math.max(0, Math.min(400, Number(body.page) || 0));
        const [admin, stats, registre, publiees] = await Promise.all([
          db.from("competences").select("id,famille,domaine,titre,mots_domaine,mots_methode,fiche,actif").limit(1000).then(must) as Promise<Fiche[]>,
          db.rpc("aura_competences_stats", { p_jours: 30 }).then(must) as Promise<{ id: string; n: number; plus: number; moins: number }[]>,
          db.rpc("aura_skill_resume").then((r) => r.error ? null : r.data), lirePubliees(db).catch(() => null),   // le registre ne doit jamais bloquer la liste
        ]);
        const modifs = new Map(admin.map((f) => [f.id, f])), usage = new Map((stats ?? []).map((x) => [x.id, x]));
        const tout: (Fiche & { modifiee: boolean })[] = admin.map((f) => ({ ...f, modifiee: true }));
        for (const f of toutes()) if (!modifs.has(f.id)) tout.push({ ...f, modifiee: false });
        const garde = tout.filter((f) => {
          const u = usage.get(f.id);
          if (famille && f.famille !== famille) return false;
          if (vue === "attente" && !retenue(f.id, publiees)) return false;
          if (vue === "utilisees" && !u || vue === "ameliorer" && !(u && u.moins > 0 && u.moins >= u.plus) || vue === "modifiees" && !f.modifiee) return false;
          return !q.length || q.every((w) => plat(`${f.titre} ${f.mots_domaine.join(" ")}`).includes(` ${w}`));
        });
        const n = (f: Fiche) => usage.get(f.id)?.n ?? 0;
        if (vue !== "toutes" || !q.length) garde.sort((x, y) => (vue === "ameliorer" ? (usage.get(y.id)?.moins ?? 0) - (usage.get(x.id)?.moins ?? 0) : 0) || n(y) - n(x));
        const somme = (k: "n" | "plus" | "moins") => (stats ?? []).reduce((t, x) => t + Number(x[k]), 0);
        return json({
          total: garde.length, page, pages: Math.ceil(garde.length / 40),
          competences: garde.slice(page * 40, page * 40 + 40).map((f) => ({ ...f, usage: usage.get(f.id) ?? null, retenue: retenue(f.id, publiees) })),
          resume: { integrees: nombre(), retenues: tout.filter((f) => f.actif && retenue(f.id, publiees)).length, modifiees: admin.length, desactivees: admin.filter((f) => !f.actif).length, utilisees: usage.size, ouvertures: somme("n"), plus: somme("plus"), moins: somme("moins"), registre },
        }, 200, cors);
      }
      case "validation_liste": return json({ fiches: must(await db.rpc("aura_skill_a_valider")) }, 200, cors);
      case "validation_avis": {
        // L'avis est signé par la personne connectée. Favorable : elle déclare avoir lu la fiche et la source.
        const pour = body.avis === "favorable", remarque = String(body.remarque ?? "").replace(/[<>]/g, "").trim().slice(0, 1500), id = String(body.id ?? "");
        if (!pour && body.avis !== "defavorable") return json({ error: "Avis inconnu." }, 400, cors);
        if (pour && body.lu !== true) return json({ error: "Ouvrez d'abord la source et lisez-la." }, 400, cors);
        if (!pour && remarque.length < 10) return json({ error: "Expliquez en quelques mots ce qui ne va pas." }, 400, cors);
        const { data, error } = await db.rpc("aura_skill_avis", { p_id: id, p_version: Number(body.version), p_relecteur: user.id, p_avis: body.avis, p_motif: pour ? `Fiche lue et source consultée.${remarque ? ` ${remarque}` : ""}` : remarque });
        if (error) {
          return json({ error: avisRefuse(error.message) }, 400, cors);
        }
        await log(user.id, "validation_avis", { id, avis: body.avis }); return json({ statut: data }, 200, cors);
      }
      case "validation_groupe": {
        // Plusieurs fiches d'un coup. Le motif dit la vérité : la personne en a consulté assez, pas forcément toutes. Risque élevé : refusé par la base.
        const v = z.object({ fiches: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{3,80}$/), version: z.number().int().min(1) })).min(1).max(25), confiance: z.literal(true), total: z.number().int().min(1).max(100000) }).safeParse(body);
        if (!v.success) return json({ error: "Cochez la confirmation et choisissez entre 1 et 25 fiches par envoi." }, 400, cors);
        const motif = `Validation groupée (${v.data.total} fiches) : la personne déclare avoir consulté assez de fiches et de sources pour s'y fier. Phrase de la source contrôlée automatiquement.`;
        const resultats: { id: string; statut?: string; erreur?: string }[] = [], reste = [...new Map(v.data.fiches.map((f) => [f.id, f])).values()];
        while (reste.length) resultats.push(...await Promise.all(reste.splice(0, 5).map(async (f) => {
          const { data, error } = await db.rpc("aura_skill_avis", { p_id: f.id, p_version: f.version, p_relecteur: user.id, p_avis: "favorable", p_motif: motif });
          return error ? { id: f.id, erreur: avisRefuse(error.message) } : { id: f.id, statut: String(data) };
        })));
        await log(user.id, "validation_groupe", { total: resultats.length, ids: resultats.filter((r) => r.statut).map((r) => r.id) });
        return json({ resultats }, 200, cors);
      }
      case "validation_reprendre": {
        const { data, error } = await db.rpc("aura_skill_reouvrir", { p_id: String(body.id ?? ""), p_auteur: user.id });
        if (error) return json({ error: "Aucun avis à reprendre sur cette fiche." }, 400, cors);
        await log(user.id, "validation_reprendre", { id: body.id }); return json({ statut: data }, 200, cors);
      }

      case "revue_pro_liste": return json({ groupes: GROUPES, ...(must(await db.rpc("aura_revue_pro_liste")) as Record<string, unknown>) }, 200, cors);
      case "revue_pro_enregistrer": {
        // L'administrateur recopie l'avis réel d'une personne du métier, avec son accord. Le nom ne va ni dans l'avis ni dans le journal.
        const net = (min: number, max: number) => z.string().transform((t) => t.replace(/[<>]/g, "").trim()).pipe(z.string().min(min).max(max));
        const v = z.object({
          groupe: z.string().max(4), accord: z.literal(true), professionnel: z.uuid().nullish(), personne: z.object({ nom: net(3, 120), metier: net(3, 120), pays: net(2, 80) }).nullish(),
          avis: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{3,80}$/), version: z.number().int().min(1), verdict: z.enum(["juste", "corriger", "retirer"]), remarque: net(0, 1500).default("") })).min(1).max(20),
        }).safeParse(body);
        if (!v.success) return json({ error: "Indiquez le nom, le métier, le pays, l'accord de la personne et au moins un avis." }, 400, cors);
        const { groupe, professionnel, personne, avis } = v.data, g = GROUPES.find((x) => x.cle === groupe);
        if (!g || (!professionnel && !personne) || new Set(avis.map((a) => a.id)).size !== avis.length || avis.some((a) => !g.fiches.some((f) => f.id === a.id))) return json({ error: "Ces fiches ne correspondent pas à ce métier." }, 400, cors);
        if (avis.some((a) => a.verdict !== "juste" && a.remarque.length < 10)) return json({ error: "Recopiez la remarque de la personne pour chaque fiche à corriger ou à retirer." }, 400, cors);
        const { data, error } = await db.rpc("aura_revue_pro_enregistrer", { p_auteur: user.id, p_pro: professionnel ?? null, p_groupe: groupe, p_nom: personne?.nom ?? null, p_metier: personne?.metier ?? null, p_pays: personne?.pays ?? null, p_avis: avis });
        if (error) return json({ error: avisRefuse(error.message) }, 400, cors);
        const r = data as { professionnel: string | null; resultats: { id: string; statut?: string; erreur?: string }[] };
        await log(user.id, "revue_pro_enregistrer", { groupe, professionnel: r.professionnel, ids: r.resultats.filter((x) => x.statut).map((x) => x.id) });
        return json({ ...r, resultats: r.resultats.map((x) => (x.erreur ? { ...x, erreur: avisRefuse(x.erreur) } : x)) }, 200, cors);
      }
      case "revue_pro_retirer": {
        const { data, error } = await db.rpc("aura_revue_pro_retirer", { p_pro: z.uuid().catch("00000000-0000-0000-0000-000000000000").parse(body.id), p_auteur: user.id });
        if (error) return json({ error: avisRefuse(error.message) }, 400, cors);
        await log(user.id, "revue_pro_retirer", { professionnel: body.id, fiches: data }); return json({ fiches: data }, 200, cors);
      }

      case "examen_lire": return json({ examens: must(await db.from("examens").select("id,debut,fin,origine,serie,etat,position,justes,notees,lignes").order("debut", { ascending: false }).limit(40)) }, 200, cors);
      case "mesures_lire": {
        const jours = Math.min(90, Math.max(1, Math.round(Number(body.jours)) || 7)), { data, error } = await db.rpc("aura_mesures", { jours });
        const payants = PROVIDERS.filter((p) => p.payant), presents = (k: string) => envReel(k) !== "";
        return json({ pret: !error, ...(error ? { lignes: [], notes: [], depense_jour: 0 } : data as Record<string, unknown>), budget: budgetJour(envReel), budget_mois: budgetMois(envReel), services: Object.fromEntries(PROVIDERS.map((p) => [p.id, p.label])),
          // Le nom des réglages absents, jamais leur valeur.
          places: payants.map((p) => ({ id: p.id, nom: p.label, pret: configure(p) && lirePrix(envReel(`${p.id.toUpperCase()}_PRIX`)) !== null && budgetJour(envReel) > 0 && budgetMois(envReel) > 0, manque: [p.keyEnv, ...(p.needEnv ?? [])].filter((k) => !presents(k)) })) }, 200, cors);
      }
      case "examen_lancer": {
        const jour = must(await db.from("examens").select("etat,origine").gte("debut", new Date(Date.now() - 86400e3).toISOString())) as { etat: string; origine: string }[];
        if (jour.some((x) => x.etat === "en_cours")) return json({ error: "Un examen est déjà en cours." }, 409, cors);
        if (jour.filter((x) => x.origine === "console").length >= 3) return json({ error: "Trois examens ont déjà été lancés en 24 heures. Revenez demain, pour garder des réponses aux visiteurs." }, 429, cors);
        const avant = must(await db.from("examens").select("serie").order("debut", { ascending: false }).limit(1).maybeSingle()) as { serie: number } | null;
        // La tâche de chaque minute pose les questions : il suffit d'inscrire l'examen.
        must(await db.from("examens").insert({ serie: avant ? (avant.serie + 1) % 3 : 0, origine: "console" }));
        await log(user.id, "examen_lancer", {}); return json({ ok: true }, 200, cors);
      }
      case "sauvegarde_etat": {
        const l = must(await db.from("sauvegardes").select("id,debut,fin,etat,position,tables,erreur,telechargee_le,fichiers").order("debut", { ascending: false }).limit(5)) as { id: string; tables: string[]; fichiers: { n: number; octets: number }[] }[];
        return json({ copies: l.map(({ tables, fichiers, ...c }) => ({ ...c, tables: tables.length, fichiers: fichiers.length, lignes: fichiers.reduce((t, f) => t + f.n, 0), octets: fichiers.reduce((t, f) => t + f.octets, 0) })) }, 200, cors);
      }
      case "sauvegarde_lancer": {
        const en = must(await db.from("sauvegardes").select("id").eq("etat", "en_cours").limit(1)) as unknown[];
        // La tâche de chaque minute continue la copie : il suffit de l'inscrire.
        if (!en.length) must(await db.from("sauvegardes").insert({ tables: must(await db.rpc("aura_sauvegarde_tables")) }));
        await log(user.id, "sauvegarde_lancer", {}); return json({ ok: true }, 200, cors);
      }
      case "sauvegarde_liens": {
        // Liens privés valables une heure, inscrits au journal : la copie contient des données personnelles.
        const s = must(await db.from("sauvegardes").select("id,fin,fichiers").eq("etat", "terminee").order("debut", { ascending: false }).limit(1).maybeSingle()) as { id: string; fin: string; fichiers: { nom: string; octets: number; sha256: string }[] } | null;
        if (!s) return json({ error: "Aucune sauvegarde terminée." }, 404, cors);
        const noms = [...s.fichiers.map((f) => f.nom), `${s.id}/liste.json.gz`], liens = must(await db.storage.from("aura-sauvegardes").createSignedUrls(noms, 3600)) as { signedUrl: string; error: string | null }[];
        if (liens.some((l) => l.error || !l.signedUrl)) return json({ error: "Un fichier de la sauvegarde est introuvable." }, 500, cors);
        await log(user.id, "sauvegarde_liens", { id: s.id });
        return json({ id: s.id, fin: s.fin, fichiers: noms.map((nom, i) => ({ nom, url: liens[i].signedUrl, sha256: s.fichiers[i]?.sha256 ?? null })) }, 200, cors);
      }
      case "sauvegarde_telechargee": {
        must(await db.from("sauvegardes").update({ telechargee_le: new Date().toISOString() }).eq("id", String(body.id ?? "")));
        await log(user.id, "sauvegarde_telechargee", { id: String(body.id ?? "").slice(0, 60) });
        return json({ ok: true }, 200, cors);
      }
      case "competence_essayer": {
        // Simulateur : quelle fiche s'ouvrirait pour cette phrase ? Aucun appel à l'IA, aucun quota consommé.
        const admin = must(await db.from("competences").select("id,famille,domaine,titre,mots_domaine,mots_methode,fiche,actif").limit(1000)) as Fiche[];
        const phrases = String(body.phrases ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 50), r = reglages(admin), publiees = await lirePubliees(db).catch(() => null);
        return json({ resultats: phrases.map((x) => { const f = choisirCompetence(x, r); return { phrase: x.slice(0, 200), id: f?.id ?? null, titre: f?.titre ?? null, retenue: f ? retenue(f.id, publiees) : null }; }) }, 200, cors);
      }
      case "competence_enregistrer": {
        const mots = (v: unknown) => [...new Set(String(v ?? "").split(/[,;\n]/).map((m) => plat(m).trim()).filter((m) => m.length >= 2 && m.length <= 60))].slice(0, 30);
        const titre = String(body.titre ?? "").replace(/\s+/g, " ").trim().slice(0, 140), fiche = String(body.fiche ?? "").replace(/[<>]/g, "").trim().slice(0, 4000), md = mots(body.mots_domaine);
        if (titre.length < 3 || fiche.length < 40 || !md.length) return json({ error: "Il faut un titre, une méthode d'au moins 40 caractères et au moins un mot déclencheur." }, 400, cors);
        const { count } = await db.from("competences").select("id", { count: "exact", head: true });
        const connue = String(body.id ?? "");
        if (connue && !/^[a-z0-9-]{3,80}$/.test(connue)) return json({ error: "Identifiant invalide." }, 400, cors);
        if (!["metiers", "etudes", "administration", "creation", "quotidien"].includes(String(body.famille ?? "metiers"))) return json({ error: "Famille inconnue." }, 400, cors);
        if (!connue && (count ?? 0) >= 1000) return json({ error: "Limite de 1 000 fiches personnalisées atteinte." }, 400, cors);
        const id = connue || `perso-${plat(titre).trim().replace(/ /g, "-").slice(0, 50)}-${crypto.randomUUID().slice(0, 4)}`;
        must(await db.from("competences").upsert({ id, famille: String(body.famille ?? "metiers"), domaine: String(body.domaine ?? titre).slice(0, 80), titre, fiche, mots_domaine: md, mots_methode: mots(body.mots_methode), actif: body.actif !== false, origine: "admin", modifie_le: new Date().toISOString() }));
        await log(user.id, "competence_enregistrer", { id, titre });
        return json({ id }, 200, cors);
      }
      case "competence_activer": {
        const id = String(body.id ?? ""), actif = body.actif === true;
        const existante = must(await db.from("competences").select("*").eq("id", id).maybeSingle()) as Record<string, unknown> | null;
        const base = existante ?? trouver(id);
        if (!base) return json({ error: "Compétence introuvable." }, 404, cors);
        must(await db.from("competences").upsert({ ...base, actif, origine: "admin", modifie_le: new Date().toISOString() }));
        await log(user.id, actif ? "competence_activer" : "competence_desactiver", { id });
        return json({ ok: true }, 200, cors);
      }
      case "competence_retablir": {
        // Supprime le changement : la fiche d'origine redevient active ; une fiche ajoutée à la main est supprimée.
        must(await db.from("competences").delete().eq("id", String(body.id ?? "")));
        await log(user.id, "competence_retablir", { id: String(body.id ?? "") });
        return json({ ok: true }, 200, cors);
      }

      case "lora_etat": case "lora_morceau": case "lora_publier": {
        const empreinte = String(body.empreinte ?? "");
        try {
          if (action === "lora_etat") return json({ recus: await dejaRecus(rangement, empreinte) }, 200, cors);
          if (action === "lora_morceau") {
            const m = form?.get("morceau");
            if (!(m instanceof File)) return json({ error: "Morceau de fichier absent." }, 400, cors);
            await recevoir(rangement, empreinte, Number(body.n), m);
            return json({ ok: true }, 200, cors);
          }
        } catch (e) {
          if (e instanceof LoraErreur) return json({ error: e.message }, 400, cors);
          throw e;
        }
        const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "", token = Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "";
        if (!accountId || !token) return json({ error: "Clés Cloudflare absentes des secrets Supabase." }, 400, cors);
        try {
          const poids = await assembler(rangement, empreinte, Number(body.total));
          const r = await publierLora({ accountId, token, nom: String(body.nom ?? "aura-v1").trim().toLowerCase(), config: String(body.config ?? ""), poids });
          await effacer(rangement, empreinte).catch(() => {});
          // En essai seulement : le modèle en service ne change pas tant que l'examen n'est pas réussi.
          const essai: Essai = { ...r, publie_le: new Date().toISOString(), face: (await version("modele_aura"))?.id ?? null, lignes: [] };
          await poser("modele_aura_essai", essai);
          await log(user.id, "modele_en_essai", { nom: r.nom });
          return json({ ...r, actif: false }, 200, cors);
        } catch (e) {
          if (e instanceof LoraErreur) return json({ error: e.message }, 400, cors);
          throw e;
        }
      }

      case "modele_etat": case "modele_examiner": case "modele_recommencer": case "modele_activer": case "modele_revenir": case "modele_coeur": {
        const lu = must(await db.from("app_settings").select("value").eq("key", CLE_COEUR).maybeSingle()) as { value: Coeur } | null; let coeur = lu?.value ?? null;
        let [actif, essai, precedent] = await Promise.all([version("modele_aura"), version("modele_aura_essai") as Promise<Essai | null>, version("modele_aura_precedent")]);
        const refus = (error: string) => json({ error }, 409, cors);
        if (action === "modele_revenir") {
          if (!precedent) return refus("Aucun modèle précédent.");
          await poser("modele_aura", precedent); await poser("modele_aura_precedent", actif);
          await log(user.id, "modele_retabli", { nom: precedent.nom });
          [actif, precedent] = [precedent, actif];
        } else if (action === "modele_coeur") {
          const v = body.version === "essai" ? essai : actif; if (!v) return refus("Aucun modèle de ce type.");
          const c = lancer(coeur, v, body.version === "essai" ? "essai" : "service"); if (typeof c === "string") return refus(c);
          must(await db.from("app_settings").upsert({ key: CLE_COEUR, value: c, updated_at: new Date().toISOString() }).select("key")); coeur = c;
          await log(user.id, "modele_coeur", { nom: v.nom });
          const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/aura-examen`, { method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(20_000) }).catch(() => null);
          if (!r?.ok) { coeur = { ...c, clos: true, lances: c.lances.slice(0, -1) }; must(await db.from("app_settings").upsert({ key: CLE_COEUR, value: coeur }).select("key")); return refus("L'examen n'a pas démarré. Réessayez dans un instant."); }
        } else if (action !== "modele_etat") {
          if (!essai) return refus("Aucun modèle en essai.");
          if (body.id !== essai.id) return refus("Le modèle en essai a changé : rechargez la page.");
          if (action === "modele_recommencer") { essai = { ...essai, face: actif?.id ?? null, lignes: [] }; await poser("modele_aura_essai", essai); }
          else if (essai.face !== (actif?.id ?? null)) return refus("Le modèle en service a changé depuis le début de l’examen : recommencez l’examen.");
          else if (action === "modele_examiner") {
            const cle = { accountId: Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "", token: Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "" };
            if (!cle.accountId || !cle.token) return json({ error: "Clés Cloudflare absentes des secrets Supabase." }, 400, cors);
            const suite = await continuer(essai, (id, m) => demanderLora(cle, id, m));
            // Deux pages ouvertes ne doivent pas s'écraser : on n'écrit que si rien n'a bougé entre-temps.
            const depuis = await version("modele_aura_essai") as Essai | null;
            if (depuis?.id !== essai.id || depuis.lignes.length !== essai.lignes.length) return refus("L’examen avance déjà dans une autre page.");
            essai = suite; await poser("modele_aura_essai", essai);
          } else {
            const v = verdict(essai);
            if (!v.activable) return refus(`Activation refusée. ${v.raison}`);
            const { lignes: _l, face: _f, ...neuf } = essai;
            const note = { justes: v.justes, avant: v.avant, notees: v.notees };
            if (actif) await poser("modele_aura_precedent", actif);
            await poser("modele_aura", { ...neuf, note, active_le: new Date().toISOString() });
            await poser("modele_aura_essai", null);
            await log(user.id, "modele_active", { nom: neuf.nom, ...note });
            [precedent, actif, essai] = [actif ?? precedent, neuf, null];
          }
        }
        const nom = (v: Version | null) => v ? { nom: v.nom } : null;
        return json({ actif: nom(actif), precedent: nom(precedent), coeur: coeur && bilanCoeur(coeur), essai: essai && { ...essai, total: totalEssai(), verdict: verdict(essai) } }, 200, cors);
      }

      case "sources_list":
        return json(must(await db.from("knowledge_sources").select("id,title,publisher,canonical_url,category,trust_level,status,reviewed_at,valid_until,updated_at").order("status", { ascending: true }).order("updated_at", { ascending: false }).limit(5000)), 200, cors);
      case "source_get":
        return json(must(await db.from("knowledge_sources").select("*").eq("id", String(body.id)).single()), 200, cors);
      case "source_save": {
        const s = SourceSchema.parse(body.source);
        if (s.status === "published" && s.trust_level < 3) return json({ error: "Une fiche publiée doit avoir une confiance d'au moins 3." }, 400, cors);
        const row = { title: s.title, publisher: s.publisher, canonical_url: s.canonical_url || null, category: s.category, trust_level: s.trust_level,
          reviewed_at: s.reviewed_at, reviewed_by: user.id, valid_until: s.valid_until || null, license_note: s.license_note || null, body: s.body, status: s.status, updated_at: new Date().toISOString() };
        const id = s.id ? (must(await db.from("knowledge_sources").update(row).eq("id", s.id).select("id").single()) as { id: string }).id
          : (must(await db.from("knowledge_sources").insert(row).select("id").single()) as { id: string }).id;
        const idx = await indexSource(id, s.title, s.body);
        await log(user.id, s.id ? "fiche_modifiee" : "fiche_creee", { id, title: s.title, status: s.status, ...idx });
        return json({ ok: true, id, ...idx }, 200, cors);
      }
      case "source_status": {
        const status = z.enum(["draft", "published", "retired"]).parse(body.status);
        const id = String(body.id);
        if (status === "published") {
          const src = must(await db.from("knowledge_sources").select("trust_level,body,reviewed_at").eq("id", id).single()) as { trust_level: number; body: string | null; reviewed_at: string | null };
          if (src.trust_level < 3 || !src.reviewed_at) return json({ error: "Publication impossible : confiance ≥ 3 et date de vérification obligatoires." }, 400, cors);
        }
        must(await db.from("knowledge_sources").update({ status, updated_at: new Date().toISOString() }).eq("id", id));
        await log(user.id, "fiche_statut", { id, status });
        return json({ ok: true }, 200, cors);
      }
      case "source_delete": {
        must(await db.from("knowledge_sources").delete().eq("id", String(body.id)));
        await log(user.id, "fiche_supprimee", { id: body.id });
        return json({ ok: true }, 200, cors);
      }

      case "plans_list": return json(must(await db.from("plans").select("*").order("sort_order")), 200, cors);
      case "plan_save": {
        const p = PlanSchema.parse(body.plan);
        must(await db.from("plans").upsert(p));
        await log(user.id, "offre_enregistree", p);
        return json({ ok: true }, 200, cors);
      }

      case "settings_get": {
        const rows = must(await db.from("app_settings").select("key,value,updated_at")) as { key: string; value: unknown }[];
        return json({ values: Object.fromEntries(rows.filter((r) => r.key !== "llm_server").map((r) => [r.key, r.value])) }, 200, cors);
      }
      case "quotas_lire": {
        // Des nombres seulement : l'administrateur voit combien de personnes approchent de leur limite, jamais lesquelles.
        const jour = new Date().toISOString().slice(0, 10), lignes: { key: string; n: number }[] = [];
        for (let i = 0; i < 20_000; i += 1000) { const p = must(await db.from("rate_hits").select("key,n").like("key", `%:${jour}`).order("key").range(i, i + 999)) as { key: string; n: number }[]; lignes.push(...p); if (p.length < 1000) break; }
        const { data } = await db.from("app_settings").select("value").eq("key", "quotas").maybeSingle(), regles = (data?.value ?? {}) as Regles;
        const m = await db.rpc("aura_bilan_mois");
        return json({ jour, minute: regles.minute ?? 15, mois: { pret: !m.error, regle: plafondMois(regles), ...(m.error ? {} : m.data as Record<string, number>) }, consommation: bilan(lignes, regles, jour), email: emailAvailable() }, 200, cors);
      }
      case "settings_save": {
        const values = SettingsSchema.parse(body.values ?? {});
        const now = new Date().toISOString();
        must(await db.from("app_settings").upsert(Object.entries(values).map(([key, value]) => ({ key, value, updated_at: now, updated_by: user.id }))));
        await log(user.id, "reglages", values);
        return json({ ok: true, note: "Appliqué dans la minute qui suit." }, 200, cors);
      }

      // ----- Apparence d'Aura : l'administrateur seul la choisit, quand il le souhaite -----
      case "apparence_lire": {
        const rows = must(await db.from("app_settings").select("key,value").in("key", ["apparence", "apparences_precedentes"])) as { key: string; value: unknown }[];
        const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
        return json({ actuelle: v.apparence || "actuelle", precedentes: Array.isArray(v.apparences_precedentes) ? v.apparences_precedentes : [] }, 200, cors);
      }
      case "apparence_appliquer": {
        const id = Apparence.parse(body.id);
        const rows = must(await db.from("app_settings").select("key,value").in("key", ["apparence", "apparences_precedentes"])) as { key: string; value: unknown }[];
        const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
        const avant = v.apparence || "actuelle", now = new Date().toISOString();
        const liste = Array.isArray(v.apparences_precedentes) ? v.apparences_precedentes : [];
        const precedentes = JSON.stringify(Apparence.safeParse(avant).data) === JSON.stringify(id) ? liste : [{ id: avant, jusqu_au: now }, ...liste].slice(0, 20);
        must(await db.from("app_settings").upsert([{ key: "apparence", value: id }, { key: "apparences_precedentes", value: precedentes }].map((r) => ({ ...r, updated_at: now, updated_by: user.id }))));
        await log(user.id, "apparence", { avant, apres: id });
        return json({ actuelle: id, precedentes }, 200, cors);
      }
      // Atelier des formats : les brouillons sont privés (clé absente de la règle de lecture publique). Rien ici ne change le site.
      case "formats_lire": {
        const row = must(await db.from("app_settings").select("value").eq("key", "apparence_formats").maybeSingle()) as { value: unknown } | null;
        return json({ formats: lireFormats(row?.value) }, 200, cors);
      }
      case "formats_garder":
      case "formats_effacer": {
        const row = must(await db.from("app_settings").select("value").eq("key", "apparence_formats").maybeSingle()) as { value: unknown } | null, now = new Date().toISOString();
        const avant = lireFormats(row?.value), b = body.action === "formats_garder" ? Brouillon.parse(body.format) : null, cle = b?.cle ?? z.string().max(40).parse(body.cle);
        const formats = b ? garderFormat(avant, b, now) : avant.filter((x) => x.cle !== cle);
        must(await db.from("app_settings").upsert({ key: "apparence_formats", value: formats, updated_at: now, updated_by: user.id }));
        await log(user.id, String(body.action), { cle, nom: b?.nom ?? avant.find((x) => x.cle === cle)?.nom ?? null });
        return json({ formats }, 200, cors);
      }

      // ----- Modèles du sélecteur du site -----
      case "modeles_ligne_lire": {
        const [r, { modeles: catalogue, services }] = await Promise.all([db.from("app_settings").select("value,updated_at").eq("key", CLE_MODELES).maybeSingle(), catalogueEnDirect()]);
        const ligne = must(r) as { value: unknown; updated_at: string } | null;
        return json({ modeles: lireModeles(ligne?.value), enregistre_le: ligne?.updated_at ?? null, catalogue, services }, 200, cors);
      }
      case "modeles_ligne_enregistrer": {
        const modeles = ListeModeles.parse(body.modeles);
        if (modeles.some((m) => m.actif && m.payant) && body.accepte_payant !== true) return json({ code: "payant", error: "Un modèle payant est activé : confirmez d'abord." }, 409, cors);
        must(await db.from("app_settings").upsert({ key: CLE_MODELES, value: modeles, updated_at: new Date().toISOString(), updated_by: user.id }));
        await log(user.id, "modeles_ligne", modeles.map((m) => ({ id: m.id, modele: m.modele, actif: m.actif })));
        return json({ ok: true }, 200, cors);
      }
      case "modele_ligne_essai": {
        const v = z.object({ fournisseur: z.string().max(30), modele: z.string().max(120) }).parse(body);
        const debut = Date.now(), le = new Date().toISOString();
        try {
          const o = await hostedChat([{ role: "user", content: "Réponds en une phrase courte : quelle est la capitale de la Côte d'Ivoire ?" }], () => {}, { choisi: v, seul: true, deadlineMs: 35_000, firstByteMs: 14_000, maxTokens: 1000 });
          return json({ essai: { ok: true, le, ms: Date.now() - debut, detail: o.text.slice(0, 200) } }, 200, cors);
        } catch (e) { return json({ essai: { ok: false, le, ms: Date.now() - debut, detail: raisonEssai(e instanceof Error ? e.message : "erreur") } }, 200, cors); }
      }

      // ----- Serveur de modèles et catalogue (réservé aux administrateurs) -----
      case "llm_server_get": {
        const srv = await llmServer();
        const version = srv ? await ollamaVersion(srv) : null;
        return json({ configured: Boolean(srv), url: srv?.url ?? "", has_token: Boolean(srv?.token), reachable: Boolean(version), version }, 200, cors);
      }
      case "llm_server_save": {
        const v = z.object({ url: z.string().trim().max(300), token: z.string().max(300).optional() }).parse(body);
        let url: string;
        try { url = (await assertPublicHttpsUrl(v.url, modelServerHosts(v.url))).toString().replace(/\/+$/, ""); } catch (e) { return json({ error: `Adresse refusée : ${(e as Error).message}.` }, 400, cors); }
        const prev = await llmServer();
        const token = v.token === undefined || v.token === "" ? null : v.token;   // vide = garder l'ancien mot de passe
        const version = await ollamaVersion({ url, token: token ?? prev?.token ?? "" });
        must(await db.rpc("aura_llm_server_set", { p_url: url, p_token: token }));
        await log(user.id, "serveur_modeles", { url, joignable: Boolean(version), mot_de_passe_change: token !== null });
        return json({ ok: true, reachable: Boolean(version), version }, 200, cors);
      }
      case "models_list": {
        const rows = must(await db.from("ai_models").select("*").order("sort_order").order("label")) as { tag: string; status: string; size_bytes: number | null }[];
        const srv = await llmServer();
        let onServer: { name: string; size: number }[] = [], reachable = false;
        if (srv) { try { onServer = await ollamaTags(srv); reachable = true; } catch { /* injoignable */ } }
        return json({ models: rows, server: { configured: Boolean(srv), reachable }, on_server: onServer.filter((m) => !rows.some((r) => r.tag === m.name)) }, 200, cors);
      }
      case "model_pull": {
        const v = z.object({ tag: z.string().trim().toLowerCase().regex(MODEL_TAG, "Nom de modèle invalide (ex. qwen2.5:7b)"), label: z.string().trim().min(2).max(60).optional(), description: z.string().trim().max(200).optional() }).parse(body);
        const allowedModels = (Deno.env.get("OLLAMA_ALLOWED_MODELS") ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
        if (allowedModels.length && !allowedModels.some((a) => v.tag === a || v.tag.startsWith(`${a}:`))) return json({ error: "Ce modèle n'est pas dans la liste autorisée (OLLAMA_ALLOWED_MODELS)." }, 400, cors);
        const srv = await llmServer();
        if (!srv) return json({ error: "Enregistrez d'abord l'adresse de votre serveur de modèles." }, 400, cors);
        // Un seul téléchargement à la fois : un autre modèle encore actif depuis moins de 3 minutes bloque celui-ci.
        const busy = must(await db.from("ai_models").select("tag").eq("status", "telechargement").neq("tag", v.tag).gte("updated_at", new Date(Date.now() - 180_000).toISOString()).limit(1)) as { tag: string }[];
        if (busy.length) return json({ error: `Un autre téléchargement est en cours (${busy[0].tag}). Attendez qu'il se termine.` }, 409, cors);
        const existing = must(await db.from("ai_models").select("id,status").eq("tag", v.tag).maybeSingle()) as { id: string; status: string } | null;
        if (!existing) must(await db.from("ai_models").insert({ tag: v.tag, label: v.label || v.tag, description: v.description ?? "", status: "telechargement" }));
        // Le téléchargement avance par tranches ; la console relance l'appel jusqu'à la fin (il reprend où il s'était arrêté).
        const r = await ollamaPull(srv, v.tag, 100_000);
        let size: number | null = null;
        if (r.done) size = (await ollamaTags(srv).catch(() => [])).find((m) => m.name === v.tag || m.name === `${v.tag}:latest`)?.size ?? null;
        must(await db.from("ai_models").update({ status: r.done ? "pret" : r.error ? "erreur" : "telechargement", progress: r.progress, last_error: r.error ?? null, size_bytes: size, updated_at: new Date().toISOString() }).eq("tag", v.tag));
        if (r.done || r.error) await log(user.id, r.done ? "modele_telecharge" : "modele_erreur", { tag: v.tag, error: r.error });
        return json({ done: r.done, progress: r.progress, error: r.error ?? null }, r.error ? 502 : 200, cors);
      }
      case "model_save": {
        const v = z.object({ id: z.string().uuid(), label: z.string().trim().min(2).max(60), description: z.string().trim().max(200), enabled: z.boolean(), sort_order: z.number().int().min(0).max(99) }).parse(body.model);
        must(await db.from("ai_models").update({ label: v.label, description: v.description, enabled: v.enabled, sort_order: v.sort_order, updated_at: new Date().toISOString() }).eq("id", v.id));
        await log(user.id, "modele_modifie", v);
        return json({ ok: true }, 200, cors);
      }
      case "model_delete": {
        const id = z.string().uuid().parse(body.id);
        const row = must(await db.from("ai_models").select("tag").eq("id", id).single()) as { tag: string };
        // Confirmation explicite : la console renvoie le nom exact du modèle à supprimer.
        if (body.confirm !== row.tag) return json({ error: "Suppression non confirmée." }, 400, cors);
        const srv = await llmServer();
        if (srv) await ollamaDelete(srv, row.tag);
        must(await db.from("ai_models").delete().eq("id", id));
        await log(user.id, "modele_supprime", { tag: row.tag });
        return json({ ok: true }, 200, cors);
      }

      // ----- Import de documents dans la base de connaissances (« apprendre » à Aura) -----
      case "doc_import": {
        const v = z.object({ name: z.string().trim().min(1).max(200), mime: z.string().max(120).default(""), data: z.string().min(4).max(11_500_000), publish: z.boolean().default(false), publisher: z.string().trim().max(160).default(""), category: z.enum(CATEGORIES).default("autre"), license: z.enum(["mien", "officiel", "domaine_public", "cc", "autorisation"], { message: "Indiquez le droit d'utilisation du document." }), source_url: z.string().trim().max(500).regex(/^(https:\/\/\S+)?$/, "Adresse https obligatoire").default("") }).parse(body);
        const licenseNote = { mien: "Document de l'administrateur", officiel: "Document officiel public", domaine_public: "Domaine public", cc: "Licence ouverte Creative Commons (CC BY / CC BY-SA) : citer l'auteur et la source", autorisation: "Diffusion autorisée par l'ayant droit" }[v.license];
        const mime = mimeFromName(v.name, v.mime);
        const bytes = Uint8Array.from(atob(v.data), (c) => c.charCodeAt(0));
        if (bytes.length > 8 * 1024 * 1024) return json({ error: "Fichier trop lourd (8 Mo maximum)." }, 400, cors);
        if (!["text/plain", "text/markdown", "text/csv", "application/json", "text/html", "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(mime) || !sniffOk(bytes, mime)) return json({ error: "Format non accepté : PDF, Word (.docx), texte, Markdown, CSV ou HTML." }, 400, cors);
        const text = (await extractFileText(bytes, mime)).replace(/^\[Page (\d+)\]$/gm, "## Page $1");
        if (text.length < 40) return json({ error: "Aucun texte lisible dans ce document (un PDF scanné en image doit d'abord passer par une reconnaissance de texte)." }, 400, cors);
        // Les longs documents sont découpés en plusieurs fiches (55 000 caractères au plus chacune), aux limites de paragraphe.
        const parts: string[] = [];
        let rest = text.startsWith("## ") ? text : `## ${v.name.replace(/\.[a-z0-9]+$/i, "")}\n\n${text}`;
        while (rest.length > 55_000) { const cut = rest.lastIndexOf("\n\n", 55_000); const at = cut > 20_000 ? cut : 55_000; parts.push(rest.slice(0, at)); rest = rest.slice(at).trimStart(); if (!rest.startsWith("## ")) rest = `## Suite\n\n${rest}`; }
        parts.push(rest);
        const title = v.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 180) || "Document importé";
        const ids: string[] = []; let chunks = 0;
        for (const [i, part] of parts.entries()) {
          const row = { title: parts.length > 1 ? `${title} (partie ${i + 1}/${parts.length})` : title, publisher: v.publisher || "À compléter", canonical_url: v.source_url || null, category: v.category, trust_level: 3, reviewed_at: new Date().toISOString().slice(0, 10), reviewed_by: user.id, license_note: licenseNote, body: part, status: v.publish ? "published" : "draft", updated_at: new Date().toISOString() };
          const id = (must(await db.from("knowledge_sources").insert(row).select("id").single()) as { id: string }).id;
          ids.push(id); chunks += (await indexSource(id, row.title, part)).chunks;
        }
        await log(user.id, "document_importe", { name: v.name, fiches: ids.length, passages: chunks, publie: v.publish });
        return json({ ok: true, ids, fiches: ids.length, chunks, chars: text.length, published: v.publish }, 200, cors);
      }

      case "users_list":
        return json(must(await db.rpc("aura_admin_users", { p_query: String(body.query ?? "").slice(0, 100) || null, p_limit: 100 })), 200, cors);
      case "premium_grant": {
        const g = z.object({ user_id: z.string().uuid(), days: z.number().int().min(0).max(366) }).parse(body);
        must(await db.rpc("aura_console_premium", { p_user: g.user_id, p_days: g.days }));
        await log(user.id, "premium", g);
        return json({ ok: true }, 200, cors);
      }
      case "mfa_reset": {
        // Téléphone perdu : supprime les facteurs de double authentification d'un compte (jamais le sien).
        const g = z.object({ user_id: z.string().uuid() }).parse(body);
        if (g.user_id === user.id) return json({ error: "Demandez à un autre administrateur de réinitialiser votre double authentification." }, 400, cors);
        const { data: f, error: le } = await db.auth.admin.mfa.listFactors({ userId: g.user_id });
        if (le) throw le;
        for (const x of f?.factors ?? []) { const { error } = await db.auth.admin.mfa.deleteFactor({ userId: g.user_id, id: x.id }); if (error) throw error; }
        await log(user.id, "mfa_reset", g);
        return json({ ok: true, removed: f?.factors?.length ?? 0 }, 200, cors);
      }
      case "credit_grant": {
        const g = z.object({ user_id: z.string().uuid(), credits: z.number().int().min(-1000).max(1000).refine((v) => v !== 0), note: z.string().max(200).optional(), days: z.number().int().min(1).max(365).default(90) }).parse(body);
        must(await db.from("credit_ledger").insert({ user_id: g.user_id, delta: g.credits, reason: g.credits > 0 ? "bonus" : "adjustment", expires_at: g.credits > 0 ? new Date(Date.now() + g.days * 86400e3).toISOString() : null, idempotency_key: `admin:${crypto.randomUUID()}` }));
        await log(user.id, "credits", g);
        return json({ ok: true }, 200, cors);
      }
      case "set_role": {
        const r = z.object({ user_id: z.string().uuid(), role: z.enum(["user", "editor", "admin"]) }).parse(body);
        if (r.user_id === user.id) return json({ error: "Vous ne pouvez pas modifier votre propre rôle." }, 400, cors);
        const { data: target } = await db.auth.admin.getUserById(r.user_id);
        if (r.role !== "user" && (!target?.user?.email || !target.user.email_confirmed_at)) return json({ error: "Ce compte n'a pas d'e-mail confirmé." }, 400, cors);
        must(await db.from("profiles").update({ role: r.role }).eq("id", r.user_id));
        await log(user.id, "role", r);
        return json({ ok: true }, 200, cors);
      }

      case "feeds_list": {
        const feeds = must(await db.from("news_feeds").select("id,label,publisher,url,country,trust,official,enabled,last_fetched_at,last_error,theme,news_items(count)").order("publisher")) as unknown as ({ id: string; news_items: { count: number }[] })[];
        const recent = must(await db.from("news_items").select("title,url,published_at,corroboration,feed_id").order("published_at", { ascending: false }).limit(30));
        return json({ feeds: feeds.map(({ news_items: n, ...f }) => ({ ...f, articles: n[0]?.count ?? 0 })), recent }, 200, cors);
      }
      case "feed_save": {
        const f = z.object({ id: z.string().uuid().nullish(), label: z.string().trim().min(2).max(120), publisher: z.string().trim().min(2).max(120),
          url: z.string().trim().regex(/^https:\/\/\S+$/, "Adresse https obligatoire").max(500), country: z.string().trim().max(3).default("CI"),
          trust: z.number().int().min(1).max(5), official: z.boolean(), enabled: z.boolean() }).parse(body.feed);
        const row = { label: f.label, publisher: f.publisher, url: f.url, country: f.country, trust: f.trust, official: f.official, enabled: f.enabled };
        if (f.id) must(await db.from("news_feeds").update(row).eq("id", f.id)); else must(await db.from("news_feeds").insert(row));
        await log(user.id, "veille_source", row);
        return json({ ok: true }, 200, cors);
      }
      case "feed_delete": {
        must(await db.from("news_feeds").delete().eq("id", String(body.id)));
        await log(user.id, "veille_source_supprimee", { id: body.id });
        return json({ ok: true }, 200, cors);
      }
      case "veille_run": {
        const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/aura-veille?force=1`, { method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "Content-Type": "application/json" }, body: "{}" });
        const res = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        await log(user.id, "veille_manuelle", res);
        return json(res, r.ok ? 200 : 502, cors);
      }

      case "payments_list":
        return json(must(await db.from("payments").select("id,plan_code,amount_xof,status,channel,provider_reference,paid_at,created_at,user_id").order("created_at", { ascending: false }).limit(200)), 200, cors);
      case "quality_report": {
        // Suivi des 14 derniers jours et motifs des retours négatifs sur 30 jours (comptes seulement).
        const days = must(await db.from("aura_reponses_daily").select("*").order("jour", { ascending: false }).limit(14));
        const since = new Date(Date.now() - 30 * 86400e3).toISOString();
        const neg = must(await db.from("feedback").select("reason").eq("rating", -1).gte("created_at", since)) as { reason: string | null }[];
        const reasons: Record<string, number> = {};
        for (const f of neg) reasons[f.reason ?? "sans_motif"] = (reasons[f.reason ?? "sans_motif"] ?? 0) + 1;
        return json({ days, reasons }, 200, cors);
      }
      case "unanswered_list": {
        // Regroupe les questions identiques (casse et accents ignorés), les plus fréquentes d'abord.
        const rows = must(await db.from("unanswered_queries").select("query_text,created_at").gte("created_at", SANS_REPONSE_JUSTE).order("created_at", { ascending: false }).limit(1000)) as { query_text: string; created_at: string }[];
        const key = (q: string) => q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
        const groups = new Map<string, { question: string; count: number; last: string }>();
        for (const r of rows) {
          const g = groups.get(key(r.query_text));
          if (g) g.count++; else groups.set(key(r.query_text), { question: r.query_text, count: 1, last: r.created_at });
        }
        return json([...groups.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)).slice(0, 100), 200, cors);
      }
      // Suivi des réponses : les conversations de l'administrateur en entier ; pour les autres comptes, seulement l'échange noté par la personne.
      case "suivi": {
        const j = z.object({ jours: z.number().int().min(1).max(90).default(30) }).parse(body).jours;
        const [suivi, corrections] = await Promise.all([db.rpc("aura_suivi", { p_admin: user.id, p_jours: j }).then(must), db.from("aura_corrections").select("id,question,formulations,consigne,actif,usages,dernier_usage,cree_le").order("modifie_le", { ascending: false }).limit(500).then(must)]);
        return json({ ...(suivi as Record<string, unknown>), corrections }, 200, cors);
      }
      case "suivi_detail": {
        const id = z.string().uuid().parse(body.message_id), d = must(await db.rpc("aura_suivi_detail", { p_admin: user.id, p_message: id })) as { a_moi: boolean } | null;
        if (!d) return json({ error: "Cet échange n'est pas consultable." }, 404, cors);
        if (!d.a_moi) await log(user.id, "suivi_echange", { message_id: id });
        // Les pages trouvées pour cette réponse. Une panne de ce suivi ne cache pas l'échange.
        const p = await db.from("preuves").select("url,titre,origine,rang,raison,etat,motif,lue").eq("message_id", id).order("id"); if (p.error) console.log("aura-preuves-lecture", String(p.error.message).slice(0, 120));
        const preuves = (p.data ?? []) as Preuve[]; return json({ ...d, preuves, piste: preuves.length ? ouChercher(preuves).dit : null }, 200, cors);
      }
      // Réserve d'apprentissage : textes officiels relevés chaque jour pour entraîner le modèle Aura.
      case "reserve_lire": {
        const [sources, textes, total, semaine] = await Promise.all([
          db.from("reserve_sources").select("id,nom,langue,licence,licence_url,actif,releve_le,erreur").order("nom"),
          db.from("reserve_textes").select("id,source_id,titre,url,publie_le,ajoute_le,ecarte,contenu").order("ajoute_le", { ascending: false }).order("id").limit(20),
          db.from("reserve_textes").select("id", { count: "exact", head: true }).eq("ecarte", false),
          db.from("reserve_textes").select("id", { count: "exact", head: true }).eq("ecarte", false).gte("ajoute_le", new Date(Date.now() - 7 * 86400e3).toISOString()),
        ]);
        for (const r of [total, semaine]) if (r.error) throw new Error(r.error.message);
        const liste = (must(textes) ?? []) as { contenu: string }[];
        return json({ sources: must(sources), total: total.count ?? 0, semaine: semaine.count ?? 0, textes: liste.map((t) => ({ ...t, contenu: t.contenu.slice(0, 400) })) }, 200, cors);
      }
      case "reserve_relever": return json(await relever(db), 200, cors);
      case "reserve_ecarter": {
        const r = z.object({ id: z.string().uuid(), ecarte: z.boolean() }).parse(body);
        must(await db.from("reserve_textes").update({ ecarte: r.ecarte }).eq("id", r.id));
        await log(user.id, "reserve_ecarter", r);
        return json({ ok: true }, 200, cors);
      }
      case "reserve_source": {
        const r = z.object({ id: z.string().regex(/^[a-z0-9-]{2,30}$/), actif: z.boolean() }).parse(body);
        must(await db.from("reserve_sources").update({ actif: r.actif }).eq("id", r.id));
        await log(user.id, "reserve_source", r);
        return json({ ok: true }, 200, cors);
      }
      case "suivi_statut": {
        const r = z.object({ message_id: z.string().uuid(), statut: z.enum(["ignoree", "a_revoir"]) }).parse(body);
        if (r.statut === "a_revoir") must(await db.from("aura_revues").delete().eq("message_id", r.message_id)); else must(await db.from("aura_revues").upsert({ ...r, correction_id: null, le: new Date().toISOString() }));
        await log(user.id, "suivi_statut", r);
        return json({ ok: true }, 200, cors);
      }
      case "correction_enregistrer": {
        const c = z.object({ id: z.string().uuid().nullish(), question: z.string().trim().min(3).max(300), formulations: z.string().trim().max(1500).default(""), consigne: z.string().trim().min(10, "Écrivez au moins une phrase.").max(1500), message_id: z.string().uuid().nullish() }).parse(body);
        if (!motsUtiles(c.question).length) return json({ error: "La question doit contenir au moins un mot précis." }, 400, cors);
        const ligne = { question: c.question, formulations: c.formulations, consigne: c.consigne, modifie_le: new Date().toISOString() };
        const id = c.id ?? (must(await db.from("aura_corrections").insert({ ...ligne, message_id: c.message_id ?? null, cree_par: user.id }).select("id").single()) as { id: string }).id;
        if (c.id) must(await db.from("aura_corrections").update(ligne).eq("id", c.id));
        if (c.message_id) must(await db.from("aura_revues").upsert({ message_id: c.message_id, statut: "corrigee", correction_id: id, le: new Date().toISOString() }));
        await log(user.id, "correction", { id, question: c.question.slice(0, 120) });
        return json({ id }, 200, cors);
      }
      case "correction_actif": {
        const c = z.object({ id: z.string().uuid(), actif: z.boolean() }).parse(body);
        must(await db.from("aura_corrections").update({ actif: c.actif, modifie_le: new Date().toISOString() }).eq("id", c.id)); await log(user.id, "correction_actif", c);
        return json({ ok: true }, 200, cors);
      }
      case "correction_supprimer": {
        const id = z.string().uuid().parse(body.id); must(await db.from("aura_corrections").delete().eq("id", id)); await log(user.id, "correction_supprimee", { id });
        return json({ ok: true }, 200, cors);
      }
      case "correction_essai": {
        const q = z.string().trim().min(3).max(2000).parse(body.question);
        return json({ correction: choisirCorrection(q, must(await db.from("aura_corrections").select("id,question,formulations,consigne").eq("actif", true).order("modifie_le", { ascending: false }).limit(500)) as Correction[]) }, 200, cors);
      }
      case "feedback_list":
        return json(must(await db.from("aura_feedback_a_revoir").select("*").limit(100)), 200, cors);
      case "safety_list":
        return json(must(await db.from("safety_events").select("kind,detail,created_at").order("created_at", { ascending: false }).limit(200)), 200, cors);
      case "audit": case "audit_comptes": {
        const f = z.object({ jours: z.number().int().min(1).max(3650).default(30), robots: z.boolean().default(false), recherche: z.string().trim().max(100).default(""), filtre: z.enum(["tous", "inscrits", "invites", "vpn", "createurs"]).default("tous"), debut: z.number().int().min(0).max(100000).default(0), limite: z.number().int().min(1).max(500).default(30), export: z.boolean().default(false) }).parse(body);
        const comptes = () => db.rpc("aura_audit_comptes", { p_jours: f.jours, p_robots: f.robots, p_recherche: f.recherche, p_filtre: f.filtre, p_limite: f.limite, p_debut: f.debut }).then(must);
        if (action === "audit_comptes") {
          if (f.export && f.debut === 0) await log(user.id, "audit_export", { jours: f.jours, filtre: f.filtre, robots: f.robots });
          return json(await comptes(), 200, cors);
        }
        // Nouveaux réseaux : pays et opérateur trouvés dans nos fichiers. Un échec n'empêche pas l'audit de s'afficher.
        let incomplets = 0;
        const ips = must(await db.rpc("aura_audit_ips", { p_max: 300 })) as string[];
        if (ips.length) {
          const { reseaux, manques } = await resoudre(ips, lireDuSite(SITE()));
          incomplets = manques;
          if (reseaux.length) must(await db.from("aura_reseaux").upsert(reseaux, { onConflict: "debut" }));
        }
        const [synthese, liste] = await Promise.all([db.rpc("aura_audit_synthese", { p_jours: f.jours, p_robots: f.robots }).then(must), comptes()]);
        return json({ synthese, liste, incomplets }, 200, cors);
      }
      case "audit_compte": {
        const g = z.object({ user_id: z.string().uuid() }).parse(body);
        const r = must(await db.rpc("aura_audit_compte", { p_user: g.user_id }));
        await log(user.id, "audit_compte", g);
        return json(r, 200, cors);
      }
      // Assistant de la console. Il ne lit jamais un compte administrateur ni la conversation d'une autre personne ; un compte s'ouvre après accord, avec une trace.
      // Hors demande simple, un modèle gratuit propose : rien n'est changé sans un appui de l'administrateur (correction_enregistrer, reparation_noter, suivi_statut).
      case "assistant_historique": {
        const l = ((must(await db.from("assistant_echanges").select("id,role,texte,detail,cree_le").eq("admin_id", user.id).order("id", { ascending: false }).limit(60)) ?? []) as { detail: Dit | null }[]).reverse(), p = l.at(-1)?.detail?.proposition;
        // Une proposition déjà traitée n'est pas proposée deux fois.
        if (p && (!p.message_id || (must(await db.from("aura_revues").select("message_id").eq("message_id", p.message_id)) ?? []).length)) delete l.at(-1)!.detail!.proposition;
        return json(l, 200, cors);
      }
      case "assistant_effacer":
        must(await db.from("assistant_echanges").delete().eq("admin_id", user.id)); await log(user.id, "assistant_effacer", {});
        return json({ ok: true }, 200, cors);
      case "reparations_lire":
        return json(must(await db.from("aura_reparations").select("id,titre,detail,faite,cree_le").order("faite").order("cree_le", { ascending: false }).limit(100)), 200, cors);
      case "sujets_lire":
        return json(must(await db.from("aura_sujets").select("sujet,demandes,dernier").eq("etat", "nouveau").order("demandes", { ascending: false }).order("dernier", { ascending: false }).limit(50)), 200, cors);
      case "sujet_choix": {
        // Garder un sujet l'ajoute à la liste « À réparer dans le programme » : la compétence sera écrite et essayée par une personne, jamais par Aura seule.
        const r = z.object({ sujet: z.string().trim().min(3).max(80), garder: z.boolean() }).parse(body);
        const l = must(await db.from("aura_sujets").update({ etat: r.garder ? "garde" : "ecarte" }).eq("sujet", r.sujet).eq("etat", "nouveau").select("sujet,demandes")) as { sujet: string; demandes: number }[];
        if (l[0] && r.garder) must(await db.from("aura_reparations").insert({ titre: `Compétence à écrire : ${l[0].sujet}`, detail: `Demandé ${l[0].demandes} fois sans compétence adaptée. À écrire, essayer, puis publier.`, cree_par: user.id }));
        await log(user.id, "sujet_choix", r); return json({ ok: true }, 200, cors);
      }
      case "reparation_noter": {
        const r = Reparation.parse(body), note = { titre: sansPerso(r.titre), detail: sansPerso(r.detail) };
        // Une réponse n'a qu'une note ouverte : la noter de nouveau la remplace.
        const deja = r.message_id ? must(await db.from("aura_reparations").select("id").eq("message_id", r.message_id).eq("faite", false).order("cree_le", { ascending: false }).limit(1)) as { id: string }[] : [];
        const id = deja[0]?.id ?? (must(await db.from("aura_reparations").insert({ ...note, message_id: r.message_id ?? null, cree_par: user.id }).select("id").single()) as { id: string }).id;
        if (deja[0]) must(await db.from("aura_reparations").update(note).eq("id", id));
        await log(user.id, "reparation", { id, titre: r.titre.slice(0, 120) });
        return json({ id }, 200, cors);
      }
      case "reparation_faite": {
        const r = z.object({ id: z.string().uuid(), faite: z.boolean() }).parse(body);
        must(await db.from("aura_reparations").update({ faite: r.faite }).eq("id", r.id)); await log(user.id, "reparation_faite", r);
        return json({ ok: true }, 200, cors);
      }
      case "assistant": {
        const g = z.object({ message: z.string().trim().min(1).max(1500), accord: z.string().max(200).nullish(), cas: z.string().uuid().nullish() }).parse(body), demande = lireDemande(g.message);
        const garder = async (r: Dit | Reponse) => {
          // Un compte consulté ne laisse que le fait de l'avoir demandé, jamais ses informations.
          const compte = demande.genre === "compte", { texte, ...detail } = r;
          const e = await db.from("assistant_echanges").insert([{ admin_id: user.id, role: "user", texte: sansPerso(g.message) }, { admin_id: user.id, role: "assistant", texte: compte ? "Demande sur un compte. Le détail n'est pas gardé ici." : texte.slice(0, 6000), detail: compte ? null : detail }]);
          if (e.error) console.log("aura-assistant-garde-echec", e.error.message.slice(0, 80));
          await db.from("assistant_echanges").delete().eq("admin_id", user.id).lt("cree_le", new Date(Date.now() - 90 * 86400e3).toISOString());
          return json({ ...r, garde: !e.error }, 200, cors);
        };
        if (demande.genre === "aide" || g.cas && demande.genre !== "compte" && demande.genre !== "point") {
          const [avant, liste, corrections, reparations] = await Promise.all([
            db.from("assistant_echanges").select("role,texte,detail").eq("admin_id", user.id).order("id", { ascending: false }).limit(40).then(must) as Promise<Garde[]>, aRevoir(user.id),
            db.from("aura_corrections").select("question,consigne").eq("actif", true).order("modifie_le", { ascending: false }).limit(20).then(must), db.from("aura_reparations").select("titre").eq("faite", false).order("cree_le", { ascending: false }).limit(15).then(must)]);
          const place = liste.findIndex((c) => c.id === g.cas), suivant = veutSuivant(g.message);
          let choisi: Revoir | null = suivant ? liste[place + 1] ?? (place > 0 ? liste[0] : null) : liste[place] ?? (veutCorriger(g.message) ? liste[0] ?? null : null);
          if ((suivant || veutCorriger(g.message)) && !liste.length) return await garder({ texte: "Bonne nouvelle : il n'y a plus aucune réponse à revoir dans vos conversations." });
          if (choisi) { const d = must(await db.rpc("aura_suivi_detail", { p_admin: user.id, p_message: choisi.id })) as { a_moi: boolean; messages: NonNullable<Cas["fil"]> } | null; choisi = d?.a_moi ? { ...choisi, fil: d.messages } : null; }
          // Un fait contesté se corrige avec des pages, pas de mémoire. Une seule recherche par cas : la suite de l'échange relit la même.
          const faux = choisi && ["contestee", "avis_negatif", "abstention"].includes(choisi.signal), avantCas = (choisi?.fil ?? []).filter((m) => m.role === "user").map((m) => m.texte), aTrouver = choisi ? sansPerso(sujetDuFil(choisi.question, avantCas.slice(0, avantCas.indexOf(choisi.question) + 1))).slice(0, 300) : "";
          let trouves: Awaited<ReturnType<typeof webSearch>> = [];
          if (choisi && faux && aTrouver.length > 8 && webSearchAvailable() && (chercherDabord(aTrouver) || aVerifier(aTrouver, false) || nomsPropres(aTrouver).length > 0 && !/(?<!\p{L})(?:logo|code|cv|nom|image|site)(?!\p{L})/iu.test(aTrouver))) {
            const cle = await empreinteWeb(`console ${aTrouver}`, false), garde = await db.from("web_memoire").select("resultats").eq("cle", cle).gte("cree_le", new Date(Date.now() - 7 * 86400e3).toISOString()).maybeSingle();
            trouves = (garde.data?.resultats as typeof trouves | undefined) ?? await webSearch(aTrouver, { max: 4 }).catch((e) => { console.log("aura-assistant-web-echec", String((e as Error)?.message ?? e).slice(0, 80)); return []; });
            if (!garde.data && trouves.length) await db.from("web_memoire").upsert({ cle, resultats: trouves, cree_le: new Date().toISOString() });
          }
          const id = choisi?.id ?? null, ailleurs = avant.filter((e) => e.role === "assistant" && e.detail?.cas && e.detail.cas.id !== id).map((e) => e.texte);
          return await garder(await dialoguer(g.message, duCas(avant, id), { trouves, cas: liste, enCours: choisi, corrections: corrections ?? [], reparations: reparations ?? [] },
            async (m) => (await hostedChat(m, () => {}, { gratuit: true, epargne: !choisi, timeoutMs: 40_000, maxChars: 6000, temperature: 0.2 })).text, ailleurs));
        }
        const depuis = new Date(Date.now() - 7 * 86400e3).toISOString(), compter = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.count ?? 0; }, compte = { count: "exact" as const, head: true };
        return await garder(await repondre(g.message, g.accord ?? null, {
          chiffres: async () => {
            const [negatifs, sansReponse, inscrits, fluxEnPanne, s, e] = await Promise.all([
              compter(db.from("feedback").select("message_id", compte).eq("rating", -1).gte("created_at", depuis)), compter(db.from("unanswered_queries").select("id", compte).gte("created_at", depuis > SANS_REPONSE_JUSTE ? depuis : SANS_REPONSE_JUSTE)),
              compter(db.from("profiles").select("id", compte).eq("is_anonymous", false).gte("created_at", depuis)), compter(db.from("news_feeds").select("id", compte).eq("enabled", true).not("last_error", "is", null)),
              db.from("sauvegardes").select("fin,telechargee_le").eq("etat", "terminee").order("fin", { ascending: false }).limit(1), db.from("examens").select("justes,notees,serie").eq("etat", "termine").order("fin", { ascending: false }).limit(10)]);
            const sv = must(s)?.[0], ex = must(e) ?? [];
            return { negatifs, sansReponse, inscrits, fluxEnPanne, sauvegarde: sv ? { fin: sv.fin, telechargee: sv.telechargee_le } : null, examens: ex.filter((x) => x.serie === ex[0].serie).slice(0, 2) };
          },
          chercher: async (mots) => {
            const flou = (m: string) => `%${m.replace(/[aceinouy]/g, "_")}%`, ici = (t: string) => { const x = plat(t); return mots.every((m) => x.includes(m)); }, ou = (c: string[]) => c.map((k) => `${k}.ilike.${flou(mots[0])}`).join(",");
            const [fiches, medias, ajoutees] = await Promise.all([db.from("knowledge_sources").select("title").ilike("title", flou(mots[0])).limit(300).then(must), db.from("news_feeds").select("label,publisher").or(ou(["label", "publisher"])).limit(100).then(must), db.from("competences").select("id,famille,domaine,titre,mots_domaine,mots_methode,fiche,actif").limit(1000).then(must) as Promise<Fiche[]>]);
            return [...(fiches ?? []).map((x) => x.title as string).filter(ici).slice(0, 5).map((titre) => ({ titre, genre: "Fiche", ecran: "kb" })), ...premiersTitres(ajoutees, ici).map((titre) => ({ titre, genre: "Compétence", ecran: "competences" })), ...(medias ?? []).map((x) => (x.label || x.publisher) as string).filter(ici).slice(0, 5).map((titre) => ({ titre, genre: "Média", ecran: "veille" }))];
          },
          compte: async (email) => (must(await db.rpc("aura_admin_users", { p_query: email.replace(/[\\%_]/g, "\\$&"), p_limit: 20 })) as Compte[]).find((c) => c.email?.toLowerCase() === email) ?? null,
          noter: async (cible) => must(await log(user.id, "assistant_compte", { user_id: cible }).select("action")),
        }));
      }
      case "log_list":
        return json(must(await db.from("admin_log").select("action,detail,created_at,admin_id").order("created_at", { ascending: false }).limit(200)), 200, cors);
      default:
        return json({ error: "Action inconnue." }, 400, cors);
    }
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")} : ${i.message}`).join(" · ") : e instanceof Error ? e.message : "Erreur";
    return json({ error: msg }, 400, cors);
  }
});
