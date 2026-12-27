/**
 * Le pays dont parle une démarche, et les sources qui viennent d'un autre pays.
 * Une règle française donnée pour une boutique à Bouaké envoie la personne au mauvais endroit : la source étrangère est écartée, pas seulement signalée.
 */
export type Pays = { nom: string; tld: string };
/** nom | extension | villes et adjectifs (sans accent) | fuseaux */
const LISTE = `Côte d'Ivoire|ci|cote d.?ivoire|ivoir\\w+|abidjan|yamoussoukro|bouake|korhogo|daloa|san.?pedro|gagnoa|abengourou|grand.?bassam|yopougon|cocody|abobo|marcory|treichville|jacqueville@Africa/Abidjan
Sénégal|sn|senegal\\w*|dakar|thies|touba|ziguinchor|saint.louis du senegal@Africa/Dakar
Mali|ml|mali|malien\\w*|bamako|sikasso@Africa/Bamako
Burkina Faso|bf|burkina\\w*|ouagadougou|bobo.dioulasso@Africa/Ouagadougou
Bénin|bj|benin|beninois\\w*|cotonou|porto.novo@Africa/Porto-Novo
Togo|tg|togo|togolais\\w*|lome@Africa/Lome
Niger|ne|niger|nigerien\\w*|niamey@Africa/Niamey
Guinée|gn|guinee(?!.(?:bissau|equatoriale))|guineen\\w*|conakry@Africa/Conakry
Cameroun|cm|cameroun\\w*|douala|yaounde@Africa/Douala
Gabon|ga|gabon\\w*|libreville@Africa/Libreville
Congo (RDC)|cd|rdc|kinshasa|lubumbashi|republique democratique du congo@Africa/Kinshasa,Africa/Lubumbashi
Congo|cg|congo|brazzaville|pointe.noire@Africa/Brazzaville
Tchad|td|tchad\\w*|n.?djamena@Africa/Ndjamena
Madagascar|mg|madagascar|malgaches?|antananarivo@Indian/Antananarivo
Maroc|ma|maroc\\w*|casablanca|rabat|marrakech@Africa/Casablanca
Algérie|dz|algeri\\w*|alger|oran@Africa/Algiers
Tunisie|tn|tunisi\\w*|tunis|sfax@Africa/Tunis
Ghana|gh|ghan\\w+|accra|kumasi@Africa/Accra
Nigeria|ng|nigeria\\w*|lagos|abuja@Africa/Lagos
France|fr|france|paris|lyon|marseille|toulouse|bordeaux|lille@Europe/Paris
Belgique|be|belgique|belges?|bruxelles|liege@Europe/Brussels
Suisse|ch|suisses?|geneve|lausanne|zurich@Europe/Zurich
Canada|ca|canad\\w+|quebec\\w*|montreal|toronto|ottawa@America/Toronto,America/Montreal,America/Vancouver
États-Unis|us|etats.unis|usa|new york|washington@America/New_York,America/Chicago,America/Los_Angeles
Royaume-Uni|uk|royaume.uni|angleterre|londres|united kingdom|london@Europe/London`;
const nu = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/’/g, "'");
const TOUS = LISTE.split("\n").map((l) => {
  const [avant, zones] = l.split("@"), [nom, tld, ...mots] = avant.split("|");
  return { nom, tld, zones: zones.split(","), r: new RegExp(`(?<![\\p{L}\\d])(?:${mots.join("|")})(?![\\p{L}\\d])`, "u") };
});
const EXTENSIONS = new Set(TOUS.map((p) => p.tld));

