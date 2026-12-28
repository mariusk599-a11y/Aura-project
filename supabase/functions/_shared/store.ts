import type { Vecu } from "./experience.ts";
import type { Preuve } from "./preuves.ts";
import { GARDES, type Ligne, PAR_FOIS, type ResumeFil } from "./compacter.ts";
import type { Comportement } from "./comportement.ts";
import { aPrevenir, courrielAlerte, limiteEnVigueur, plafondMois, NOMS, type Regles, RESERVE_ECO, SEUIL } from "./quotas.ts";
import { choisirCorrection, type Correction } from "./corrections.ts";
import { type ElementProjet, type Passe, type Periode, prochainesDabord } from "./memoire.ts";
import { CLE_MODELES, lireModeles, type ModeleLigne } from "./modeles_ligne.ts";
import type { WebHit } from "./web.ts";
import { choisirCompetence, type Fiche, type Reglages, reglages } from "./competences.ts";
import { lirePubliees, type Publiees, retenir, type Retenue } from "./competences_validees.ts";
import { embedModel } from "./vecteurs.ts";
// Accès aux données côté serveur. L'interface permet de tester la logique d'Aura sans base réelle.
import { type Limit, limitKeys, type LimitKind } from "./premium.ts";
import type { Action } from "./actions_admin.ts";
import type { Objectif, Plan } from "./objectif.ts";
import type { ClePush, MagasinPush } from "./pousser.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { WebResult } from "./search.ts";

export interface Balance { paid: number; free_left: number; free_per_day: number; pro_until: string | null }
export interface Profile { display_name: string | null; memory_enabled: boolean; proactive_enabled: boolean; private_docs_enabled: boolean; is_anonymous: boolean }
export interface LocalChunk { chunk_id: string; source_id: string; title: string; publisher: string; url: string | null; heading: string | null; content: string; reviewed_at: string | null; trust_level: number; score: number; similarity?: number | null }
export interface FileChunk { chunk_id: string; file_id: string; file_name: string; content: string; score: number }
export interface SourceRow { position: number; source_type: "web" | "local" | "file"; knowledge_source_id?: string | null; file_id?: string | null; url: string | null; title: string; publisher: string | null; snippet: string; cited: boolean }

