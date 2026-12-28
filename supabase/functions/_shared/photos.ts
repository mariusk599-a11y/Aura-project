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
type Trouvee = { id: string; auteur: string; page: string; image: string; tags?: string };
export type Memoire = { webMemoire?(cle: string, dureeMs: number): Promise<WebHit[] | null>; retenirWeb?(cle: string, hits: WebHit[]): Promise<void> };

const mots = (t: string) => t.normalize("NFKC").toLowerCase().match(/\p{L}{2,}/gu) ?? [];
const VIDES = new Set("a an the of in on at with and or to for by from is are was as into over under near next while his her their its who that this very ultra realistic photorealistic photo photograph photography photographic picture image shot portrait closeup close up wide angle cinematic film still scene highly detailed detail details sharp focus full frame camera lens natural light lighting soft warm golden hour professional high quality depth field bokeh background foreground looks like always imaginary fictional year years old young wearing clearly visible eyes plain solid color clothing without any print number logo".split(" "));
/** Les recherches à essayer, de la plus précise à la plus large. */
export function recherches(recherche: string | undefined, prompt: string): string[] {
  const m = (recherche ? mots(recherche) : mots(prompt).filter((x) => !VIDES.has(x))).slice(0, 4);
  return [...new Set([m.join(" "), m.slice(0, 2).join(" "), m[0] ?? ""])].filter((q) => q.length > 1).map((q) => q.slice(0, 100));
}