/** Pays nommé (ou l'une de ses villes) ; sinon celui du fuseau horaire. Deux pays nommés (« quitter le Mali pour la France ») : aucun n'est choisi. */
export function paysConcerne(texte: string, fuseau?: string | null): Pays | null {
  const m = nu(texte), nommes = TOUS.filter((p) => p.r.test(m)), sur = nommes.length === 2 && nommes[0].tld === "cd" ? [nommes[0]] : nommes;
  if (sur.length > 1) return null;
  const p = sur[0] ?? TOUS.find((x) => x.zones.includes(fuseau ?? "")); return p ? { nom: p.nom, tld: p.tld } : null;
}
/** Termes propres à l'administration française, souvent repris à tort pour d'autres pays. */
const TERMES_FRANCAIS = /\b(kbis|siret|siren|urssaf|cerfa|micro.?entrepr(?:eneurs?|ises?)|rcs|auto-?entrepreneurs?|code ape|inpi|cfe|cci france)\b/;
/** Source d'un autre pays : extension nationale différente, ou vocabulaire administratif français, sans que le bon pays y soit nommé. */
export function autrePays(source: { url: string; title?: string; content?: string }, pays: Pays): boolean {
  let hote = ""; try { hote = new URL(source.url).hostname; } catch { return false; }
  const fin = hote.split(".").pop() ?? "", texte = nu(`${source.title ?? ""} ${source.content ?? ""}`);
  if (fin === pays.tld || TOUS.find((p) => p.tld === pays.tld)!.r.test(texte)) return false;
  if (TOUS.some((p) => p.tld !== pays.tld && p.r.test(texte))) return true;   // page qui ne parle que d'un autre pays, même en « .com »
  return EXTENSIONS.has(fin) || fin === "eu" && !["fr", "be"].includes(pays.tld) || /\.gov$/.test(hote) || pays.tld !== "fr" && TERMES_FRANCAIS.test(texte);
}
/** Pays d'une démarche à faire chez soi ; `null` si elle vise l'étranger (visa, consulat, Europe) : les pages d'un autre pays y sont utiles. */
export const paysDemarche = (t: string, fuseau?: string | null): Pays | null => /(?<!\p{L})(visas?|schengen|europ\p{L}*|[ée]tranger|consul\p{L}*|ambassades?|voyag\p{L}*|passagers?|vols?|immigr\p{L}*|[ée]migr\p{L}*)(?!\p{L})/iu.test(t) ? null : paysConcerne(t, fuseau);
export const consignePays = (p: Pays) => `[Pays : ${p.nom}. Ne donne que les règles de ce pays. N'utilise ni organisme, ni document, ni montant, ni délai d'un autre pays, même s'il figure dans une source. Un organisme ou un sigle ne s'écrit que s'il est dans une source sur ${p.nom} ; sinon, écris « le guichet officiel » et dis que c'est à vérifier sur place.]`;

/** Ouvrir un commerce de proximité : mêmes formalités qu'une entreprise, mais on ne dit pas « entreprise ». */
const COMMERCE = "boutiques?|magasins?|restaurants?|maquis|salons?|ateliers?|boulangeries?|pharmacies?|supérettes?|kiosques?|échoppes?|garages?|dépôts?|cabinets?|agences?|activités?|fermes?|écoles?|crèches?|bars?|hôtels?";
const OUVRIR = new RegExp(`(?<!\\p{L})(?:ouvr\\p{L}*|cré\\p{L}*|lanc\\p{L}*|install\\p{L}*|mont(?:er|e)|tenir|exploiter)(?!\\p{L})[^.?!\\n]{0,50}(?<!\\p{L})(?:${COMMERCE})(?!\\p{L})(?! en ligne)`, "iu");
/** « Quelles démarches pour ma boutique ? » : la même demande sans dire « ouvrir ». */
const POUR_COMMERCE = new RegExp(`(?<!\\p{L})(?:formalit[ée]s?|d[ée]marches?|papiers|autorisations?|licences?|patentes?)(?!\\p{L})[^.?!\\n]{0,50}(?<!\\p{L})(?:mon|ma|mes|notre|nos|une?) (?:\\p{L}+ )?(?:${COMMERCE})(?!\\p{L})(?! en ligne)`, "iu");
const PAPIERS = /(?<!\p{L})(formalit[ée]s?|d[ée]marches?|papiers?|autorisations?|licences?|patentes?|immatricul\p{L}*|enregistr\p{L}*|d[ée]clar\p{L}*|registre|en r[èe]gle|l[ée]gal\p{L}*|obligations?|administrati\p{L}*|documents?|dossier)(?!\p{L})/iu;
/** « Quelles formalités pour ouvrir une petite boutique ? » : une démarche, à vérifier sur la page officielle. */
export const formalitesCommerce = (m: string): boolean => (OUVRIR.test(m) || POUR_COMMERCE.test(m)) && PAPIERS.test(m);
/** « Mon projet : ouvrir une boutique » : un conseil, où les organismes ne doivent pas être inventés. */
export const projetCommerce = (m: string): boolean => OUVRIR.test(m);

