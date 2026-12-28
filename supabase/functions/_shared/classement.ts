/**
 * Classement des sources, de A à E. Des règles fixes, aucun modèle. Texte expliqué : docs/SOURCES_CLASSEMENT.md
 * A organisme officiel ou document d'origine · B université, revue, organisme de référence · C média ou encyclopédie, à recouper
 * D site ordinaire, blog, forum, réseau social : un indice · E promesse d'argent, tricherie, parodie : jamais une preuve
 * Un organisme officiel ne vaut A que dans son domaine et dans son pays.
 */
import { nomsPropres, sujetNomme } from "./recherche.ts";
import { reconnu } from "./modeles.ts";
import { paysConcerne } from "./pays.ts";

export type Rang = "A" | "B" | "C" | "D" | "E";
export type Classe = { rang: Rang; raison: string; /** Faux : organisme reconnu, mais pas sur ce sujet ou pas pour ce pays. */ competent: boolean; /** Vrai : le site a été reconnu, dans un sens ou dans l'autre. */ connu: boolean };

const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'");
const hote = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const liste = (t: string) => t.trim().split(/\s+/);
const dans = (h: string, l: string[]) => l.some((d) => h === d || h.endsWith(`.${d}`));

type Theme = "sante" | "droit" | "economie" | "emploi" | "etudes" | "agriculture" | "informatique" | "langue" | "donnees";
const THEMES: [Theme, RegExp][] = [
  ["sante", /\b(?:maladies?|symptomes?|medicaments?|vaccins?|traitements?|sante|medecins?|hopita\w+|paludisme|diabete|grossesse|virus|cancer|douleurs?|fievre|dose|posologie)\b/],
  ["droit", /\b(?:lois?|decrets?|droits?|juridique|legal\w*|visas?|passeports?|permis|nationalite|carte d'identite|contrats?|amendes?|tribunal|demarches?|reglementation|retraite)\b/],
  ["economie", /\b(?:pib|inflation|economi\w+|monnaies?|banques?|taux|dette|croissance|investissements?|centrales?|megawatts?|electricite)\b/],
  ["emploi", /\b(?:emplois?|salaires?|metiers?|chomage|recrut\w+|smig|smic|conges?)\b/],
  ["etudes", /\b(?:ecoles?|universites?|diplomes?|formations?|filieres?|etudes|etudier|bourses?|dut|bts|licence|master|baccalaureat)\b/],
  ["agriculture", /\b(?:agricol\w+|cultures?|cacao|elevage|engrais|semences?|recoltes?)\b/],
  ["informatique", /\b(?:logiciels?|programmation|code|javascript|python|html|css|api|serveurs?|informatique)\b/],
  ["langue", /\b(?:orthographe|grammaire|conjugaison|synonymes?|traduction|definition)\b/],
];
export const themes = (m: string): Theme[] => { const t = plat(m); return THEMES.filter(([, r]) => r.test(t)).map(([n]) => n); };

/** Organismes à spécialité : hors de leur domaine, ils comptent comme un site à recouper. Les autres organismes reconnus sont généralistes. */
const SPECIALITES: Record<string, Theme[]> = {
  "who.int": ["sante"], "ameli.fr": ["sante", "droit"], "has-sante.fr": ["sante"], "inserm.fr": ["sante"], "pasteur.fr": ["sante"], "santepubliquefrance.fr": ["sante"], "nih.gov": ["sante"], "cdc.gov": ["sante"],
  "ilo.org": ["emploi", "droit"], "francetravail.fr": ["emploi"], "apec.fr": ["emploi"], "inrs.fr": ["sante", "emploi", "droit"], "urssaf.fr": ["droit", "emploi"], "cnil.fr": ["donnees", "droit", "informatique"],
  "imf.org": ["economie"], "banque-france.fr": ["economie"], "bceao.int": ["economie"], "afdb.org": ["economie", "agriculture"], "fao.org": ["agriculture", "economie"],
  "w3.org": ["informatique"], "owl.purdue.edu": ["langue", "etudes"], "ouac.on.ca": ["etudes"], "campusfrance.org": ["etudes", "droit"], "onisep.fr": ["etudes", "emploi"],
};
const REVUES = liste("nature.com science.org thelancet.com nejm.org bmj.com plos.org cochrane.org cochranelibrary.com sciencedirect.com springer.com wiley.com jstor.org cairn.info persee.fr openedition.org hal.science britannica.com universalis.fr larousse.fr academie-francaise.fr msdmanuals.com vidal.fr developer.mozilla.org docs.python.org nodejs.org postgresql.org iso.org iea.org oecd.org ecowas.int uemoa.int");
const UNIVERSITE = /\.edu$|\.ac\.[a-z]{2}$|(?:^|\.)(?:univ|universite|u)-[a-z0-9-]+\.[a-z]{2,3}$|\.edu\.[a-z]{2}$|(?:^|\.)uqam\.ca$/;
const MEDIAS = liste("rfi.fr france24.com lemonde.fr afp.com reuters.com apnews.com bbc.com bbc.co.uk jeuneafrique.com la-croix.com lefigaro.fr liberation.fr leparisien.fr ouest-france.fr francetvinfo.fr franceinfo.fr radiofrance.fr tv5monde.com abidjan.net fratmat.info aip.ci rti.ci theguardian.com nytimes.com washingtonpost.com aljazeera.com dw.com voaafrique.com voanews.com lesechos.fr latribune.fr lepoint.fr lexpress.fr nouvelobs.com cnn.com bloomberg.com ft.com economist.com nationalgeographic.fr nationalgeographic.com ici.radio-canada.ca lesoir.be rtbf.be rts.ch letemps.ch seneweb.com aps.sn elpais.com spiegel.de agenceecofin.com cfnews.net");
const ENCYCLOPEDIES = liste("wikipedia.org wikimedia.org wiktionary.org wikidata.org arxiv.org");
const SOCIAUX = /(?:^|\.)(?:facebook|fb|instagram|tiktok|twitter|x|threads|youtube|youtu|pinterest|reddit|quora|linkedin|snapchat|telegram|whatsapp|medium|substack|tumblr|blogspot|wordpress|over-blog|skyrock|jeuxvideo|commentcamarche|answers|brainly|wattpad|discord)\.(?:com|be|me|net|org|fr|gg)$/;
const PARODIES = liste("legorafi.fr nordpresse.be theonion.com babylonbee.com elmundotoday.com der-postillon.com secretnews.fr");
/** Le nom du site promet de l'argent, un sort ou une tricherie. Volontairement étroit : un doute laisse en D. */
const PIEGE = /(?:gagner|gagne|make|earn)-?(?:de-?l-?)?(?:argent|money)|argent-?(?:facile|rapide)|(?:devenir|get)-?rich|easy-?money|(?:^|[.-])(?:casinos?|1xbet|marabouts?|voyance)|(?:free|gratuit)-?(?:robux|followers)|mod-?apk|faux-?(?:papiers|diplomes?)|buy-?(?:essay|diploma)/;
const EXT: Record<string, string> = { "gouv.fr": "fr", "gov.uk": "uk", "canada.ca": "ca", "gc.ca": "ca", "gov": "us", "admin.ch": "ch", "ch.ch": "ch", "belgium.be": "be" };
const paysDuSite = (h: string): string | null => /(?:^|\.)gou?v\.([a-z]{2})$/.exec(h)?.[1] ?? Object.entries(EXT).find(([d]) => h === d || h.endsWith(`.${d}`))?.[1] ?? (/\.(?:fr|ci|sn|ca|ch|be)$/.exec(h)?.[0].slice(1) || null);
const COURANTS = new Set("france ivoire cote canada afrique abidjan paris passeport visa".split(" "));
/** « Atinkou existe-t-elle ? » et atinkou.ci : le site de l'organisme dont on parle. */
function leSien(h: string, message: string): boolean {
  const nom = (h.split(".").at(-2) ?? "").replace(/[^a-z0-9]/g, ""); if (nom.length < 4) return false;
  const cites = [...nomsPropres(message), ...(sujetNomme(message)?.split(/\s+/) ?? [])].map((x) => plat(x).replace(/[^a-z0-9]/g, "")).filter((x) => x.length >= 4 && !COURANTS.has(x));
  return cites.includes(nom);
}

export function classer(url: string, message: string): Classe {
  const h = hote(url), c = (rang: Rang, raison: string, competent = true, connu = true): Classe => ({ rang, raison, competent, connu });
  if (!h || /^[\d.]+$/.test(h)) return c("E", "adresse sans nom de site");
  if (dans(h, PARODIES)) return c("E", "site de parodie");
  if (reconnu(url)) {
    const special = Object.entries(SPECIALITES).find(([d]) => h === d || h.endsWith(`.${d}`))?.[1], t = themes(message);
    if (special && t.length && !t.some((x) => special.includes(x))) return c("C", "organisme reconnu, mais ce sujet n'est pas le sien", false);
    // Une règle change d'un pays à l'autre : le site officiel du voisin ne la donne pas.
    const vise = paysConcerne(message), sien = paysDuSite(h);
    if (vise && sien && vise.tld !== sien && t.some((x) => x === "droit" || x === "emploi")) return c("C", "site officiel d'un autre pays", false);
    return UNIVERSITE.test(h) ? c("B", "université") : c("A", "organisme officiel");
  }
  if (UNIVERSITE.test(h)) return c("B", "université");
  if (dans(h, REVUES)) return c("B", "revue ou ouvrage de référence");
  if (dans(h, MEDIAS)) return c("C", "média reconnu, à recouper");
  if (dans(h, ENCYCLOPEDIES)) return c("C", "encyclopédie ouverte, à recouper");
  if (SOCIAUX.test(h)) return c("D", "réseau social, blog ou forum");
  if (leSien(h, message)) return c("B", "site de l'organisme dont on parle");
  if (PIEGE.test(h)) return c("E", "site trompeur ou de promesse d'argent");
  return c("D", "site non évalué", true, false);
}
/** Écarté des preuves, même s'il est le seul résultat : mieux vaut dire qu'on n'a pas trouvé. */
export const aEcarter = (c: Classe): boolean => c.rang === "E";
/** Avance (négatif) ou recul d'une source dans le tri ; un site non évalué garde sa place. */
export const poids = (c: Classe): number => c.rang === "E" ? 200 : !c.connu ? 0 : c.rang === "A" ? -3.5 : c.rang === "B" ? -3 : c.rang === "C" ? (c.competent ? -1.2 : 0) : 100;

// ─── « eranov » : un nom mal écrit ne doit pas mener à des inconnus ───
const lettres = (t: string) => plat(t).replace(/[^a-z0-9]/g, "");
/** Une seule lettre ajoutée, oubliée ou changée. */
export function voisin(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}
/** Le nom cherché, s'il tient en un mot ; sinon null. */
export const nomCherche = (message: string): string | null => { const s = sujetNomme(message); return s && /^[\p{L}\d'’-]{5,30}$/u.test(s) ? s : null; };
/** Combien de résultats portent ce nom, écrit exactement ainsi. */
export const portent = (nom: string, hits: { title: string; content: string }[]): number => hits.filter((h) => (`${h.title} ${h.content}`.match(/[\p{L}\d]+/gu) ?? []).some((m) => lettres(m) === lettres(nom))).length;
/** Orthographe probable : un nom propre à une lettre près, lu dans deux résultats au moins. Le pluriel d'un même mot ne compte pas. */
export function orthographe(nom: string, hits: { title: string; content: string }[]): string | null {
  const vus = new Map<string, { n: number; ecrit: string }>(), a = lettres(nom);
  for (const h of hits) for (const [k, m] of new Map([...`${h.title} ${h.content}`.matchAll(/\p{Lu}[\p{L}\d]{4,}/gu)].map((x) => [lettres(x[0]), x[0]]))) if (voisin(a, k) && k !== `${a}s` && a !== `${k}s`) vus.set(k, { n: (vus.get(k)?.n ?? 0) + 1, ecrit: vus.get(k)?.ecrit ?? m });
  const m = [...vus.values()].sort((x, y) => y.n - x.n)[0]; return m && m.n >= 2 ? m.ecrit : null;
}
/** Aucune page ne porte ce nom : le dire, sans le nier ni le deviner. */
export const consigneIntrouvable = (nom: string): string => `[Nom introuvable : ta recherche sur « ${nom} » n'a rien donné. Si tu connais ce nom avec certitude, réponds en disant que tu n'as pas pu le vérifier. Sinon, dis simplement que ta recherche n'a rien donné, sans affirmer que cela n'existe pas, sans supposer ce que c'est et sans citer autre chose à la place ; demande une seule précision (domaine, ville ou orthographe).]`;
export const consigneOrthographe = (nom: string, juste: string): string => `[Nom mal écrit : la personne a écrit « ${nom} », et les sources parlent de « ${juste} ». Commence par « Vous parlez sans doute de ${juste} », réponds sur ${juste} d'après les sources, puis demande en une courte phrase si c'est bien cela.]`;
