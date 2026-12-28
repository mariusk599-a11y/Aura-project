// Images et vidéos demandées dans la conversation : reconnaître la demande, sa suite (« plutôt en noir et blanc », « vas-y »),
// et préparer le film que l'application fabrique ensuite dans la réponse (images, voix, montage).
import { deballer } from "./fichiers.ts";
import { demandeCode } from "./code.ts";
import { IMAGE_REQUEST } from "./images.ts";
import { STYLES, type Voix } from "./production.ts";

const V = "(?:cr[ée]e[rz]?|fais|faire|faites|g[ée]n[èée]re[rz]?|produis|produire|produisez|r[ée]alise[rz]?|[ée]cris|[ée]crire|[ée]crivez|tourne[rz]?|monte[rz]?|imagine[rz]?|pr[ée]pare[rz]?|(?:je |j['’])?(?:veux(?![- ]tu)|voudrais|aimerais|ai besoin d['’])|make|create|produce|generate|write|i want)";
const FILM = "(?:dessins? anim[ée]s?|films?|courts?[- ]m[ée]trages?|pubs?|publicit[ée]s?|clips?|vid[ée]os?|[ée]pisodes?|sc[ée]narios?|spots?|bandes?[- ]annonces?|cartoons?|movies?|commercials?|trailers?)";
// Entre le verbe et le nom : un article et au plus deux adjectifs. « Fais un résumé DU film » ou « une recherche SUR le film » n'en sont pas.
const DEMANDE = new RegExp(`(?<!\\p{L})${V}(?:[- ](?:moi|nous|me|us))?\\s*(?:(?:un|une|le|la|mon|ma|notre|ce|cette|des|du|an?|the|my)\\s+)?(?:(?!(?:sur|du|de|des|pour|avec|dans)(?!\\p{L})|r[ée]sum|liste|titre|quiz|lecteur|page|site|musique|affiche|image|photo|logo|texte|fiche|avis|critique)[\\p{L}'’-]+\\s+){0,2}${FILM}(?!\\p{L})`, "iu");
const EN_FILM = new RegExp(`(?<!\\p{L})(?:fais[- ](?:en|la|le|moi)|transforme|mets|adapte|raconte|turn)(?!\\p{L})[^.?!\\n]{0,60}\\b(?:une?|en|into|a)\\s+${FILM}(?!\\p{L})`, "iu");
const QUESTION = /^\s*(comment|pourquoi|combien|quel(le)?s?|qui|o[uù]|quand|est-ce que (c'est|le|la|les)|c'est quoi|connais|how|why|what|which|who)(?!\p{L})/iu;
/** Ses propres photos ou vidéos à assembler. */
const SES_FICHIERS = /(?<!\p{L})(mes|nos|ces|my|our)\s+(?:propres\s+|\d+\s+)?(photos?|images?|vid[ée]os?|clips?|s[ée]quences?|rushs?)(?!\p{L})/iu;
const ASSEMBLER = /(?<!\p{L})(monte[rz]?|montage|assemble[rz]?|diaporama|vid[ée]o|film|clip|slideshow|edit)(?!\p{L})/iu;

export const demandeMontage = (m: string) => !(demandeFilm(m) && (veutMouvement(m) || /(?<!\p{L})(?:histoire|narrat\p{L}+|voix|racont\p{L}+)(?!\p{L})/iu.test(m))) && SES_FICHIERS.test(m) && ASSEMBLER.test(m) && !QUESTION.test(m) && !/(traduis|transcri|r[ée]sume)/i.test(m);
/** « Tu aurais dû me demander avant » : un reproche, pas une nouvelle commande. */
export const reproche = (m: string) => /(?<!\p{L})(?:ce n['’]est pas normal|c['’]est pas normal|j['’]aura(?:is|i) (?:aim[ée]|voulu|pr[ée]f[ée]r[ée]) que|je voulais que tu|tu aura(?:is|i)t? d[uû]|c['’]est [àa] toi de|sans me demander|tu ne m['’]as (?:pas|rien) demand[ée]|tu m['’]as (?:pas|rien) demand[ée]|je ne t['’]ai (?:pas|rien) demand[ée])(?!\p{L})/iu.test(m);
/** Le reproche porte sur les questions qu'Aura n'a pas posées. */
export const reprocheSansQuestion = (m: string) => reproche(m) && /demand|question|pr[ée]cis|information|caract[ée]ristique|d[ée]tail/i.test(m);
export const demandeFilm = (m: string) => !QUESTION.test(m) && !reproche(m) && !demandeCode(m) && (DEMANDE.test(m) || EN_FILM.test(m) || SANS_VERBE.test(m) && !/\?|(?<!\p{L})(?:regarde\p{L}*|voir|vue?|trouv\p{L}*|conseill\p{L}*|existe|est|sont|dure|p[èe]se)(?!\p{L})/iu.test(m));
/** « Une vidéo dynamique, lance », « un dessin animé sur un lion » : une commande sans verbe. */
const SANS_VERBE = /^\s*(?:(?:bonjour|bonsoir|salut|aura|ok|alors|maintenant)[\s,!.]+)*(?:une?|a)\s+(?:(?:petite?|courte?|belle|beau|nouvelle?|mini)\s+)?(?:vid[ée]o|dessin anim[ée]|clip|pub(?:licit[ée])?)(?!\p{L})(?:\s+(?:avec|sur|pour|de|d['’]|o[uù]|en|dynamique|r[ée]aliste|dr[ôo]le|courte?|verticale?|publicitaire)|\s*[,.!:]|\s*$)/iu;

const SUITE = /(?<!\p{L})(disons|plut[oô]t|(?:une|un) autres?|encore (?:une|un)|refais|refaire|recommence|r[ée]essaye?|vas[- ]?y|allez[- ]?y|change[rz]?|modifie[rz]?|ajoute[rz]?|rajoute|enl[èe]ve[rz]?|retire[rz]?|remplace[rz]?|mets|agrandis|am[ée]liore|m[êe]me (?:image|chose|sc[èe]ne|personnage)|(?:une|un|celle|celui) (?:qui|avec|sans|o[uù]|plus|en)|plus (?:de |d['’])?(?:clair|sombre|r[ée]aliste|grand|petit|color|lumi|beau|belle)\p{L}*|en (?:noir|couleurs?|bleu|rouge|vert|jaune|blanc|rose|aquarelle|manga|dessin|3d|style)|sans (?:le|la|les|texte)|another|again|instead|change|add|remove|redo)(?!\p{L})/iu;
const REFUS_IMAGE = /(personne[s]? r[ée]elle|cr[ée]er (?:cette |ce type d['’]|l['’]|d['’])?image|pr[ée]parer cette image|cr[ée]ations d['’]images|images du jour ont d[ée]j[àa]|r[ée]ussi [àa] cr[ée]er l['’]image)/i;
type Avant = { aura: string; personne: string };
export const auraVientDImage = (a: Avant) => /\]\(aura-file:/.test(a.aura) || (IMAGE_REQUEST.test(a.personne) && !demandeFilm(a.personne) && REFUS_IMAGE.test(a.aura));
const courte = (m: string) => m.trim().split(/\s+/).length <= 60 && !QUESTION.test(m) && !demandeCode(m);
/** « Disons une qui me ressemble », « en noir et blanc », « vas-y » juste après une image : c'est encore une image. */
export const suiteImage = (m: string, a: Avant) => auraVientDImage(a) && courte(m) && (SUITE.test(m) || /^\s*(avec|en|sans)\s/i.test(m) || VERBE_IMAGE.test(m) && /(?<!\p{L})(personnages?|h[ée]ros|h[ée]ro[ïi]nes?)(?!\p{L})/iu.test(m) && !TEXTE_VOULU.test(m));
const NOM_IMAGE = "(?:logos?|images?|illustrations?|dessins?|visuels?|portraits?|affiches?|ic[ôo]nes?)", CREER = "(?:cr[ée]e|fais|faire|g[ée]n[èée]re|dessine|r[ée]alise|montre|affiche|envoie|donne)[rz]?";
const RECLAME = new RegExp(`(?<!\\p{L})(?:${CREER}[- ](?:le|la|les)(?:[- ]moi)?(?=\\s*(?:$|[.!,;]|(?:donc|maintenant|vite|stp|svp|alors|et|tout de suite|s['’]il)(?!\\p{L})))|(?:montre|envoie|donne|affiche)[rz]?[- ](?:moi )?(?:le |la |les |l['’]|ton |mon |une? )${NOM_IMAGE}(?!\\p{L})|(?:vois|re[çc]ois|re[çc]u|a) (?:pas|rien|aucune?)(?!\\p{L})(?=\\s*(?:$|[.!,;]|(?:le |la |les |l['’]|de |d['’]|ton |mon )?${NOM_IMAGE}))|o[uù] (?:est|sont) (?:le |la |les |l['’]|mon |ton )?${NOM_IMAGE})`, "iu");
const ACCORD = /^\s*(?:(?:oui|ok|okay|d['’]accord|vas[- ]?y|allez[- ]?y|go|parfait|bien s[ûu]r|yes|c['’]est bon|je valide|valid[ée])[\s,!.]*)+(?:maintenant|merci|stp|svp)?[\s!.]*$/i;
const PROPOSE = new RegExp(`(?:cr[ée]|montr|g[ée]n[ée]r|dessin|r[ée]alis|exemple)[^.!?\\n]{0,80}${NOM_IMAGE}(?!\\p{L})|${NOM_IMAGE}(?!\\p{L})[^.!?\\n]{0,80}(?:pr[êe]t|cr[ée]|montr)`, "iu");
/** Une image a été demandée et n'est jamais venue : « crée-le maintenant », « oui », « je ne le vois pas » la réclament encore. */
export function imageDue(m: string, echanges: { role: string; content: string }[]): boolean {
  if (m.trim().split(/\s+/).length > 30 || demandeCode(m) || demandeFilm(m)) return false;
  const fil = echanges.slice(-24), venue = fil.findLastIndex((x) => x.role === "assistant" && /\]\(aura-file:|^```(?:film|application|montage)\s*$/m.test(x.content));
  const reste = fil.slice(venue + 1);
  if (!reste.some((x) => x.role === "user" && IMAGE_REQUEST.test(x.content) && !demandeFilm(x.content) && !demandeCode(x.content))) return false;
  const aura = reste.at(-1)?.role === "assistant" ? reste.at(-1)!.content : "";
  return RECLAME.test(m) && !/(?<!\p{L})(?:code|texte|liste|prix|recette|tableau|document|fichier)(?!\p{L})/iu.test(m) || ACCORD.test(m) && PROPOSE.test(aura);
}
/** « Montre-moi ces 3 interfaces en image » : Aura vient de décrire plusieurs idées, la personne veut les voir pour choisir. Elles n'existent nulle part : il faut les créer. */
export function idees(m: string, avant: string): boolean {
  const n = (avant.match(/^\s*(?:#{1,4}\s*)?(?:\*\*)?\s*[1-9][.)]\s+\S/gm) ?? []).length; if (n < 2 || m.trim().split(/\s+/).length > 30 || demandeCode(m) || demandeFilm(m)) return false;
  return /(?<!\p{L})(?:montre\p{L}*|(?:fais|faites|laisse)[- ](?:moi |les |nous )*voir|(?:veux|voudrais|peux|aimerais)\p{L}*[^.?!]{0,20} voir|dessine\p{L}*|cr[ée]e\p{L}*|g[ée]n[èe]re\p{L}*|show)(?!\p{L})/iu.test(m)
    && /(?<!\p{L})(?:ces|c['’](?:est|es)|ses|les|chacune?|tes|vos|the|these|those)(?!\p{L})(?: (?:deux|trois|quatre|[2-4]|two|three|m[êe]mes?))?(?: (?:\p{L}+ ){0,1}?)?\s*(?:interfaces?|styles?|id[ée]es?|fonds?|directions?|propositions?|mod[èe]les?|designs?|exemples?|options?|versions?|maquettes?|logos?|visuels?|ideas?)(?!\p{L})/iu.test(m)
    && !/(?<!\p{L})(?:vraies?|existantes?|internet|web|code|texte|tableau|liste)(?!\p{L})/iu.test(m);
}
/** « Je n'arrive pas à entrer dans l'image », « comment l'agrandir ? » : le vrai geste, jamais une supposition. */
export const veutOuvrir = (m: string, echanges: { role: string; content: string }[]): boolean => m.length <= 200 && !IMAGE_REQUEST.test(m)
  && /(?<!\p{L})(?:ouvr\p{L}+|agrandi\p{L}*|zoom\p{L}*|entrer|rentrer|voir (?:l['’]image |la photo |la vid[ée]o |les? |la )?en (?:plus )?grand|plein [ée]cran|cliquer|open|enlarge)(?!\p{L})/iu.test(m)
  && !/(?<!\p{L})(?:boutique|magasin|compte|studio|entreprise|commerce|cha[îi]ne|galerie|[ée]cole)(?!\p{L})/iu.test(m) && (/(?<!\p{L})(?:l['’]|(?:la|les|cette|ces|ta|tes|ma|mes|une|the|this|these|my) )(?:images?|photos?|vid[ée]os?|videos?|pictures?)(?!\p{L})/iu.test(m) || /(?<!\p{L})(?:dedans|dessus|l['’]?(?:ouvrir|agrandir)|zoomer)(?!\p{L})/iu.test(m)) && echanges.slice(-6).some((x) => /\]\(aura-file:|📎|^```film\s*$/m.test(x.content));
export const REPONSE_OUVRIR = "Touchez l'image : elle s'ouvre en grand.\n\n- **Zoomer** : écartez deux doigts, ou touchez deux fois de suite.\n- **Passer à la suivante** : glissez vers la gauche ou la droite.\n- **La garder** : la flèche vers le bas, en haut de l'écran.\n\nUne vidéo que vous avez envoyée s'ouvre de la même façon. Si rien ne s'ouvre, fermez l'application et rouvrez-la : elle utilise encore une ancienne version.";
export const REPONSE_OUVRIR_EN = "Tap the image and it opens full screen. Pinch or double-tap to zoom, swipe for the next one, and use the down arrow to save it. If nothing opens, close the app and open it again: it is still on an older version.";

/** Aucun modèle n'a pu répondre : la phrase dite dans chaque langue (langue.ts, fiches.ts). */
export const PANNE_IA = /services d'intelligence artificielle que j'utilise ne sont pas disponibles|AI services I rely on are unavailable|Votre application n'est pas terminée|Your app is not finished/;
const REPRENDS = /^\s*(?:(?:ok|oui|allez|bon|alors|aura|yes|please|stp|et)[\s,!.]+)*(?:r[ée]pond\p{L}*|contin\p{L}+|repren\p{L}+|poursui\p{L}+|r[ée]+s+a\p{L}*|recommen\p{L}+|vas[- ]?y|alors|oui|ok|answer|go on|go ahead|resume|retry|try again)(?:[- ](?:moi|le|la|me|it|juste|maintenant|now|l['’]application|la construction))*[\s.!?]*$/iu;
/** « Pourquoi tu t'es arrêté ? », « quel serveur ? » peu après une panne : la vraie raison, jamais une invention. */
export const questionPanne = (m: string, echanges: { role: string; content: string }[]): boolean =>
  echanges.slice(-6).some((x) => x.role === "assistant" && PANNE_IA.test(x.content)) && m.length <= 200 && /(?<!\p{L})(?:arr[êe]t\p{L}*|bloqu\p{L}*|en panne|serve(?:u?r)s?|pas (?:r[ée]pondu|fini|termin[ée])|stopped|why did you stop|server)(?!\p{L})/iu.test(m);
export const CONSIGNE_PANNE = "(Vraie raison de l'arrêt : le service gratuit d'intelligence artificielle utilisé par Aura a dépassé le temps permis ou sa limite du jour, et le travail en cours n'a pas été gardé. Dis-le en une ou deux phrases simples, présente des excuses, et propose de reprendre en écrivant « continue ». N'invente aucune autre raison ni aucun nom de serveur ou de matériel ; si on demande lequel, réponds que ce sont des services d'IA gratuits en ligne. N'écris ni code ni plan.)";
/** « On réessaie » juste après une image ou une vidéo manquée : c'est la demande d'avant qu'il faut refaire. */
export const aRefaire = (m: string, echanges: { role: string; content: string }[]): string | null => {
  const [p, a] = echanges.slice(-2);
  if (p?.role === "user" && a?.role === "assistant" && PANNE_IA.test(a.content) && REPRENDS.test(m)) return p.content;
  return p?.role === "user" && a?.role === "assistant" && /^Je n'ai pas réussi à (?:écrire ce scénario|créer l'image)/.test(a.content) && !p.content.includes("📎")
    && /^\s*(?:(?:ok|oui|allez|bon|d['’]accord|stp)[\s,]+)*(?:(?:on|je|tu peux|peux[- ]tu|il faut)\s+)?(?:r[ée]+s+a\p{L}*|recommen\p{L}+|retent\p{L}+|refai\p{L}+|encore|essa[iy]\p{L}* encore|try again|retry)(?:[- ]?(?:le|la|moi))?(?:\s+(?:encore|stp|svp|maintenant|une fois|s['’]il (?:te|vous) pla[îi]t))*[\s.!?]*$/iu.test(m) ? p.content : null;
};
/** « Crée LE logo » : l'image dont on vient de parler. */
export const imageDite = (m: string) => IMAGE_REQUEST.test(m) && new RegExp(`(?<!\\p{L})(?:le |la |les |l['’]|ce |cette |ces |mon |ma |notre |votre |ton )${NOM_IMAGE}(?!\\p{L})`, "iu").test(m);
/** Une nouvelle vidéo, sans rapport avec la précédente : l'ancienne histoire ne doit pas revenir. */
export const nouveauFilm = (m: string) => AUTRE_FILM.test(m) || demandeFilm(m) && !renvoieAvant(m) && !episodeSuivant(m) && !/plus (?:court|long)|(?<!\p{L})m[êe]mes?(?!\p{L})/iu.test(m);
const AUTRE_FILM = /^\s*(?:(?:et|ok|oui|non|fais|fais[- ](?:moi|en)|je veux|donne[- ]moi)[\s,]+){0,2}une? autre(?:\s+(?:vid[ée]o|film|histoire|dessin anim[ée]))?[\s!.]*$/i;
export const autreFilm = (m: string, a: Avant) => /^```film\s*$/m.test(a.aura) && AUTRE_FILM.test(m);
/** « Que ce soit moi qui propose » : la personne veut décider elle-même. */
export const veutDecider = (m: string) => /(?:soit|sera|est|c['’]est) (?:à )?moi (?:qui|de)|laisse[- ]moi (?:te )?(?:propos|chois|d[ée]cid|expliqu|d[ée]cri)|je (?:vais|veux) te (?:propos|d[ée]cri|expliqu|dire)/i.test(m) && /vid[ée]o|film|dessin anim|histoire/i.test(m);
/** Qui fournit les images, si la personne l'a dit : les siennes, de vrais extraits, ou des images créées. Sinon, Aura le lui demande. */
export const imagesDites = (m: string): "perso" | "filmees" | "creees" | null =>
  /(?<!\p{L})(?:mes|nos|ma|mon)\s+(?:propres?\s+)?(?:images?|photos?|vid[ée]os?|extraits?|clips?)(?!\p{L})/iu.test(m) ? "perso"
  : /extraits? film|vrai(?:e?s)? (?:personnes?|gens|extraits?|images? film)|film[ée]e?s (?:pour de )?vrai/iu.test(m) ? "filmees"
  : /dessins? anim|(?<!\p{L})(?:manga|aquarelle|3d|2d|cartoon)(?!\p{L})|(?:images?|personnages?) (?:cr[ée]{2}\p{L}*|g[ée]n[ée]r[ée]\p{L}*|invent[ée]\p{L}*|imaginaires?)|cr[ée]e[rz]?[- ](?:les|des|tes|vos) images/iu.test(m) ? "creees" : null;
/** Du mouvement plutôt que des images fixes. */
export const veutMouvement = (m: string) => /(?<!\p{L})d[yi]namiques?(?!\p{L})|(?<!\p{L})boug\p{L}+|en mouvement|film[ée]e?s (?:pour de )?vrai|extraits? film|vrai(?:e?s)? (?:personnes?|gens|vid[ée]os?|images? film)|(?:pas|sans|ni)(?!\p{L})[^.?!]{0,25}(?:compilation|diaporama|photos?|images? fixes?|fig[ée])/iu.test(m);
/** « Change la fin », « plus court » juste après un film. */
export const suiteFilm = (m: string, a: Avant) => !nouveauFilm(m) && !reprocheSansQuestion(m) && /^```film\s*$/m.test(a.aura) && courte(m) && (SUITE.test(m) || /(?<!\p{L})(?:voix|musique|narrateur|narratrice)(?!\p{L})|plus (court|long|dr[ôo]le|triste|grave|aigu)|[ée]pisode|la suite|suivante?/iu.test(m));
/** « Leurs images », « les personnages », « la série que j'ai demandée » : la demande n'a de sens qu'avec ce qui a été dit avant. */
export const renvoieAvant = (m: string) => /(?<!\p{L})(leurs?|eux|ses|ceux|celles?|celui|t['’]en|s['’]en|(?:ce|cet|cette|ces|les|des|le|la|ton|tes|mon|ma|mes|nos|notre) (?:m[êe]mes? )?(?:personnages?|h[ée]ros|histoires?|s[ée]ries?|sc[ée]narios?|concepts?|mod[èe]les?|id[ée]es?)|que j['’]ai (?:demand|d[ée]cri|dit)\p{L}*|(?:deuxi[èe]me|prochain|premier) [ée]pisode)(?!\p{L})/iu.test(m);
/** « Crée l'épisode suivant », « épisode 2 », « un nouvel épisode ». */
export const episodeSuivant = (m: string) => courte(m) && /(?<!\p{L})(?:[ée]pisode\s+(?:suivant|\d+|deux|trois|quatre|cinq)|(?:prochain|nouvel|autre|deuxi[èe]me|second|troisi[èe]me|quatri[èe]me|\d+\s?e|\d+[èe]me)\s+[ée]pisode|next episode)(?!\p{L})/iu.test(m);
export type FilmLu = { style: string; duree: number; format: "16:9" | "9:16" | "1:1"; musique: string; images?: "filmees" | "perso"; choix?: boolean; personnages: { nom: string; apparence_en: string }[] };
/** Le film déjà donné dans la conversation : ses réglages et l'apparence de ses personnages. */
export function lireFilm(t: string): FilmLu | null {
  try {
    const j = JSON.parse(/```film\n([\s\S]*?)\n```/.exec(t)?.[1] ?? "");
    const personnages = (Array.isArray(j.personnages) ? j.personnages : []).filter((p: unknown): p is Record<string, unknown> => typeof p === "object" && p !== null).slice(0, 6)
      .map((p: Record<string, unknown>) => ({ nom: String(p.nom ?? "").slice(0, 60), apparence_en: String(p.apparence_en ?? "").slice(0, 300) }));
    return { style: STYLES[j.style] ? j.style : "dessin-anime-3d", duree: Math.min(90, Math.max(20, Number(j.duree) || 30)), format: ["9:16", "1:1"].includes(j.format) ? j.format : "16:9", musique: String(j.musique ?? "aucune").slice(0, 12), ...(j.images === "filmees" || j.images === "perso" ? { images: j.images as "filmees" | "perso" } : {}), ...(j.choix ? { choix: true } : {}), personnages };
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
export const combienImages = (m: string) => /(?<!\p{L})(trois|three|[3-9]|quatre|cinq|plusieurs|several)\s+(?:autres? |nouve\p{L}+ )?(images?|photos?|mod[èe]les?|versions?|variantes?|logos?|affiches?|visuels?|propositions?|designs?|interfaces?|fonds?|styles?|id[ée]es?|exemples?|[ée]crans?|directions?)/iu.test(m) ? 3
  : /(?<!\p{L})(deux|two|2|d['’]autres|des)\s+(?:autres? |nouve\p{L}+ )?(images?|photos?|mod[èe]les?|versions?|variantes?|logos?|affiches?|visuels?|propositions?|designs?|interfaces?|fonds?|styles?|id[ée]es?|exemples?|[ée]crans?|directions?)/iu.test(m) ? 2 : 1;

/** Style, durée et format demandés en toutes lettres. */
export function reglagesFilm(m: string): { style: string; duree: number; format: "16:9" | "9:16" | "1:1" } {
  const style = /r[ée]aliste|vrai film|cin[ée]ma|documentaire|realistic/i.test(m) ? "realiste" : /manga|anime\b|japonais/i.test(m) ? "manga" : /aquarelle|livre illustr|watercolor/i.test(m) ? "aquarelle"
    : /\b2d\b|cartoon/i.test(m) ? "dessin-anime-2d" : /\b(pub|pubs|publicit[ée]|spot|commercial)\b/i.test(m) ? "publicite" : /dessins? anim|enfant|\b3d\b/i.test(m) ? "dessin-anime-3d" : /\b(film|court[- ]m[ée]trage|bande[- ]annonce|movie)/i.test(m) ? "realiste" : "dessin-anime-3d";
  const d = /(\d{1,3})\s*(s\b|sec|seconde|min\b|minute)/i.exec(m), une = /\b(une|one) minute/i.test(m);
  const duree = d ? Number(d[1]) * (/^min/i.test(d[2]) ? 60 : 1) : une ? 60 : 30;
  const format = /vertical|tiktok|story|stories|reels?\b|shorts?\b|9[:/]16|whatsapp|statut/i.test(m) ? "9:16" : /carr[ée]|1:1|square/i.test(m) ? "1:1" : "16:9";
  return { style: STYLES[style] ? style : "dessin-anime-3d", duree: Math.min(90, Math.max(20, duree)), format };
}
/** Musique demandée après coup (« mets une musique triste », « sans musique ») ; null si rien n'est dit. */
export const musiqueDite = (m: string): string | null => !/musique|music/i.test(m) ? null : /sans (?:la |de )?musi|(?:enl[èe]ve|retire|coupe|pas de)[^.]{0,12} musi|no music/i.test(m) ? "aucune" : /(?<!\p{L})(?:ma|mon propre|my)(?!\p{L})[^.]{0,12}musi/iu.test(m) ? "perso"
  : /triste|sad|[ée]mou/i.test(m) ? "triste" : /[ée]pique|epic|action|aventure/i.test(m) ? "epique" : /myst|suspens|peur/i.test(m) ? "mystere" : /douce?|calme|soft/i.test(m) ? "douce" : "joyeuse";
/** Un scénario seul se lit d'abord ; un film demandé se fabrique tout de suite. */
export const scenarioSeul = (m: string) => /sc[ée]nario/i.test(m) && !/\b(film|vid[ée]o|dessins? anim|clip|pub)/i.test(m);

type Scenario = { titre: string; resume: string; personnages: { nom: string; apparence_en?: string; voix?: Voix }[]; narrateur?: Voix; scenes: { lieu: string; action: string; narration: string; image_en: string }[] };
export function texteFilm(sc: Scenario, r: { style: string; duree: number; format: string; langue: string; auto: boolean; musique?: string; images?: string; choix?: "demander" | "garder" }): string {
  const propre = JSON.stringify({ ...r, titre: sc.titre, personnages: sc.personnages.map((p) => ({ nom: p.nom, apparence_en: p.apparence_en ?? "", ...(p.voix ? { voix: p.voix } : {}) })), narrateur: sc.narrateur, scenes: sc.scenes }).replaceAll("`", "'");
  return `**${sc.titre.replace(/[*`\n]/g, " ").trim()}**\n\n${sc.resume.replace(/```/g, "")}\n\n\`\`\`film\n${propre}\n\`\`\``;
}
/** Une vidéo est déjà préparée et la personne demande pourquoi elle n'est pas faite, ou qu'Aura la fasse elle-même : on répond sur cette vidéo-là. */
export const parleDeLaVideo = (m: string): boolean => m.length <= 240 && !demandeFilm(m) && !filmVague(m) && (
  /(?<!\p{L})(?:tu|t['’]|vous)\s*(?:as|avez|es|n['’]as|n['’]es)?\s*(?:pas |encore )*(?:refus|ne (?:peux|veux|sais|fais|l['’]as)|n['’]arrives?|(?:peux|sais|veux|fais) pas)/iu.test(m) && /vid[ée]o|vodeo|film|dessin anim|mod[èe]l|la (?:faire|cr[ée]er)/i.test(m)
  || /(?:propres?|propores?|tes|de quoi tu es) (?:capacit|capable)|(?:toi|vous)[- ]m[êe]mes?/iu.test(m) && /vid[ée]o|film|personnages?|outils|cr[ée]e|fass?es?|capable/i.test(m)
  || /(?<!\p{L})(?:quotas?|qotas?|limite)(?!\p{L})/iu.test(m) && /vid[ée]o|vodeo|film|images?/i.test(m)
  || /(?<!\p{L})(?:o[ùu] est|je ne vois pas|toujours pas)(?!\p{L})[^.?!]{0,25}(?:vid[ée]o|film)/iu.test(m));
/** Titre du film préparé, pour en parler sans le refaire. */
const titreFilm = (t: string) => { try { return String(JSON.parse(/```film\n([\s\S]*?)\n```/.exec(t)?.[1] ?? "").titre ?? "").replace(/[*`\n«»]/g, " ").trim().slice(0, 80); } catch { return ""; } };
export function etatVideo(film: string, langue = "français", extraits = true): string {
  const t = titreFilm(film);
  if (!francais(langue)) return `Yes, I can make this video myself${t ? `: “${t}”` : ""}. Its script is ready above in this conversation.\n\n- Press **Créer la vidéo** under the script to start it.\n- If it says the limit is reached, today's images are used up: press the same button tomorrow.${extraits ? "\n- To have it now, choose **Continuer avec de vrais extraits**: real filmed clips, not your characters." : ""}\n\nThe video is made of animated pictures, voices and music; the characters do not really walk.`;
  return `Si, je sais faire cette vidéo moi-même${t ? ` : « ${t} »` : ""}. Son scénario est prêt, plus haut dans cette conversation.\n\n- Appuyez sur **Créer la vidéo**, sous le scénario, pour la lancer.\n- Si un message dit que la limite est atteinte, les images du jour sont épuisées : appuyez sur le même bouton demain.${extraits ? "\n- Pour l'avoir tout de suite, choisissez **Continuer avec de vrais extraits** : ça bouge, mais ce ne seront pas vos personnages." : ""}\n\nLa vidéo est faite d'images animées, avec les voix et la musique ; les personnages ne marchent pas vraiment.`;
}
/** « Tu peux générer des images ? » : une question sur Aura, sans sujet à dessiner. */
export const demandeCapacite = (m: string) => /^\s*(?:(?:salut|bonjour|bonsoir|aura|dis|dis-moi)[\s,!]+)*(?:est[- ]ce que )?(?:tu|vous|aura)?\s*(?:peux|peut|pouvez|sais|sait|savez|es capable de)[- ]*(?:tu|vous)?\s*(?:aussi |me |nous )?(?:g[ée]n[ée]rer|cr[ée]er|faire|dessiner|produire|generate|create|make)\s+(?:(?:des|de|les|d['’]|et|ou|aussi|and|or|,)\s*)*(?:(?:images?|photos?|vid[ée]os?|films?|dessins?(?: anim[ée]s?)?|logos?|affiches?|sc[ée]narios?|videos?|movies?)\s*(?:(?:des|de|les|d['’]|et|ou|aussi|and|or|,)\s*)*)+[?!.\s]*$/iu.test(m);
/** La réponse reste sur le sujet : qui parle d'image n'entend parler ni de vidéo ni de dessin animé, et inversement. « repli » : la réponse du modèle, quand la demande ne nomme ni l'un ni l'autre. */
export function reponseCapacite(m: string, repli = ""): string {
  const video = /(?<!\p{L})(?:vid[ée]os?|films?|dessins? anim[ée]s?|movies?|cartoons?)(?!\p{L})/iu, image = /(?<!\p{L})(?:images?|photos?|dessin(?:e\p{L}*|s)?(?! anim)|logos?|affiches?|illustrations?|visuels?|interfaces?|designs?|fonds?|pictures?)(?!\p{L})/iu;
  const t = video.test(m) || image.test(m) ? m : repli, v = video.test(t), im = image.test(t) || !v;
  return ["Oui, ici même dans la conversation. Décrivez-moi simplement ce que vous voulez, par exemple :", [
    im && "- **Une image** : « Crée une photo d'une couturière dans son atelier »", im && "- **De vraies photos** : « Trouve des photos de cartes graphiques »", im && "- **À partir d'une photo jointe** : « Fais-moi deux autres modèles comme celui-ci »",
    v && "- **Une vidéo ou un dessin animé** : « Crée un dessin animé de 30 secondes sur un lion qui partage »"].filter(Boolean).join("\n"),
    v ? "Les vidéos sont faites d'images animées, avec une voix qui raconte. Que voulez-vous créer ?" : "Quelle image voulez-vous ?"].join("\n\n");
}

/** Ce que le modèle de conversation relit : ni le détail technique d'un film, ni l'adresse d'une image. */
export const alleger = (t: string) => deballer(t).replace(/```plan-application\n[\s\S]*?```/g, "[Plan de l'application affiché]").replace(/```application\n[\s\S]*?```/g, "[Application créée dans la conversation]").replace(/```film\n[\s\S]*?```/g, "[Vidéo préparée dans la conversation]").replace(/```montage\n[\s\S]*?```/g, "[Outil de montage affiché]").replace(/!\[(Photo existante[^\]]*)\]\(aura-file:[^)]*\)/g, "[$1]").replace(/!\[([^\]]*)\]\(aura-file:[^)]*\)/g, "[Image créée : $1]");

export const CAPACITES = `Tu crées ici images, vidéos, musiques, objets 3D, documents, PowerPoint ; tu trouves des photos, lis images, fichiers, liens, sons : ne le nie pas ; reste au sujet. IA utilisée : « plusieurs modèles, selon la demande », sans en nommer.`;

// ---------------------------------------------------------------- Demander avant de créer
/** Ce qui reste d'une demande une fois retirés le verbe, « une vidéo », la politesse et les mots vides : son sujet. */
const VIDE = new RegExp(`(?<!\\p{L})(?:${V}|${FILM}|images?|photos?|dessins?|illustrations?|visuels?|portraits?|est[- ]ce que|s['’]il (?:te|vous) pla[îi]t|stp|svp|please|bonjour|bonsoir|salut|coucou|aura|merci|oui|ok|alors|aussi|maintenant|vite|ici|peux|peut|pouvez|pourrais|pourriez|sais|savez|can|could|you|me|for|a|an|je|j|tu|vous|moi|nous|toi|lui|on|que|de|d|des|du|un|une|le|la|les|l|et|ou|en|pour|avec|quelque chose|truc|petite?s?|courte?s?|longue?s?|belle|beau|jolie?s?|super|bonne?|nouvelle?|autre|secondes?|minutes?|une|réalistes?|realistes?|vertical[e]?|format|style|(?:en )?[23]d|sympa|dr[ôo]le|magnifique|d[yi]namiques?|anim[ée]e?s?|bouge(?:nt)?|professionnel(?:le)?|vas|va|allons|partir?|commen[çc]ons|aide[rz]?|test(?:er|ons)?|go)(?!\\p{L})`, "giu");
export const sansSujet = (m: string) => !/\p{L}{3,}/u.test(m.replace(VIDE, " ").replace(/\d+/g, " "));
/** L'histoire vient toujours de la personne : réglages, « lance » ou « surprends-moi » ne disent pas ce qui se passe. */
const REGLAGE = /(?<!\p{L})(?:voix|femmes?|hommes?|filles?|gar[çc]ons?|enfants?|b[ée]b[ée]s?|adultes?|famille|gens|personnes?|personnages?|deux|trois|quatre|plusieurs|tout|toute?s|le monde|amis?|clients?|musiques?|joyeu\p{L}+|douce?s?|[ée]piques?|tristes?|myst[èe]\p{L}+|graves?|aigu[ëe]?s?|lente?s?|rapides?|normale?|narrat\p{L}+|parle\p{L}*|mouvement|paysage|carr[ée]e?|t[ée]l[ée]phone|[ée]cran|manga|aquarelle|publicit[ée]|dessin|anim\p{L}+|scènes?|[ée]pisodes?|suivante?|prochaine?|nouvel|deuxi[èe]me|troisi[èe]me|quatri[èe]me|second|cinq|suite|s[ée]rie|histoires?|sc[ée]narios?|questions?|sans|poser|demander|rien|plus|choix|ton|votre|m[êe]me|surpr\p{L}+|directement|tout de suite|vas|allez|y|lance[rz]?|commence[rz]?|go|sais|ne|pas|id[ée]es?|propose\p{L}*|choisi\p{L}*|comme|importe|quoi|quelle?|peu|quelques?|qui|sont|est|soit|dans|sur|cette|mais|r[ée]el\p{L}*|vrai\p{L}*|extraits?|film[ée]\p{L}*|images?|mes|nos|mon|ma|propres?|apport\p{L}*|utilis\p{L}*|bouge\p{L}*|couleurs?|belles?|beaux)(?!\p{L})/giu;
export const sansHistoire = (messages: string[]) => messages.every((m) => !HISTOIRE_CONFIEE.test(m) && sansSujet(m.replace(REGLAGE, " ")));
const HISTOIRE_CONFIEE = /(?<!\p{L})(?:invente|imagine|choisis|trouve|[ée]cris)[rz]?(?!\p{L})[^.?!]{0,25}histoire/iu;
export const demandeHistoire = (n: number, suite: boolean, langue = "français") => questionFilm(n, !francais(langue) ? "I only need the story, and it is yours: what happens in this video?" : suite ? "Que se passe-t-il dans ce nouvel épisode ? Racontez-le-moi en une ou deux phrases. Je garde vos personnages et leur apparence." : n < 2 ? questionPrevue(1, langue) : "Il me manque l'essentiel : votre histoire. Que se passe-t-il dans la vidéo ? Une ou deux phrases suffisent, je ne l'inventerai pas à votre place.", langue);
/** Reprend quelque chose de déjà dit (« fais-en une vidéo », « la vidéo dont on a parlé ») : rien à redemander. */
const reprend = (m: string) => renvoieAvant(m) || /(?<!\p{L})(?:fais|tires?|cr[ée]e)[- ]en(?!\p{L})|(?<!\p{L})(?:la|le|cette|ce) (?:vid[ée]o|film|image|photo)/iu.test(m);
/** La conversation parle déjà d'une histoire ou de personnages : la demande vague s'y rapporte. */
export const dejaDecrit = (messages: string[]) => messages.some((m) => !m.includes(Q_FILM) && !m.includes(Q_IMAGE) && /(?<!\p{L})(personnages?|h[ée]ros|h[ée]ro[ïi]nes?|histoires?|s[ée]ries?|sc[ée]narios?|sc[èe]nes?|[ée]pisodes?|aura-file|logo|affiche)(?!\p{L})/iu.test(m));
export const filmVague = (m: string) => demandeFilm(m) && !reprend(m) && sansSujet(m);
export const imageVague = (m: string) => IMAGE_REQUEST.test(m) && !demandeFilm(m) && !reprend(m) && sansSujet(m);

const Q_FILM = "**Votre vidéo · question", Q_FILM_EN = "**Your video · question", Q_IMAGE = "Pour faire l'image que vous avez en tête", Q_IMAGE_EN = "To make the image you have in mind";
const francais = (langue: string) => /^(fran|fr$)/i.test(langue);
/** L'entretien se reconnaît à son titre, qui compte aussi les questions déjà posées. */
export const questionFilm = (n: number, question: string, langue = "français") => `${francais(langue) ? Q_FILM : Q_FILM_EN} ${n}**\n\n${question}`;
export const numeroQuestion = (aura: string) => Number(/^\*\*(?:Votre vidéo|Your video) · question (\d+)\*\*/m.exec(aura)?.[1] ?? 0);
/** Tout l'entretien en cours, depuis la demande de vidéo. */
export function entretienFilm<T extends { role: string; content: string }>(echanges: T[]): T[] {
  let i = echanges.length;
  while (i > 0 && (echanges[i - 1].role === "user" || numeroQuestion(echanges[i - 1].content))) { i--; if (numeroQuestion(echanges[i]?.content ?? "") === 1) { i = Math.max(0, i - 1); break; } }
  return echanges.slice(i).slice(-16);
}
/** Questions prévues, quand le modèle ne répond pas : l'entretien continue quand même. */
const PREVUES = ["Que doit-il se passer dans cette vidéo, et pour qui est-elle : des enfants, vos clients, vos amis ? Racontez-la-moi en une ou deux phrases, avec vos mots.",
  "Qui voit-on ? Pour chaque personnage, dites-moi son nom, son âge, ses cheveux, ses yeux et sa tenue. Pour une publicité, décrivez-moi le produit.",
  "Qui parle : un narrateur, les personnages, ou les deux ? Et quelle voix pour chacun : femme, homme, fille ou garçon, grave ou aiguë, lente ou rapide ?",
  "Où se passe la vidéo ? Dites-moi le paysage, le moment de la journée et l'ambiance : joyeuse, calme, drôle, émouvante…",
  "Quel style voulez-vous : réaliste, dessin animé 3D ou 2D, manga, aquarelle, publicité ? Et quelle musique : joyeuse, douce, épique, triste, ou aucune ?",
  "Où la regardera-t-on : sur téléphone à la verticale, en paysage ou en carré ? Combien de temps doit-elle durer, entre 20 et 90 secondes ? Une seule vidéo, ou plusieurs épisodes ?"];
const PREVUES_EN = ["What should happen in this video, and who is it for? One sentence is enough. Tell me in your own words.", "Who do we see? For each character: name, age, hair, eyes and clothes. For an advert, describe the product.", "Who speaks: a narrator, the characters, or both? Which voice for each: woman, man, girl or boy, low or high, slow or fast?",
  "Where does it take place? Tell me the landscape, the time of day and the mood.", "Which style: realistic, 3D or 2D cartoon, manga, watercolor, advert? And which music: happy, soft, epic, sad, or none?", "Where will it be watched: vertical phone, landscape or square? How long, from 20 to 90 seconds? One video, or several episodes?"];
export const MAX_QUESTIONS = PREVUES.length;
export const questionPrevue = (n: number, langue = "français") => (francais(langue) ? PREVUES : PREVUES_EN)[Math.min(n, MAX_QUESTIONS) - 1];
export const questionsFilm = (langue = "français", excuse = false, mouvement = false) => `${mouvement && francais(langue) ? "D'accord, c'est vous qui décidez. Pour que ça bouge, je peux monter de **vrais extraits filmés** : de vraies personnes en mouvement, avec un narrateur. En revanche, je ne sais pas encore faire marcher et parler des personnages inventés.\n\n" : excuse ? (francais(langue) ? "Vous avez raison, j'aurais dû vous demander avant de créer. Reprenons ensemble.\n\n" : "You are right, I should have asked first.\n\n") : ""}${questionFilm(1, questionPrevue(1, langue), langue)}`;
export const questionsImage = (langue = "français") => /^(fran|fr$)/i.test(langue) ? `Avec plaisir ! ${Q_IMAGE}, dites-moi :

1. **Le sujet** : une personne imaginaire, un animal, un lieu, un objet…
2. **Les détails** : âge, cheveux, yeux, tenue, couleurs, décor
3. **Le style** : photo réaliste, dessin, 3D, manga, aquarelle, logo, affiche

Une phrase suffit. Pas d'idée ? Écrivez « Surprends-moi ».` : `With pleasure! ${Q_IMAGE_EN}, tell me:

1. **The subject**: an imaginary person, an animal, a place, an object…
2. **The details**: age, hair, eyes, clothes, colors, setting
3. **The style**: realistic photo, drawing, 3D, manga, watercolor, logo, poster

One sentence is enough. No idea? Write "Surprise me".`;
/** Autre sujet, sans rapport avec la création demandée. */
const AUTRE_SUJET = /^\s*(?:aura[\s,]+)?(?:explique|traduis|calcule|r[ée]sume|corrige|aide|cherche|d[ée]finis|[ée]cris|r[ée]dige|donne|dis|parle|montre|trouve)(?:[- ]moi)?(?!\p{L})/iu;
const RENONCE = /^\s*(?:non(?: merci)?|merci|annule[rz]?|laisse(?:z)? tomber|oublie(?:z)?|stop|plus tard|rien|bonjour|bonsoir|salut|no thanks?|cancel|ok|d['’]accord|oui|yes)[\s!.,]*(?:aura)?[\s!.]*$/i;
/** Pendant l'entretien, « oui », « non » ou « quelles voix as-tu ? » sont des réponses ; seul un vrai changement de sujet en sort. */
const ABANDON = /^\s*(?:non merci|merci|annule[rz]?|laisse(?:z)? tomber|oublie(?:z)?|stop|plus tard|bonjour|bonsoir|salut|no thanks?|cancel)[\s!.,]*(?:aura)?[\s!.]*$/i;
const DU_FILM = /(?<!\p{L})(?:vid[ée]os?|films?|voix|musiques?|personnages?|h[ée]ros|narrat\p{L}+|d[ée]cors?|paysages?|sc[èe]nes?|styles?|formats?|dur[ée]es?|secondes?|histoires?|parler?|images?|[ée]pisodes?)(?!\p{L})/iu;
/** La personne répond aux questions posées juste avant : sa réponse décrit la vidéo ou l'image. */
export const reponseAuxQuestions = (m: string, aura: string): "film" | "image" | null => {
  if (numeroQuestion(aura)) return ABANDON.test(m) || filmVague(m) || demandeCode(m) || (!DU_FILM.test(m) && (QUESTION.test(m) || AUTRE_SUJET.test(m) || /\?\s*$/.test(m))) ? null : "film";
  return (aura.includes(Q_IMAGE) || aura.includes(Q_IMAGE_EN)) && !QUESTION.test(m) && !RENONCE.test(m) && !AUTRE_SUJET.test(m) && !filmVague(m) && !imageVague(m) && !demandeCode(m) && !reproche(m) && !/\?\s*$/.test(m) ? "image" : null;
};
/** « Lance », « surprends-moi » : la personne ne veut plus de questions. */
export const sansQuestion = (m: string) => /(?<!\p{L})(?:surprends?[- ]moi|surprenez[- ]moi|surprise me|directement|tout de suite|sans (?:me |rien |plus )?(?:poser|demander)\p{L}*|vas[- ]?y|allez[- ]?y|lance[rz]?(?:[- ](?:la|le))?|commence[rz]?|cr[ée]e[rz]?[- ]la|go)(?!\p{L})/iu.test(m) && !/(?<!\p{L})(?:ne|pas|attends?)(?!\p{L})/iu.test(m);
