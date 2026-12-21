// AURA SANS IA — répond uniquement à partir des fiches vérifiées (base locale publiée) et des outils intégrés.
// Aucune intelligence artificielle, aucun service payant : seulement Supabase (Postgres + recherche plein texte).
// Utilisé automatiquement par l'application tant que la clé de l'IA n'est pas configurée.
import { z } from "npm:zod@4.6.7";
import { corsHeaders, json, type PublicSource, sseStream } from "../_shared/sse.ts";
import type { LocalChunk, Store } from "../_shared/store.ts";
import { GREETING, NEWS_QUESTION, type NewsHit, newsLine, type WikiResult, wikipediaLookup } from "../_shared/savoir.ts";
// @ts-ignore module JavaScript partagé avec l'application (outils locaux)
import { demoAnswer, demoModeOf, OFFICIAL } from "../../../web/src/demo.js";

export const HEADER = "> **Aura sans IA** — réponse composée uniquement à partir des fiches vérifiées et des outils intégrés. Vérifiez toujours auprès du service officiel.\n\n";
const TOOL_KINDS = new Set(["budget", "courrier", "cours", "panne", "reecriture", "resume", "code"]);

const Body = z.object({
  message: z.string().trim().min(1, "Message vide.").max(8000, "Message trop long (8 000 caractères maximum)."),
  conversation_id: z.string().uuid().nullish(),
  project_id: z.string().uuid().nullish(),
  mode: z.string().max(30).nullish(),
  use_files: z.boolean().optional(),
}).passthrough();

const STOP = new Set(("le la les l un une des du de d et ou en au aux a à pour par sur dans avec sans que qui quoi quel quelle quels quelles est sont être avoir ai as avez ont " +
  "ce cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs je tu il elle nous vous ils elles on me te se y ne pas plus moins " +
  "comment combien pourquoi quand où faut faire fait peut peux veux voudrais dois doit svp stp merci bonjour bonsoir aura côte ivoire ivoirien ivoirienne cote").split(" "));
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Mots significatifs de la question, pour une recherche plein texte en « OU ». */
export function keywords(message: string): string[] {
  const seen = new Set<string>();
  for (const w of message.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (w.length < 3 || STOP.has(w) || STOP.has(norm(w))) continue;
    seen.add(w);
  }
  return [...seen].slice(0, 12);
}

/** Les phrases du passage qui répondent le mieux à la question (dans l'ordre du texte). */
export function bestSentences(passage: string, words: string[], max = 3): string {
  // Fin de phrase = « . ! ? » suivi d'un espace puis d'une majuscule (les adresses comme servicepublic.gouv.ci ne coupent pas).
  const sentences = passage.replace(/\s+/g, " ").split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Ý«"(0-9])/u).map((s) => s.trim()).filter((s) => s.length > 15);
  if (!sentences.length) sentences.push(passage.trim());
  const stems = words.map((w) => norm(w).slice(0, 6));
  const scored = sentences.map((s, i) => ({ s, i, score: stems.filter((st) => norm(s).includes(st)).length }));
  const hits = scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.i - b.i);
  // La meilleure phrase, complétée par les phrases qui la suivent (une liste de pièces suit souvent l'intitulé).
  const keep = new Set<number>(hits.slice(0, max).map((x) => x.i));
  for (let i = (hits[0]?.i ?? 0); keep.size < max && i < sentences.length; i++) keep.add(i);
  const chosen = [...keep].sort((a, b) => a - b).slice(0, max).map((i) => sentences[i]).join(" ");
  return chosen.length > 700 ? chosen.slice(0, 700).replace(/\s+\S*$/, "") + "…" : chosen;
}

/** Compose la réponse à partir des passages trouvés. */
export function composeFromFiches(message: string, chunks: LocalChunk[]): { text: string; sources: PublicSource[] } {
  const words = keywords(message);
  const sources: PublicSource[] = [];
  const bySource = new Map<string, number>();
  const parts: string[] = [];
  for (const c of chunks) {
    let n = bySource.get(c.source_id);
    if (!n) {
      n = sources.length + 1;
      bySource.set(c.source_id, n);
      sources.push({ n, type: "local", title: c.title, url: c.url, publisher: c.publisher, snippet: c.content.slice(0, 240), date: c.reviewed_at ? `vérifié le ${c.reviewed_at.slice(0, 10)}` : null, trust: c.trust_level });
    }
    const title = c.heading ? `**${c.heading}**` : `**${c.title}**`;
    parts.push(`${title}\n${bestSentences(c.content, words)} [${n}]`);
  }
  const text = `${HEADER}D'après les fiches vérifiées :\n\n${parts.join("\n\n")}\n\nCes informations peuvent changer : confirmez auprès du service concerné avant de vous déplacer. Pour une réponse rédigée et adaptée à votre situation, Aura aura besoin de son intelligence artificielle.`;
  return { text, sources };
}

