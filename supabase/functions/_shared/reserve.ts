// Réserve d'apprentissage : relevé quotidien de textes officiels librement réutilisables, pour entraîner le modèle Aura.
// Liste fermée : une source n'entre ici qu'après vérification de sa licence (voir docs/RESERVE.md). Aucune clé, aucune IA.
import { safeFetch } from "./ssrf.ts";

export interface Texte { url: string; titre: string; contenu: string; publie_le: string }
export interface Source { id: string; nom: string; langue: string; licence: string; actif: boolean }
type Lire = (url: string, hote: string) => Promise<string>;

const HOTES: Record<string, string> = { "commission-ue": "ec.europa.eu", nasa: "www.nasa.gov", "gov-uk": "www.gov.uk", elife: "elifesciences.org" };
const PAR_RELEVE = 12, GARDES = 3000;

const lireWeb: Lire = async (url, hote) => {
  const r = await safeFetch(url, { headers: { "User-Agent": "AuraReserve/1.0", Accept: "application/json, application/xml, text/xml, */*" } }, [hote]);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const t = await r.text();
  if (t.length > 3_000_000) throw new Error("réponse trop lourde");
  return t;
};

const ENTITES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", eacute: "é", egrave: "è", agrave: "à", laquo: "«", raquo: "»", euro: "€", pound: "£" };
const point = (n: number) => { try { return String.fromCodePoint(n); } catch { return " "; } };
export const decoder = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_m, n) => point(parseInt(n, 16))).replace(/&#(\d+);/g, (_m, n) => point(Number(n))).replace(/&([a-z]+);/gi, (m, n) => ENTITES[n.toLowerCase()] ?? m);
const balise = (b: string, nom: string) => (new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`, "i").exec(b)?.[1] ?? "").replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1");
const ligne = (h: string) => decoder(h.replace(/<[^>]+>/g, " ")).replace(/[\s\u00a0]+/g, " ").replace(/ ([.,)])/g, "$1").trim();

/** Garde les vrais paragraphes ; retire menus, légendes, coordonnées de contact et tout ce qui les suit. */
export function paragraphes(html: string): string {
  const net = html.replace(/<(script|style|nav|figure|figcaption|table|form|button)\b[\s\S]*?<\/\1>/gi, " ");
  const out: string[] = [];
  let taille = 0;
  for (const m of net.matchAll(/<(p|li)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const t = ligne(m[2]);
    if (/^-?\s*(end|fin|-\s*30\s*-)\s*-?$/i.test(t)) break;
    if (t.length < 60 || !/[.!?…:»”"]$/.test(t)) continue;                                        // titres, liens, légendes
    if (/[\w.+-]+@[\w-]+\.\w|(?:\+|\b0)\d(?:[\s().-]*\d){7,}|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(t)) continue;   // e-mail, téléphone
    if (out.includes(t)) continue;
    if (taille + t.length > 7500) break;
    out.push(t); taille += t.length + 2;
  }
  return out.join("\n\n");
}

const date = (s: string, now = Date.now()) => { const t = Date.parse(s); return new Date(Number.isFinite(t) && t <= now ? t : now).toISOString(); };
const blocs = (xml: string) => xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
const surHote = (u: string, hote: string) => { try { const x = new URL(u); return x.protocol === "https:" && x.hostname === hote; } catch { return false; } };

/** Messages et déclarations politiques : écartés, Aura doit rester neutre. */
const POLITIQUE = /\bPMs?\b|prime minister|secretary of state|foreign secretary|\bstatement\b|\bspeech\b|\bremarks\b|christmas message|premier ministre|déclaration (?:commune|du|de la|des)|discours|allocution/i;

/** Résumés grand public d'eLife : l'interface publique donne le texte complet. */
function resumesElife(json: string) {
  const d = JSON.parse(json) as { items?: { id?: string; title?: string; published?: string; content?: { type?: string; text?: string }[] }[] };
  return (d.items ?? []).filter((x) => /^\d+$/.test(x.id ?? "")).map((x) => ({
    url: `https://elifesciences.org/digests/${x.id}`, titre: ligne(x.title ?? "").slice(0, 300), publie_le: date(x.published ?? ""),
    html: (x.content ?? []).filter((c) => c.type === "paragraph").map((c) => `<p>${c.text ?? ""}</p>`).join(""),
  })).filter((a) => a.titre.length >= 5);
}

