// Lecture d'une page web dont la personne donne le lien dans la conversation.
// Sécurité : HTTPS seulement, adresses internes refusées (assertPublicHttpsUrl, à chaque redirection),
// 3 redirections au plus, 2 Mo lus au plus, HTML ou texte seulement. Le texte obtenu est une DONNÉE non fiable.
import { assertPublicHttpsUrl, type Resolver } from "./ssrf.ts";

/** `apercu` : la page se construit dans le navigateur ; seul ce que le site publie sur lui-même a été lu. */
export type LinkPage = { url: string; title: string; text: string; apercu?: boolean };

/** Liens https présents dans un message (au plus 2), sans la ponctuation finale. */
export function findLinks(message: string): string[] {
  const out: string[] = [];
  for (const m of message.matchAll(/(?:https?:\/\/|(?<![\p{L}\d@./-])www\.)[^\s<>"'`]+/giu)) {
    const u = m[0].replace(/[).,;:!?»\]]+$/, "").replace(/^(?:http:\/\/)?(?!https:)/i, "https://");   // toujours en version sûre
    if (!out.includes(u)) out.push(u);
    if (out.length >= 2) break;
  }
  return out;
}

const SIGNES: Record<string, string> = { rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", ndash: "–", mdash: "—", hellip: "…", oelig: "œ", OElig: "Œ", euro: "€", deg: "°" };
const ACCENTS: Record<string, string> = { acute: "\u0301", grave: "\u0300", circ: "\u0302", uml: "\u0308", tilde: "\u0303", cedil: "\u0327" };
const decode = (s: string) => s.replace(/&([A-Za-z])(acute|grave|circ|uml|tilde|cedil);/g, (_, l, a) => (l + ACCENTS[a]).normalize("NFC")).replace(/&([A-Za-z]{3,6});/g, (m, n) => SIGNES[n] ?? m).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => { const c = Number(n); return c > 31 && c < 0x10ffff ? String.fromCodePoint(c) : " "; });

