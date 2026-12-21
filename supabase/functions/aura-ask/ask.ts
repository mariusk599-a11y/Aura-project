// AURA — traitement d'une question, de la requête à la réponse sourcée diffusée en direct.
// Requête → authentification → limites → routage → recherche (web + base locale + fichiers) → synthèse citée → facturation.
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";
import { z } from "npm:zod@4.6.7";
import { applySettings, type AuraConfig, costUsd, EMBED_PRICE_PER_MTOK, SEARCH_PRICE_USD } from "../_shared/config.ts";
import { corsHeaders, json, type PublicSource, sseStream } from "../_shared/sse.ts";
import { heuristicRoute, type Route, routeWithModel } from "../_shared/router.ts";
import { embed, looksLikeInjection, neutralize, sha256, toPgVector, webSearch, type WebResult } from "../_shared/search.ts";
import { dynamicSystem, EFFORT, MODE_GUIDES, type PromptSource, SYSTEM_STABLE, userTurn } from "../_shared/prompt.ts";
import { cleanCitations, creditsFor } from "../_shared/citations.ts";
import type { Store } from "../_shared/store.ts";

export interface Deps { store: Store; anthropic: Anthropic; config: AuraConfig; fetchImpl?: typeof fetch; now?: () => Date }

const MODES = Object.keys(MODE_GUIDES) as [string, ...string[]];
const Body = z.object({
  message: z.string().trim().min(1, "Message vide.").max(8000, "Message trop long (8 000 caractères maximum)."),
  conversation_id: z.string().uuid().nullish(),
  project_id: z.string().uuid().nullish(),
  mode: z.enum(MODES).nullish(),
  use_web: z.boolean().optional(),
  use_files: z.boolean().optional(),
  document_id: z.string().uuid().nullish(),   // document ou code de l'atelier à modifier
});

// Dépense du jour mise en cache une minute (évite une requête par question).
let spentCache = { at: 0, value: 0 };
async function spentTodayCached(store: Store) {
  if (Date.now() - spentCache.at > 60_000) spentCache = { at: Date.now(), value: await store.spentToday().catch(() => 0) };
  return spentCache.value;
}
export function resetSpentCache() { spentCache = { at: 0, value: 0 }; }

const abidjan = (d: Date) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Abidjan" }).format(d);

// Réglages de la console d'administration, relus au plus une fois par minute.
let settingsCache = { at: 0, value: {} as Record<string, unknown> };
async function settingsCached(store: Store) {
  if (Date.now() - settingsCache.at > 60_000) settingsCache = { at: Date.now(), value: await store.settings().catch(() => settingsCache.value) };
  return settingsCache.value;
}
export function resetSettingsCache() { settingsCache = { at: 0, value: {} }; }