/** Annonces du fil d'une source : adresse, titre, date et, si le fil le donne, le texte complet. */
export function annonces(id: string, xml: string): { url: string; titre: string; publie_le: string; html: string }[] {
  if (id === "elife") return resumesElife(xml);
  const hote = HOTES[id];
  return blocs(xml).map((b) => ({
    url: (ligne(balise(b, "link")) || decoder(/<link[^>]*href="([^"]+)"/i.exec(b)?.[1] ?? "")).trim(),
    titre: ligne(decoder(balise(b, "title"))).slice(0, 300),
    publie_le: date(ligne(balise(b, "pubDate") || balise(b, "updated"))),
    html: balise(b, "content:encoded"),
  })).filter((a) => surHote(a.url, hote) && a.titre.length >= 5 && !POLITIQUE.test(a.titre));
}

/** Liste des textes d'une source, page par page : la page 1 donne les nouveautés, les suivantes les archives. */
const FILS: Record<string, (page: number) => string> = {
  "commission-ue": (p) => `https://ec.europa.eu/commission/presscorner/api/rss?language=fr&pagesize=20&pagenumber=${p}`,
  nasa: (p) => `https://www.nasa.gov/news-release/feed/${p > 1 ? `?paged=${p}` : ""}`,
  "gov-uk": (p) => `https://www.gov.uk/search/news-and-communications.atom${p > 1 ? `?page=${p}` : ""}`,
  elife: (p) => `https://api.elifesciences.org/digests?per-page=20&page=${p}`,
};
const hoteFil = (id: string) => id === "elife" ? "api.elifesciences.org" : HOTES[id];
/** Page d'archives du jour : elle avance d'une page par nuit, sans rien à mémoriser. */
export const pageArchives = (now = Date.now()) => 2 + Math.max(0, Math.floor((now - Date.UTC(2026, 11, 25)) / 86_400_000));

/** Texte complet d'une annonce, par l'interface publique de la source. */
async function corps(id: string, a: { url: string; html: string }, lire: Lire): Promise<string> {
  if (id === "nasa" || id === "elife") return a.html;
  const chemin = new URL(a.url).pathname;
  if (id === "gov-uk") {
    if (!/^\/government\/(news|publications)\/[a-z0-9-]+$/.test(chemin)) return "";
    const d = JSON.parse(await lire(`https://www.gov.uk/api/content${chemin}`, HOTES[id])) as { locale?: string; withdrawn_notice?: { explanation?: string }; details?: { body?: unknown } };
    return d.locale === "en" && !d.withdrawn_notice?.explanation && typeof d.details?.body === "string" ? d.details.body : "";
  }
  const m = /\/detail\/fr\/([a-z]+)_(\d{2})_(\d+)$/i.exec(chemin);
  if (!m) return "";
  const d = JSON.parse(await lire(`https://ec.europa.eu/commission/presscorner/api/documents?reference=${m[1].toUpperCase()}/${m[2]}/${m[3]}&language=fr`, HOTES[id])) as { docuLanguageResource?: { htmlContent?: string; language?: { code?: string } } };
  return d.docuLanguageResource?.htmlContent ?? "";
}

/** Le texte est-il bien dans la langue annoncée ? (certaines pages « fr » ne sont pas encore traduites) */
export function bonneLangue(t: string, langue: string): boolean {
  const n = (re: RegExp) => (t.match(re) ?? []).length;
  const fr = n(/\b(les|des|une|est|dans|pour|sur|aux)\b/gi), en = n(/\b(the|and|of|is|with|that|are|from)\b/gi);
  return langue === "fr" ? fr > en : en > fr;
}

// deno-lint-ignore no-explicit-any
type Base = any;
const ok = <T>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };

