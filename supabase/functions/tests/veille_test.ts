import { assert, assertEquals } from "jsr:@std/assert@1";
import { parseFeed, runVeille, type FeedItem } from "../aura-veille/veille.ts";

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>AIP</title>
<item><title><![CDATA[Côte d&#039;Ivoire : lancement de la campagne de vaccination]]></title><link>https://www.aip.ci/article-1/</link>
<description><![CDATA[<p>Le ministère a lancé&nbsp;la campagne.</p>]]></description><pubDate>Mon, 21 Dec 2026 08:00:00 GMT</pubDate></item>
<item><title>Lien non sécurisé</title><link>http://exemple.ci/x</link></item>
<item><title>Sans date</title><link>https://www.aip.ci/article-2/</link></item>
</channel></rss>`;
const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atome</title><link href="https://ex.fr/a"/><updated>2026-12-20T10:00:00Z</updated><summary>Résumé</summary></entry></feed>`;

Deno.test("lecture RSS : texte propre, liens https seulement, dates", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  const items = parseFeed(RSS, now);
  assertEquals(items.length, 3); assert(items.every((i) => i.url.startsWith("https://")), "le lien http devient https");
  assertEquals(items[0].title, "Côte d'Ivoire : lancement de la campagne de vaccination");
  assertEquals(items[0].summary, "Le ministère a lancé la campagne.");
  assertEquals(items[0].published_at, "2026-12-21T08:00:00.000Z");
  assertEquals(items[1].published_at, now.toISOString(), "sans date : date du relevé");
  assertEquals(parseFeed(ATOM, now)[0].url, "https://ex.fr/a");
});

Deno.test("passage de veille : enregistrement, erreurs isolées, anti-répétition", async () => {
  const saved: FeedItem[] = []; const marks: [string, string | null][] = [];
  let lastFetched: string | null = null;
  const db = {
    feeds: () => Promise.resolve([{ id: "f1", url: "https://ok/rss", last_fetched_at: lastFetched }, { id: "f2", url: "https://ko/rss", last_fetched_at: lastFetched }]),
    saveItems: (_f: string, items: FeedItem[]) => { saved.push(...items); return Promise.resolve(items.length); },
    markFeed: (id: string, e: string | null) => { marks.push([id, e]); return Promise.resolve(); },
    purge: () => Promise.resolve(), recluster: () => Promise.resolve(1),
  };
  const fetchImpl = ((u: string) => Promise.resolve(u.includes("ok") ? new Response(RSS) : new Response("x", { status: 503 }))) as unknown as typeof fetch;
  const r = await runVeille(db, fetchImpl);
  assertEquals(r, { skipped: false, feeds: 2, added: 3, errors: 1, recoupes: 1 });
  assert(marks.some(([id, e]) => id === "f2" && e === "HTTP 503"));
  lastFetched = new Date().toISOString();
  assertEquals((await runVeille(db, fetchImpl)).skipped, true, "relancé moins de 10 min après : ignoré");
});
