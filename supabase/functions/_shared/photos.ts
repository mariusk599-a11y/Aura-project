// Vrais extraits filmés (vidéos « dynamiques ») et photos existantes.
// Secours quand la réserve d'images du jour est vide : une vraie photo existante, cherchée sur Pixabay (gratuit), toujours présentée comme telle
// avec son auteur et le lien vers sa page. Règles du service : source montrée, recherches gardées 24 h, image téléchargée (jamais liée en direct),
// et pas de redistribution de la photo seule : d'où l'absence de bouton « Télécharger » dans l'application.
// Clé : secret PIXABAY_API_KEY, jamais dans le code, dans un journal ni renvoyée au navigateur.
import { safeFetch } from "./ssrf.ts";
import type { WebHit } from "./web.ts";

const cle = () => (Deno.env.get("PIXABAY_API_KEY") ?? "").trim();
export const photosDisponibles = () => /^\d{3,12}-[a-f0-9]{16,40}$/i.test(cle());
const HOTES = ["pixabay.com", "cdn.pixabay.com"], JOUR = 23 * 3_600_000;

export type Photo = { id: string; auteur: string; page: string; octets: Uint8Array };
type Trouvee = { id: string; auteur: string; page: string; image: string };
export type Memoire = { webMemoire?(cle: string, dureeMs: number): Promise<WebHit[] | null>; retenirWeb?(cle: string, hits: WebHit[]): Promise<void> };

const mots = (t: string) => t.normalize("NFKC").toLowerCase().match(/\p{L}{2,}/gu) ?? [];
const VIDES = new Set("a an the of in on at with and or to for by from is are was as into over under near next while his her their its who that this very ultra realistic photorealistic photo photograph photography photographic picture image shot portrait closeup close up wide angle cinematic film still scene highly detailed detail details sharp focus full frame camera lens natural light lighting soft warm golden hour professional high quality depth field bokeh background foreground looks like always imaginary fictional year years old young wearing clearly visible eyes plain solid color clothing without any print number logo".split(" "));
/** Les recherches à essayer, de la plus précise à la plus large. */
export function recherches(recherche: string | undefined, prompt: string): string[] {
  const m = (recherche ? mots(recherche) : mots(prompt).filter((x) => !VIDES.has(x))).slice(0, 4);
  return [...new Set([m.join(" "), m.slice(0, 2).join(" "), m[0] ?? ""])].filter((q) => q.length > 1).map((q) => q.slice(0, 100));
}