/** Texte lisible d'une page HTML : contenu principal si possible, sans scripts, menus ni pied de page. */
export function htmlToText(html: string): { title: string; text: string } {
  const title = decode((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").replace(/\s+/g, " ").trim()).slice(0, 200);
  let h = html.replace(/<(script|style|noscript|svg|template|iframe|form)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const main = /<(main|article)[\s>][\s\S]*?<\/\1>/i.exec(h)?.[0];
  if (main && main.replace(/<[^>]+>/g, "").trim().length > 400) h = main;
  else h = h.replace(/<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi, " ");
  const text = decode(h.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section)[^>]*>/gi, "\n").replace(/<h[1-6][^>]*>/gi, "\n## ").replace(/<li[^>]*>/gi, "\n- ").replace(/<[^>]+>/g, " "))
    .replace(/[ \t\r\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/^(-|##)\n+(?=\S)/gm, (_, x) => x === "##" ? "## " : "").replace(/^(-|##)$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
  return { title, text };
}

// deno-lint-ignore no-explicit-any
type Json = any;
/** Ce qu'un site écrit dans sa page pour les moteurs de recherche : description et données structurées (produit, article, établissement). */
export function presentation(html: string): string {
  const metas = new Map<string, string>();
  for (const [m] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const nom = /(?:name|property)=["']([^"']+)["']/i.exec(m)?.[1]?.toLowerCase(), v = /content=(?:"([^"]*)"|'([^']*)')/i.exec(m);
    if (nom && v && !metas.has(nom)) metas.set(nom, decode(v[1] ?? v[2]).replace(/\s+/g, " ").trim());
  }
  const out = new Set([metas.get("description"), metas.get("og:description")].filter((x): x is string => (x?.length ?? 0) >= 20));
  const voir = (o: Json, fond = 0) => {
    if (!o || typeof o !== "object" || fond > 4 || out.size > 25) return;
    if (Array.isArray(o)) { for (const x of o.slice(0, 30)) voir(x, fond + 1); return; }
    const offre = Array.isArray(o.offers) ? o.offers[0] : o.offers, prix = offre?.price ?? offre?.lowPrice, txt = (x: unknown) => typeof x === "string" ? decode(x.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 1500) : "";
    const corps = txt(o.articleBody) || txt(o.description);
    if (txt(o.name ?? o.headline) && (corps || prix)) out.add([txt(o.name ?? o.headline), prix ? `${prix} ${offre.priceCurrency ?? ""}`.trim() : "", corps].filter(Boolean).join(" — "));
    for (const x of [o["@graph"], o.itemListElement, o.item, o.mainEntity]) voir(x, fond + 1);
  };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { voir(JSON.parse(m[1])); } catch { /* données mal écrites : ignorées */ } }
  return [...out].join("\n");
}
/** Description en texte simple que certains sites publient pour les assistants (lien « text/markdown » de la page, sinon /llms.txt), sur le même site seulement. */
async function descriptionPubliee(html: string, page: URL, opts: Options): Promise<string> {
  const lien = [...html.matchAll(/<link\s[^>]*>/gi)].map((m) => m[0]).find((l) => /rel=["']alternate["']/i.test(l) && /type=["']text\/markdown["']/i.test(l));
  try {
    const u = new URL(decode(/href=["']([^"']+)["']/i.exec(lien ?? "")?.[1] ?? "/llms.txt"), page);
    if (u.hostname !== page.hostname) return "";
    const url = await assertPublicHttpsUrl(u.toString(), [page.hostname], opts.resolve);
    const res = await (opts.fetchImpl ?? fetch)(url, { redirect: "manual", headers: { "User-Agent": "AuraAssistant/1.0 (lecture d'un lien partage)", Accept: "text/markdown,text/plain" }, signal: AbortSignal.timeout(5_000) });
    if (!res.ok || !/text\/(?:plain|markdown)/i.test(res.headers.get("content-type") ?? "") || Number(res.headers.get("content-length") ?? 0) > 200_000) { await res.body?.cancel().catch(() => {}); return ""; }
    const t = (await res.text()).trim();
    return /^\s*<(?:!doctype|html)/i.test(t) ? "" : t;
  } catch { return ""; }
}

const DU_LIEN = /(?<!\p{L})(ce lien|le lien|cette page|la page|ce site|le site|cet article|l['’]article|dedans|dessus|(?:ce )?qui s['’]y (?:trouve|passe)|ce qu['’]il y a|ce qu['’]elle (?:dit|contient)|ce qu['’]il (?:dit|contient)|this (?:link|page|site)|the (?:link|page|site)|what['’]s (?:in|on) it)(?!\p{L})/iu;
/** « Vérifie ce qui s'y trouve » après un lien : le lien vient des trois derniers messages de la personne. */
export function liensUtiles(message: string, avant: { role: string; content: string }[]): string[] {
  const ici = findLinks(message);
  if (ici.length || message.trim().split(/\s+/).length > 25 || !DU_LIEN.test(message)) return ici;
  for (const m of avant.filter((x) => x.role === "user").slice(-3).reverse()) { const l = findLinks(m.content); if (l.length) return l; }
  return [];
}

export type Motif = "connexion" | "introuvable" | "format" | "vide" | "panne";
const RAISONS: Record<Motif, string> = {
  connexion: "la page demande une connexion. Tu n'as pas le mot de passe de la personne et tu ne dois jamais le demander. Dis-le, puis propose qu'elle copie le texte ou joigne une capture d'écran de ce qu'elle voit",
  introuvable: "l'adresse n'existe pas ou plus. Dis-le et propose de vérifier l'adresse",
  format: "le lien mène à un fichier ou à une vidéo que tu ne lis pas. Dis-le et propose de joindre le fichier ou de coller le texte",
  vide: "la page s'est ouverte mais n'a pas donné de texte lisible (elle se construit dans le navigateur ou demande une connexion). Dis-le, puis propose de copier le texte ou de joindre une capture d'écran",
  panne: "le site n'a pas répondu ou refuse la lecture automatique. Dis-le, puis propose de réessayer ou de coller le texte",
};
/** Consigne jointe à un aperçu : utile et honnête, sans jargon. */
export const CONSIGNE_APERCU = "(Tu as ouvert ce site. Tu as lu sa présentation, pas les produits, prix ou images affichés à l'écran. Dis d'abord ce qu'est le site et ce qu'on y trouve, puis propose une suite utile. Ne donne aucun avis sur son apparence ni aucun prix absent du texte ; pour cela, demande à la personne de t'envoyer une capture d'écran (toi, tu ne peux pas en faire). Pas de jargon technique.)";
export const consigneLien = (lien: string, motif: Motif) => `(Tu as essayé d'ouvrir ${lien} : ${RAISONS[motif]}. Tu sais ouvrir les pages publiques : ne dis jamais que tu ne peux pas ouvrir de lien ni aller sur le web. N'invente rien sur son contenu.)`;
const CONNEXION = /\/(?:admin|login|signin|sign-in|connexion|auth|dashboard|wp-admin)(?:[/?#]|$)/i;

/** Télécharge et lit une page ; null si elle est inaccessible, trop lourde ou sans texte. */
export async function readLink(raw: string, opts: Options = {}): Promise<LinkPage | null> { return (await lireLien(raw, opts)).page; }

type Options = { fetchImpl?: typeof fetch; resolve?: Resolver; maxChars?: number };
/** Même lecture, avec la raison exacte quand elle échoue, pour que la réponse soit juste et utile. */
export async function lireLien(raw: string, opts: Options = {}): Promise<{ page: LinkPage; motif: null } | { page: null; motif: Motif }> {
  const non = (motif: Motif) => ({ page: null, motif });
  const doFetch = opts.fetchImpl ?? fetch;
  let current = raw;
  for (let hop = 0; hop < 4; hop++) {
    const url = await assertPublicHttpsUrl(current, [new URL(current).hostname.toLowerCase()], opts.resolve);
    // En-tête sans accent : certains serveurs (celui du CEPICI) répondent « erreur 500 » à un caractère non ASCII.
    const res = await doFetch(url, { redirect: "manual", headers: { "User-Agent": "AuraAssistant/1.0 (lecture d'un lien partage)", Accept: "text/html,text/plain;q=0.9" }, signal: AbortSignal.timeout(10_000) });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location"); await res.body?.cancel().catch(() => {});
      if (!loc) return non("panne");
      current = new URL(loc, url).toString();
      continue;
    }
    if (!res.ok) { await res.body?.cancel().catch(() => {}); return non(res.status === 401 ? "connexion" : res.status === 404 || res.status === 410 ? "introuvable" : "panne"); }
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) { await res.body?.cancel().catch(() => {}); return non("format"); }
    const reader = res.body!.getReader(); const parts: Uint8Array[] = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; parts.push(value); if (size > 2_000_000) { await reader.cancel().catch(() => {}); break; } }
    const raw2 = new TextDecoder().decode(parts.reduce((a, b) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; }, new Uint8Array()));
    const page = /text\/plain/i.test(type) ? { title: url.hostname, text: raw2.trim() } : htmlToText(raw2);
    const protegee = CONNEXION.test(url.pathname + "/") || /type=["']?password/i.test(raw2);
    // Page presque vide, remplie ensuite par le navigateur (boutiques, applications) : on lit ce que le site publie sur lui-même.
    if (page.text.length < 400 && !protegee && !/text\/plain/i.test(type)) {
      const texte = [presentation(raw2), await descriptionPubliee(raw2, url, opts), page.text].filter(Boolean).join("\n\n");
      if (texte.length > page.text.length + 40 && texte.length >= 80) return { motif: null, page: { url: url.toString(), title: page.title || url.hostname, text: texte.slice(0, opts.maxChars ?? 8000), apercu: true } };
    }
    if (page.text.length < 80 || page.text.length < 1200 && protegee) return non(protegee ? "connexion" : "vide");
    return { motif: null, page: { url: url.toString(), title: page.title || url.hostname, text: page.text.slice(0, opts.maxChars ?? 8000) } };
  }
  return non("panne");
}
