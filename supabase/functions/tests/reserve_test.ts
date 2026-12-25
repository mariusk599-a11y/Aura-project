import { assert, assertEquals } from "jsr:@std/assert@1";
import { annonces, bonneLangue, pageArchives, paragraphes, passages, relever } from "../_shared/reserve.ts";

const P = "The agency will launch a new telescope next year, and scientists say that the mission is on schedule with all of its partners.";
const F = "La Commission présente aujourd'hui les règles pour les entreprises, dans une démarche qui est ouverte aux citoyens et sur des bases claires.";

Deno.test("réserve : seuls les vrais paragraphes restent, sans menu ni coordonnées", () => {
  const t = paragraphes(`<nav><p>${P} Menu.</p></nav><p>News</p><p>${P}</p><p>${P}</p><p>For questions please write to press.office@example.org or read the website of the agency today.</p><p>Call the newsroom of the agency at 202-555-0123 for more information about the mission.</p><p>-end-</p><p>${P} Suite.</p>`);
  assertEquals(t, P);
});
Deno.test("réserve : une adresse d'un autre site ou non sûre est refusée", () => {
  const item = (u: string) => `<item><title><![CDATA[Un titre &amp; suite]]></title><link>${u}</link><pubDate>Fri, 25 Dec 2026 05:05:00 +0000</pubDate></item>`;
  const r = annonces("nasa", item("https://www.nasa.gov/a/") + item("https://www.nasa.gov.pirate.test/a") + item("http://www.nasa.gov/b") + item("javascript:alert(1)"));
  assertEquals(r.map((x) => x.url), ["https://www.nasa.gov/a/"]);
  assertEquals(r[0].titre, "Un titre & suite");
  assertEquals(annonces("gov-uk", `<entry><title>PM call with a leader</title><link rel="alternate" href="https://www.gov.uk/government/news/x"/></entry><entry><title>Flood advice</title><link rel="alternate" href="https://www.gov.uk/government/news/y"/></entry>`).map((x) => x.titre), ["Flood advice"]);
});
Deno.test("réserve : langue vérifiée et passages sans coupure", () => {
  assert(bonneLangue(F, "fr") && !bonneLangue(P, "fr") && bonneLangue(P, "en") && !bonneLangue(F, "en"));
  const c = Array.from({ length: 30 }, () => P).join("\n\n"), p = passages(c);
  assert(p.length === 2 && p.every((x) => x.length <= 1500 && x.endsWith("partners.")));
});

function fausseBase(connus: string[] = []) {
  const journal: { ajouts: Record<string, unknown>[]; etats: Record<string, unknown>[] } = { ajouts: [], etats: [] };
  const table = (nom: string) => {
    let res: unknown = [];
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "range", "lte", "delete"]) q[m] = (..._a: unknown[]) => { if (m === "select" && nom === "reserve_sources") res = ["nasa", "gov-uk", "commission-ue"].map((id) => ({ id, nom: id, langue: id === "commission-ue" ? "fr" : "en", licence: "x", actif: true })); if (m === "in") res = connus.map((url) => ({ url })); return q; };
    q.upsert = (l: Record<string, unknown>[]) => { journal.ajouts.push(...l); const s = { select: () => Promise.resolve({ data: l.map(() => ({ id: 1 })), error: null }) }; return s; };
    q.update = (v: Record<string, unknown>) => ({ eq: (_c: string, id: string) => { journal.etats.push({ id, ...v }); return Promise.resolve({ data: null, error: null }); } });
    q.then = (f: (v: unknown) => unknown) => Promise.resolve({ data: res, error: null }).then(f);
    return q;
  };
  return { db: { from: table }, journal };
}
const long = (p: string) => Array.from({ length: 5 }, (_, i) => `<p>${p.slice(0, -1)} (${i}).</p>`).join("");
const lire = (url: string) => {
  if (url.includes("nasa")) return Promise.resolve(["a", "b"].map((x) => `<item><title>Mission ${x}</title><link>https://www.nasa.gov/${x}/</link><content:encoded><![CDATA[${long(P)}]]></content:encoded></item>`).join(""));
  if (url.includes("www.gov.uk")) return Promise.reject(new Error("HTTP 503"));
  if (url.includes("api/rss")) return Promise.resolve(`<item><title>Règles</title><link>https://ec.europa.eu/commission/presscorner/detail/fr/ip_26_1</link></item><item><title>Pas traduit</title><link>https://ec.europa.eu/commission/presscorner/detail/fr/ip_26_2</link></item>`);
  assert(/reference=IP\/26\/[12]&language=fr$/.test(url), url);
  return Promise.resolve(JSON.stringify({ docuLanguageResource: { htmlContent: long(url.includes("/1&") ? F : P) } }));
};
Deno.test("réserve : relevé — nouveautés seulement, page non traduite écartée, une panne n'arrête pas le reste", async () => {
  const { db, journal } = fausseBase(["https://www.nasa.gov/a/"]);
  const r = await relever(db, lire);
  assertEquals(journal.ajouts.map((x) => x.url).sort(), ["https://ec.europa.eu/commission/presscorner/detail/fr/ip_26_1", "https://www.nasa.gov/b/"]);
  assertEquals([r.ajoutes, r.erreurs], [2, 1]);
  assertEquals(journal.etats.find((x) => x.id === "gov-uk")?.erreur, "HTTP 503");
  assertEquals(journal.etats.find((x) => x.id === "nasa")?.erreur, null);
});
Deno.test("réserve : eLife lu par son interface, et les archives avancent d'une page par nuit", async () => {
  const texte = [{ type: "image", text: "légende" }, { type: "paragraph", text: `${P} <i>Mus</i> is a mouse.` }];
  assertEquals(annonces("elife", JSON.stringify({ items: [{ id: "12", title: "How <i>mice</i> see", published: "2026-12-15T00:00:00Z", content: texte }, { id: "../x", title: "Piège", content: texte }] })).map((x) => [x.url, x.titre]), [["https://elifesciences.org/digests/12", "How mice see"]]);
  assertEquals([Date.UTC(2026, 11, 25, 9), Date.UTC(2026, 11, 28, 4)].map(pageArchives), [2, 5]);
  const vus: string[] = [], { db, journal } = fausseBase();
  await relever(db, (u) => { vus.push(u); return u.includes("paged=7") ? Promise.resolve(`<item><title>Ancienne mission</title><link>https://www.nasa.gov/z/</link><content:encoded><![CDATA[${long(P)}]]></content:encoded></item>`) : lire(u); }, 7);
  assert(vus.some((u) => u.endsWith("?paged=7")) && journal.ajouts.some((x) => x.url === "https://www.nasa.gov/z/") && journal.ajouts.length === 4);
});