/** Réponse complète : fiches vérifiées, encyclopédie, actualités recoupées — chaque élément avec sa source. */
export function composeKnowledge(message: string, k: { chunks: LocalChunk[]; wiki: WikiResult | null; news: NewsHit[]; newsFirst: boolean }): { text: string; sources: PublicSource[] } | null {
  const words = keywords(message);
  const sources: PublicSource[] = [];
  const add = (s: Omit<PublicSource, "n">) => { sources.push({ ...s, n: sources.length + 1 }); return sources.length; };
  const sections: string[] = [];
  if (k.chunks.length) {
    const bySource = new Map<string, number>();
    const parts = k.chunks.map((c) => {
      let n = bySource.get(c.source_id);
      if (!n) { n = add({ type: "local", title: c.title, url: c.url, publisher: c.publisher, snippet: c.content.slice(0, 240), date: c.reviewed_at ? `vérifié le ${c.reviewed_at.slice(0, 10)}` : null, trust: c.trust_level }); bySource.set(c.source_id, n); }
      return `**${c.heading ?? c.title}**\n${bestSentences(c.content, words)} [${n}]`;
    });
    sections.push(`## Fiches vérifiées\n\n${parts.join("\n\n")}`);
  }
  const newsPart = k.news.length ? `## Actualités${k.news.some((n) => n.corroboration >= 2) ? " (vérifiées par recoupement)" : ""}\n\n${k.news.map((n) => newsLine(n, add({ type: "web", title: n.title, url: n.url, publisher: n.publisher, snippet: (n.summary ?? "").slice(0, 240), date: n.published_at.slice(0, 10), trust: n.trust }))).join("\n")}\n\n*✅ recoupée = publiée par plusieurs médias indépendants · 🏛️ source officielle · ⚠️ une seule source pour l'instant.*` : "";
  const wikiPart = k.wiki ? `## Encyclopédie\n\n**${k.wiki.title}** — ${k.wiki.extract} [${add({ type: "web", title: `${k.wiki.title} — Wikipédia`, url: k.wiki.url, publisher: `Wikipédia (${k.wiki.lang}) · licence CC BY-SA`, snippet: k.wiki.extract.slice(0, 240), date: null, trust: 3 })}]` : "";
  if (k.newsFirst) { if (newsPart) sections.push(newsPart); if (wikiPart) sections.push(wikiPart); } else { if (wikiPart) sections.push(wikiPart); if (newsPart) sections.push(newsPart); }
  if (!sections.length) return null;
  return { text: `${HEADER}${sections.join("\n\n")}\n\nCes informations proviennent de sources citées : vérifiez auprès du service ou du média concerné avant toute décision. Pour une réponse rédigée, raisonnée et adaptée à votre situation, Aura aura besoin de son intelligence artificielle.`, sources };
}

/** « Bonjour » : présentation chaleureuse et complète, avec les titres du jour quand il y en a. */
export function greetingAnswer(headlines: NewsHit[]): { text: string; sources: PublicSource[] } {
  const sources: PublicSource[] = [];
  const lines = headlines.slice(0, 4).map((n) => { sources.push({ n: sources.length + 1, type: "web", title: n.title, url: n.url, publisher: n.publisher, snippet: (n.summary ?? "").slice(0, 240), date: n.published_at.slice(0, 10), trust: n.trust }); return newsLine(n, sources.length); });
  const text = `${HEADER}Bonjour et bienvenue ! Je suis **Aura**, votre assistant conçu en Côte d'Ivoire. Pour l'instant je fonctionne **sans intelligence artificielle** : je ne vous réponds qu'à partir de sources que vous pouvez vérifier.\n\n**Ce que je peux faire dès maintenant :**\n- vous orienter dans vos **démarches** grâce aux fiches vérifiées ;\n- vous donner la définition ou le résumé d'un sujet tiré de **Wikipédia**, avec le lien ;\n- vous présenter les **actualités** relevées toutes les 30 minutes, en indiquant si elles sont confirmées par plusieurs médias ;\n- calculer un **budget**, préparer une **lettre** ou une **fiche de cours**, guider un **diagnostic de panne**, **résumer** un texte, créer une **page web**.\n${lines.length ? `\n**À la une :**\n${lines.join("\n")}\n` : ""}\nPosez votre question, à l'écrit ou à la voix.`;
  return { text, sources };
}

export function noFicheAnswer(): { text: string; sources: PublicSource[] } {
  return {
    text: `${HEADER}Je n'ai pas encore de fiche vérifiée sur ce sujet, et Aura fonctionne pour l'instant sans intelligence artificielle : je préfère ne rien inventer.\n\nVous pouvez consulter les portails officiels :\n\n- **Démarches des particuliers** [1]\n- **Création d'entreprise** [2]\n- **Fonction publique** [3]\n\nJe sais aussi, dès maintenant : calculer un **budget** (une ligne « poste montant » par dépense), préparer une **lettre** ou une **fiche de cours**, guider un **diagnostic de panne**, **résumer** un long texte et créer une **page web** de départ.`,
    sources: OFFICIAL as PublicSource[],
  };
}

