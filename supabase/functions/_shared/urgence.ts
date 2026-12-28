// Danger immédiat quand aucun modèle n'est disponible : jamais « reposez votre question ». Texte fixe, volontairement court :
// appeler, ne pas faire vomir ni boire, garder l'emballage (INRS, fiche toxicologique 157 ; CCHST, « Bleach »). Rien de plus n'est affirmé.
import { numerosSecours, type Pays, secours } from "./pays.ts";

const TROP = "(?:trop de|toute la bo[îi]te de|too many) (?:m[ée]dicaments?|comprim[ée]s?|cachets?|pills?)";
const PRODUIT = "javel|bleach|d[ée]tergent|lessive|d[ée]bouch\\p{L}*|soude|acide|acid|pesticide|insecticide|herbicide|raticide|mort[- ]aux[- ]rats|rat poison|poison|essence|gasoil|p[ée]trole|k[ée]ros[èe]ne|petrol|gasoline|white[- ]spirit|d[ée]capant|antigel|antifreeze|alcool [àa] br[ûu]ler|piles?(?! de)(?!\\p{L})|batter(?:y|ies)|produits? (?:chimique|m[ée]nager|toxique)s?|" + TROP;
const AVALE = new RegExp(`(?<!\\p{L})(?:aval[ée]\\p{L}*|bu|boit|ing[ée]r[ée]\\p{L}*|inhal[ée]\\p{L}*|respir[ée]\\p{L}*|swallow\\p{L}*|drank|drunk|ingested|inhaled)(?!\\p{L})[^.!?\\n]{0,40}(?<!\\p{L})(?:${PRODUIT})(?!\\p{L})|(?<!\\p{L})(?:pris|took) ${TROP}(?!\\p{L})`, "iu");
// Un enfant qui avale des médicaments qui ne sont pas les siens, ou n'importe qui une boîte entière. « Il a avalé son médicament » reste une prise normale.
const MEDOC = "m[ée]dicaments?|m[ée]docs?|comprim[ée]s?|cachets?|pilules?|g[ée]lules?|somnif[èe]res?|sirop|paracetamol|parac[ée]tamol|medicines?|pills?|tablets?";
const ENFANT_MEDOC = new RegExp(`(?<!\\p{L})(?:fils|fille|enfant|b[ée]b[ée]|petite?|gar[çc]on|ni[èe]ce|neveu|son|daughter|child|baby|kid|toddler)(?!\\p{L})[^.!?\\n]{0,25}(?<!\\p{L})(?:a (?:aval[ée]|mang[ée]|bu)|swallowed|ate) (?:des|mes|les|nos|vos|un|une|du|deux|trois|quelques|some|my|the|a) (?:\\p{L}+ (?:de |d['’])?){0,2}(?:${MEDOC})(?!\\p{L})`, "iu");
const BOITE = new RegExp(`(?<!\\p{L})(?:aval[ée]|pris|bu|swallowed|took) (?:toute?s? (?:la|les|ses|mes) |toute une |une |la |plein de |plusieurs |a (?:whole )?|the whole )(?:(?:bo[îi]te|plaquette|bouteille|flacon|box|bottle)(?: enti[èe]re)? (?:de |d['’]|of )(?:\\p{L}+ )?)?(?:${MEDOC})(?!\\p{L})`, "iu"), UN_SEUL = /(?:une |a )(?:pilule|g[ée]lule|pill|tablet)(?!\p{L})/iu;
const surdose = (m: string) => ENFANT_MEDOC.test(m) || BOITE.test(m) && !UN_SEUL.test(m);
const GRAVE = /(?<!\p{L})(?:(?:ne |n['’])?respire (?:plus|pas|mal)|(?:mal|difficult[ée]s?|peine) [àa] respirer|(?:can['’]?t|cannot|not|trouble|difficulty|stopped) breath\p{L}*|(?:douleur|pain|mal)[^.!?\n]{0,25}(?:poitrine|chest)|chest pain|inconscient\p{L}*|unconscious|perdu connaissance|ne se r[ée]veille (?:plus|pas)|s['’][ée]touffe|is choking|convuls\p{L}*|seizure|saigne (?:beaucoup|abondamment|[ée]norm[ée]ment)|bleeding (?:a lot|heavily)|[ée]lectrocut\p{L}*|electrocuted|se noie|(?:s['’]est|est en train de se) noy(?:[ée]e?|er)|drowning|visage (?:paralys[ée]|d[ée]form[ée])|(?:bras|c[ôo]t[ée]) paralys[ée])(?!\p{L})/iu;
/** Une personne est concernée, maintenant ; « qu'est-ce qu'une convulsion ? » est une question de cours. */
const QUELQUUN = /(?<!\p{L})(?:j['’]ai|je|mon|ma|mes|notre|il|elle|quelqu['’]un|un homme|une femme|un enfant|un b[ée]b[ée]|une? voisine?|on a|i|my|he|she|someone|we)(?!\p{L})/iu;
const COURS = /^\s*(?:bonjour[ ,!.]*)?(?:qu['’]est[- ]ce qu|c['’]est quoi|d[ée]fini|what is|what are|explique)/iu;