/**
 * Secours médicaux par pays. Relevé le 26 décembre 2026 : conseils aux voyageurs du gouvernement britannique (gov.uk, « Getting help »),
 * recoupé pour la Côte d'Ivoire avec le gouvernement ivoirien (SAMU 185, pompiers 180). À relire deux fois par an.
 */
const SECOURS: Record<string, string> = {
  ci: "185 (SAMU) ou 180 (pompiers)", sn: "15 (ambulance) ou 18 (pompiers)", ml: "15 (ambulance) ou 18 (pompiers)", bf: "18 (ambulance et pompiers)", bj: "118 (ambulance et pompiers)",
  tg: "8200 (ambulance) ou 118 (pompiers)", ne: "15 (ambulance) ou 18 (pompiers)", cm: "112 (ambulance) ou 119 (pompiers)", td: "112 ou 18 (ambulance et pompiers)", mg: "117 depuis un mobile, 17 depuis un fixe (ambulance)",
  ma: "150 (ambulance)", dz: "1021 (ambulance) ou 14 (pompiers)", tn: "190 (ambulance) ou 198 (pompiers)", gh: "112 (ambulance)", ng: "112", fr: "15 ou 112", be: "112", ch: "144 (ambulance) ou 112", ca: "911", us: "911", uk: "999",
};
/** Pays sans numéro national fiable : attendre au téléphone ferait perdre du temps. */
const SANS_NUMERO = ["gn", "cg", "cd", "ga"];
const AILLEURS = "le numéro d'urgence de votre pays (112 dans l'Union européenne et dans de nombreux pays, 911 en Amérique du Nord, 999 au Royaume-Uni, 15 ou 112 en France, 185 en Côte d'Ivoire)";
/** Numéros seuls, sans mot français, pour une réponse dans une autre langue. */
export const numerosSecours = (p: Pays | null): string | null => p && SECOURS[p.tld] ? [...SECOURS[p.tld].matchAll(/\d{2,4}/g)].map((m) => m[0]).join(" / ") : null;
/** Suite de « appelez … ». */
export const secours = (p: Pays | null): string => p && SECOURS[p.tld] ? `le ${SECOURS[p.tld]}, numéro d'urgence pour ${p.nom}` : AILLEURS;
export function consigneSecours(p: Pays | null): string {
  const n = p && SECOURS[p.tld];
  return "[Urgence : si ce que la personne décrit déjà est grave (douleur à la poitrine, mal à respirer, perte de connaissance, saignement abondant, paralysie soudaine, produit avalé ou respiré, convulsions), ta PREMIÈRE phrase lui dit d'appeler les secours maintenant, sans « si » ni liste de signes à vérifier d'abord ; ne parle alors d'aucun autre délai (« dans les prochaines heures », « demain »). "
    + (n ? `Numéros vérifiés pour ${p.nom} : ${n}. Donne seulement ceux-là, aucun numéro d'un autre pays.` : p && SANS_NUMERO.includes(p.tld) ? `${p.nom} n'a pas de numéro national fiable : dis de se faire conduire tout de suite à l'hôpital ou à la clinique la plus proche, et n'invente aucun numéro.` : "Pays inconnu : dis « le numéro d'urgence de votre pays », avec 112 et 911 comme exemples, et n'en invente aucun autre.")
    + " Si l'attente est longue, dis de se faire conduire aux urgences, jamais de conduire soi-même.]";
}
