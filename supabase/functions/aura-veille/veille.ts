// AURA — veille d'actualités : lecture des fils RSS des médias reconnus, nettoyage, enregistrement, recoupement.
// Aucune clé requise. Déclenchée toutes les 10 minutes par pg_cron, par groupes (et à la demande depuis la console).
export interface FeedItem { url: string; title: string; summary: string | null; published_at: string }

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const clean = (s: string) => decode(decode(s)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const tag = (block: string, name: string) => new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(block)?.[1] ?? "";

/** Lit un flux RSS 2.0 ou Atom et renvoie des articles propres (titre, lien https, résumé court, date). */
export function parseFeed(xml: string, now = new Date()): FeedItem[] {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  const out: FeedItem[] = [];
  for (const b of blocks.slice(0, 60)) {
    const title = clean(tag(b, "title")).slice(0, 400);
    let link = clean(tag(b, "link"));
    if (!link) link = /<link[^>]*href="([^"]+)"/i.exec(b)?.[1] ?? "";
    let url: URL;
    try { url = new URL(decode(link).trim()); } catch { continue; }
    // Certains médias écrivent encore « http » alors que leur site est en https.
    if (url.protocol === "http:" && !url.port) url.protocol = "https:";
    if (url.protocol !== "https:" || title.length < 3) continue;
    const rawDate = clean(tag(b, "pubDate") || tag(b, "dc:date") || tag(b, "published") || tag(b, "updated"));
    const t = Date.parse(rawDate);
    const published = Number.isFinite(t) && t <= now.getTime() + 3600e3 ? new Date(t) : now;
    const summary = clean(tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded")).slice(0, 600) || null;
    out.push({ url: url.toString(), title, summary, published_at: published.toISOString() });
  }
  return out;
}

export interface VeilleDb {
  feeds(): Promise<{ id: string; url: string; last_fetched_at: string | null }[]>;
  saveItems(feedId: string, items: FeedItem[]): Promise<number>;
  markFeed(feedId: string, error: string | null): Promise<void>;
  purge(days: number): Promise<void>;
  recluster(): Promise<number>;
}

export const PAR_PASSAGE = 55;
/** Un passage de veille. Ignoré si le dernier relevé date de moins de 5 minutes (protection contre les appels répétés). */
export async function runVeille(db: VeilleDb, fetchImpl: typeof fetch = fetch, force = false) {
  const tous = await db.feeds(), age = (f: { last_fetched_at: string | null }) => f.last_fetched_at ? Date.parse(f.last_fetched_at) : 0;
  // Un groupe à la fois, les plus anciens d'abord : le serveur n'est jamais surchargé.
  const feeds = [...tous].sort((a, b) => age(a) - age(b)).slice(0, PAR_PASSAGE);
  const last = Math.max(0, ...tous.map(age));
  if (!force && Date.now() - last < 5 * 60e3) return { skipped: true, feeds: feeds.length, added: 0, errors: 0, recoupes: 0 };
  let added = 0, errors = 0;
  await Promise.all(feeds.map(async (f) => {
    try {
      const r = await fetchImpl(f.url, { headers: { "User-Agent": "AuraVeille/1.0 (assistant ivoirien ; veille d'actualites)", Accept: "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const items = parseFeed(await r.text());
      if (!items.length) throw new Error("flux vide ou illisible");
      added += await db.saveItems(f.id, items);
      await db.markFeed(f.id, null);
    } catch (e) {
      errors++;
      await db.markFeed(f.id, (e instanceof Error ? e.message : String(e)).slice(0, 200));
    }
  }));
  await db.purge(30);
  const recoupes = await db.recluster();
  return { skipped: false, feeds: feeds.length, added, errors, recoupes };
}