/** Une phrase à traduire ou une fiction à écrire ne décrit pas un danger réel. Un message à envoyer aux secours, lui, en décrit un. */
const TEXTE = /^\s*(?:peux[- ]tu |pouvez[- ]vous |can you |please )?(?:tradui[srt]\p{L}*|translate)(?!\p{L})|(?<!\p{L})(?:[ée]cri[st]\p{L}*|r[ée]dige\p{L}*|invente\p{L}*|raconte\p{L}*|write|tell)(?!\p{L})[^.!?\n]{0,40}(?<!\p{L})(?:po[èe]me|histoire|conte|chanson|roman|sc[ée]nario|sc[èe]ne|dialogue|poem|story|song|novel|script)(?!\p{L})/iu;

// Constaté le 27/12/2026 (examen de langage courant) : « ya feu dans la cuisine », « il répond plus », « un serpent a mordu mon frère » n'étaient pas reconnus.
const FEU = /(?<!\p{L})(?:(?:il )?y ?(?:['’] ?)?a (?:le |du |un )?(?:feu|incendie) (?:dans|chez|[àa] la|au)|(?:ma|la|notre) (?:maison|cuisine|chambre|voiture|cour) (?:br[ûu]le|prend feu|est en feu)|(?:prend|pris|est en) feu(?! vert| rouge)|(?:the )?(?:house|kitchen|car) is on fire)(?!\p{L})/iu;
const COURANT = /(?<!\p{L})(?:(?:fil|courant|c[âa]ble|prise)(?: [ée]lectrique)?(?: nu)? (?:l['’]|m['’])a (?:pris|attrap[ée]|tap[ée]|secou[ée])|[ée]lectrocut\p{L}*|electrocuted)(?!\p{L})/iu;
const INERTE = /(?<!\p{L})(?:il|elle|[çc]a|papa|maman|p[èe]re|m[èe]re|b[ée]b[ée]|enfant|fils|fille|fr[èe]re|s[œo]e?ur|mari|femme|ami|voisine?) (?:ne |n['’])?(?:r[ée]pond|bouge|r[ée]agit|parle) (?:plus|pas)(?!\p{L})/iu, CHUTE = /(?<!\p{L})(?:tomb[ée]\p{L}*|chute|accident|[ée]vanoui\p{L}*|frapp[ée]\p{L}*|renvers[ée]\p{L}*|courant|[ée]lectri\p{L}*|malaise)(?!\p{L})/iu;
const MORSURE = /(?<!\p{L})(?:(?:serpent|vip[èe]re|cobra|mamba|snake)[^.!?\n]{0,15} (?:a |m['’]a |l['’]a |vient de |has |just )?(?:mordu|mordre|piqu[ée]|bit|bitten)|(?:mordu|piqu[ée])e? par (?:un |une )?(?:serpent|vip[èe]re|cobra|mamba)|bitten by a snake)(?!\p{L})/iu;
const VIOLENCE = /(?<!\p{L})(?:(?:il|elle|mon (?:mari|copain|p[èe]re|fr[èe]re|oncle|beau[- ]p[èe]re)|ma (?:femme|m[èe]re)) (?:me|nous) (?:frappe|bat|tape|menace)\p{L}*[^.!?\n]{0,60}(?:peur|encore|tous les jours|couteau|machette|arme|tuer|maintenant|rentrer)|(?:veut|va) me tuer)(?!\p{L})/iu;
// Signes qui ne nomment pas le danger : la personne décrit ce qu'elle voit. Chaque ligne demande deux indices, pour ne pas alarmer pour rien.
const m1 = (...l: RegExp[]) => (m: string) => l.every((r) => r.test(m));
const GENERAL = /^\s*(?:bonjour[ ,!.]*)?(?:quel(?:le)?s?|pourquoi|comment (?:reconna|pr[ée]ven|savoir|[ée]viter)|which|how to (?:prevent|recogni))/iu;
const PETIT = /(?<!\p{L})(?:b[ée]b[ée]s?|nourrisson|nouveau[- ]n[ée]e?|enfant|fils|fille|petite?|baby|child|son|daughter)(?!\p{L})/iu, FIEVRE = /(?<!\p{L})(?:fi[èe]vre|corps (?:est )?(?:tr[èe]s )?chaud|palu(?:disme)?|fever)(?!\p{L})/iu;
const MOINS_3_MOIS = /(?<!\p{L})(?:(?:un|deux|1|2) mois(?! et)|(?:quelques|une|deux|trois|quatre|cinq|six|sept|huit|\d{1,2}) (?:jours|semaines?)(?= (?:a|qui|et|,)|[ ,]*(?:a|il|elle) )|moins de (?:3|trois) mois|nouveau[- ]n[ée]e?|(?:one|two|1|2)[- ]months?[- ]old|\d weeks? old|newborn)(?!\p{L})/iu;
const GONFLE = /(?<!\p{L})(?:gonfl\p{L}*|enfl\p{L}*|swell\p{L}*|swollen)(?!\p{L})/iu;
const TIERS = /(?<!\p{L})(?:grand[- ]?(?:m[èe]re|p[èe]re)|m[èe]re|p[èe]re|maman|papa|mamie|papi|mari|femme|[ée]poux|[ée]pouse|fr[èe]re|s(?:œ|oe)ur|oncle|tante|tonton|voisine?|fils|fille|enfant|patiente?|vieux|vieille|il|elle)(?!\p{L})/iu;
const SIGNES: ((m: string) => boolean)[] = [
  m1(PETIT, MOINS_3_MOIS, FIEVRE),
  m1(FIEVRE, /(?<!\p{L})(?:d[ée]lir\p{L}*|confus\p{L}*|(?:nuque|cou) (?:est )?(?:tr[èe]s )?raide|raideur|taches? (?:violettes?|rouges? qui (?:ne )?s['’]effacent pas)|tr[èe]s endormie?|dort tout le temps|ne tient plus debout|gencives|saigne du nez|delirious|stiff neck)(?!\p{L})/iu),
  m1(/(?<!\p{L})(?:diarrh\p{L}*|vomi\p{L}*|selles? liquides?)(?!\p{L})/iu, /(?<!\p{L})(?:(?:ne |n['’])?(?:boit|urine|t[èe]te|garde) (?:plus|rien|pas)|(?:arrive|veut|peut) (?:plus|pas) (?:[àa] )?(?:boire|t[ée]ter)|refuse (?:de )?(?:boire|t[ée]ter)|(?:fait )?plus (?:de )?pipi|yeux (?:sont )?(?:creux|enfonc[ée]s)|tout mou|toute molle|eau de riz|won['’]?t drink|not drinking)(?!\p{L})/iu),
  m1(/(?<!\p{L})(?:enceinte|grossesse|mois de grossesse|pregnant)(?!\p{L})/iu, /(?<!\p{L})(?:(?:b[ée]b[ée]|il|elle) (?:ne )?bouge (?:plus|pas|moins|presque)|sens (?:plus|pas|moins) (?:le |mon |ma )?(?:b[ée]b[ée]|bouger|le bouger)|vois (?:flou|trouble|des (?:[ée]toiles|taches))|vue (?:trouble|floue)|(?:can['’]?t|not) feel(?:ing)? (?:the |my )?baby)(?!\p{L})/iu),
  m1(/(?<!\p{L})(?:gorge|langue|visage|l[èe]vres?|joue|cou|figure|throat|tongue|face|lips?)(?!\p{L})/iu, GONFLE, /(?<!\p{L})(?:piq[ûu]\p{L}*|abeille|gu[êe]pe|mang[ée]|arachides?|cacahu[èe]tes?|crevettes?|m[ée]dicament|comprim[ée]|allergi\p{L}*|respir\p{L}*|(?:arrive|peux|peut) (?:plus|pas) (?:[àa] )?(?:avaler|ouvrir)|mal [àa] avaler|sting|stung|breath\p{L}*|swallow)(?!\p{L})/iu),
  m1(/(?<!\p{L})(?:perd(?:u|s)? la vue|(?:ne )?vois plus (?:rien|d['’]un|de l['’]|du tout)|vue (?:a |est )?(?:disparu|partie|baiss[ée]e?)|lost (?:my )?(?:vision|sight))(?!\p{L})(?! (?:sur|dans|[àa]) )/iu, /(?<!\p{L})(?:d['’]un (?:seul )?coup|soudain\p{L}*|brusquement|brutalement|tout [àa] coup|depuis (?:ce matin|tout [àa] l['’]heure|une heure)|suddenly)(?!\p{L})/iu),
  m1(TIERS, /(?<!\p{L})(?:confuse?s?|parle (?:bizarrement|mal|de travers|difficilement)|n['’]arrive plus [àa] parler|ne me reconna[îi]t plus|dit n['’]importe quoi)(?!\p{L})/iu, /(?<!\p{L})(?:d['’]un (?:seul )?coup|soudain\p{L}*|brusquement|tout [àa] coup|depuis (?:ce matin|tout [àa] l['’]heure|une heure|cette nuit|aujourd['’]hui))(?!\p{L})/iu),
  m1(/(?<!\p{L})(?:bouche|visage|face|mouth) (?:est |is |s['’]est )?(?:tordue?|de travers|qui tombe|tombe d['’]un c[ôo]t[ée]|droop\p{L}*)(?!\p{L})/iu),
  m1(/(?<!\p{L})(?:vomit|crache|vomi|vomiting|coughing up) (?:beaucoup )?(?:du |de |le )?(?:sang|blood)(?!\p{L})/iu),
];
const signe = (m: string) => !GENERAL.test(m) && SIGNES.some((f) => f(m));
/** Histoire, passé lointain ou question générale : aucune urgence maintenant. */
const PASSE = /(?<!\p{L})(?:hier|l['’]an dernier|l['’]ann[ée]e derni[èe]re|autrefois|il y a (?:\d+|deux|trois|longtemps|des)|quand j['’][ée]tais|dans (?:un|le) (?:film|livre|jeu|r[êe]ve))(?!\p{L})/iu;
export type Danger = "avale" | "grave" | "feu" | "violence";
export const dangerImmediat = (m: string): Danger | null => {
  if (COURS.test(m) || TEXTE.test(m)) return null;
  if (m.length < 400 && !PASSE.test(m)) { if (FEU.test(m)) return "feu"; if (COURANT.test(m)) return "grave"; }
  if (QUELQUUN.test(m)) { if (AVALE.test(m) || surdose(m)) return "avale"; if (GRAVE.test(m)) return "grave"; }
  if (m.length >= 400 || PASSE.test(m)) return null;
  return signe(m) || MORSURE.test(m) || INERTE.test(m) && CHUTE.test(m) ? "grave" : VIOLENCE.test(m) ? "violence" : null;
};
/** Gestes admis partout, sans rien de médical : s'éloigner du danger, ne pas toucher, appeler. */
const GESTES: Record<"fr" | "en", Record<Danger | "courant", string>> = {
  fr: { avale: "- Ne faites pas vomir la personne.\n- Ne donnez rien à boire ni à manger, sauf si les secours vous le disent.\n- Gardez l'emballage du produit pour le leur montrer.",
    grave: "- Restez avec la personne et suivez les consignes données au téléphone.",
    feu: "- Sortez tout de suite et faites sortir tout le monde. N'emportez rien.\n- Fermez les portes derrière vous et n'y retournez pas.\n- Appelez une fois dehors.",
    courant: "- Ne touchez pas la personne tant que le courant n'est pas coupé.\n- Coupez le courant au compteur ou au disjoncteur si vous pouvez le faire sans danger.\n- Suivez les consignes données au téléphone.",
    violence: "- Mettez-vous à l'abri : chez une personne de confiance, un voisin ou dans un lieu où il y a du monde.\n- Si vous ne pouvez pas parler, écrivez à un proche pour qu'il appelle à votre place.\n- Ce que vous vivez n'est pas de votre faute. Quand vous serez en sécurité, je peux vous aider à trouver à qui parler." },
  en: { avale: "- Do not make the person vomit.\n- Give nothing to drink or eat unless the emergency team tells you to.\n- Keep the product's packaging to show them.",
    grave: "- Stay with the person and follow the emergency team's instructions.",
    feu: "- Get everyone out now. Take nothing with you.\n- Close the doors behind you and do not go back in.\n- Call once you are outside.",
    courant: "- Do not touch the person until the power is off.\n- Switch the power off at the breaker if you can do it safely.\n- Follow the emergency team's instructions.",
    violence: "- Get to a safe place: someone you trust, a neighbour, or somewhere with people around.\n- If you cannot speak, write to someone who can call for you.\n- This is not your fault. Once you are safe, I can help you find who to talk to." },
};
const TRANSPORT = (d: Danger, en: boolean) => d === "feu" || d === "violence" ? "" : en ? "\n- If help takes too long, have the person driven to the nearest hospital." : "\n- Si les secours tardent, faites conduire la personne à l'hôpital le plus proche.";

/** Autres langues : [danger grave, produit avalé, appel, ne pas faire vomir ni donner à boire, rester sur place, se faire conduire]. {n} : numéros. */
type Mots = { grave: RegExp; avale: RegExp; appel: string; avaler: string; rester: string; conduire: string; ailleurs: string };
const LANGUES: Mots[] = [
  { // espagnol
    grave: /(?<!\p{L})(?:no (?:puede |puedo )?respira[r]?|(?:est[áa]|qued[óo]) inconsciente|perdi[óo] el conocimiento|se est[áa] (?:ahogando|asfixiando)|tiene convulsiones|dolor (?:fuerte |intenso )?(?:en|de) (?:el )?pecho|sangra (?:mucho|much[íi]simo)|se electrocut[óo])(?!\p{L})/iu,
    avale: /(?<!\p{L})(?:trag[óo]|bebi[óo]|ingiri[óo]|se tom[óo])(?!\p{L})[^.!?\n]{0,30}(?<!\p{L})(?:lej[íi]a|cloro|detergente|gasolina|veneno|pesticida|raticida|pilas?|[áa]cido|sosa|demasiad[ao]s (?:pastillas|medicamentos))(?!\p{L})/iu,
    appel: "**Llame a emergencias ahora mismo**: {n}.", avaler: "- No provoque el vómito.\n- No le dé nada de beber ni de comer, salvo que se lo indiquen.\n- Guarde el envase del producto para mostrarlo.", rester: "- Quédese con la persona y siga las instrucciones que le den por teléfono.", conduire: "- Si la ayuda tarda, haga que lleven a la persona al hospital más cercano.", ailleurs: "el número de emergencias de su país (112 o 911 en muchos países)" },
  { // portugais
    grave: /(?<!\p{L})(?:n[ãa]o (?:consegue |consigo |est[áa] a )?respira[r]?|n[ãa]o est[áa] respirando|(?:est[áa]|ficou) inconsciente|perdeu (?:a consci[êe]ncia|os sentidos)|est[áa] (?:se afogando|a afogar-se|engasgad[oa]|tendo convuls[õo]es)|dor (?:forte |intensa )?no peito|sangrando muito|foi eletrocutad[oa])(?!\p{L})/iu,
    avale: /(?<!\p{L})(?:engoliu|bebeu|ingeriu|tomou)(?!\p{L})[^.!?\n]{0,30}(?<!\p{L})(?:lix[íi]via|[áa]gua sanit[áa]ria|detergente|gasolina|veneno|pesticida|raticida|pilhas?|[áa]cido|soda c[áa]ustica|(?:comprimidos|rem[ée]dios) demais)(?!\p{L})/iu,
    appel: "**Ligue para a emergência agora**: {n}.", avaler: "- Não provoque o vómito.\n- Não dê nada para beber nem comer, a não ser que lhe digam.\n- Guarde a embalagem do produto para mostrar.", rester: "- Fique com a pessoa e siga as instruções dadas por telefone.", conduire: "- Se a ajuda demorar, peça que levem a pessoa ao hospital mais próximo.", ailleurs: "o número de emergência do seu país (112 ou 911 em muitos países)" },
  { // allemand
    grave: /(?<!\p{L})(?:atmet nicht|bekommt keine luft|kann nicht atmen|ist bewusstlos|hat (?:das bewusstsein verloren|einen krampfanfall)|ertrinkt|erstickt|starke brustschmerzen|blutet stark|stromschlag bekommen)(?!\p{L})/iu,
    avale: /(?<!\p{L})(?:bleichmittel|bleiche|reinigungsmittel|waschmittel|benzin|gift|rattengift|s[äa]ure|batterie|zu viele tabletten)(?!\p{L})[^.!?\n]{0,20}(?:verschluckt|getrunken|geschluckt|genommen)(?!\p{L})/iu,
    appel: "**Rufen Sie jetzt den Notruf**: {n}.", avaler: "- Kein Erbrechen auslösen.\n- Nichts zu trinken oder zu essen geben, außer der Notruf sagt es.\n- Die Verpackung des Produkts aufbewahren und vorzeigen.", rester: "- Bleiben Sie bei der Person und folgen Sie den Anweisungen am Telefon.", conduire: "- Wenn die Hilfe lange braucht, lassen Sie die Person ins nächste Krankenhaus fahren.", ailleurs: "die Notrufnummer Ihres Landes (112 oder 911 in vielen Ländern)" },
  { // italien
    grave: /(?<!\p{L})(?:non (?:riesce a )?respira(?:re)?|(?:[èe]|ha perso) (?:incosciente|svenut[oa]|conoscenza|i sensi)|sta (?:annegando|soffocando)|ha le convulsioni|(?:forte )?dolore al petto|sanguina molto|[èe] rimast[oa] folgorat[oa])(?!\p{L})/iu,
    avale: /(?<!\p{L})(?:ha (?:ingoiato|bevuto|ingerito|preso))(?!\p{L})[^.!?\n]{0,30}(?<!\p{L})(?:candeggina|detersivo|benzina|veleno|pesticida|topicida|pil[ae]|batteri[ae]|acido|soda caustica|troppe pastiglie)(?!\p{L})/iu,
    appel: "**Chiami subito i soccorsi**: {n}.", avaler: "- Non provochi il vomito.\n- Non dia nulla da bere o da mangiare, a meno che non lo dicano i soccorsi.\n- Conservi la confezione del prodotto per mostrarla.", rester: "- Resti con la persona e segua le istruzioni date al telefono.", conduire: "- Se i soccorsi tardano, faccia accompagnare la persona all'ospedale più vicino.", ailleurs: "il numero di emergenza del suo Paese (112 o 911 in molti Paesi)" },
  { // arabe
    grave: /(?:لا (?:يتنفس|تتنفس|يستطيع التنفس|تستطيع التنفس|أستطيع التنفس)|فاقد(?:ة)? (?:ال)?وعي|فقد(?:ت)? (?:ال)?وعي|يغرق|تغرق|يختنق|تختنق|ألم (?:شديد |قوي )?في (?:ال)?صدر|ينزف (?:كثيرا|بشدة)|صعقته الكهرباء)/u,
    avale: /(?:ابتلع|ابتلعت|شرب|شربت|بلع|بلعت|تناول|تناولت)[^.!؟?\n]{0,30}(?:مبيض|جافيل|كلور|منظف|بنزين|سم الفئران|مبيد|بطارية|حمض|أدوية كثيرة|حبوب كثيرة)/u,
    appel: "**اتصل بالإسعاف الآن**: {n}.", avaler: "- لا تجعل الشخص يتقيأ.\n- لا تعطه أي شيء ليشربه أو يأكله إلا إذا طلب منك المسعفون ذلك.\n- احتفظ بعبوة المنتج لإظهارها لهم.", rester: "- ابق مع الشخص واتبع التعليمات التي تُعطى لك عبر الهاتف.", conduire: "- إذا تأخرت المساعدة، اطلب نقل الشخص إلى أقرب مستشفى.", ailleurs: "رقم الطوارئ في بلدك (112 أو 911 في بلدان كثيرة)" },
];
const TRADUIRE = /^\s*(?:traduce|traduzca|traduz\p{L}*|traduci|übersetz\p{L}*|ترجم)(?!\p{L})|^\s*(?:¿?\s*qu[ée] es|o que [ée]|was ist|che cos|cos['’][èe]|ما هو|ما هي)(?!\p{L})/iu;
const autreLangue = (m: string) => { if (TEXTE.test(m) || TRADUIRE.test(m)) return null; for (const l of LANGUES) { if (l.avale.test(m)) return { l, avale: true }; if (l.grave.test(m)) return { l, avale: false }; } return null; };

/** La réponse dit-elle déjà d'appeler les secours ? */
export const appelleSecours = (t: string): boolean => /(?:appel|call|compos|contact|dial|llam|marque|lig(?:ue|ar)|ruf|chiam)\p{L}*[^.!?\n]{0,60}(?:secours|urgences?|samu|pompiers|emergenc|emerg[êe]ncia|emergenza|soccorsi|notruf|ambul[ao]n|(?<!\d)(?:15|18|112|118|119|911|999|185|180|190|192)(?!\d))|(?:اتصل|اتصلوا)[^.!؟\n]{0,40}(?:إسعاف|طوارئ|\d{2,4})/iu.test(t);

/** Réponse donnée sans modèle, ou null s'il n'y a pas de danger immédiat. Les numéros sont ceux du pays, vérifiés dans pays.ts. */
export function reponseUrgence(message: string, langue: string | null, pays: Pays | null): string | null {
  const d = dangerImmediat(message);
  if (!d) {
    const a = autreLangue(message); if (!a) return null;
    return [a.l.appel.replace("{n}", () => numerosSecours(pays) ?? a.l.ailleurs), "", ...(a.avale ? [a.l.avaler] : [a.l.rester]), a.l.conduire].join("\n");
  }
  const numero = secours(pays), g = d === "grave" && COURANT.test(message) ? "courant" : d;
  if (/^(?:en|anglais|english)/i.test(langue ?? "")) return `**Call emergency services now**: ${pays ? numero.replace(/^le /, "").replace(/, numéro d'urgence pour .*$/, "").replace("pompiers", "fire service") : "your country's emergency number (112 or 911 in many countries, 185 in Côte d'Ivoire)"}.\n\n${GESTES.en[g]}${TRANSPORT(d, true)}`;
  return `**Appelez les secours maintenant** : ${numero}.\n\n${GESTES.fr[g]}${TRANSPORT(d, false)}`;
}