/** La base n'accepte que des clés de 64 caractères : sans cette empreinte, rien n'était gardé. */
const empreinte = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");
async function demander(q: string, vertical: boolean | null, memoire: Memoire, doFetch: typeof fetch): Promise<Trouvee[]> {
  const nom = await empreinte(`photo2:${vertical === null ? "" : vertical ? "v" : "h"}:${q}`);
  const garde = await memoire.webMemoire?.(nom, JOUR).catch(() => null);
  if (garde) return garde.map((h) => ({ auteur: h.title, page: h.url, ...JSON.parse(h.content) }));
  const p = new URLSearchParams({ key: cle(), q, lang: "en", image_type: "photo", safesearch: "true", per_page: "20", ...(vertical === null ? {} : { orientation: vertical ? "vertical" : "horizontal" }) });
  let j: { hits?: Record<string, unknown>[] };
  // L'adresse contient la clé : l'erreur d'origine, qui peut la citer, n'est jamais transmise.
  try { const r = await doFetch(`https://pixabay.com/api/?${p}`); if (!r.ok) throw 0; j = await r.json(); } catch { throw new Error("photos : recherche impossible"); }
  const liste = (Array.isArray(j.hits) ? j.hits : []).map((h) => ({ id: String(h.id ?? ""), auteur: String(h.user ?? "").replace(/[\[\]()*`<>\n]/g, " ").trim().slice(0, 60) || "auteur Pixabay", page: String(h.pageURL ?? ""), image: String(h.largeImageURL ?? h.webformatURL ?? ""), tags: String(h.tags ?? "").toLowerCase().slice(0, 300) }))
    .filter((h) => /^\d+$/.test(h.id) && /^https:\/\/pixabay\.com\/[^\s()<>"]+$/.test(h.page) && h.image.startsWith("https://"));
  if (liste.length) await memoire.retenirWeb?.(nom, liste.map((h) => ({ title: h.auteur, url: h.page, content: JSON.stringify({ id: h.id, image: h.image, tags: h.tags }), date: null }))).catch(() => {});
  return liste;
}

/** « graphics card » ramenait un cœur fleuri (« graphic », « greeting card »). Demandée telle quelle, la chose doit être une étiquette de la photo, pas deux mots épars. */
function triees(l: Trouvee[], q: string, strict: boolean, titre: boolean): Trouvee[] {
  if (!strict) return l;
  const voulus = mots(q).map(racine), dans = (t: string) => { const m = mots(t).map(racine); return voulus.every((x) => m.includes(x)); };
  // Le nom de la page dit le vrai sujet : un portefeuille plein de cartes portait aussi l'étiquette « graphics card ».
  if (titre && voulus.length > 1) return l.filter((h) => dans(h.page.split("/").at(-2) ?? ""));
  return l.filter((h) => (h.tags ?? "").split(",").some(dans));
}
/** Une photo existante proche de la demande, ou null si rien ne convient. */
export async function chercherPhoto(o: { /** Jamais élargi à un seul mot : « graphics card » ne devient pas « graphics ». */ strict?: boolean; /** Seulement les photos dont la page porte le sujet. */ titre?: boolean; recherche?: string; prompt: string; vertical?: boolean | null; exclure?: string[]; pagesVues?: Set<string>; memoire?: Memoire; fetchImpl?: typeof fetch }): Promise<Photo | null> {
  if (!photosDisponibles()) return null;
  const doFetch = o.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, HOTES, undefined, 12_000)) as typeof fetch;
  let essais = 0;
  const essaisDits = recherches(o.recherche, o.prompt);
  for (const q of o.strict && essaisDits.length > 1 ? essaisDits.filter((x) => x.includes(" ")) : essaisDits) {
    for (const h of triees(await demander(q, o.vertical ?? null, o.memoire ?? {}, doFetch), q, Boolean(o.strict), Boolean(o.titre))) {
      if (o.exclure?.includes(h.id) || o.pagesVues?.has(h.page)) continue;
      if (++essais > 4) return null;
      const octets = await doFetch(h.image).then(async (r) => r.ok ? new Uint8Array(await r.arrayBuffer()) : null).catch(() => null);
      if (octets && octets.length > 1000 && octets.length < 4_000_000 && octets[0] === 0xff && octets[1] === 0xd8) return { id: h.id, auteur: h.auteur, page: h.page, octets };
    }
  }
  return null;
}

// ─── Montrer, créer ou expliquer ? Le sens décide, pas une liste de verbes ───
// Constaté le 27/12/2026 : « montre-moi une photo de l'Élysée », « non, fais une recherche et trouve » étaient pris pour des créations, ou refusés.
// Un filtre large repère qu'il est question d'images ; le modèle lit ensuite la phrase DANS la discussion et dit ce que la personne veut.
const VISUEL = /(?<!\p{L})(?:images?|photos?|photographies?|visuels?|illustrations?|clich[ée]s?|pictures?|pics?|fotos?|im[áa]genes|imagen|imagens|bild(?:er)?|immagin[ei]|resim|picha|sch[ée]mas?|diagrammes?)(?!\p{L})|صور|图片|圖片|照片|写真|画像|사진|фото|картинк|तस्वीर|फोटो/iu;
const VOIR = /(?<!\p{L})(?:[àa] quoi (?:[çc]a |il |elle |cela )?(?:re)?ssemble\p{L}*|(?:fais|faites|laisse|laissez)[- ](?:moi |nous )?voir|(?:veux|voudrais|aimerais|peux|pourrais)(?:[- ](?:je|tu))? (?:bien )?(?:le |la |les |en |l['’])?voir|what does [^?.]{1,60} look like|show me)(?!\p{L})/iu;
/** Question à poser au modèle ? Le message parle d'images, ou il répond à un échange qui en parlait. */
export function questionDImage(m: string, echanges: { role: string; content: string }[]): boolean {
  if (m.length > 600 || /^```/m.test(m)) return false;
  if (VISUEL.test(m) || VOIR.test(m)) return true;
  const recent = echanges.slice(-3).map((x) => x.content.slice(0, 1500)).join("\n");
  return m.trim().split(/\s+/).length <= 14 && !/^\s*(?:merci|ok|okay|d['’]accord|super|parfait|bonjour|salut|bonsoir|thanks?)[\s!.]*$/i.test(m) && (/\]\(aura-file:|\[Image créée/.test(recent) || VISUEL.test(echanges.filter((x) => x.role === "user").at(-1)?.content ?? "") || VISUEL.test(echanges.at(-1)?.content.slice(0, 1500) ?? ""));
}
export const SENS_SYSTEM = `Tu lis le dernier message d'une personne qui parle à Aura, une application qui sait chercher de vraies photos existantes ET créer de nouvelles images. Comprends ce qu'elle veut d'après le sens et la discussion, quels que soient les mots, les fautes et la langue. Réponds seulement en JSON.
- Elle veut VOIR quelque chose qui existe (lieu, monument, objet, animal, plante, plat, personnalité publique) : {"action":"trouver","sujets":[{"nom":"Palais de l'Élysée","recherche":"Elysee Palace Paris","precis":true}]}
  Un à trois sujets. Si le message ne nomme rien (« non, cherche sur internet », « et l'intérieur ? »), reprends le sujet de la discussion. « nom » : nom correct et complet, dans la langue de la personne, fautes corrigées. « recherche » : un à trois mots anglais. « precis » : true pour un lieu, une œuvre, une marque ou une personne qui porte un nom propre ; false pour une chose en général. N'ajoute jamais une marque ou un modèle que la personne n'a pas dit : « carte graphique » reste « carte graphique ».
- Elle veut une image NOUVELLE, imaginaire, un logo, une affiche, un dessin, un schéma, ou modifier une image : {"action":"creer"}
  Aussi quand elle veut voir un design, une interface, un fond d'écran ou d'application, un style, une décoration à inventer, ou les idées qu'Aura vient de décrire (« montre-moi ces 3 interfaces en image, je vais choisir ») : {"action":"creer"}
- Elle demande si Aura sait le faire, pourquoi elle ne l'a pas fait, ou lui reproche un refus : {"action":"question"}
- Elle demande une photo d'un particulier, ou un contenu sexuel, violent ou haineux : {"action":"refus","raison":"une phrase polie dans sa langue"}
- Tout le reste (elle parle d'images sans vouloir en voir, question de cours, texte à écrire, merci) : {"action":"autre"}
Entre « trouver » et « creer » : ce qui existe vraiment se trouve ; ce qui est imaginé se crée.`;
export type Sujet = { nom: string; recherche: string; precis: boolean };
export type Sens = { action: "trouver" | "creer" | "question" | "refus" | "autre"; sujets: Sujet[]; raison: string };
export function lireSens(t: string): Sens | null {
  try {
    const j = JSON.parse(/\{[\s\S]*\}/.exec(t)?.[0] ?? "");
    const net = (x: unknown, n: number) => String(x ?? "").replace(/[\[\]()*`<>\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
    if (!["trouver", "creer", "question", "refus", "autre"].includes(j.action)) return null;
    const sujets = (Array.isArray(j.sujets) ? j.sujets : []).slice(0, 3).map((s: Record<string, unknown>) => ({ nom: net(s?.nom, 80), recherche: net(s?.recherche, 60), precis: s?.precis === true })).filter((s: Sujet) => s.nom && s.recherche);
    return { action: j.action, sujets, raison: net(j.raison, 300) };
  } catch { return null; }
}
/** Modèle indisponible : les demandes les plus claires restent comprises. */
export const secoursSens = (m: string): Sens["action"] => (PHOTOS_VOULUES.test(m) || VRAIES.test(m)) && !/(?<!\p{L})(?:mes|ma|mon|cette|ces|ce|my) (?:images?|photos?|dossiers?|galerie|fichiers?)(?!\p{L})/iu.test(m) ? "trouver" : "autre";
/** Le sujet dit après « photo de… », cherché tel quel dans l'encyclopédie. */
export const secoursSujets = (m: string, avant: { role: string; content: string }[] = []): Sujet[] => { const lire = (x: string) => (/(?:images?|photos?|photographies?|pictures?)\s+(?:de la |de l['’]|du |des |de |d['’]|of (?:the )?)([^.,;!?\n]{3,60})/iu.exec(x)?.[1] ?? "").trim(); const nom = lire(m) || avant.filter((x) => x.role === "user").reverse().map((x) => lire(x.content)).find(Boolean) || ""; return nom ? [{ nom, recherche: nom, precis: true }] : []; };
/** « trouve les vraies images depuis le net », même mal écrit : ce qui est vrai ou vient d'internet se cherche, il ne se crée pas. */
const VRAIES = /(?<!\p{L})(?<!pas (?:de |des )?)(?:vrai(?:e?s?)|r[ée]el(?:le)?s?|real) (?:images?|photos?|pictures?)(?!\p{L})|(?<!\p{L})(?:images?|photos?|pictures?)(?!\p{L})[^.!?\n]{0,20} (?:sur|depuis|du|from) (?:le |the )?(?:net|web|internet|google)(?!\p{L})/iu;
const PHOTOS_VOULUES = new RegExp("(?<!\\p{L})(?:(?:trouve[rz]?|cherche[rz]?|recherche[rz]?|montre[rz]?|affiche[rz]?|envoie|envoye[rz]|donne[rz]?|pr[ée]sente[rz]?|voir|find|show|search)(?:[- ](?:moi|nous|me|us|for))*|(?:tu|vous) (?:n['’]?)?(?:as|avez|aurais|auriez)(?: pas)?|as[- ]tu|avez[- ]vous)\\s+(?:(?:quelques|plusieurs|deux|trois|des|de|d['’]|une?|some|a|vraies?|real)\\s*)+(?:belles? |vraies? |autres? |real )?(?:images?|photos?|photographies?|pictures?)(?!\\p{L})", "iu");

// ─── Wikimédia : la bonne photo d'un lieu, d'une œuvre ou d'une personnalité, sous licence libre ───
const WIKI = ["fr.wikipedia.org", "en.wikipedia.org", "commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"];
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const PETITS = new Set("de du des la le les the of and et une un sur dans notre dame saint sainte palais tour place basilique cathedrale musee pont palace tower".split(" "));
/** Le titre trouvé doit porter le nom demandé : jamais la photo d'un autre lieu ou d'une autre personne. */
export function memeSujet(nom: string, titre: string): boolean {
  const decoupe = (t: string) => plat(t).match(/[\p{L}\p{N}]{2,}/gu) ?? [], t = new Set(decoupe(titre)), tous = decoupe(nom), forts = tous.filter((x) => !PETITS.has(x));
  const voulus = forts.length ? forts : tous; return voulus.length > 0 && voulus.filter((x) => t.has(x)).length >= Math.ceil(voulus.length * 0.6);
}
export type PhotoLibre = Photo & { source: string; licence: string };
type InfoImage = { mime?: string; thumburl?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> };
const ENTETES = { headers: { "User-Agent": "AuraAssistant/1.0" } };
const lecteur = (f?: typeof fetch) => f ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, WIKI, undefined, 9_000)) as typeof fetch;
/** « Search is currently too busy » arrive avec un code 200 (vu le 27/12/2026) : un second essai, puis l'échec est dit. */
async function encyclopedie(lire: typeof fetch, hote: string, p: Record<string, string>): Promise<any> {
  for (let essai = 0; ; essai++) {
    const r = await lire(`https://${hote}/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...p })}`, ENTETES);
    const j = r.ok ? await r.json() : null; if (j && !j.error) return j;
    if (essai || r.status === 429) throw new Error(`photos : encyclopédie ${j?.error?.code ?? r.status}`);
    await new Promise((f) => setTimeout(f, 700));
  }
}
/** Le fichier n'est gardé que s'il est une vraie photo, sous licence libre, avec sa page. */
async function telechargerLibre(lire: typeof fetch, id: string, i?: InfoImage): Promise<PhotoLibre | null> {
  const licence = String(i?.extmetadata?.LicenseShortName?.value ?? "").replace(/<[^>]*>/g, "").trim().slice(0, 40), page = String(i?.descriptionurl ?? "");
  if (i?.mime !== "image/jpeg" || !/^(?:CC|Public domain|Domaine public|FAL|GFDL|No restrictions|Attribution)/i.test(licence) || !/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(i.thumburl ?? "") || !/^https:\/\/commons\.wikimedia\.org\/[^\s()<>"]+$/.test(page.replace(/[()]/g, ""))) return null;
  const r = await lire(i.thumburl!, ENTETES); if (!r.ok) return null;
  const octets = new Uint8Array(await r.arrayBuffer()); if (octets.length < 1000 || octets.length > 6_000_000 || octets[0] !== 0xff || octets[1] !== 0xd8) return null;
  const auteur = String(i.extmetadata?.Artist?.value ?? "").replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/[\[\]()*`<>\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "auteur indiqué sur la page";
  return { id, auteur, page: encodeURI(decodeURI(page)).replace(/\(/g, "%28").replace(/\)/g, "%29"), octets, source: "Wikimedia Commons", licence };
}
export async function chercherWikimedia(nom: string, o: { langue?: "fr" | "en"; exclure?: Set<string>; fetchImpl?: typeof fetch } = {}): Promise<PhotoLibre | null> {
  const lire = lecteur(o.fetchImpl);
  const j = await encyclopedie(lire, `${o.langue ?? "fr"}.wikipedia.org`, { generator: "search", gsrsearch: nom, gsrlimit: "5", prop: "pageimages", piprop: "name", pilicense: "free" });
  const pages = ((j?.query?.pages ?? []) as { title: string; index: number; pageimage?: string }[]).sort((a, b) => a.index - b.index);
  const page = pages.find((p) => p.pageimage && /\.jpe?g$/i.test(p.pageimage) && memeSujet(nom, p.title)); if (!page) return null;
  const f = await encyclopedie(lire, "commons.wikimedia.org", { titles: `File:${page.pageimage}`, prop: "imageinfo", iiprop: "url|extmetadata|mime", iiurlwidth: "1280" });
  const x = await telechargerLibre(lire, page.pageimage!, f?.query?.pages?.[0]?.imageinfo?.[0]); return x && o.exclure?.has(x.page) ? null : x;
}
/** « Carte graphique NVIDIA GeForce RTX 3080 » : la partie qui désigne ce modèle-là, et celle qui dit de quelle chose il s'agit. */
export function modelePrecis(nom: string): { modele: string; chose: string } | null {
  const m = nom.trim().split(/\s+/); if (!m.some((x) => /\d/.test(x))) return null;
  const debut = m.findIndex((x, i) => /\d/.test(x) || i > 0 && /^\p{Lu}/u.test(x)); if (debut < 0) return null;
  return { modele: m.slice(debut).join(" "), chose: m.slice(0, debut).join(" ") };
}
/** Un objet précis a rarement sa page, mais souvent sa photo : cherchée parmi les fichiers. Chaque nombre du modèle doit être dans le titre. */
export async function chercherFichier(modele: string, o: { exclure?: Set<string>; fetchImpl?: typeof fetch } = {}): Promise<PhotoLibre | null> {
  const lire = lecteur(o.fetchImpl), nus = (t: string) => plat(t).match(/[\p{L}\p{N}]+/gu) ?? [], voulus = nus(modele), nombres = voulus.filter((x) => /\d/.test(x));
  const j = await encyclopedie(lire, "commons.wikimedia.org", { generator: "search", gsrnamespace: "6", gsrsearch: modele, gsrlimit: "8", prop: "imageinfo", iiprop: "url|extmetadata|mime", iiurlwidth: "1280" });
  const pages = ((j?.query?.pages ?? []) as { title: string; index: number; imageinfo?: InfoImage[] }[]).sort((a, b) => a.index - b.index);
  let essais = 0;
  for (const p of pages) {
    const t = new Set(nus(p.title)); if (!nombres.every((x) => t.has(x)) || voulus.filter((x) => t.has(x)).length < Math.ceil(voulus.length * 0.6)) continue;
    if (++essais > 3) return null;
    const x = await telechargerLibre(lire, p.title, p.imageinfo?.[0]); if (x && !o.exclure?.has(x.page)) return x;
  }
  return null;
}
/** Un nom propre se cherche dans l'encyclopédie, et rien d'approchant ne le remplace. Un modèle précis se cherche parmi les photos de l'encyclopédie ;
 *  s'il n'y est pas, la chose en général est montrée et dite comme telle (`general`). Une chose en général : banque de photos bien étiquetée, puis encyclopédie. */
export async function trouverPhoto(s: Sujet, o: { langue?: "fr" | "en"; exclure?: Set<string>; memoire?: Memoire; fetchImpl?: typeof fetch }): Promise<PhotoLibre & { general?: string } | null> {
  const rate = (e: unknown) => { console.log("aura-photo-echec", String((e as Error)?.message ?? e).slice(0, 120)); return null; };
  const wiki = async (nom: string, anglais: string | null) => await chercherWikimedia(nom, o).catch(rate) ?? (o.langue !== "en" && anglais ? await chercherWikimedia(anglais, { ...o, langue: "en" }).catch(rate) : null);
  const m = modelePrecis(s.nom);
  if (m) {
    const exact = await chercherFichier(m.modele, o).catch(rate); if (exact) return exact;
    const autre = m.chose.length > 3 ? await wiki(m.chose, null) : null; if (autre) return { ...autre, general: m.chose };
  }
  if (s.precis) return await wiki(s.nom, s.recherche);
  const banque = async (titre: boolean) => { const p = await chercherPhoto({ recherche: s.recherche, prompt: s.recherche, strict: true, titre, pagesVues: o.exclure, memoire: o.memoire, fetchImpl: o.fetchImpl }).catch(rate); return p ? { ...p, source: "Pixabay" as const, licence: "" } : null; };
  return await banque(true) ?? await wiki(s.nom, s.recherche) ?? await banque(false);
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
    const nom = await empreinte(`extrait:${q}`), garde = await o.memoire?.webMemoire?.(nom, JOUR).catch(() => null);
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
