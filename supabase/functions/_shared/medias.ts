// Images et vidéos demandées dans la conversation : reconnaître la demande, sa suite (« plutôt en noir et blanc », « vas-y »),
// et préparer le film que l'application fabrique ensuite dans la réponse (images, voix, montage).
import { demandeCode } from "./code.ts";
import { IMAGE_REQUEST } from "./images.ts";
import { STYLES } from "./production.ts";

const V = "(?:cr[ée]e[rz]?|fais|faire|faites|g[ée]n[èée]re[rz]?|produis|produire|produisez|r[ée]alise[rz]?|[ée]cris|[ée]crire|[ée]crivez|tourne[rz]?|monte[rz]?|imagine[rz]?|pr[ée]pare[rz]?|(?:je |j['’])?(?:veux|voudrais|aimerais|ai besoin d['’])|make|create|produce|generate|write|i want)";
const FILM = "(?:dessins? anim[ée]s?|films?|courts?[- ]m[ée]trages?|pubs?|publicit[ée]s?|clips?|vid[ée]os?|[ée]pisodes?|sc[ée]narios?|spots?|bandes?[- ]annonces?|cartoons?|movies?|commercials?|trailers?)";
// Entre le verbe et le nom : un article et au plus deux adjectifs. « Fais un résumé DU film » ou « une recherche SUR le film » n'en sont pas.
const DEMANDE = new RegExp(`(?<!\\p{L})${V}(?:[- ](?:moi|nous|me|us))?\\s*(?:(?:un|une|le|la|mon|ma|notre|ce|cette|des|du|an?|the|my)\\s+)?(?:(?!(?:sur|du|de|des|pour|avec|dans)(?!\\p{L})|r[ée]sum|liste|titre|quiz|lecteur|page|site|musique|affiche|image|photo|logo|texte|fiche|avis|critique)[\\p{L}'’-]+\\s+){0,2}${FILM}(?!\\p{L})`, "iu");
const EN_FILM = new RegExp(`(?<!\\p{L})(?:fais[- ](?:en|la|le|moi)|transforme|mets|adapte|raconte|turn)(?!\\p{L})[^.?!\\n]{0,60}\\b(?:une?|en|into|a)\\s+${FILM}(?!\\p{L})`, "iu");
const QUESTION = /^\s*(comment|pourquoi|combien|quel(le)?s?|qui|o[uù]|quand|est-ce que (c'est|le|la|les)|c'est quoi|connais|how|why|what|which|who)(?!\p{L})/iu;
/** Ses propres photos ou vidéos à assembler. */
const SES_FICHIERS = /(?<!\p{L})(mes|nos|ces|my|our)\s+(?:propres\s+|\d+\s+)?(photos?|images?|vid[ée]os?|clips?|s[ée]quences?|rushs?)(?!\p{L})/iu;
const ASSEMBLER = /(?<!\p{L})(monte[rz]?|montage|assemble[rz]?|diaporama|vid[ée]o|film|clip|slideshow|edit)(?!\p{L})/iu;

export const demandeMontage = (m: string) => SES_FICHIERS.test(m) && ASSEMBLER.test(m) && !QUESTION.test(m) && !/(traduis|transcri|r[ée]sume)/i.test(m);
export const demandeFilm = (m: string) => !QUESTION.test(m) && !demandeCode(m) && (DEMANDE.test(m) || EN_FILM.test(m));

const SUITE = /(?<!\p{L})(disons|plut[oô]t|(?:une|un) autres?|encore (?:une|un)|refais|refaire|recommence|r[ée]essaye?|vas[- ]?y|allez[- ]?y|change[rz]?|modifie[rz]?|ajoute[rz]?|rajoute|enl[èe]ve[rz]?|retire[rz]?|remplace[rz]?|mets|agrandis|am[ée]liore|m[êe]me (?:image|chose|sc[èe]ne|personnage)|(?:une|un|celle|celui) (?:qui|avec|sans|o[uù]|plus|en)|plus (?:de |d['’])?(?:clair|sombre|r[ée]aliste|grand|petit|color|lumi|beau|belle)\p{L}*|en (?:noir|couleurs?|bleu|rouge|vert|jaune|blanc|rose|aquarelle|manga|dessin|3d|style)|sans (?:le|la|les|texte)|another|again|instead|change|add|remove|redo)(?!\p{L})/iu;
const REFUS_IMAGE = /(personne[s]? r[ée]elle|cr[ée]er (?:cette |ce type d['’]|l['’]|d['’])?image|pr[ée]parer cette image|cr[ée]ations d['’]images|images du jour ont d[ée]j[àa]|r[ée]ussi [àa] cr[ée]er l['’]image)/i;
type Avant = { aura: string; personne: string };
export const auraVientDImage = (a: Avant) => /\]\(aura-file:/.test(a.aura) || (IMAGE_REQUEST.test(a.personne) && !demandeFilm(a.personne) && REFUS_IMAGE.test(a.aura));
const courte = (m: string) => m.trim().split(/\s+/).length <= 60 && !QUESTION.test(m) && !demandeCode(m);
/** « Disons une qui me ressemble », « en noir et blanc », « vas-y » juste après une image : c'est encore une image. */
export const suiteImage = (m: string, a: Avant) => auraVientDImage(a) && courte(m) && (SUITE.test(m) || /^\s*(avec|en|sans)\s/i.test(m) || VERBE_IMAGE.test(m) && /(?<!\p{L})(personnages?|h[ée]ros|h[ée]ro[ïi]nes?)(?!\p{L})/iu.test(m) && !TEXTE_VOULU.test(m));
/** « Change la fin », « plus court » juste après un film. */
export const suiteFilm = (m: string, a: Avant) => /^```film\s*$/m.test(a.aura) && courte(m) && (SUITE.test(m) || /plus (court|long|dr[ôo]le|triste)|[ée]pisode|la suite|suivante?/i.test(m));
/** « Leurs images », « les personnages », « la série que j'ai demandée » : la demande n'a de sens qu'avec ce qui a été dit avant. */
export const renvoieAvant = (m: string) => /(?<!\p{L})(leurs?|eux|ses|ceux|celles?|celui|t['’]en|s['’]en|(?:ce|cet|cette|ces|les|des|le|la|ton|tes|mon|ma|mes|nos|notre) (?:m[êe]mes? )?(?:personnages?|h[ée]ros|histoires?|s[ée]ries?|sc[ée]narios?|concepts?|mod[èe]les?|id[ée]es?)|que j['’]ai (?:demand|d[ée]cri|dit)\p{L}*|(?:deuxi[èe]me|prochain|premier) [ée]pisode)(?!\p{L})/iu.test(m);
/** « Crée l'épisode suivant », « épisode 2 », « un nouvel épisode ». */
export const episodeSuivant = (m: string) => courte(m) && /(?<!\p{L})(?:[ée]pisode\s+(?:suivant|\d+|deux|trois|quatre|cinq)|(?:prochain|nouvel|autre|deuxi[èe]me|second|troisi[èe]me|quatri[èe]me|\d+\s?e|\d+[èe]me)\s+[ée]pisode|next episode)(?!\p{L})/iu.test(m);
export type FilmLu = { style: string; duree: number; format: "16:9" | "9:16" | "1:1"; personnages: { nom: string; apparence_en: string }[] };
/** Le film déjà donné dans la conversation : ses réglages et l'apparence de ses personnages. */
export function lireFilm(t: string): FilmLu | null {
  try {
    const j = JSON.parse(/```film\n([\s\S]*?)\n```/.exec(t)?.[1] ?? "");
    const personnages = (Array.isArray(j.personnages) ? j.personnages : []).filter((p: unknown): p is Record<string, unknown> => typeof p === "object" && p !== null).slice(0, 6)
      .map((p: Record<string, unknown>) => ({ nom: String(p.nom ?? "").slice(0, 60), apparence_en: String(p.apparence_en ?? "").slice(0, 300) }));
    return { style: STYLES[j.style] ? j.style : "dessin-anime-3d", duree: Math.min(90, Math.max(20, Number(j.duree) || 30)), format: ["9:16", "1:1"].includes(j.format) ? j.format : "16:9", personnages };
  } catch { return null; }
}
/** La suite garde le style, la durée et le format du film précédent, sauf ce que la personne change. */
export function reglagesSuite<T extends { style: string; duree: number; format: "16:9" | "9:16" | "1:1" }>(m: string, r: T, avant: FilmLu | null): T {
  if (!avant) return r;
  const dit = reglagesFilm(m), defaut = reglagesFilm("");
  return { ...r, style: dit.style !== defaut.style ? dit.style : avant.style, duree: dit.duree !== defaut.duree ? dit.duree : avant.duree, format: dit.format !== defaut.format ? dit.format : avant.format };
}
/** « Deux épisodes » : une vidéo à la fois ; la suivante se demande ensuite. */
export const plusieursEpisodes = (m: string) => /(?<!\p{L})(deux|trois|quatre|cinq|[2-9]|plusieurs|des|two|three)\s+(?:\p{L}+\s+)?([ée]pisodes?|vid[ée]os?|films?)(?!\p{L})/iu.test(m);

/** Une image est jointe : la personne en veut-elle une autre à partir d'elle ? (« d'autres modèles comme ça », « change le fond ») */
const VERBE_IMAGE = /(?<!\p{L})(g[ée]n[èée]re[rz]?|cr[ée]e[rz]?|fais|faire|faites|propose[rz]?|modifie[rz]?|change[rz]?|transforme[rz]?|refais|refaire|enl[èe]ve[rz]?|retire[rz]?|remplace[rz]?|mets|mettre|ajoute[rz]?|am[ée]liore[rz]?|redessine|colorie|inspire|make|create|generate|change|edit|remove|replace|add)(?!\p{L})/iu;
const OBJET_IMAGE = /(?<!\p{L})(images?|photos?|visuels?|logos?|affiches?|flyers?|dessins?|illustrations?|fond|arri[èe]re[- ]plan|d[ée]cor|couleurs?|style|mod[èe]les?|versions?|variantes?|designs?|exemplaires?|pareil(?:le)?s?|semblables?|similaires?|(?:comme|[àa] partir de) (?:[çc]a|cela|celle|celui|cette)|background|picture|like this)(?!\p{L})/iu;
const TEXTE_VOULU = /(?<!\p{L})(lettre|cv|contrat|texte|r[ée]sum[ée]|tableau|excel|word|pdf|message|courrier|description|l[ée]gende|traduction|code|html|site|page)(?!\p{L})/iu;
export const imageDepuisJointe = (m: string, document: boolean) => !QUESTION.test(m) && !demandeCode(m) && !TEXTE_VOULU.test(m) && VERBE_IMAGE.test(m) && OBJET_IMAGE.test(m)
  && (!document || /(?<!\p{L})(image|photo|visuel|logo|affiche|flyer|dessin|illustration)s?(?!\p{L})/iu.test(m));
/** « Trois modèles », « d'autres versions » : plusieurs images, trois au plus. */
export const combienImages = (m: string) => /(?<!\p{L})(trois|three|[3-9]|quatre|cinq|plusieurs|several)\s+(?:autres? |nouve\p{L}+ )?(images?|photos?|mod[èe]les?|versions?|variantes?|logos?|affiches?|visuels?|propositions?|designs?)/iu.test(m) ? 3
  : /(?<!\p{L})(deux|two|2|d['’]autres|des)\s+(?:autres? |nouve\p{L}+ )?(images?|photos?|mod[èe]les?|versions?|variantes?|logos?|affiches?|visuels?|propositions?|designs?)/iu.test(m) ? 2 : 1;

/** Style, durée et format demandés en toutes lettres. */
export function reglagesFilm(m: string): { style: string; duree: number; format: "16:9" | "9:16" | "1:1" } {
  const style = /r[ée]aliste|vrai film|cin[ée]ma|documentaire|realistic/i.test(m) ? "realiste" : /manga|anime\b|japonais/i.test(m) ? "manga" : /aquarelle|livre illustr|watercolor/i.test(m) ? "aquarelle"
    : /\b2d\b|cartoon/i.test(m) ? "dessin-anime-2d" : /\b(pub|pubs|publicit[ée]|spot|commercial)\b/i.test(m) ? "publicite" : /dessins? anim|enfant|\b3d\b/i.test(m) ? "dessin-anime-3d" : /\b(film|court[- ]m[ée]trage|bande[- ]annonce|movie)/i.test(m) ? "realiste" : "dessin-anime-3d";
  const d = /(\d{1,3})\s*(s\b|sec|seconde|min\b|minute)/i.exec(m), une = /\b(une|one) minute/i.test(m);
  const duree = d ? Number(d[1]) * (/^min/i.test(d[2]) ? 60 : 1) : une ? 60 : 30;
  const format = /vertical|tiktok|story|stories|reels?\b|shorts?\b|9[:/]16|whatsapp|statut/i.test(m) ? "9:16" : /carr[ée]|1:1|square/i.test(m) ? "1:1" : "16:9";
  return { style: STYLES[style] ? style : "dessin-anime-3d", duree: Math.min(90, Math.max(20, duree)), format };
}
/** Un scénario seul se lit d'abord ; un film demandé se fabrique tout de suite. */
export const scenarioSeul = (m: string) => /sc[ée]nario/i.test(m) && !/\b(film|vid[ée]o|dessins? anim|clip|pub)/i.test(m);

type Scenario = { titre: string; resume: string; personnages: { nom: string; apparence_en?: string }[]; scenes: { lieu: string; action: string; narration: string; image_en: string }[] };
export function texteFilm(sc: Scenario, r: { style: string; duree: number; format: string; langue: string; auto: boolean }): string {
  const propre = JSON.stringify({ ...r, titre: sc.titre, personnages: sc.personnages.map((p) => ({ nom: p.nom, apparence_en: p.apparence_en ?? "" })), scenes: sc.scenes }).replaceAll("`", "'");
  return `**${sc.titre.replace(/[*`\n]/g, " ").trim()}**\n\n${sc.resume.replace(/```/g, "")}\n\n\`\`\`film\n${propre}\n\`\`\``;
}
/** « Tu peux générer des images ? » : une question sur Aura, sans sujet à dessiner. */
export const demandeCapacite = (m: string) => /^\s*(?:(?:salut|bonjour|bonsoir|aura|dis|dis-moi)[\s,!]+)*(?:est[- ]ce que )?(?:tu|vous|aura)?\s*(?:peux|peut|pouvez|sais|sait|savez|es capable de)[- ]*(?:tu|vous)?\s*(?:aussi |me |nous )?(?:g[ée]n[ée]rer|cr[ée]er|faire|dessiner|produire|generate|create|make)\s+(?:(?:des|de|les|d['’]|et|ou|aussi|and|or|,)\s*)*(?:(?:images?|photos?|vid[ée]os?|films?|dessins?(?: anim[ée]s?)?|logos?|affiches?|sc[ée]narios?|videos?|movies?)\s*(?:(?:des|de|les|d['’]|et|ou|aussi|and|or|,)\s*)*)+[?!.\s]*$/iu.test(m);
export const REPONSE_CAPACITE = `Oui, ici même dans la conversation. Dites-moi simplement ce que vous voulez :

- **Une image** : « Crée une photo d'une couturière dans son atelier »
- **Une vidéo ou un dessin animé** : « Crée un dessin animé de 30 secondes sur un lion qui partage »
- **À partir d'une photo jointe** : « Fais-moi deux autres modèles comme celui-ci »

Les vidéos sont faites d'images animées, avec une voix qui raconte. Que voulez-vous créer ?`;

/** Ce que le modèle de conversation relit : ni le détail technique d'un film, ni l'adresse d'une image. */
export const alleger = (t: string) => t.replace(/```film\n[\s\S]*?```/g, "[Vidéo préparée dans la conversation]").replace(/```montage\n[\s\S]*?```/g, "[Outil de montage affiché]").replace(/!\[([^\]]*)\]\(aura-file:[^)]*\)/g, "[Image créée : $1]");

export const CAPACITES = `L'application crée images, vidéos, musiques, objets 3D et documents ; ne le nie jamais. Si on en veut, propose « Crée une image de… » ou « Crée une vidéo sur… ».`;