/** Un relevé : au plus 12 nouveautés et 12 textes d'archives par source ; une source en panne n'arrête pas les autres. */
export async function relever(db: Base, lire: Lire = lireWeb, page = pageArchives()): Promise<{ ajoutes: number; erreurs: number; sources: { id: string; ajoutes: number; erreur: string | null }[] }> {
  const sources = (ok(await db.from("reserve_sources").select("id,nom,langue,licence,actif").eq("actif", true)) ?? []) as Source[];
  const bilan = await Promise.all(sources.filter((s) => FILS[s.id]).map(async (s) => {
    let ajoutes = 0, erreur: string | null = null;
    try {
      const recents = annonces(s.id, await lire(FILS[s.id](1), hoteFil(s.id)));
      if (!recents.length) throw new Error("fil vide ou illisible");
      const vues = new Set(recents.map((a) => a.url));   // archives épuisées ou en panne : les nouveautés suffisent
      const archives = (await lire(FILS[s.id](page), hoteFil(s.id)).then((x) => annonces(s.id, x)).catch(() => [])).filter((a) => !vues.has(a.url));
      const liste = [...recents, ...archives];
      const connus = new Set(((ok(await db.from("reserve_textes").select("url").in("url", liste.map((a) => a.url))) ?? []) as { url: string }[]).map((x) => x.url));
      const textes: Texte[] = [];
      let rates = 0;
      const neufs = [recents, archives].flatMap((l) => l.filter((a) => !connus.has(a.url)).slice(0, PAR_RELEVE));
      for (const a of neufs) {
        try {
          const contenu = paragraphes(await corps(s.id, a, lire));
          if (contenu.length >= 400 && bonneLangue(contenu, s.langue)) textes.push({ url: a.url, titre: a.titre, contenu, publie_le: a.publie_le });
        } catch { rates++; }
      }
      if (neufs.length && rates === neufs.length) throw new Error("textes illisibles");
      if (textes.length) ajoutes = (ok(await db.from("reserve_textes").upsert(textes.map((t) => ({ ...t, source_id: s.id })), { onConflict: "url", ignoreDuplicates: true }).select("id")) as unknown[] ?? []).length;
    } catch (e) { erreur = (e instanceof Error ? e.message : String(e)).slice(0, 200); }
    ok(await db.from("reserve_sources").update({ releve_le: new Date().toISOString(), erreur }).eq("id", s.id));
    return { id: s.id, ajoutes, erreur };
  }));
  // La base gratuite est limitée : seuls les 3 000 textes les plus récents restent (environ 20 Mo).
  const limite = ok(await db.from("reserve_textes").select("ajoute_le").order("ajoute_le", { ascending: false }).range(GARDES, GARDES)) as { ajoute_le: string }[] | null;
  if (limite?.length) ok(await db.from("reserve_textes").delete().lte("ajoute_le", limite[0].ajoute_le));
  return { ajoutes: bilan.reduce((n, b) => n + b.ajoutes, 0), erreurs: bilan.filter((b) => b.erreur).length, sources: bilan };
}

/** Découpe un texte en passages d'environ 1 400 caractères, sans couper un paragraphe ; les deux premiers suffisent à l'entraînement. */
export function passages(contenu: string, max = 2): string[] {
  const out: string[] = [];
  for (const p of contenu.split("\n\n")) {
    if (out.length && out[out.length - 1].length + p.length < 1400) out[out.length - 1] += `\n${p}`;
    else out.push(p);
  }
  return out.filter((p) => p.length >= 200).slice(0, max);
}

/** Lignes ajoutées au fichier d'entraînement du modèle Aura. */
export async function lignesReserve(db: Base): Promise<Record<string, string>[]> {
  const out: Record<string, string>[] = [];
  for (let de = 0; de < GARDES; de += 500) {
    const lot = (ok(await db.from("reserve_textes").select("titre,contenu,url,ajoute_le,reserve_sources!inner(nom,langue,licence)").eq("ecarte", false).order("ajoute_le", { ascending: false }).order("id").range(de, de + 499)) ?? []) as { titre: string; contenu: string; url: string; ajoute_le: string; reserve_sources: { nom: string; langue: string; licence: string } }[];
    for (const t of lot) for (const p of passages(t.contenu)) out.push({ title: t.titre, heading: "", content: p, publisher: t.reserve_sources.nom, url: t.url, license: t.reserve_sources.licence, ajoute_le: t.ajoute_le, genre: "communique", langue: t.reserve_sources.langue });
    if (lot.length < 500) break;
  }
  return out;
}