export async function handleFiches(req: Request, deps: { store: Store; allowedOrigin: string; maxPerMinute?: number; fetchImpl?: typeof fetch }): Promise<Response> {
  const { store } = deps;
  const cors = corsHeaders(deps.allowedOrigin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, cors);
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await store.userFromJwt(jwt).catch(() => null) : null;
  if (!user) return json({ code: "auth", error: "Session expirée. Rechargez la page." }, 401, cors);
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await req.json()); } catch (e) {
    return json({ code: "invalide", error: e instanceof z.ZodError ? e.issues[0]?.message : "Requête invalide." }, 400, cors);
  }
  if (!(await store.rateOk(user.id, deps.maxPerMinute ?? 12))) return json({ code: "debit", error: "Trop de questions en une minute. Patientez quelques secondes." }, 429, cors);

  let conversationId = body.conversation_id ?? null;
  let projectId = body.project_id ?? null;
  if (conversationId) {
    const c = await store.conversation(user.id, conversationId);
    if (!c) return json({ code: "introuvable", error: "Conversation introuvable." }, 404, cors);
    projectId = c.project_id ?? projectId;
  }
  if (projectId && !(await store.project(user.id, projectId))) projectId = null;
  if (!conversationId) conversationId = await store.createConversation(user.id, body.message.replace(/\s+/g, " ").slice(0, 80), projectId, body.mode ?? null);
  await store.insertMessage({ conversation_id: conversationId, user_id: user.id, role: "user", content: body.message, mode: body.mode ?? null });

  const t0 = Date.now();
  const kind = demoModeOf(body.message, body.mode ?? null) as string;
  let answer: { text: string; sources: PublicSource[] };
  let used = "outil";
  if (GREETING.test(body.message)) {
    const top = await store.matchNews("cote ivoire or abidjan or gouvernement or afrique", 2, 8).catch(() => []);
    answer = greetingAnswer(top.filter((n) => n.corroboration >= 2 || n.official).concat(top.filter((n) => !(n.corroboration >= 2 || n.official))));
    used = "accueil";
  } else if (TOOL_KINDS.has(kind)) {
    answer = demoAnswer(body.message, kind, HEADER) as { text: string; sources: PublicSource[] };
  } else {
    const words = keywords(body.message);
    const q = words.join(" or ");
    const newsFirst = NEWS_QUESTION.test(body.message);
    const [chunks, news, wiki] = await Promise.all([
      words.length ? store.matchLocal(q, null, 3, null).catch(() => []) : Promise.resolve([]),
      words.length ? store.matchNews(q, newsFirst ? 7 : 14, newsFirst ? 6 : 3).catch(() => []) : Promise.resolve([]),
      newsFirst && words.length < 2 ? Promise.resolve(null) : wikipediaLookup(body.message, words, { fetchImpl: deps.fetchImpl }).catch(() => null),
    ]);
    // Question d'actualité avec des articles trouvés : l'encyclopédie n'apporte rien (et risque d'être hors sujet).
    const wikiUsed = newsFirst && news.length ? null : wiki;
    const composed = composeKnowledge(body.message, { chunks, wiki: wikiUsed, news, newsFirst });
    used = composed ? [chunks.length && "fiches", wikiUsed && "encyclopedie", news.length && "actualites"].filter(Boolean).join("+") : "aucune_source";
    answer = composed ?? noFicheAnswer();
  }
  const messageId = await store.insertMessage({
    conversation_id: conversationId, user_id: user.id, role: "assistant", content: answer.text.slice(0, 60000), status: "complete",
    mode: body.mode ?? null, intent: `sans_ia:${used}`, used_local: used.includes("fiches"), used_web: used.includes("encyclopedie") || used.includes("actualites"), model: "aucun (fiches vérifiées)", cost_usd: 0, credits_charged: 0, latency_ms: Date.now() - t0,
  });
  await store.insertSources(messageId, answer.sources.map((s) => ({ position: s.n, url: s.url, title: s.title.slice(0, 300), publisher: s.publisher, snippet: s.snippet, cited: true, file_id: null, knowledge_source_id: null, source_type: s.type === "local" ? "local" : "web" }))).catch(() => {});
  await store.touchConversation(conversationId).catch(() => {});

  const sse = sseStream();
  (async () => {
    sse.send({ event: "state", data: { state: "searching" } });
    sse.send({ event: "sources", data: answer.sources });
    sse.send({ event: "state", data: { state: "writing" } });
    const pieces = answer.text.match(/[\s\S]{1,80}/g) ?? [];
    for (const p of pieces) { sse.send({ event: "delta", data: { text: p } }); await new Promise((r) => setTimeout(r, 8)); }
    sse.send({ event: "done", data: { message_id: messageId, conversation_id: conversationId, cited: answer.sources.map((s) => s.n), charged: 0, balance: null, model: "sans IA", fallback: false, intent: used, suggestions: {}, sans_ia: true } });
    sse.close();
  })();
  return new Response(sse.stream, { headers: { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" } });
}