/** Du plus récent au plus ancien : tout ce qui suit le message modifié, lui compris. Le texte doit correspondre ; à égalité, le rang vu à l'écran décide. */
export function aRetirer(messages: { id: string; role: string; content: string }[], texte: string, rang: number): string[] {
  const net = (t: string) => t.replace(/\n\n📎 [^\n]+$/, "").trim().slice(0, 8000); let n = 0, choix = -1, ecart = Infinity;
  messages.forEach((m, i) => { if (m.role !== "user") return; n++; if (net(m.content) === net(texte) && Math.abs(n - rang) < ecart) { ecart = Math.abs(n - rang); choix = i; } });
  return choix < 0 || ecart > 3 ? [] : messages.slice(0, choix + 1).map((m) => m.id);
}
export interface Store {
  userFromJwt(jwt: string): Promise<{ id: string; is_anonymous: boolean; /** La personne a arrêté le souvenir de ses conversations. */ sansRappel?: boolean } | null>;
  rateOk(user: string, max: number): Promise<boolean>;
  balance(user: string, freePerDay: number): Promise<Balance>;
  charge(user: string, credits: number, messageId: string, freePerDay: number): Promise<Balance & { charged?: number }>;
  profile(user: string): Promise<Profile>;
  memories(user: string): Promise<string[]>;
  passees?(user: string, sauf: string | null | undefined, o?: { periode?: Periode | null; mots?: string[]; max?: number; personne?: boolean; projet?: string | null }): Promise<Passe[]>;
  retirerDepuis?(conversationId: string, user: string, texte: string, rang: number): Promise<number>;
  redactions?(user: string, sauf: string | null | undefined): Promise<string[]>;
  /** Texte d'un document envoyé dans la conversation : gardé pour la personne seule, jusqu'à ce qu'elle l'efface. */
  garderPiece?(user: string, conversation: string, nom: string, texte: string): Promise<void>;
  piecesEnvoyees?(user: string): Promise<string[]>;
  project(user: string, projectId: string): Promise<{ id: string; name: string; description?: string | null; instructions: string | null; elements?: ElementProjet[] } | null>;
  conversation(user: string, id: string): Promise<{ id: string; project_id: string | null } | null>;
  createConversation(user: string, title: string, projectId: string | null, mode: string | null): Promise<string>;
  history(conversationId: string, limit: number): Promise<{ role: "user" | "assistant"; content: string }[]>;
  insertMessage(row: Record<string, unknown>): Promise<string>;
  updateMessage(id: string, patch: Record<string, unknown>): Promise<void>;
  reponsePourCorrection?(user: string, id: string): Promise<{ content: string; corrections: number; question: string } | null>;
  reserverCorrection?(user: string, id: string, deja: number): Promise<boolean>;
  touchConversation(id: string): Promise<void>;
  insertSources(messageId: string, rows: SourceRow[]): Promise<void>;
  /** Sources citées par la dernière réponse d'une conversation de cette personne. */
  sourcesDerniere?(conversationId: string, user: string): Promise<{ url: string; title: string; publisher: string | null; snippet: string | null }[]>;
  matchLocal(query: string, embedding: string | null, count: number, category: string | null): Promise<LocalChunk[]>;
  matchFiles(user: string, query: string, embedding: string | null, count: number, projectId: string | null): Promise<FileChunk[]>;
  cacheGet(key: string, maxAgeSeconds: number): Promise<WebResult[] | null>;
  cachePut(key: string, provider: string, results: WebResult[]): Promise<void>;
  safety(kind: string, user: string | null, messageId: string | null, detail: string): Promise<void>;
  spentToday(): Promise<number>;
  matchNews(query: string, days: number, count: number): Promise<import("./savoir.ts").NewsHit[]>;
  /** Nouvelles relevées par la veille depuis tant d'heures, pour la revue de presse. */
  nouvelles?(heures: number): Promise<import("./revue.ts").Nouvelle[]>;
  settings(): Promise<Record<string, unknown>>;
  /** Toutes les sections d'une fiche, dans l'ordre (pour répondre à une question de démarche). */
  sourceSections?(sourceId: string): Promise<{ heading: string | null; content: string }[]>;
  /** Modèle du catalogue de l'administrateur, seulement s'il est prêt et activé. */
  aiModel?(id: string): Promise<{ id: string; tag: string; label: string } | null>;
  /** Serveur de modèles de l'administrateur (réglage privé), ou null s'il n'est pas configuré. */
  llmServer?(): Promise<{ url: string; token: string } | null>;
  /** Note une question restée sans source fiable (sans identifiant d'utilisateur). */
  unanswered?(question: string): Promise<void>;
  /** Un sujet en quelques mots courants, sans compte ni conversation. */ noterSujet?(sujet: string): Promise<void>;
  learn?(articles: { lang: string; title: string }[]): Promise<void>;
  /** Quota de générations par le modèle : par utilisateur et global, à la minute (absent dans les tests). */
  modelQuota?(userId: string): Promise<boolean>;
  /** Quota du service hébergé gratuit : par personne (minute) et pour tout le site (jour). */
  hostedQuota?(userId: string, oral?: boolean): Promise<boolean | "eco">;
  /** Identifiant du modèle Aura chez Cloudflare (roue de secours), ou null. */
  modeleSecours?(essai?: boolean): Promise<string | null>;
  /** Modèles du sélecteur, réglés dans la console (gardés une minute). */
  modelesLigne?(): Promise<ModeleLigne[]>;
  /** Noms des versions du modèle Aura en service et en essai (null : aucune). */
  versionsAura?(): Promise<{ service: string | null; essai: string | null }>;
  /** Le compte est-il administrateur ? (noms techniques et usage sans limite) */
  isAdmin?(userId: string): Promise<boolean>;
  /** Quota de recherche web (offre gratuite mensuelle répartie par jour). */
  /** Compétence (fiche de méthode) adaptée à la demande, ou null. */
  competence?(message: string): Promise<{ id: string; titre: string; fiche: string; /** Pas encore validée : le contenu est retiré. */ retenue?: Retenue } | null>;
  /** Correction écrite dans la console pour une question semblable, ou null. */
  correction?(message: string): Promise<Correction | null>;
  correctionUtilisee?(id: string): Promise<void>;
  /** Journal d'Aura Rewriter : passages corrigés, preuves et verdict du Verifier. */
  tracerReecriture?(r: Record<string, unknown>): Promise<void>;
  /** Créativité, longueur et consignes de fond réglées dans la console. */
  comportement?(): Promise<Comportement>;
  /** Reste du quota du jour, seulement à l'approche de la limite. */
  quotaReste?(userId: string): Promise<{ reste: number; max: number } | null>;
  /** Rôle gardé pendant la conversation (null : aucun). */
  definirRole?(conversationId: string, role: string | null): Promise<void>;
  /** Tâche programmée ou mission longue ; `refus` : une limite est atteinte. */
  creerTache?(user: string, ligne: Record<string, unknown>): Promise<{ id?: string; refus?: string }>;
  /** Actions de l'administrateur : proposées, puis prises une seule fois après confirmation. */
  premiumUntil?(userId: string): Promise<string | null>;
  /** Objectif suivi : le plus récent dans cet état, dans cette conversation si elle est donnée. */ objectif?(user: string, etat: Objectif["etat"], conversation?: string): Promise<Objectif | null>;
  objectifParId?(id: string, user: string): Promise<Objectif | null>;
  creerObjectif?(user: string, conversation: string, plan: Plan): Promise<void>;
  majObjectif?(id: string, user: string, champs: Partial<Objectif>): Promise<void>;
  push?: MagasinPush;
  proposerAction?(user: string, conversation: string, genre: Action["genre"], contenu: Record<string, unknown>): Promise<string>;
  actionEnAttente?(user: string, conversation: string): Promise<Action | null>;
  prendreAction?(id: string, user: string): Promise<Action | null>;
  finirAction?(id: string, etat: "faite" | "echec" | "annulee", preuve: string | null): Promise<void>;
  /** Adresse e-mail du compte. */ adresse?(user: string): Promise<string | null>;
  courrielsDuJour?(user: string): Promise<number>;
  /** Discussion compactée : le résumé du début, et les messages qu'il ne couvre pas encore. */
  resumeFil?(conversation: string): Promise<ResumeFil | null>;
  aCompacter?(conversation: string, depuis: string | null): Promise<Ligne[]>;
  garderResume?(conversation: string, r: { texte: string; jusqu_a: string; messages: number }): Promise<void>;
  /** Pages trouvées, écartées, retenues et citées pour une réponse. */ preuves?(message: string, l: Preuve[]): Promise<void>;
  /** Ce que les recherches passées ont appris sur ces sites. */ experienceSites?(hotes: string[]): Promise<Vecu[]>;
  /** Trace technique d'une demande, sans aucun texte. Rend son numéro. */ tracer?(conversation: string, message: string, detail: unknown): Promise<string>;
  webQuota?(userId?: string): Promise<boolean>;
  /** Résultats web déjà trouvés pour la même demande, s'ils sont assez récents (sinon null). */
  webMemoire?(cle: string, dureeMs: number): Promise<WebHit[] | null>;
  retenirWeb?(cle: string, hits: WebHit[]): Promise<void>;
  /** Quota de créations d'images (par personne et par jour, et pour tout le site). */
  imageQuota?(userId: string): Promise<boolean>;
  /** Compte une utilisation du jour ; false si la limite est atteinte. */
  dailyLimit?(kind: LimitKind, userId: string): Promise<boolean>;
  /** Enregistre une image créée dans l'espace privé de la personne ; renvoie son chemin. */
  saveImage?(userId: string, bytes: Uint8Array): Promise<string>;
  /** Début du dernier document importé par la personne (pour « résume ce document »). */
  recentFile?(userId: string, maxChars: number): Promise<{ name: string; text: string } | null>;
  /** Limites de débit par IP et plafond global (absent dans les tests). */
  guard?(req: Request, isAnonymous: boolean): Promise<{ ok: boolean; status: number; reason: string }>;
  document(user: string, id: string): Promise<{ title: string; kind: string; language: string | null; version: number; content: string } | null>;
}

