// Lecture d'une page web dont la personne donne le lien dans la conversation.
// Sécurité : HTTPS seulement, adresses internes refusées (assertPublicHttpsUrl, à chaque redirection),
// 3 redirections au plus, 2 Mo lus au plus, HTML ou texte seulement. Le texte obtenu est une DONNÉE non fiable.
import { assertPublicHttpsUrl, type Resolver } from "./ssrf.ts";

export type LinkPage = { url: string; title: string; text: string };

/** Liens https présents dans un message (au plus 2), sans la ponctuation finale. */
export function findLinks(message: string): string[] {
  const out: string[] = [];
  for (const m of message.matchAll(/https:\/\/[^\s<>"'`]+/gi)) {
    const u = m[0].replace(/[).,;:!?»\]]+$/, "");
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

/** Télécharge et lit une page ; null si elle est inaccessible, trop lourde ou sans texte. */
export async function readLink(raw: string, opts: { fetchImpl?: typeof fetch; resolve?: Resolver; maxChars?: number } = {}): Promise<LinkPage | null> {
  const doFetch = opts.fetchImpl ?? fetch;
  let current = raw;
  for (let hop = 0; hop < 4; hop++) {
    const url = await assertPublicHttpsUrl(current, [new URL(current).hostname.toLowerCase()], opts.resolve);
    // En-tête sans accent : certains serveurs (celui du CEPICI) répondent « erreur 500 » à un caractère non ASCII.
    const res = await doFetch(url, { redirect: "manual", headers: { "User-Agent": "AuraAssistant/1.0 (lecture d'un lien partage)", Accept: "text/html,text/plain;q=0.9" }, signal: AbortSignal.timeout(10_000) });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location"); await res.body?.cancel().catch(() => {});
      if (!loc) return null;
      current = new URL(loc, url).toString();
      continue;
    }
    if (!res.ok) { await res.body?.cancel().catch(() => {}); return null; }
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) { await res.body?.cancel().catch(() => {}); return null; }
    const reader = res.body!.getReader(); const parts: Uint8Array[] = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; parts.push(value); if (size > 2_000_000) { await reader.cancel().catch(() => {}); break; } }
    const raw2 = new TextDecoder().decode(parts.reduce((a, b) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; }, new Uint8Array()));
    const page = /text\/plain/i.test(type) ? { title: url.hostname, text: raw2.trim() } : htmlToText(raw2);
    if (page.text.length < 80) return null;
    return { url: url.toString(), title: page.title || url.hostname, text: page.text.slice(0, opts.maxChars ?? 8000) };
  }
  return null;
}