export async function handleAsk(req: Request, deps: Deps & { aiReady?: boolean }): Promise<Response> {
  const { store } = deps;
  const cors = corsHeaders(deps.config.allowedOrigin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  if (deps.aiReady === false) return json({ code: "config", error: "Aura est installée mais pas encore activée : l'administrateur doit ajouter la clé de l'IA (ANTHROPIC_API_KEY) dans les secrets du serveur." }, 503, cors);
  const config = applySettings(deps.config, await settingsCached(store));
  if (config.maintenance.active) return json({ code: "maintenance", error: config.maintenance.message || "Aura est en maintenance. Revenez dans quelques minutes." }, 503, cors);
  deps = { ...deps, config };

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ code: "auth", error: "Session expirée. Rechargez la page." }, 401, cors);

  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues[0]?.message : "Requête invalide.";
    return json({ code: "invalide", error: msg }, 400, cors);
  }

  if (!(await store.rateOk(user.id, config.maxPerMinute))) {
    await store.safety("limite_debit", user.id, null, "plus de requêtes par minute que permis").catch(() => {});
    return json({ code: "debit", error: "Trop de questions en une minute. Patientez quelques secondes." }, 429, cors);
  }
  const balance = await store.balance(user.id, config.freePerDay);
  const freeOnly = balance.paid < 1 && !balance.pro_until;
  if (freeOnly && config.dailyFreeBudgetUsd > 0 && (await spentTodayCached(store)) >= config.dailyFreeBudgetUsd) {
    return json({ code: "budget", error: "Les questions gratuites sont très demandées aujourd'hui et sont suspendues jusqu'à demain. Les outils hors ligne restent disponibles, et les crédits payants fonctionnent normalement.", balance }, 503, cors);
  }
  const available = balance.free_left + balance.paid;
  if (available < 1) return json({ code: "credits", error: "Vos questions gratuites du jour sont épuisées.", balance }, 402, cors);

  // Conversation et projet : vérification de propriété systématique.
  let conversationId = body.conversation_id ?? null, projectId = body.project_id ?? null;
  if (conversationId) {
    const c = await store.conversation(user.id, conversationId);
    if (!c) return json({ code: "introuvable", error: "Conversation introuvable." }, 404, cors);
    projectId = c.project_id ?? projectId;
  }
  const project = projectId ? await store.project(user.id, projectId) : null;
  if (projectId && !project) return json({ code: "introuvable", error: "Projet introuvable." }, 404, cors);
  if (!conversationId) conversationId = await store.createConversation(user.id, body.message.replace(/\s+/g, " ").slice(0, 80), projectId, body.mode ?? null);

  const doc = body.document_id ? await store.document(user.id, body.document_id) : null;
  if (body.document_id && !doc) return json({ code: "introuvable", error: "Document introuvable." }, 404, cors);
  if (doc && doc.content.length > 60_000) return json({ code: "trop_long", error: "Document trop long pour être modifié en une fois (60 000 caractères maximum) : découpez-le en plusieurs fichiers." }, 413, cors);
  const [profile, history] = await Promise.all([store.profile(user.id), store.history(conversationId, 8)]);
  const memories = profile.memory_enabled ? await store.memories(user.id) : [];
  await store.insertMessage({ conversation_id: conversationId, user_id: user.id, role: "user", content: body.message, mode: body.mode ?? null });
  const messageId = await store.insertMessage({ conversation_id: conversationId, user_id: user.id, role: "assistant", content: "", status: "streaming", mode: body.mode ?? null });

  const sse = sseStream();
  const abort = new AbortController();
  req.signal?.addEventListener("abort", () => abort.abort());
  run({ deps, user, body, conversationId, project, profile, memories, history, messageId, available, sse, abort, doc, freeOnly }).catch(() => {});
  return new Response(sse.stream, { headers: { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}

interface RunCtx {
  deps: Deps; user: { id: string }; body: z.infer<typeof Body>; conversationId: string;
  project: { id: string; name: string; instructions: string | null } | null;
  profile: Awaited<ReturnType<Store["profile"]>>; memories: string[];
  history: { role: "user" | "assistant"; content: string }[]; messageId: string; available: number;
  sse: ReturnType<typeof sseStream>; abort: AbortController;
  doc: Awaited<ReturnType<Store["document"]>>;
  freeOnly: boolean;
}

async function run(ctx: RunCtx) {
  const { deps, user, body, sse, messageId, abort } = ctx;
  const { store, anthropic, config } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const t0 = Date.now();
  let extraCost = 0, searchCalls = 0;
  const notices: string[] = [];

  try {
    // 1. Routage (IA rapide, avec repli heuristique si indisponible).
    sse.send({ event: "state", data: { state: "routing" } });
    let route: Route;
    try {
      const r = await routeWithModel(anthropic, config.routerModel, body.message, body.mode ?? null, now.toISOString(), abort.signal);
      route = r.route;
      extraCost += costUsd(config.routerModel, r.usage);
    } catch (e) {
      if (abort.signal.aborted) throw e;
      route = heuristicRoute(body.message, body.mode ?? null);
    }
    if (body.use_web === false) route.needs_web = false;
    if (body.use_files === false || !ctx.profile.private_docs_enabled) route.needs_files = false;
    if (route.needs_web && config.search === "none") { route.needs_web = false; notices.push("Recherche web non configurée sur ce serveur : réponse sans consultation du web."); }

    // Ajustement au solde : on renonce d'abord à la recherche web, puis on plafonne la facturation au solde.
    const heavy = ["redaction", "analyse", "finance", "securite", "code"].includes(route.intent) || Boolean(ctx.doc);
    const docChars = ctx.doc?.content.length ?? 0;
    let credits = creditsFor({ searched: route.needs_web || route.needs_local || route.needs_files, long: route.long_output, heavy, docChars });
    if (credits > ctx.available && route.needs_web) {
      route.needs_web = false;
      notices.push("Crédits limités : réponse préparée sans recherche web.");
      credits = creditsFor({ searched: route.needs_local || route.needs_files, long: route.long_output, heavy, docChars });
    }
    if (credits > ctx.available) {
      sse.send({ event: "error", data: { code: "credits", message: `Cette demande nécessite ${credits} crédits ; il vous en reste ${ctx.available}. Rechargez ou posez une question plus courte.` } });
      await store.updateMessage(messageId, { status: "failed", content: "(crédits insuffisants)" });
      return;
    }
    sse.send({ event: "route", data: { intent: route.intent, web: route.needs_web, local: route.needs_local, files: route.needs_files, long: route.long_output, credits } });

    // 2. Recherche en parallèle : web, base locale vérifiée, fichiers privés.
    const sources: PromptSource[] = [];
    if (route.needs_web || route.needs_local || route.needs_files) {
      sse.send({ event: "state", data: { state: "searching" } });
      const q = route.search_query;
      const fresh = route.intent === "actualite";
      const needVector = (route.needs_local || route.needs_files) && Boolean(config.voyageKey);
      const vecP = needVector ? embed(config.voyageKey, [q], "query", { fetchImpl: deps.fetchImpl, signal: abort.signal }).then((v) => { extraCost += (q.length / 4) * EMBED_PRICE_PER_MTOK / 1e6; return toPgVector(v?.[0]); }).catch(() => null) : Promise.resolve(null);
      const webP = route.needs_web ? (async (): Promise<WebResult[]> => {
        const key = await sha256(`${config.search}|${fresh ? "frais" : "std"}|${q.toLowerCase()}`);
        const cached = await store.cacheGet(key, fresh ? 6 * 3600 : 7 * 86400).catch(() => null);
        if (cached) return cached;
        const res = await webSearch(config.search, { brave: config.braveKey, tavily: config.tavilyKey }, q, { fresh, fetchImpl: deps.fetchImpl, signal: abort.signal });
        searchCalls++; extraCost += SEARCH_PRICE_USD[config.search];
        if (res.length) await store.cachePut(key, config.search, res).catch(() => {});
        return res;
      })().catch(() => { notices.push("La recherche web n'a pas répondu : réponse sans le web."); return []; }) : Promise.resolve([]);
      const localP = route.needs_local ? vecP.then((v) => store.matchLocal(q, v, 4, route.category)).catch(() => []) : Promise.resolve([]);
      const filesP = route.needs_files ? vecP.then((v) => store.matchFiles(user.id, q, v, 4, ctx.project?.id ?? null)).catch(() => []) : Promise.resolve([]);
      const [web, local, files] = await Promise.all([webP, localP, filesP]);

      const seen = new Set<string>();
      const add = (s: Omit<PromptSource, "n" | "suspicious">) => {
        const k = s.url ?? `${s.type}:${s.title}:${s.body.slice(0, 40)}`;
        if (seen.has(k) || sources.length >= 10) return;
        seen.add(k);
        const suspicious = looksLikeInjection(s.body) || looksLikeInjection(s.title);
        sources.push({ ...s, n: sources.length + 1, body: neutralize(s.body), title: neutralize(s.title), suspicious });
      };
      for (const c of local) add({ type: "local", title: c.heading ? `${c.title} — ${c.heading}` : c.title, url: c.url, publisher: c.publisher, snippet: c.content.slice(0, 240), body: c.content.slice(0, 1400), date: c.reviewed_at ? `vérifié le ${c.reviewed_at.slice(0, 10)}` : null, trust: c.trust_level });
      for (const c of files) add({ type: "file", title: c.file_name, url: null, publisher: "Vos fichiers", snippet: c.content.slice(0, 240), body: c.content.slice(0, 1600), date: null, trust: null });
      for (const w of web.slice(0, 5)) add({ type: "web", title: w.title, url: w.url, publisher: w.publisher, snippet: w.snippet.slice(0, 240), body: w.snippet, date: w.date, trust: null });
      const flagged = sources.filter((s) => s.suspicious);
      if (flagged.length) await store.safety("injection_suspectee", user.id, messageId, flagged.map((s) => s.url ?? s.title).join(" | ")).catch(() => {});
      if (!sources.length && (route.needs_local || route.needs_files)) notices.push("Aucune source pertinente trouvée : réponse à vérifier.");
    }
    const publicSources: PublicSource[] = sources.map(({ body: _b, ...s }) => s);
    sse.send({ event: "sources", data: publicSources });
    for (const n of notices) sse.send({ event: "notice", data: { text: n } });

    // 3. Synthèse en flux continu par le modèle principal (repli automatique côté serveur en cas de refus).
    sse.send({ event: "state", data: { state: "thinking" } });
    const messages: Anthropic.Beta.BetaMessageParam[] = [];
    for (const h of ctx.history) {
      if (!h.content.trim()) continue;
      const content = h.content.slice(0, 6000);
      const last = messages[messages.length - 1];
      if (last && last.role === h.role) last.content = `${last.content as string}\n\n${content}`;
      else messages.push({ role: h.role, content });
    }
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (messages.length && messages[messages.length - 1].role === "user") messages.pop(); // tour précédent resté sans réponse
    const docNote = ctx.doc ? `<document_actuel titre="${ctx.doc.title.replace(/"/g, "'")}" type="${ctx.doc.kind}"${ctx.doc.language ? ` langage="${ctx.doc.language}"` : ""} version="${ctx.doc.version}">\n${neutralize(ctx.doc.content)}\n</document_actuel>\nL'utilisateur demande une modification de ce ${ctx.doc.kind === "code" ? "code" : "document"} : renvoie la NOUVELLE VERSION COMPLÈTE dans un seul bloc \`\`\`${ctx.doc.language ?? (ctx.doc.kind === "code" ? "" : "markdown")}, précédée d'une phrase résumant les changements. Il pourra comparer et valider avant enregistrement.` : null;
    if (ctx.doc && ctx.doc.content.length > 20000) route.long_output = true;
    messages.push({ role: "user", content: userTurn(body.message, sources, docNote) });

    // Modèle : celui configuré (Opus 5.5 par défaut) ; AURA_FREE_MODEL permet, si l'exploitant le décide, un modèle moins coûteux pour les comptes sans crédit payé.
    const model = ctx.freeOnly && config.freeModel ? config.freeModel : config.model;
    const stream = anthropic.beta.messages.stream({
      model,
      max_tokens: route.long_output ? 16000 : 4000,
      system: [
        { type: "text", text: SYSTEM_STABLE, cache_control: { type: "ephemeral" } },
        { type: "text", text: dynamicSystem({ nowLabel: abidjan(now), memories: ctx.memories, projectName: ctx.project?.name, projectInstructions: ctx.project?.instructions, mode: body.mode ?? null, displayName: ctx.profile.display_name }) },
      ],
      messages,
      output_config: { effort: EFFORT[route.intent] },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    }, { signal: abort.signal });

    let text = "", started = false, lastFlush = 0;
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
        if (!started) { started = true; sse.send({ event: "state", data: { state: "writing" } }); }
        text += ev.delta.text;
        sse.send({ event: "delta", data: { text: ev.delta.text } });
        if (Date.now() - lastFlush > 4000) { lastFlush = Date.now(); store.updateMessage(messageId, { content: text.slice(0, 60000) }).catch(() => {}); }
      }
    }
    const final = await stream.finalMessage();

    if (final.stop_reason === "refusal") {
      await store.updateMessage(messageId, { status: "failed", content: text.slice(0, 60000) || "(refus)", model: final.model, latency_ms: Date.now() - t0 });
      await store.safety("refus_modele", user.id, messageId, String((final as { stop_details?: { category?: string } }).stop_details?.category ?? "")).catch(() => {});
      sse.send({ event: "error", data: { code: "refus", message: "Aura ne peut pas répondre à cette demande. Reformulez-la si vous pensez qu'il s'agit d'une erreur. Aucun crédit n'a été décompté." } });
      return;
    }
    if (final.stop_reason === "max_tokens") sse.send({ event: "notice", data: { text: "Réponse coupée car trop longue : demandez « continue » pour la suite." } });

    // 4. Contrôle des citations, enregistrement, facturation.
    const clean = cleanCitations(text, sources.length);
    const u = final.usage;
    const cost = costUsd(final.model, u) + extraCost;
    await store.updateMessage(messageId, {
      content: clean.text.slice(0, 60000), status: "complete", intent: route.intent,
      used_web: sources.some((s) => s.type === "web"), used_local: sources.some((s) => s.type !== "web"),
      model: final.model, input_tokens: u.input_tokens, output_tokens: u.output_tokens,
      cache_read_tokens: u.cache_read_input_tokens ?? 0, cache_write_tokens: u.cache_creation_input_tokens ?? 0,
      search_calls: searchCalls, cost_usd: Number(cost.toFixed(6)), latency_ms: Date.now() - t0,
    });
    await store.insertSources(messageId, sources.map((s) => ({
      position: s.n, source_type: s.type, url: s.url, title: s.title.slice(0, 300), publisher: s.publisher, snippet: s.snippet,
      cited: clean.cited.includes(s.n), file_id: null, knowledge_source_id: null,
    }))).catch(() => {});
    await store.touchConversation(ctx.conversationId).catch(() => {});

    let balance;
    try { balance = await store.charge(user.id, credits, messageId, config.freePerDay); } catch {
      balance = await store.balance(user.id, config.freePerDay);
    }

    const suggestions: Record<string, unknown> = {};
    if (ctx.profile.proactive_enabled && route.reminder) suggestions.reminder = route.reminder;
    if (ctx.profile.memory_enabled && route.memory && !ctx.memories.includes(route.memory)) suggestions.memory = route.memory;

    sse.send({ event: "done", data: {
      message_id: messageId, conversation_id: ctx.conversationId, text: clean.removed ? clean.text : undefined,
      cited: clean.cited, charged: credits, balance, model: final.model, fallback: final.model !== model,
      intent: route.intent, suggestions,
    } });
  } catch (e) {
    const aborted = abort.signal.aborted || e instanceof Anthropic.APIUserAbortError;
    await store.updateMessage(messageId, { status: "failed", latency_ms: Date.now() - t0 }).catch(() => {});
    if (!aborted) {
      const code = e instanceof Anthropic.RateLimitError ? "surcharge" : e instanceof Anthropic.APIError ? "fournisseur" : "interne";
      await store.safety("erreur_fournisseur", user.id, messageId, `${code}: ${e instanceof Error ? e.message : String(e)}`).catch(() => {});
      sse.send({ event: "error", data: { code, message: code === "surcharge" ? "Aura est très sollicitée. Réessayez dans un instant. Aucun crédit n'a été décompté." : "Un incident a interrompu la réponse. Réessayez. Aucun crédit n'a été décompté." } });
    }
  } finally {
    sse.close();
  }
}