/** Réglages de l'administrateur, relus toutes les cinq minutes en arrière-plan. Le savoir d'origine, lui, est toujours présent. */
let reglagesCompetences: { expire: number; r: Reglages | undefined; publiees: Publiees; lecture: Promise<void> | null } = { expire: 0, r: undefined, publiees: null, lecture: null };

/** Un émoji coupé en deux (titre raccourci) ou un caractère nul fait refuser tout l'envoi par la base : il est retiré. JSON.stringify n'écrit « \\ud83c » que pour une moitié seule. */
export function corpsValide(corps: string): string {
  if (!/\\u(?:d[89a-f][0-9a-f]{2}|0000)/i.test(corps)) return corps;
  try { return JSON.stringify(JSON.parse(corps, (_, v) => typeof v === "string" ? v.replace(/[\uD800-\uDFFF]/gu, "").replaceAll("\u0000", "") : v)); } catch { return corps; }
}
export function adminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Configuration serveur incomplète (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (u, init) => fetch(u, typeof init?.body === "string" ? { ...init, body: corpsValide(init.body) } : init) } });
}

const must = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

export class SupabaseStore implements Store {
  constructor(readonly db: SupabaseClient) {}
  /** Session déjà contrôlée il y a moins de deux minutes (Supabase vérifie de toute façon la signature et la durée à chaque appel). */
  private sessions = new Map<string, { fin: number; user: { id: string; is_anonymous: boolean; sansRappel?: boolean } }>();
  async userFromJwt(jwt: string) {
    const connue = this.sessions.get(jwt); if (connue && connue.fin > Date.now()) return connue.user;
    const { data, error } = await this.db.auth.getUser(jwt);
    if (error || !data?.user) return null;
    const user = { id: data.user.id, is_anonymous: Boolean((data.user as { is_anonymous?: boolean }).is_anonymous), sansRappel: data.user.user_metadata?.rappel === false };
    if (this.sessions.size > 500) this.sessions.clear();
    this.sessions.set(jwt, { fin: Date.now() + 120_000, user });
    return user;
  }
  async rateOk(user: string, max: number) { return Boolean(must(await this.db.rpc("aura_rate_ok", { p_user: user, p_max: max }))); }
  async balance(user: string, free: number) { return must(await this.db.rpc("aura_balance", { p_user: user, p_free_per_day: free })) as Balance; }
  async charge(user: string, credits: number, messageId: string, free: number) {
    return must(await this.db.rpc("aura_charge", { p_user: user, p_credits: credits, p_message: messageId, p_free_per_day: free })) as Balance & { charged?: number };
  }
  async profile(user: string) {
    const d = must(await this.db.from("profiles").select("display_name,memory_enabled,proactive_enabled,private_docs_enabled,is_anonymous").eq("id", user).maybeSingle());
    return (d as Profile | null) ?? { display_name: null, memory_enabled: false, proactive_enabled: false, private_docs_enabled: true, is_anonymous: true };
  }
  async memories(user: string) {
    const d = must(await this.db.from("memories").select("content").eq("user_id", user).order("created_at", { ascending: false }).limit(80));
    return (d ?? []).map((m: { content: string }) => m.content);
  }
  /** Messages de cette personne, et d'elle seule, dans ses autres conversations : du plus récent au plus ancien. */
  async passees(user: string, sauf: string | null | undefined, o: { periode?: Periode | null; mots?: string[]; max?: number; personne?: boolean; projet?: string | null } = {}) {
    const base = () => { let q = this.db.from("messages").select("conversation_id,role,content,created_at").eq("user_id", user).eq("status", "complete"); if (o.personne) q = q.eq("role", "user"); return sauf ? q.neq("conversation_id", sauf) : q; };
    const recents = base().order("created_at", { ascending: false }).limit(o.max ?? 120), jour = 86_400_000;
    // Une marge d'un jour de chaque côté couvre tous les fuseaux horaires ; le tri exact se fait ensuite.
    const dates = o.periode ? base().gte("created_at", new Date(Date.now() - (o.periode.a + 2) * jour).toISOString()).lte("created_at", new Date(Date.now() - (o.periode.de - 1) * jour).toISOString()).order("created_at", { ascending: false }).limit(160) : null;
    const mots = (o.mots ?? []).filter((m) => /^[a-z]{4,}$/.test(m));
    const sujet = mots.length ? base().eq("role", "user").or(mots.map((m) => `content.ilike.*${m.replace(/[aceinouy]/g, "_")}*`).join(",")).order("created_at", { ascending: false }).limit(30) : null;
    const lots = await Promise.all([recents, dates, sujet].filter((q) => q !== null).map((q) => q.then((r) => must(r) ?? [])));
    // Les autres conversations du même projet : elles comptent toujours, même sans mot commun.
    if (o.projet) {
      let c = this.db.from("conversations").select("id").eq("user_id", user).eq("project_id", o.projet).order("updated_at", { ascending: false }).limit(30);
      if (sauf) c = c.neq("id", sauf);
      const ids = (must(await c) ?? []).map((x: { id: string }) => x.id);
      if (ids.length) lots.unshift((must(await this.db.from("messages").select("conversation_id,role,content,created_at").eq("user_id", user).eq("role", "user").eq("status", "complete").in("conversation_id", ids).order("created_at", { ascending: false }).limit(80)) ?? []).map((m: Passe) => ({ ...m, projet: true })));
    }
    const vus = new Set<string>();
    return (lots.flat() as Passe[]).filter((m) => { const k = m.created_at + m.role + m.conversation_id; return !vus.has(k) && Boolean(vus.add(k)); }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  /** Les longs textes rédigés par Aura pour cette personne dans ses autres conversations, du plus récent au plus ancien. */
  async redactions(user: string, sauf: string | null | undefined) {
    let q = this.db.from("messages").select("content").eq("user_id", user).eq("role", "assistant").eq("status", "complete").gte("created_at", new Date(Date.now() - 120 * 86_400_000).toISOString());
    if (sauf) q = q.neq("conversation_id", sauf);
    return ((must(await q.order("created_at", { ascending: false }).limit(150)) ?? []) as { content: string }[]).map((m) => m.content);
  }
  async garderPiece(user: string, conversation: string, nom: string, texte: string) {
    // Les caractères nuls sont refusés par la base.
    const { error } = await this.db.from("pieces_jointes").upsert({ user_id: user, conversation_id: conversation, nom: nom.replaceAll("\u0000", "").slice(0, 200) || "document", texte: texte.replaceAll("\u0000", "").slice(0, 40000), created_at: new Date().toISOString() }, { onConflict: "conversation_id,nom" });
    if (error) throw error;
  }
  async piecesEnvoyees(user: string) {
    return ((must(await this.db.from("pieces_jointes").select("texte").eq("user_id", user).order("created_at", { ascending: false }).limit(20)) ?? []) as { texte: string }[]).map((x) => x.texte);
  }
  async project(user: string, id: string) {
    const [p, e] = await Promise.all([this.db.from("projects").select("id,name,description,instructions").eq("id", id).eq("user_id", user).maybeSingle(),
      this.db.from("projet_elements").select("genre,texte,echeance").eq("project_id", id).eq("user_id", user).eq("fait", false).order("created_at", { ascending: false }).limit(40)]);
    const projet = must(p); if (e.error) console.error("aura-projet-elements", e.error.message);   // le projet reste utilisable sans ses tâches
    return projet ? { ...projet, elements: prochainesDabord(e.data ?? []) } : null;
  }
  async conversation(user: string, id: string) {
    return must(await this.db.from("conversations").select("id,project_id,role_aura").eq("id", id).eq("user_id", user).maybeSingle());
  }
  async createConversation(user: string, title: string, projectId: string | null, mode: string | null) {
    const d = must(await this.db.from("conversations").insert({ user_id: user, title, project_id: projectId, mode }).select("id").single());
    return (d as { id: string }).id;
  }
  async definirRole(conversationId: string, role: string | null) { must(await this.db.from("conversations").update({ role_aura: role }).eq("id", conversationId)); }
  async history(conversationId: string, limit: number) {
    const d = must(await this.db.from("messages").select("role,content,status").eq("conversation_id", conversationId).eq("status", "complete").order("created_at", { ascending: false }).limit(limit));
    return ((d ?? []) as { role: "user" | "assistant"; content: string }[]).reverse().map(({ role, content }) => ({ role, content }));
  }
  /** Messages retirés de la conversation quand la personne en modifie un : ils ne sont ni relus ni affichés (état « streaming », déjà ignoré partout). */
  async retirerDepuis(conversationId: string, user: string, texte: string, rang: number) {
    const d = must(await this.db.from("messages").select("id,role,content").eq("conversation_id", conversationId).eq("user_id", user).eq("status", "complete").order("created_at", { ascending: false }).limit(400)) as { id: string; role: string; content: string }[], ids = aRetirer(d ?? [], texte, rang);
    if (ids.length) must(await this.db.from("messages").update({ status: "streaming" }).eq("conversation_id", conversationId).eq("user_id", user).in("id", ids));
    return ids.length;
  }
  async insertMessage(row: Record<string, unknown>) {
    const d = must(await this.db.from("messages").insert(row).select("id").single());
    return (d as { id: string }).id;
  }
  async reponsePourCorrection(user: string, id: string) {
    const m = must(await this.db.from("messages").select("content,corrections,conversation_id,created_at").eq("id", id).eq("user_id", user).eq("role", "assistant").maybeSingle()) as { content: string; corrections: number; conversation_id: string; created_at: string } | null;
    if (!m) return null;
    const q = must(await this.db.from("messages").select("content").eq("conversation_id", m.conversation_id).eq("user_id", user).eq("role", "user").lte("created_at", m.created_at).order("created_at", { ascending: false }).limit(1)) as { content: string }[];
    return { content: m.content, corrections: m.corrections, question: q[0]?.content ?? "" };
  }
  async reserverCorrection(user: string, id: string, deja: number) {
    const r = must(await this.db.from("messages").update({ corrections: deja + 1 }).eq("id", id).eq("user_id", user).eq("corrections", deja).select("id")) as unknown[];
    return r.length === 1;
  }
  async updateMessage(id: string, patch: Record<string, unknown>) { must(await this.db.from("messages").update(patch).eq("id", id)); }
  async touchConversation(id: string) { must(await this.db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", id)); }
  async sourcesDerniere(conversationId: string, user: string) {
    const m = must(await this.db.from("messages").select("id").eq("conversation_id", conversationId).eq("user_id", user).eq("role", "assistant").eq("status", "complete").order("created_at", { ascending: false }).limit(1)) as { id: string }[] | null;
    if (!m?.length) return [];
    return (must(await this.db.from("message_sources").select("url,title,publisher,snippet").eq("message_id", m[0].id).eq("cited", true).not("url", "is", null).order("position").limit(6)) ?? []) as { url: string; title: string; publisher: string | null; snippet: string | null }[];
  }
  async insertSources(messageId: string, rows: SourceRow[]) {
    if (rows.length) must(await this.db.from("message_sources").insert(rows.map((r) => ({ message_id: messageId, ...r }))));
  }
  async matchLocal(query: string, embedding: string | null, count: number, category: string | null) {
    return (must(await this.db.rpc("aura_match_chunks", { query_text: query, query_embedding: embedding, match_count: count, min_trust: 3, p_category: category, p_model: embedModel() })) ?? []) as LocalChunk[];
  }
  async matchFiles(user: string, query: string, embedding: string | null, count: number, projectId: string | null) {
    return (must(await this.db.rpc("aura_match_my_chunks", { p_user: user, query_text: query, query_embedding: embedding, match_count: count, p_project: projectId, p_model: embedModel() })) ?? []) as FileChunk[];
  }
  async cacheGet(key: string, maxAge: number) {
    const d = must(await this.db.from("search_cache").select("results,created_at").eq("query_hash", key).maybeSingle()) as { results: WebResult[]; created_at: string } | null;
    return d && Date.now() - Date.parse(d.created_at) < maxAge * 1000 ? d.results : null;
  }
  async cachePut(key: string, provider: string, results: WebResult[]) {
    await this.db.from("search_cache").upsert({ query_hash: key, provider, results, created_at: new Date().toISOString() });
  }
  async sourceSections(sourceId: string) {
    return (must(await this.db.from("knowledge_chunks").select("heading,content").eq("source_id", sourceId).order("chunk_index")) ?? []) as { heading: string | null; content: string }[];
  }
  async aiModel(id: string) {
    return must(await this.db.from("ai_models").select("id,tag,label").eq("id", id).eq("enabled", true).eq("status", "pret").maybeSingle()) as { id: string; tag: string; label: string } | null;
  }
  async llmServer() {
    // Adresse dans les réglages, mot de passe dans Vault (lu par une fonction réservée au serveur).
    const v = must(await this.db.rpc("aura_llm_server_get")) as { url?: string; token?: string } | null;
    return v?.url ? { url: v.url, token: v.token ?? "" } : null;
  }
  /** La bibliothèque apprend des questions : un article d'encyclopédie utile, absent de la bibliothèque, rejoint la file d'import. */
  async learn(articles: { lang: string; title: string }[]) {
    const rows = articles.filter((a) => /^[a-z]{2,3}$/.test(a.lang) && a.title.trim().length > 1 && a.title.length < 200)
      .slice(0, 3).map((a) => ({ projet: "wikipedia", lang: a.lang, title: a.title.trim(), category: "autre" }));
    if (rows.length) must(await this.db.from("library_queue").upsert(rows, { onConflict: "projet,lang,title", ignoreDuplicates: true }));
  }
  async unanswered(question: string) {
    must(await this.db.from("unanswered_queries").insert({ query_text: question.replace(/\s+/g, " ").trim().slice(0, 500) }));
  }
  async noterSujet(sujet: string) { must(await this.db.rpc("aura_noter_sujet", { p_sujet: sujet })); }
  private roleCache = new Map<string, { role: string; at: number }>();
  /** Rôle du compte (user, editor, admin), mis en cache une minute. */
  async role(userId: string) {
    const c = this.roleCache.get(userId);
    if (c && Date.now() - c.at < 60_000) return c.role;
    const { data } = await this.db.from("profiles").select("role").eq("id", userId).maybeSingle();
    const role = (data as { role?: string } | null)?.role ?? "user";
    this.roleCache.set(userId, { role, at: Date.now() });
    return role;
  }
  async isAdmin(userId: string) { return (await this.role(userId).catch(() => "user")) === "admin"; }
  private premiumCache = new Map<string, { until: string | null; at: number }>();
  /** Fin de l'abonnement Premium en cours (null si la personne n'est pas Premium). Mis en cache une minute. */
  async premiumUntil(userId: string) {
    const c = this.premiumCache.get(userId);
    if (c && Date.now() - c.at < 60_000) return c.until;
    const { data } = await this.db.rpc("aura_premium_until", { p_user: userId });
    const until = (data as string | null) ?? null;
    this.premiumCache.set(userId, { until, at: Date.now() });
    return until;
  }
  /** Compte une utilisation du jour ; false si la limite (personnelle ou du site) est atteinte. */
  private static regles: { v: Regles; web: boolean; comportement: Comportement; expire: number } = { v: {}, web: true, comportement: {}, expire: 0 };
  /** Quotas réglés dans la console, relus au plus une fois par minute. Une panne garde les derniers connus. */
  async regles() {
    const c = SupabaseStore.regles;
    if (Date.now() < c.expire) return c;
    const { data, error } = await this.db.from("app_settings").select("key,value").in("key", ["quotas", "web_search", "comportement"]);
    if (error) { c.expire = Date.now() + 15_000; return c; }
    const v = Object.fromEntries(((data ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value]));
    return SupabaseStore.regles = { v: (v.quotas ?? {}) as Regles, web: v.web_search !== false, comportement: (v.comportement ?? {}) as Comportement, expire: Date.now() + 60_000 };
  }
  async comportement() { return (await this.regles()).comportement; }
  async dailyLimit(kind: LimitKind, userId: string) {
    // L'administrateur utilise Aura pour lui-même sans limite ni crédit (ses usages restent comptés à part).
    if (await this.isAdmin(userId)) { await this.db.rpc("hit_rate", { p_key: `${kind}:admin:${new Date().toISOString().slice(0, 10)}`, p_limit: 1_000_000, p_window_seconds: 86400 }); return true; }
    const [premium, regles] = await Promise.all([this.premiumUntil(userId).then(Boolean, () => false), this.regles().catch(() => SupabaseStore.regles)]);
    const lim = limiteEnVigueur(kind, regles.v), keys = limitKeys(kind, userId, premium), site = premium ? lim.sitePremium : lim.site;
    const hit = async (key: string, max: number) => (await this.db.rpc("hit_rate", { p_key: key, p_limit: max, p_window_seconds: 86400 })).data === true;
    // La personne d'abord : quelqu'un qui a fini son quota ne doit plus entamer la part des autres.
    if (!(await hit(keys.user, premium ? lim.premium : lim.free))) return false;
    const ok = await hit(keys.site, site);
    this.surveiller(kind, keys.site, site).catch(() => {});
    return ok;
  }
  /** À 80 % de la limite du site : un seul e-mail par service et par jour à l'administrateur. */
  private async surveiller(kind: LimitKind, cle: string, max: number) {
    const nom = NOMS[kind]; if (!nom) return;
    const { data } = await this.db.from("rate_hits").select("n").eq("key", cle).order("bucket", { ascending: false }).limit(1).maybeSingle();
    const total = Number(data?.n ?? 0); if (total < max * SEUIL) return;
    await this.alerter(cle, nom, total, max, "jour");
  }
  private async alerter(cle: string, nom: string, total: number, max: number, periode: "jour" | "mois") {
    if ((await this.db.rpc("hit_rate", { p_key: `alerte:${cle}`, p_limit: 1, p_window_seconds: 86400 })).data !== true) return;
    console.log("aura-alerte-quota", nom, periode, total, max);
    const { emailAvailable, sendEmail, SITE } = await import("./courriel.ts"); if (!emailAvailable()) return;
    const { data: a } = await this.db.from("profiles").select("id").eq("role", "admin").limit(1).maybeSingle(); if (!a) return;
    const email = (await this.db.auth.admin.getUserById(a.id)).data.user?.email; if (!email) return;
    const m = courrielAlerte(nom, Math.min(total, max), max, SITE(), periode); await sendEmail(email, m.sujet, m.html, `${SITE()}/admin#settings`);
  }
  /** Ce qu'il reste à cette personne aujourd'hui, seulement quand elle approche de sa limite. */
  async quotaReste(userId: string, kind: LimitKind = "conversation") {
    if (await this.isAdmin(userId)) return null;
    const premium = Boolean(await this.premiumUntil(userId).catch(() => null)), lim = limiteEnVigueur(kind, (await this.regles()).v);
    const { data } = await this.db.from("rate_hits").select("n").eq("key", limitKeys(kind, userId, premium).user).order("bucket", { ascending: false }).limit(1).maybeSingle();
    const jour = aPrevenir(Number(data?.n ?? 0), premium ? lim.premium : lim.free), p = kind === "conversation" ? plafondMois((await this.regles()).v) : null; if (!p) return jour;
    const m = await this.db.from("usages_mois").select("n").eq("user_id", userId).eq("mois", `${new Date().toISOString().slice(0, 7)}-01`).maybeSingle(), mois = m.error ? null : aPrevenir(Number(m.data?.n ?? 0), premium ? p.premium : p.free);
    return mois && (!jour || mois.reste <= jour.reste) ? { ...mois, periode: "mois" as const } : jour;
  }
  async imageQuota(userId: string) { return this.dailyLimit("image", userId); }
  async saveImage(userId: string, bytes: Uint8Array) {
    const path = `${userId}/images/${crypto.randomUUID()}.jpg`;
    const { error } = await this.db.storage.from("aura-files").upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (error) throw new Error(error.message);
    return path;
  }
  async recentFile(userId: string, maxChars: number) {
    const f = must(await this.db.from("files").select("id,name").eq("user_id", userId).eq("status", "ready").order("created_at", { ascending: false }).limit(1).maybeSingle()) as { id: string; name: string } | null;
    if (!f) return null;
    const rows = (must(await this.db.from("file_chunks").select("content").eq("file_id", f.id).order("chunk_index").limit(40)) ?? []) as { content: string }[];
    let text = "";
    for (const r of rows) { if (text.length + r.content.length > maxChars) break; text += (text ? "\n\n" : "") + r.content; }
    return { name: f.name, text };
  }
  private corrections: { liste: Correction[]; expire: number } = { liste: [], expire: 0 };
  async correction(message: string) {
    const c = this.corrections;
    if (Date.now() > c.expire) {
      const { data, error } = await this.db.from("aura_corrections").select("id,question,formulations,consigne").eq("actif", true).order("modifie_le", { ascending: false }).limit(500);
      this.corrections = { liste: error ? c.liste : (data ?? []) as Correction[], expire: Date.now() + 60_000 };
    }
    return choisirCorrection(message, this.corrections.liste);
  }
  async correctionUtilisee(id: string) { must(await this.db.rpc("aura_correction_utilisee", { p_id: id })); }
  /** Un second essai en cas de panne ; le même identifiant ne crée jamais deux lignes. */
  async resumeFil(conversation: string) { return (must(await this.db.rpc("aura_resume_fil", { p_conversation: conversation })) as ResumeFil[] | null)?.[0] ?? null; }
  async aCompacter(conversation: string, depuis: string | null) {
    let q = this.db.from("messages").select("role,content,created_at").eq("conversation_id", conversation).eq("status", "complete"); if (depuis) q = q.gt("created_at", depuis);
    return ((must(await q.order("created_at").limit(PAR_FOIS + GARDES)) ?? []) as Ligne[]);
  }
  async garderResume(conversation: string, r: { texte: string; jusqu_a: string; messages: number }) { must(await this.db.from("discussions_compactees").upsert({ conversation_id: conversation, ...r, modifie: new Date().toISOString() })); }
  async tracer(conversation: string, message: string, detail: unknown) {
    return must(await this.db.rpc("aura_tracer", { p_conversation: conversation, p_message: message, p_detail: detail })) as string;
  }
  async experienceSites(hotes: string[]) { return (must(await this.db.rpc("aura_experience_sites", { p_hotes: hotes.slice(0, 20) })) ?? []) as Vecu[]; }
  async preuves(message: string, l: Preuve[]) { if (l.length) must(await this.db.from("preuves").insert(l.map((x) => ({ message_id: message, ...x })))); }
  async tracerReecriture(r: Record<string, unknown>) {
    const ecrire = async () => must(await this.db.from("reecritures").upsert(r, { onConflict: "rewrite_id", ignoreDuplicates: true }));
    try { await ecrire(); } catch { await new Promise((f) => setTimeout(f, 400)); await ecrire(); }
  }
  async competence(message: string) {
    const c = reglagesCompetences;
    if (Date.now() > c.expire && !c.lecture) {
      c.lecture = (async () => {
        const [{ data, error }, publiees] = await Promise.all([this.db.from("competences").select("id,famille,domaine,titre,mots_domaine,mots_methode,fiche,actif").limit(1000), lirePubliees(this.db).catch((e: Error) => { console.error("aura-registre-illisible", e.message.slice(0, 120)); return null; })]);
        if (publiees) c.publiees = publiees;   // illisible cette fois : la dernière lecture reste valable
        if (!error) c.r = reglages((data ?? []) as Fiche[]);
        c.expire = Date.now() + (error || !publiees ? 30_000 : 300_000);
      })().catch(() => { c.expire = Date.now() + 30_000; }).finally(() => { c.lecture = null; });
    }
    // Premier appel : on laisse une seconde à la base ; si elle tarde, Aura travaille avec son savoir intégré.
    if (!c.r && c.lecture) await Promise.race([c.lecture, new Promise((ok) => setTimeout(ok, 1000))]);
    const f = choisirCompetence(message, c.r);
    return f && retenir(f, c.publiees);
  }
  async webMemoire(cle: string, dureeMs: number) {
    const { data } = await this.db.from("web_memoire").select("resultats").eq("cle", cle).gte("cree_le", new Date(Date.now() - dureeMs).toISOString()).maybeSingle();
    return Array.isArray(data?.resultats) && data.resultats.length ? data.resultats as WebHit[] : null;
  }
  async retenirWeb(cle: string, hits: WebHit[]) {
    await this.db.from("web_memoire").upsert({ cle, resultats: hits, cree_le: new Date().toISOString() });
    await this.db.from("web_memoire").delete().lt("cree_le", new Date(Date.now() - 30 * 86_400_000).toISOString());
  }
  async creerTache(user: string, ligne: Record<string, unknown>) { return must(await this.db.rpc("aura_tache_creer", { p_user: user, p_ligne: ligne })) as { id?: string; refus?: string }; }
  async objectif(user: string, etat: Objectif["etat"], conversation?: string) { let q = this.db.from("objectifs").select("*").eq("user_id", user).eq("etat", etat); if (conversation) q = q.eq("conversation_id", conversation); return must(await q.order("created_at", { ascending: false }).limit(1).maybeSingle()) as Objectif | null; }
  async objectifParId(id: string, user: string) { return must(await this.db.from("objectifs").select("*").eq("id", id).eq("user_id", user).maybeSingle()) as Objectif | null; }
  async creerObjectif(user: string, conversation: string, plan: Plan) {
    // Une nouvelle proposition remplace celle qui attendait dans la même conversation.
    must(await this.db.from("objectifs").update({ etat: "arrete" }).eq("user_id", user).eq("conversation_id", conversation).eq("etat", "propose").select("id"));
    must(await this.db.from("objectifs").insert({ user_id: user, conversation_id: conversation, but: plan.but, echeance: plan.echeance, reussi: plan.reussi, etapes: plan.etapes }).select("id"));
  }
  async majObjectif(id: string, user: string, c: Partial<Objectif>) {
    const l = must(await this.db.from("objectifs").update({ ...(c.but ? { but: c.but } : {}), ...(c.reussi ? { reussi: c.reussi } : {}), ...(c.echeance !== undefined ? { echeance: c.echeance } : {}), ...(c.etapes ? { etapes: c.etapes } : {}), ...(c.etat ? { etat: c.etat } : {}), modifie: new Date().toISOString() }).eq("id", id).eq("user_id", user).select("id")) as unknown[];
    if (!l.length) throw new Error("objectif introuvable");
  }
  push: MagasinPush = {
    cle: async (c?: ClePush) => must(await this.db.rpc("aura_push_cle", c ? { p_cle: c } : {})) as ClePush | null,
    appareils: async (user: string) => (must(await this.db.from("appareils").select("adresse").eq("user_id", user).limit(5)) as { adresse: string }[]).map((x) => x.adresse),
    oublier: async (adresse: string) => { must(await this.db.from("appareils").delete().eq("adresse", adresse).select("id")); },
  };
  async proposerAction(user: string, conversation: string, genre: Action["genre"], contenu: Record<string, unknown>) { return (must(await this.db.from("actions_admin").insert({ user_id: user, conversation_id: conversation, genre, contenu }).select("id").single()) as { id: string }).id; }
  async actionEnAttente(user: string, conversation: string) { return must(await this.db.from("actions_admin").select("*").eq("user_id", user).eq("conversation_id", conversation).eq("etat", "proposee").gte("created_at", new Date(Date.now() - 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle()) as Action | null; }
  async prendreAction(id: string, user: string) { return (must(await this.db.rpc("aura_action_prendre", { p_id: id, p_user: user })) as Action[] | null)?.[0] ?? null; }
  async finirAction(id: string, etat: "faite" | "echec" | "annulee", preuve: string | null) { must(await this.db.from("actions_admin").update({ etat, preuve: preuve?.slice(0, 300) ?? null, traitee: new Date().toISOString() }).eq("id", id).in("etat", etat === "annulee" ? ["proposee"] : ["en_cours"]).select("id")); }
  async adresse(user: string) { return (await this.db.auth.admin.getUserById(user)).data.user?.email ?? null; }
  /** Envois tentés compris : un envoi au résultat incertain compte aussi. */
  async courrielsDuJour(user: string) { const r = await this.db.from("actions_admin").select("id", { count: "exact", head: true }).eq("user_id", user).eq("genre", "courriel").in("etat", ["faite", "echec", "en_cours"]).gte("traitee", new Date(Date.now() - 86_400_000).toISOString()); if (r.error) throw new Error(r.error.message); return r.count ?? 0; }
  async webQuota(userId?: string) { return userId && (await this.regles().catch(() => SupabaseStore.regles)).web ? this.dailyLimit("web", userId) : false; }
  private ligne: { at: number; liste: ModeleLigne[] } | null = null;
  async modelesLigne() {
    if (this.ligne && Date.now() - this.ligne.at < 60_000) return this.ligne.liste;
    const r = must(await this.db.from("app_settings").select("value").eq("key", CLE_MODELES).maybeSingle()) as { value?: unknown } | null;
    this.ligne = { at: Date.now(), liste: lireModeles(r?.value) };
    return this.ligne.liste;
  }
  async versionsAura() {
    const r = must(await this.db.from("app_settings").select("key,value").in("key", ["modele_aura", "modele_aura_essai"])) as { key: string; value: { nom?: string } | null }[];
    const nom = (k: string) => r.find((x) => x.key === k)?.value?.nom || null;
    return { service: nom("modele_aura"), essai: nom("modele_aura_essai") };
  }
  async modeleSecours(essai = false) {
    const r = must(await this.db.from("app_settings").select("value").eq("key", essai ? "modele_aura_essai" : "modele_aura").maybeSingle()) as { value?: { id?: string } } | null;
    return r?.value?.id || null;
  }
  async hostedQuota(userId: string, oral = false): Promise<boolean | "eco"> {
    if (await this.isAdmin(userId)) return this.dailyLimit("conversation", userId);
    const premium = Boolean(await this.premiumUntil(userId).catch(() => null));
    const regles = await this.regles().catch(() => SupabaseStore.regles);
    // Une discussion à voix haute enchaîne vite les phrases : 8 par minute la coupait.
    const [minute, jour] = await Promise.all([
      this.db.rpc("hit_rate", { p_key: `heberge:user:${userId}`, p_limit: Number(Deno.env.get("AURA_HOSTED_PER_USER_MIN") ?? Math.max(premium ? 25 : 0, regles.v.minute ?? 15)), p_window_seconds: 60 }).then((r) => r.data === true),
      // La voix a son propre compteur : parler avec Aura ne prend plus rien sur les questions écrites.
      oral ? this.compteur("voix", userId, limiteEnVigueur("oral", regles.v), premium) : this.dailyLimit("conversation", userId),
    ]);
    if (!minute) return false;
    // Limite du jour atteinte : Aura continue de raisonner avec un modèle plus léger, dans une réserve à part.
    const libre = jour && await this.moisLibre(userId, premium, regles.v);
    return libre || (await this.compteur("eco", userId, RESERVE_ECO, premium) && "eco");
  }
  /** Plafond du mois, s'il est réglé dans la console. Une panne de ce compteur ne prive personne de réponse : la limite du jour et le budget restent. */
  private async moisLibre(userId: string, premium: boolean, regles: Regles): Promise<boolean> {
    const p = plafondMois(regles); if (!p) return true;
    const { data, error } = await this.db.rpc("aura_compter_mois", { p_user: userId, p_max: premium ? p.premium : p.free, p_site: p.site });
    if (error) { console.error("aura-plafond-mois", String(error.message).slice(0, 120)); return true; }
    const r = data as { ok: boolean; raison?: string; site?: number }, total = r.ok ? r.site ?? 0 : r.raison === "site" ? p.site : 0;
    if (total >= p.site * SEUIL) this.alerter(`mois:${new Date().toISOString().slice(0, 7)}`, "Questions", total, p.site, "mois").catch(() => {});
    return r.ok === true;
  }
  private async compteur(nom: string, userId: string, lim: Limit, premium: boolean) {
    const jour = new Date().toISOString().slice(0, 10);
    const hit = async (key: string, max: number) => (await this.db.rpc("hit_rate", { p_key: key, p_limit: max, p_window_seconds: 86400 })).data === true;
    return await hit(`${nom}:user:${userId}:${jour}`, premium ? lim.premium : lim.free) && await hit(`${nom}:jour:${jour}`, premium ? lim.sitePremium : lim.site);
  }
  async modelQuota(userId: string) {
    const hit = async (key: string, max: number) => (await this.db.rpc("hit_rate", { p_key: key, p_limit: max, p_window_seconds: 60 })).data === true;
    return (await hit(`modele:user:${userId}`, Number(Deno.env.get("AURA_MODEL_PER_USER_MIN") ?? 6))) &&
      (await hit("modele:global", Number(Deno.env.get("AURA_MODEL_GLOBAL_MIN") ?? 60)));
  }
  async guard(req: Request, isAnonymous: boolean) {
    const { guardAsk } = await import("./guard.ts");
    return guardAsk((fn, args) => this.db.rpc(fn, args), req, isAnonymous);
  }
  async settings() {
    const rows = must(await this.db.from("app_settings").select("key,value")) as { key: string; value: unknown }[] | null;
    return Object.fromEntries((rows ?? []).map((r) => [r.key, r.value]));
  }
  async matchNews(query: string, days: number, count: number) {
    return (must(await this.db.rpc("aura_match_news", { query_text: query, p_days: days, match_count: count })) ?? []) as import("./savoir.ts").NewsHit[];
  }
  async nouvelles(heures: number) {
    const depuis = new Date(Date.now() - heures * 3_600_000).toISOString();
    const page = async (de: number) => must(await this.db.from("news_items").select("id,title,summary,url,published_at,corroboration,news_feeds!inner(publisher,trust,official,url,enabled,theme)").eq("news_feeds.enabled", true).gte("published_at", depuis).lte("published_at", new Date(Date.now() + 3_600_000).toISOString())
      .order("corroboration", { ascending: false }).order("published_at", { ascending: false }).range(de, de + 999)) as unknown as (Record<string, unknown> & { news_feeds: { publisher: string; trust: number; official: boolean; url: string; theme: string | null } })[];
    const l = await page(0); for (let de = 1000; l.length === de && de < 5000; de += 1000) l.push(...await page(de));
    return l.map(({ news_feeds: f, ...n }) => ({ ...n, publisher: f.publisher, trust: f.trust, official: f.official, feed: f.url, theme: f.theme })) as unknown as import("./revue.ts").Nouvelle[];
  }
  async spentToday() { return Number(must(await this.db.rpc("aura_spent_today")) ?? 0); }
  async document(user: string, id: string) {
    const d = must(await this.db.from("documents").select("title,kind,language,current_version").eq("id", id).eq("user_id", user).maybeSingle()) as { title: string; kind: string; language: string | null; current_version: number } | null;
    if (!d) return null;
    const v = d.current_version ? must(await this.db.from("document_versions").select("content").eq("document_id", id).eq("version", d.current_version).maybeSingle()) as { content: string } | null : null;
    return { title: d.title, kind: d.kind, language: d.language, version: d.current_version, content: v?.content ?? "" };
  }
  async safety(kind: string, user: string | null, messageId: string | null, detail: string) {
    await this.db.from("safety_events").insert({ kind, user_id: user, message_id: messageId, detail: detail.slice(0, 1000) });
  }
}