async function demander(q: string, vertical: boolean | null, memoire: Memoire, doFetch: typeof fetch): Promise<Trouvee[]> {
  const nom = `photo:${vertical === null ? "" : vertical ? "v" : "h"}:${q}`;
  const garde = await memoire.webMemoire?.(nom, JOUR).catch(() => null);
  if (garde) return garde.map((h) => ({ auteur: h.title, page: h.url, ...JSON.parse(h.content) }));
  const p = new URLSearchParams({ key: cle(), q, lang: "en", image_type: "photo", safesearch: "true", per_page: "20", ...(vertical === null ? {} : { orientation: vertical ? "vertical" : "horizontal" }) });
  let j: { hits?: Record<string, unknown>[] };
  // L'adresse contient la clé : l'erreur d'origine, qui peut la citer, n'est jamais transmise.
  try { const r = await doFetch(`https://pixabay.com/api/?${p}`); if (!r.ok) throw 0; j = await r.json(); } catch { throw new Error("photos : recherche impossible"); }
  const liste = (Array.isArray(j.hits) ? j.hits : []).map((h) => ({ id: String(h.id ?? ""), auteur: String(h.user ?? "").replace(/[\[\]()*`<>\n]/g, " ").trim().slice(0, 60) || "auteur Pixabay", page: String(h.pageURL ?? ""), image: String(h.largeImageURL ?? h.webformatURL ?? "") }))
    .filter((h) => /^\d+$/.test(h.id) && /^https:\/\/pixabay\.com\/[^\s()<>"]+$/.test(h.page) && h.image.startsWith("https://"));
  if (liste.length) await memoire.retenirWeb?.(nom, liste.map((h) => ({ title: h.auteur, url: h.page, content: JSON.stringify({ id: h.id, image: h.image }), date: null }))).catch(() => {});
  return liste;
}

/** Une photo existante proche de la demande, ou null si rien ne convient. */
export async function chercherPhoto(o: { /** Jamais élargi à un seul mot : « graphics card » ne devient pas « graphics ». */ strict?: boolean; recherche?: string; prompt: string; vertical?: boolean | null; exclure?: string[]; memoire?: Memoire; fetchImpl?: typeof fetch }): Promise<Photo | null> {
  if (!photosDisponibles()) return null;
  const doFetch = o.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, HOTES, undefined, 12_000)) as typeof fetch;
  let essais = 0;
  const essaisDits = recherches(o.recherche, o.prompt);
  for (const q of o.strict && essaisDits.length > 1 ? essaisDits.filter((x) => x.includes(" ")) : essaisDits) {
    for (const h of await demander(q, o.vertical ?? null, o.memoire ?? {}, doFetch)) {
      if (o.exclure?.includes(h.id)) continue;
      if (++essais > 4) return null;
      const octets = await doFetch(h.image).then(async (r) => r.ok ? new Uint8Array(await r.arrayBuffer()) : null).catch(() => null);
      if (octets && octets.length > 1000 && octets.length < 4_000_000 && octets[0] === 0xff && octets[1] === 0xd8) return { id: h.id, auteur: h.auteur, page: h.page, octets };
    }
  }
  return null;
}

// ─── « Trouve-moi des images de cartes graphiques » : de vraies photos, montrées dans la conversation ───
// Constaté le 27/12/2026 : la recherche existait, mais seulement en secours ; Aura répondait « je ne peux pas afficher d'images ».
const PHOTOS_VOULUES = new RegExp("(?<!\\p{L})(?:(?:trouve[rz]?|cherche[rz]?|recherche[rz]?|montre[rz]?|affiche[rz]?|envoie|envoye[rz]|pr[ée]sente[rz]?|find|show|search)(?:[- ](?:moi|nous|me|us|for))*|(?:tu|vous) (?:n['’]?)?(?:as|avez|aurais|auriez)(?: pas)?|as[- ]tu|avez[- ]vous)\\s+(?:(?:quelques|plusieurs|deux|trois|des|de|d['’]|une?|some|a|vraies?|real)\\s*)+(?:belles? |vraies? |autres? |real )?(?:images?|photos?|photographies?|pictures?)(?!\\p{L})", "iu");
export const demandePhotos = (m: string) => m.length < 600 && PHOTOS_VOULUES.test(m) && !/(?<!\p{L})(?:mes|ma|mon|cette|ces|ce|my) (?:images?|photos?|dossiers?|galerie|fichiers?)(?!\p{L})/iu.test(m);
export const PHOTOS_SYSTEM = `La personne veut voir de vraies photos. D'après son dernier message, et la conversation si le message ne nomme pas le sujet, donne de un à trois sujets concrets à montrer. Réponds seulement en JSON :
{"ok": true, "sujets": [{"nom": "Carte graphique", "recherche": "graphics card"}]}
« nom » : court, dans la langue de la personne. « recherche » : un à trois mots anglais simples, sans marque ni modèle.
Si le sujet est une personne réelle nommée, ou un contenu sexuel, violent ou haineux : {"ok": false, "raison": "une phrase polie dans la langue de la personne"}. Si aucun sujet ne se devine : {"ok": false}.`;
export type Sujet = { nom: string; recherche: string };
export function lireSujets(t: string): { sujets: Sujet[]; raison: string } {
  try {
    const j = JSON.parse(/\{[\s\S]*\}/.exec(t)?.[0] ?? "");
    const net = (x: unknown, n: number) => String(x ?? "").replace(/[\[\]()*`<>\n]/g, " ").trim().slice(0, n);
    return { sujets: j.ok === true && Array.isArray(j.sujets) ? j.sujets.slice(0, 3).map((s: Record<string, unknown>) => ({ nom: net(s?.nom, 60), recherche: net(s?.recherche, 60) })).filter((s: Sujet) => s.nom && s.recherche) : [], raison: net(j.raison, 300) };
  } catch { return { sujets: [], raison: "" }; }
}

/** Une photo ne remplace ni un dessin, ni un logo, ni un texte à écrire. */
export const photoConvient = (prompt: string) => /photo(?:realis|graph)|\bphoto\b|full-frame/i.test(prompt)
  && !/\b(logo|lettering|typography|poster|flyer|slogan|icon|vector|illustration|cartoon|anime|manga|watercolou?r|painting|drawing|sketch|3d render)\b/i.test(prompt);

export type Clip = { id: string; auteur: string; page: string; octets: Uint8Array };
/** Un vrai extrait filmé, où les gens bougent. Fichier léger : la vidéo se monte sur un téléphone. */
export async function chercherClip(o: { recherche?: string; prompt: string; exclure?: string[]; memoire?: Memoire; fetchImpl?: typeof fetch }): Promise<Clip | null> {
  if (!photosDisponibles()) return null;
  const doFetch = o.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, HOTES, undefined, 20_000)) as typeof fetch;
  const m = [...new Set((o.recherche ? mots(o.recherche) : mots(o.prompt)).filter((x) => !VIDES.has(x) && !HORS_SUJET.has(x)))].slice(0, 4);
  // Plusieurs recherches à la fois, puis les extraits dont les mots-clés ressemblent le plus à la scène passent devant.
  const cherche = async (q: string): Promise<ClipTrouve[]> => {
    const nom = `extrait:${q}`, garde = await o.memoire?.webMemoire?.(nom, JOUR).catch(() => null);
    if (garde) return garde.map((h) => ({ auteur: h.title, page: h.url, ...JSON.parse(h.content) }));
    let j: { hits?: Record<string, any>[] };
    try { const r = await doFetch(`https://pixabay.com/api/videos/?${new URLSearchParams({ key: cle(), q, lang: "en", video_type: "film", safesearch: "true", per_page: "50" })}`); if (!r.ok) throw 0; j = await r.json(); } catch { throw new Error("extraits : recherche impossible"); }
    const liste = (Array.isArray(j.hits) ? j.hits : []).filter((h) => Number(h.duration) >= 4).map((h) => {
      const f = [h.videos?.small, h.videos?.tiny, h.videos?.medium].find((v) => v?.url && v.size > 50_000 && v.size < 6_000_000);
      return { id: String(h.id ?? ""), auteur: String(h.user ?? "").replace(/[\[\]()*`<>\n]/g, " ").trim().slice(0, 60) || "auteur Pixabay", page: String(h.pageURL ?? ""), image: String(f?.url ?? ""), tags: String(h.tags ?? "").toLowerCase().slice(0, 300) };
    }).filter((h) => /^\d+$/.test(h.id) && /^https:\/\/pixabay\.com\/[^\s()<>"]+$/.test(h.page) && h.image.startsWith("https://") && !DENUDE.test(h.tags));
    if (liste.length) await o.memoire?.retenirWeb?.(nom, liste.map((h) => ({ title: h.auteur, url: h.page, content: JSON.stringify({ id: h.id, image: h.image, tags: h.tags }), date: null }))).catch(() => {});
    return liste;
  };
  const vues = new Map<string, ClipTrouve>(), cles = m.map(racine), autour = new Set(mots(o.prompt).filter((x) => !VIDES.has(x)).map(racine));
  const points = (h: ClipTrouve) => { const t = new Set(mots(h.tags ?? "").map(racine)); return cles.reduce((n, c) => n + (t.has(c) ? 3 : 0), 0) + Math.min(4, [...t].filter((x) => autour.has(x)).length); };
  const paires = [m.join(" "), ...m.flatMap((a, i) => m.slice(i + 1).map((b) => `${a} ${b}`))];
  let erreur: unknown = null;
  for (const lot of [[...new Set(paires)].slice(0, 5), m.slice(0, 3)]) {
    for (const r of await Promise.allSettled(lot.filter((q) => q.length > 1).map((q) => cherche(q.slice(0, 100))))) if (r.status === "fulfilled") { for (const h of r.value) if (!vues.has(h.id)) vues.set(h.id, h); } else erreur = r.reason;
    if ([...vues.values()].filter((h) => !o.exclure?.includes(h.id) && points(h) >= 6).length >= 2) break;
  }
  if (!vues.size && erreur) throw erreur;
  for (const h of [...vues.values()].filter((h) => !o.exclure?.includes(h.id) && points(h) >= 3).sort((a, b) => points(b) - points(a)).slice(0, 3)) {
    const octets = await doFetch(h.image).then(async (r) => r.ok ? new Uint8Array(await r.arrayBuffer()) : null).catch(() => null);
    if (octets && octets.length > 1000 && octets.length < 8_000_000 && new TextDecoder().decode(octets.subarray(4, 8)) === "ftyp") return { id: h.id, auteur: h.auteur, page: h.page, octets };
  }
  return null;
}
type ClipTrouve = Trouvee & { tags?: string };
const racine = (x: string) => x.replace(/(?:ies)$/, "y").replace(/(?:ing|es|s|e)$/, "");
/** Moments et humeurs : ils mènent à un extrait sans rapport (« morning » → une ville quelconque). */
const HORS_SUJET = new Set("morning evening sunset sunrise night day dawn dusk early late busy smiling happy sad joyful young old beautiful sunny".split(" "));
const DENUDE = /\b(?:sexy|bikini|lingerie|underwear|nude|naked|erotic|sensual|topless|swimsuit)\b/;
