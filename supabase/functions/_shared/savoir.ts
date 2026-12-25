// AURA — sources de savoir ouvertes : Wikipédia (encyclopédie libre, 300+ langues) et actualités recoupées.
// Wikipédia est sous licence CC BY-SA : chaque extrait est cité avec son lien.
import { ecart, motConnu } from "./comprendre.ts";
import { sujetNomme } from "./recherche.ts";
type Fetch = typeof fetch;
const UA = "AuraAssistant/1.0 (assistant francophone ; contact via le site Aura)";

export interface WikiResult { title: string; extract: string; url: string; lang: string }

const EN = /\b(the|what|who|how|when|where|why|is|are|does|which|please|hello|hi)\b/gi;
/** Langue de la question (français par défaut, anglais si la question est manifestement en anglais). */
export function guessLang(text: string): "fr" | "en" {
  const en = (text.match(EN) ?? []).length;
  const fr = (text.match(/\b(le|la|les|des|est|quel|quelle|qui|comment|pourquoi|bonjour|merci|une|du)\b/gi) ?? []).length;
  return en >= 2 && en > fr ? "en" : "fr";
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Question générale (« Pourquoi la mer est salée ? ») et article sur un cas particulier (« Mer Morte », « Mer Noire ») : hors sujet.
 * Ne s'applique que si la question ne contient elle-même aucun nom propre.
 */
export function casParticulier(titre: string, question: string): boolean {
  const q = question.trim();
  if (!/^(et |mais |alors )?(pourquoi|comment|c['’]est quoi|qu['’]est[- ]ce|explique|why|how|what is)/i.test(q) || /[^\s.?!:«"(]\s+[«"(]?(?:[dlDL]['’])?\p{Lu}/u.test(q)) return false;
  const dit = norm(q);
  return titre.trim().split(/[\s'’-]+/).slice(1).some((m) => /^\p{Lu}\p{Ll}{2,}/u.test(m) && !dit.includes(norm(m).slice(0, 6)));
}

/** Cherche l'article Wikipédia le plus pertinent et renvoie son résumé officiel (premiers paragraphes). */
const GENERIC_WIKI = /^(empire|royaum|roi|reine|premie|dernie|presid|ville|pays|capita|histoi|guerre|peuple|langue|region|etat|nation|dynast|fondat|fonde|celebr|grand|ancien|etait)/;

export async function wikipediaLookup(question: string, keywords: string[], opts: { lang?: "fr" | "en"; fetchImpl?: Fetch } = {}): Promise<WikiResult | null> {
  const f = opts.fetchImpl ?? fetch;
  const lang = opts.lang ?? guessLang(question);
  // On cherche le sujet, sans la formule de question (« Qui est… », « Qu'est-ce que… ») qui fausse le classement.
  const nomme = sujetNomme(question);
  const q = (nomme ?? question).replace(/[?!.;:«»"]/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(qui (est|était|etait|sont|fut)|qu['’]est[- ]ce qu['’e]?|c['’]est quoi|que (signifie|veut dire)|d[ée]finition( de| du| des)?|parle[- ]moi (de|du|des|d['’])|comment (fonctionne|marche|se forme|se fait|agit)( le| la| les| l['’]| un| une)?|explique[- ]moi( le| la| les| l['’])?)\s*/i, "").slice(0, 200);
  if (q.length < 3) return null;
  const sp = new URLSearchParams({ action: "query", list: "search", srsearch: q, srlimit: "5", format: "json", utf8: "1", origin: "*" });
  const r = await f(`https://${lang}.wikipedia.org/w/api.php?${sp}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  let hits = ((await r.json())?.query?.search ?? []) as { title: string; snippet: string }[];
  // Nom mal tapé (« eranov » pour Eranove) : on demande le titre le plus proche, et on ne le garde que s'il l'est vraiment.
  if (nomme && nomme.length >= 5 && !hits.some((h) => norm(h.title).includes(norm(q)))) {
    const p = new URLSearchParams({ action: "opensearch", search: q, limit: "3", profile: "fuzzy", format: "json", origin: "*" });
    const o = await f(`https://${lang}.wikipedia.org/w/api.php?${p}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(3000) }).then((x) => x.ok ? x.json() : null).catch(() => null);
    const titre = (Array.isArray(o?.[1]) ? o[1] as string[] : []).find((t) => { const max = q.length >= 8 ? 2 : 1; return ecart(norm(t), norm(q), max) <= max; });
    if (titre) { hits = [{ title: titre, snippet: "" }]; question = titre; keywords = [titre]; }
  }
  const stems = keywords.map((k) => norm(k).slice(0, 6)).filter((k) => k.length >= 3);
  // Pertinence : le titre ou l'extrait doit contenir au moins un mot important de la question.
  // Priorité à l'article dont le titre figure tel quel dans la question (« Qui est Félix Houphouët-Boigny ? » → l'article sur la personne, pas le stade).
  const exact = hits.find((h) => norm(question).includes(norm(h.title)));
  // Sans titre exact, un article doit partager au moins deux mots de la question (un seul si la question n'en a qu'un) :
  // un mot isolé dans un extrait ne suffit pas (ex. « pêche » → Annecy).
  const need = Math.min(2, stems.length);
  const acronyms = (question.match(/\b[A-ZÉÈ]{2,8}\b/g) ?? []).map((a) => norm(a));
  const textOf = (h: { title: string; snippet: string }) => `${norm(h.title)} ${norm(h.snippet.replace(/<[^>]+>/g, ""))}`;
  // Un mot rare parmi les résultats (« sosso ») compte plus qu'un mot présent partout (« empire ») :
  // l'article retenu est celui qui partage le plus de mots *distinctifs* avec la question, pas le premier venu.
  const df = new Map(stems.map((st) => [st, hits.filter((h) => textOf(h).includes(st)).length]));
  const score = (h: { title: string; snippet: string }) => {
    const title = norm(h.title), text = textOf(h);
    // Les mots génériques d'encyclopédie (empire, roi, ville…) comptent peu : le nom propre fait le sujet.
    const w = (st: string) => (GENERIC_WIKI.test(st) ? 0.25 : 1) / Math.max(1, df.get(st)!);
    return stems.reduce((n, st) => n + (text.includes(st) ? w(st) : 0) + (title.includes(st) ? w(st) : 0), 0);
  };
  const eligible = hits.filter((h) => {
    if (casParticulier(h.title, question)) return false;
    if (!stems.length) return true;
    const title = norm(h.title), text = textOf(h);
    // …et l'un de ces mots doit figurer dans le titre : sinon l'article parle d'autre chose
    // (« casier judiciaire » → Laurent Gbagbo, « déclarer à la CNPS » → La Poste).
    // Exception : un sigle de la question (CEDEAO, CNPS, ONU) présent dans l'extrait suffit, le titre étant souvent développé.
    const acronymHit = acronyms.some((a) => text.includes(a));
    return stems.filter((st) => text.includes(st)).length >= need && (stems.some((st) => title.includes(st)) || acronymHit);
  });
  const hit = exact ?? [...eligible].sort((a, b) => score(b) - score(a))[0];
  if (!hit) return null;
  const s = await f(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });
  if (!s.ok) return null;
  const j = await s.json();
  if (j?.type === "disambiguation" || !j?.extract) return null;
  const extract = String(j.extract).replace(/\s+/g, " ").trim();
  return { title: String(j.title ?? hit.title), extract: extract.length > 900 ? extract.slice(0, 900).replace(/\s+\S*$/, "") + "…" : extract, url: j.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(hit.title)}`, lang };
}

export interface NewsHit { id: string; title: string; summary: string | null; url: string; published_at: string; publisher: string; trust: number; official: boolean; corroboration: number; score: number }

export const NEWS_QUESTION = /\b(actualit|aujourd'hui|hier|cette semaine|ce mois|derni[eè]re?s? (nouvelles?|infos?|informations?)|nouvelles?|infos?\b|news|r[ée]cent|en ce moment|se passe|quoi de neuf|annonc|monde actuel|actualit[ée] (du|dans le) monde|situation (actuelle )?(du|dans le) monde)/i;
export const GREETING = /^\s*(bonjour|bonsoir|salut|coucou|hello|hi|hey|bjr|slt|bonne (journ[ée]e|soir[ée]e))\b[\s!.,]*(aura)?[\s!.,]*$/i;
// Formules de politesse : si le message n'est fait que de cela, aucune recherche (« Bonjour Aura, comment ça va ? » ouvrait une fiche d'actrice).
const POLITESSE = new RegExp("(?<![\\p{L}\\p{N}])(?:" + [
  "bonjour", "bonsoir", "salut", "bsr", "coucou", "hello", "hi", "hey", "bjr", "slt", "hola", "aura", "bonne (?:journ[ée]e|soir[ée]e|nuit)", "[àa] (?:bient[ôo]t|demain|plus(?: tard)?)", "au revoir", "good (?:morning|evening|night)", "bye",
  "(?:et )?(?:comment )?(?:est-ce que )?(?:tu vas|vous allez|vas[- ]tu|allez[- ]vous|[çc]a va|[çc]a roule|tu te portes|te portes[- ]tu)(?: bien)?(?: aujourd['’]hui)?", "quoi de neuf", "(?:tu es|t['’]es|vous [êe]tes) l[àa]",
  "(?:et )?(?:toi|vous)(?: aussi)?", "(?:moi (?:aussi )?)?(?:je vais|[çc]a va) (?:tr[èe]s |plut[ôo]t )?bien", "tr[èe]s bien", "bien", "merci(?: beaucoup| bien)?", "d['’]accord", "ok", "super", "parfait", "enchant[ée]e?",
  "how are you(?: doing)?(?: today)?", "i['’]?m fine", "thank(?:s| you)(?: very much)?", "what['’]s up", "c[óo]mo est[áa]s", "gracias", "mon ami[e]?", "cher|ch[èe]re",
].join("|") + ")(?![\\p{L}\\p{N}])", "giu");
const politesseExacte = (m: string) => m.length <= 120 && /\p{L}/u.test(m) && !/\p{L}|\p{N}/u.test(m.replace(POLITESSE, " "));
const SALUTS = ["bonjour", "bonsoir", "salut", "coucou", "hello", "merci"], SUITES = [...SALUTS, "beaucoup", "bien", "comment", "tout", "monde"];
const proche = (mot: string, liste: string[]) => liste.find((c) => c === mot) ?? [1, 2].map((n) => liste.find((c) => mot.length >= 4 && (n === 1 || c.length >= 6) && ecart(mot, c, n) <= n)).find(Boolean);
const NOM_AURA = /^(?:h?[ao]u?r+a+h?|oura|auro|aira)$/;
/** « Sqlut ora », « bonjoir aura », « slaut » : une salutation tapée trop vite, remise en ordre ; `null` si ce n'en est pas une. */
export function salutRedresse(m: string): string | null {
  const mots = m.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(.)\1{2,}/g, "$1").replace(/[^a-z]+/g, " ").trim().split(" ");
  if (!mots[0] || mots.length > 4 || m.length > 40 || /\d|\?/.test(m)) return null;
  const premier = proche(mots[0], SALUTS) ?? (["slt", "bjr", "bsr", "cc"].includes(mots[0]) ? mots[0].replace("cc", "coucou") : null);
  if (!premier || (premier !== mots[0] && !SALUTS.includes(mots[0]) && motConnu(mots[0]))) return null;
  const suite = mots.slice(1).map((w) => NOM_AURA.test(w) ? "aura" : proche(w, SUITES) ?? w);
  const t = [premier, ...suite].join(" ");
  if (t === mots.join(" ") || !politesseExacte(t)) return null;
  return t[0].toUpperCase() + t.slice(1).replace(/\baura\b/g, "Aura");
}
export const politesse = (m: string) => politesseExacte(m) || salutRedresse(m) !== null;
/** Demande de traduction d'un texte donné : le modèle suffit, une recherche ne ferait que retarder et brouiller la réponse. */
export const TRADUCTION = /^\s*(?:aura[\s,]+)?(?:s['’]il (?:te|vous) pla[îi]t[\s,]+)?(?:(?:peux[- ]tu|tu peux|pouvez[- ]vous|vous pouvez|can you|could you|please)\s+)*(?:(?:me|nous)\s+)?(?:tradui\p{L}*|translate|traduce|traducir)(?![\p{L}])|^\s*(?:comment (?:dit[- ]on|on dit|dire|tu dis)|how do you say)(?![\p{L}])/iu;

const dateFr = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(iso));

/** Libellé de vérification d'une actualité, compréhensible par tous. */
export function verificationLabel(n: NewsHit): string {
  if (n.corroboration >= 2) return `✅ recoupée par ${n.corroboration} médias`;
  if (n.official) return "🏛️ source officielle";
  return "⚠️ source unique, à confirmer";
}

export function newsLine(n: NewsHit, ref: number): string {
  return `- **${n.title}** — ${n.publisher}, ${dateFr(n.published_at)} · ${verificationLabel(n)} [${ref}]`;
}
