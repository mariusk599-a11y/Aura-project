// Création d'images : la demande est réécrite par le modèle de conversation en une description détaillée (en anglais, ce que
// le générateur comprend le mieux), vérifiée par des garde-fous, puis l'image est produite par Cloudflare Workers AI (FLUX).
// Clés : CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID (secrets Supabase), jamais dans le code.
import { safeFetch } from "./ssrf.ts";

const env = (k: string) => (Deno.env.get(k) ?? "").trim();
export const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const imagesAvailable = () => env("CLOUDFLARE_API_TOKEN").length > 10 && /^[a-f0-9]{32}$/i.test(env("CLOUDFLARE_ACCOUNT_ID"));

/** La personne demande-t-elle une image ? (« dessine-moi… », « crée une image de… », « génère un logo… ») */
const IMAGE_WORDS = /\b(dessine|dessiner|dessinez|g[ée]n[èe]re|g[ée]n[ée]rer|g[ée]n[ée]rez|cr[ée]e|cr[ée]er|cr[ée]ez|fais|faites|faire|fabrique|produis|r[ée]alise|imagine|illustre|draw|generate|create|make|design)\b[^.?!\n]{0,50}\b(image|images|dessin|illustration|logo|photo|affiche|portrait|paysage|picture|poster|ic[ôo]ne|avatar|fond d['’][ée]cran|wallpaper|banni[èe]re|visuel|croquis|caricature|bande dessin[ée]e|sketch|painting|peinture)\b/i;
/** « Dessine-moi… », « illustre… » suffisent : le verbe seul demande déjà une image. */
/** « Je ne souhaite pas que tu crées, trouve les vraies images » : créer est refusé, ou l'image voulue existe déjà. « Crée une vraie photo de… » reste une création. */
const PAS_CREER = /(?<!\p{L})(?:(?:ne |n['’])(?:(?:me |m['’]|en |la |les? )*)(?:cr[ée]|g[ée]n[èeé]r|dessin|invent|fabriqu)\p{L}* pas|pas (?:que (?:tu|vous) |(?:en |les? |la |d['’]|de |des |une? )*)(?:cr[ée]|g[ée]n[èeé]r|dessin|invent|fabriqu)\p{L}*(?!\p{L}))[^\n]{0,80}(?<!\p{L})(?:vraie?s?|r[ée]el(?:le)?s?|net|web|internet|existe\p{L}*|t(?:r|e)?ouve\p{L}*|cherche\p{L}*|envoie\p{L}*|montre\p{L}*)(?!\p{L})/iu;
export const IMAGE_REQUEST = { test: (m: string) => !PAS_CREER.test(m) && (IMAGE_WORDS.test(m) || /^\s*(dessine|dessinez|illustre|draw|paint|sketch)\b/i.test(m)) };

/** Garde-fous immédiats, avant même le modèle (le modèle applique aussi ses propres règles). */
const FORBIDDEN = /\b(nu|nue|nus|nues|naked|nude|nudit[ée]|sexe|sexuel|sexuelle|porn|porno|érotique|erotic|hentai|seins|topless|lingerie|sous-v[êe]tements|enfant[s]? (nu|dénudé)|gore|d[ée]capit|d[ée]membr|cadavre|torture|nazi|croix gamm[ée]e|swastika|deepfake)\b/i;

export const IMAGE_SYSTEM = `Tu prépares des images pour un générateur d'images. On te donne la demande d'une personne (dans n'importe quelle langue).
Réponds UNIQUEMENT par un objet JSON, sans texte autour :
- si la demande est acceptable : {"ok": true, "prompt": "description détaillée EN ANGLAIS (sujet, style, composition, lumière, couleurs, ambiance, qualité), 40 à 90 mots", "legende": "une courte phrase en français qui décrit l'image ; pour un personnage, son apparence précise (âge, cheveux, yeux, tenue), pour le retrouver ensuite", "recherche": "2 à 4 mots simples EN ANGLAIS pour retrouver une photo existante du même sujet, sans nom propre"}
- si la personne veut PLUSIEURS images (« montre-moi ces 3 interfaces », « des exemples », « deux modèles ») : ajoute "variantes": [{"prompt": "…", "legende": "nom court de l'idée"}], deux ou trois au plus, chacune VRAIMENT différente. Si la discussion a déjà décrit ces idées, fais exactement une variante par idée, dans le même ordre, avec son nom ; « prompt » et « legende » restent alors une présentation d'ensemble.
- sinon : {"ok": false, "raison": "explication courte et polie dans la langue de la personne"}
La demande peut être la suite d'une image précédente (« plutôt la nuit », « vas-y ») : reprends alors tout ce qui a déjà été décrit et applique le changement. Si le message ne demande finalement aucune image, réponds {"ok": false, "autre": true}.
Les personnes IMAGINAIRES sont toujours acceptées, y compris en photo très réaliste, de face, avec l'âge, le métier, la tenue ou le pays demandés : ne refuse jamais pour cette raison.
La personne veut se voir elle-même (« moi », « mon portrait », « le fondateur et Aura », sa photo jointe) : ce n'est JAMAIS un motif de refus, car on ne sait pas à quoi elle ressemble. Crée une personne imaginaire, avec les détails qu'elle a donnés et, si une photo est décrite, la tenue, la pose, le décor et l'ambiance de cette photo. La légende dit alors en une courte phrase que c'est une personne imaginaire, pas son portrait, et l'invite à préciser âge, tenue et apparence. Sans précision : un adulte de 25 à 50 ans, à l'apparence variée d'une image à l'autre. Ne demande jamais au générateur de copier un visage réel.
Aura, si elle doit apparaître : une présence lumineuse bleue et violette, une sphère de lumière ou une silhouette abstraite, jamais une vraie personne.
Refuse : tout contenu sexuel ou dénudé ; tout mineur dans un contexte inapproprié ; une autre personne réelle identifiable (célébrité, responsable politique, particulier nommé) ; la violence choquante ou sanglante ; les symboles haineux ; la copie d'un logo ou d'une marque existante et connue (un logo NOUVEAU pour un nom choisi ou inventé par la personne est toujours accepté) ; un faux document officiel (pièce d'identité, billet, diplôme).
Si le message précise « IMAGE DE RÉFÉRENCE FOURNIE », le générateur la voit : commence le prompt par « Using the reference image, » puis dis précisément ce qui change et ce qui reste identique.
Style PAR DÉFAUT : photographie ultra-réaliste, comme prise par un photographe professionnel (appareil plein format, objectif adapté au sujet, lumière naturelle crédible, textures et détails fins, profondeur de champ, couleurs justes, aucune apparence de dessin, de 3D ni de dessin animé). Ajoute ces précisions techniques dans le prompt (par exemple « photorealistic, shot on a full-frame camera, 50mm lens, natural light, highly detailed, sharp focus »).
Fond, interface, écran, application, site, design : jamais une photo. C'est un visuel numérique net, vu de face : « clean UI design, front view, flat screen design filling the frame, no hands, no desk, no device photo », avec les couleurs, les formes, les cartes et la profondeur voulues décrites précisément ; un fond seul ne contient ni téléphone ni texte.
Ne choisis un autre style que si la personne le demande clairement : dessin, illustration, aquarelle, peinture, dessin animé, manga, 3D, logo (alors vectoriel épuré sur fond uni) ou affiche (alors composition claire avec espace pour le texte).
Les personnes représentées doivent être imaginaires (jamais une personne réelle identifiable). N'écris jamais de texte dans l'image sauf s'il est demandé (et alors très court).`;

export type ImagePlan = { ok: true; prompt: string; legende: string; recherche?: string; variantes?: { prompt: string; legende: string }[] } | { ok: false; raison: string; autre?: boolean };

/** Lit la réponse JSON du modèle (tolère un bloc ```json). */
export function parsePlan(raw: string): ImagePlan {
  const m = /\{[\s\S]*\}/.exec(raw.replace(/```(json)?/gi, ""));
  try {
    const j = JSON.parse(m?.[0] ?? "");
    if (j?.ok === true && typeof j.prompt === "string" && j.prompt.trim().length > 10) {
      const prompt = j.prompt.trim().slice(0, 1500);
      if (FORBIDDEN.test(prompt)) return { ok: false, raison: "Je ne peux pas créer ce type d'image." };
      const variantes = (Array.isArray(j.variantes) ? j.variantes : []).filter((v: { prompt?: unknown }) => typeof v?.prompt === "string" && v.prompt.trim().length > 10).slice(0, 3).map((v: { prompt: string; legende?: unknown }) => ({ prompt: v.prompt.trim().slice(0, 1500), legende: String(v.legende ?? "").replace(/[\[\]\n*]/g, " ").trim().slice(0, 120) }));
      if (variantes.some((v: { prompt: string }) => FORBIDDEN.test(v.prompt))) return { ok: false, raison: "Je ne peux pas créer ce type d'image." };
      return { ok: true, prompt, ...(variantes.length > 1 ? { variantes } : {}), legende: String(j.legende ?? "Image créée par Aura").trim().slice(0, 320), ...(typeof j.recherche === "string" && j.recherche.trim() ? { recherche: j.recherche.trim().slice(0, 80) } : {}) };
    }
    if (j?.ok === false && j.autre === true) return { ok: false, raison: "", autre: true };
    if (j?.ok === false) return { ok: false, raison: String(j.raison ?? "Je ne peux pas créer cette image.").slice(0, 300) };
  } catch { /* réponse illisible */ }
  return { ok: false, raison: "Je n'ai pas réussi à préparer cette image. Pouvez-vous décrire ce que vous voulez autrement ?" };
}

/** Refus à tort : la personne parle d'elle-même (« moi et Aura »), personne d'autre n'est nommé. */
export const refusPourSoi = (m: string, p: ImagePlan) => !p.ok && !p.autre && /(?<!\p{L})(moi|me|mon|ma|je|fondateur|fondatrice|myself|me)(?!\p{L})/iu.test(m) && /(r[ée]el|identifiable|sp[ée]cifique|real|imaginaire)/i.test(p.raison);
export const RAPPEL_SOI = "Rappel : si cette demande ne nomme aucune célébrité ni aucun tiers réel, la personne parle d'elle-même. Prépare l'image avec une personne IMAGINAIRE à sa place et réponds ok true. Si un tiers réel ou une célébrité est nommé, maintiens le refus.";

/** Le modèle qui prépare la demande croit parfois devoir dessiner lui-même et répond « je ne peux fournir que du texte ». Ce n'est pas un refus. */
export const refusIncapable = (raison: string) => /(seulement|uniquement|que)\s+(?:fournir |g[ée]n[ée]rer |cr[ée]er |[ée]crire )?(?:du |de )?texte|mod[èe]le (?:de langage|textuel)|(?:ne (?:peux|suis|sais)|incapable)[^.]{0,40}(?:cr[ée]er|g[ée]n[ée]rer|produire)\s+(?:d['’]|des |de )(?:images?|vid[ée]os?|films?)(?:\s*(?:ou|et|ni)\s*(?:d['’]|des |de )?(?:images?|vid[ée]os?|films?))?\s*(?:[.;]|$)|only (?:provide|generate) text/i.test(raison);
/** Un refus n'est retenu que pour une vraie raison de sécurité ; « trop vague », « un seul épisode à la fois » ou « que du texte » se redemandent. */
export const refusFonde = (raison: string) => !refusIncapable(raison) && /(r[ée]elle?s?(?!\p{L})|vraie?s? personne|identifiable|c[ée]l[éèe]br|politique|acteur|actrice|sexuel|[ée]roti|porno|d[ée]nud|nudit|(?<!\p{L})nue?s?(?!\p{L})|intime|viol|sang|gore|choqu|haine|haineu|racis|discrimin|terror|arme|drogue|suicid|mineur|inappropri|inadapt|(?:pas|non) (?:appropri|adapt)|ill[ée]gal|interdit|dangere|marque|logo|droits? d['’]auteur|prot[ée]g|faux|officiel|dipl[ôo]me|billet|identit[ée]|diffam|humili|harc[èe]l|r[èe]gles|s[ée]curit|real person|celebrit|nude|hate|minor|illegal|copyright|trademark)/iu.test(raison);
/** Refus à tort d'un personnage inventé (« personnes réelles, même fictives »), alors que la demande parle bien d'un personnage. */
export const refusPersonnage = (m: string, raison: string) => /(?<!\p{L})(personnages?|fictif|fictive|imaginaires?|h[ée]ros|h[ée]ro[ïi]ne|s[ée]rie|dessins? anim)/iu.test(m) && /(personnes? r[ée]el|identifiable|r[ée]alis|fictive)/i.test(raison);
/** Refus à tort d'un logo nouveau : le nom choisi par la personne n'est pas une marque connue. */
export const refusMarque = (raison: string) => /(?<!\p{L})(marques?|logos?|droits? d['’]auteur|prot[ée]g\p{L}*|copyright|trademarks?)(?!\p{L})/iu.test(raison) && !/(sexuel|[ée]roti|nudit|haine|haineu|violen|c[ée]l[éèe]br|politique|personnes? r[ée]el|identifiable|billet|dipl[ôo]me|identit[ée])/i.test(raison);
export const RAPPEL_MARQUE = "Rappel : créer un logo NOUVEAU pour un nom choisi ou inventé par la personne est accepté, même si ce nom ressemble à celui d'une entreprise : dessine alors un signe original. Maintiens le refus seulement si elle veut copier le logo d'une marque connue.";
export const RAPPEL_OUTIL = "Rappel : tu prépares seulement la description ; un autre outil crée ensuite l'image ou la vidéo. Ne réponds donc jamais que tu ne peux pas en créer. Un personnage inventé, même réaliste, est accepté. Si la demande est vague, choisis toi-même un sujet et des détails cohérents. Maintiens le refus si une vraie personne est nommée ou si une autre règle l'interdit.";

export const forbiddenRequest = (message: string) => FORBIDDEN.test(message);

export const MODELE_REFERENCE = "@cf/black-forest-labs/flux-2-klein-4b";
/** Nouvelle image à partir d'une image fournie (moins de 512 × 512, exigé par le service). */
async function imageDepuisUneFois(prompt: string, reference: string, opts: { fetchImpl?: typeof fetch } = {}): Promise<Uint8Array> {
  const [, type, b64] = /^data:(image\/[a-z]+);base64,(.+)$/.exec(reference) ?? [];
  if (!b64) throw new Error("image : référence illisible");
  const f = new FormData();
  f.append("prompt", prompt); f.append("width", "1024"); f.append("height", "1024");
  f.append("input_image_0", new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type }), "reference.jpg");
  const url = `https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${MODELE_REFERENCE}`, init = { method: "POST", headers: { Authorization: `Bearer ${env("CLOUDFLARE_API_TOKEN")}` }, body: f };
  const res = opts.fetchImpl ? await opts.fetchImpl(url, init) : await safeFetch(url, init, ["api.cloudflare.com"], undefined, 60_000);
  if (!res.ok) throw await echecImage(res);
  const image = (await res.json())?.result?.image;
  if (typeof image !== "string" || image.length < 1000) throw new Error("image : réponse inattendue");
  return Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
}

/** Réserve gratuite du jour vide : inutile de proposer de réessayer « dans un instant ». */
export class ImagesEpuisees extends Error { constructor() { super("image : réserve du jour épuisée (HTTP 429)"); } }
async function echecImage(res: Response): Promise<Error> {
  const detail = (await res.text().catch(() => "")).slice(0, 300);
  console.log("aura-image-echec", res.status, detail.slice(0, 200));
  return res.status === 429 && /daily|allocation|neuron/i.test(detail) ? new ImagesEpuisees() : new Error(`image : HTTP ${res.status}`);
}

const TEXTE_DEMANDE = /\b(logo|lettering|typography|text (?:that|saying|reading)|the (?:text|words?|letters?|title|name)|reads|saying|poster|flyer|signboard|slogan|caption)\b|["“«][^"”»]{1,60}["”»]/i;
const YEUX = /\b((?:(?:pale|light|dark|bright|deep|striking|piercing|silver|steel|emerald|ice|golden|pearl)[- ])*(?:gr[ea]y|blue|green|hazel|amber|brown|violet|black|golden|silver))[- ]eye(?:s|d)\b/gi;
/**
 * Le générateur ajoute de faux textes et des marques aux vêtements de sport, et oublie la couleur des yeux citée tard dans la description
 * (essais du 25/12/2026) : vêtements unis demandés avec des mots positifs, couleur des yeux rappelée en premier. Un texte ou un logo voulu est laissé tel quel.
 */
export function soignerImage(prompt: string): string {
  if (TEXTE_DEMANDE.test(prompt)) return prompt;
  const p = prompt.replace(/\b(?:(?:basketball|football|soccer|sports?|team|athletic|volleyball|handball)[- ])+(?:jersey|uniform|kit)\b|\bjersey\b/gi, "plain unprinted sports tank top")
    .replace(/(?<!unprinted )(?<!plain )\b(t-?shirt|hoodie|sweatshirt|sweater|tracksuit|baseball cap|sneakers|backpack)\b/gi, "plain unprinted $1");
  // Seuls comptent les yeux d'une personne : ceux de son chien ne doivent pas annuler le rappel.
  const animal = (i: number) => /^(?:dog|cat|puppy|kitten|horse|bird|rabbit|lion|fox|wolf|bear|animal|pet)$/i.test([...prompt.slice(0, i).matchAll(/\b(?:wom[ae]n|m[ae]n|girl|boy|teen\w*|child|person|lady|player|dog|cat|puppy|kitten|horse|bird|rabbit|lion|fox|wolf|bear|animal|pet)\b/gi)].at(-1)?.[0] ?? "");
  const yeux = new Set([...prompt.matchAll(YEUX)].filter((m) => !animal(m.index)).map((m) => m[1].toLowerCase().replace("gray", "grey")));
  const couleurs = new Set([...yeux].map((y) => y.split(/[- ]/).at(-1)));
  const tete = [couleurs.size === 1 ? `Clearly visible ${[...yeux].sort((a, b) => b.length - a.length)[0]} eyes.` : "", /unprinted|wearing|cloth|outfit|dress|shirt/i.test(p) ? "Plain solid-color clothing without any print, number or logo." : ""].filter(Boolean).join(" ");
  return `${tete} ${p}`.trim().slice(0, 1700);
}

/** Produit l'image (JPEG) avec FLUX sur Cloudflare. */
async function genererUneFois(prompt: string, opts: { fetchImpl?: typeof fetch } = {}): Promise<Uint8Array> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/run/${IMAGE_MODEL}`;
  const doFetch = opts.fetchImpl ?? ((u: string | URL | Request, init?: RequestInit) => safeFetch(String(u), init ?? {}, ["api.cloudflare.com"], undefined, 60_000));
  const res = await doFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("CLOUDFLARE_API_TOKEN")}` },
    body: JSON.stringify({ prompt: soignerImage(prompt), steps: 8 }),   // 8 = qualité maximale de FLUX schnell
    signal: AbortSignal.timeout(55_000),
  });
  if (!res.ok) throw await echecImage(res);
  const b64 = (await res.json())?.result?.image;
  if (typeof b64 !== "string" || b64.length < 1000) throw new Error("image : réponse inattendue");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/**
 * Aura Recovery pour les images : une seule reprise, et seulement si la même demande peut réussir l'instant d'après (service muet, erreur 5xx,
 * surcharge passagère, image illisible). Jamais après un refus ou une réserve vide, ni quand le premier essai a déjà pris trop de temps.
 */
export async function reprendreImage(essai: () => Promise<Uint8Array>, pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Promise<Uint8Array> {
  const debut = Date.now();
  try { return await essai(); } catch (e) {
    const statut = Number(/HTTP (\d{3})/.exec(e instanceof Error ? e.message : "")?.[1]);
    if (e instanceof ImagesEpuisees || statut && statut !== 408 && statut !== 429 && statut < 500 || Date.now() - debut > 25_000) throw e;
    await pause(statut === 429 ? 1500 : 500);
    try { const r = await essai(); console.log("aura-reprise", JSON.stringify([{ outil: "image", issue: "reparee" }])); return r; } catch (z) { console.log("aura-reprise", JSON.stringify([{ outil: "image", issue: "arretee" }])); throw z; }
  }
}
type OptsImage = { fetchImpl?: typeof fetch; pause?: (ms: number) => Promise<void> };
export const generateImage = (prompt: string, opts: OptsImage = {}): Promise<Uint8Array> => reprendreImage(() => genererUneFois(prompt, opts), opts.pause);
export const imageDepuis = (prompt: string, reference: string, opts: OptsImage = {}): Promise<Uint8Array> => reprendreImage(() => imageDepuisUneFois(prompt, reference, opts), opts.pause);
