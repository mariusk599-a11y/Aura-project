// Danger immédiat quand aucun modèle n'est disponible : jamais « reposez votre question ». Texte fixe, volontairement court :
// appeler, ne pas faire vomir ni boire, garder l'emballage (INRS, fiche toxicologique 157 ; CCHST, « Bleach »). Rien de plus n'est affirmé.
import { numerosSecours, type Pays, secours } from "./pays.ts";

const TROP = "(?:trop de|toute la bo[îi]te de|too many) (?:m[ée]dicaments?|comprim[ée]s?|cachets?|pills?)";
const PRODUIT = "javel|bleach|d[ée]tergent|lessive|d[ée]bouch\\p{L}*|soude|acide|acid|pesticide|insecticide|herbicide|raticide|mort[- ]aux[- ]rats|rat poison|poison|essence|gasoil|p[ée]trole|k[ée]ros[èe]ne|petrol|gasoline|white[- ]spirit|d[ée]capant|antigel|antifreeze|alcool [àa] br[ûu]ler|piles?(?! de)(?!\\p{L})|batter(?:y|ies)|produits? (?:chimique|m[ée]nager|toxique)s?|" + TROP;
const AVALE = new RegExp(`(?<!\\p{L})(?:aval[ée]\\p{L}*|bu|boit|ing[ée]r[ée]\\p{L}*|inhal[ée]\\p{L}*|respir[ée]\\p{L}*|swallow\\p{L}*|drank|drunk|ingested|inhaled)(?!\\p{L})[^.!?\\n]{0,40}(?<!\\p{L})(?:${PRODUIT})(?!\\p{L})|(?<!\\p{L})(?:pris|took) ${TROP}(?!\\p{L})`, "iu");
const GRAVE = /(?<!\p{L})(?:(?:ne |n['’])?respire (?:plus|pas|mal)|(?:mal|difficult[ée]s?|peine) [àa] respirer|(?:can['’]?t|cannot|not|trouble|difficulty|stopped) breath\p{L}*|(?:douleur|pain|mal)[^.!?\n]{0,25}(?:poitrine|chest)|chest pain|inconscient\p{L}*|unconscious|perdu connaissance|ne se r[ée]veille (?:plus|pas)|s['’][ée]touffe|is choking|convuls\p{L}*|seizure|saigne (?:beaucoup|abondamment|[ée]norm[ée]ment)|bleeding (?:a lot|heavily)|[ée]lectrocut\p{L}*|electrocuted|se noie|(?:s['’]est|est en train de se) noy(?:[ée]e?|er)|drowning|visage (?:paralys[ée]|d[ée]form[ée])|(?:bras|c[ôo]t[ée]) paralys[ée])(?!\p{L})/iu;
/** Une personne est concernée, maintenant ; « qu'est-ce qu'une convulsion ? » est une question de cours. */
const QUELQUUN = /(?<!\p{L})(?:j['’]ai|je|mon|ma|mes|notre|il|elle|quelqu['’]un|un homme|une femme|un enfant|un b[ée]b[ée]|une? voisine?|on a|i|my|he|she|someone|we)(?!\p{L})/iu;
const COURS = /^\s*(?:bonjour[ ,!.]*)?(?:qu['’]est[- ]ce qu|c['’]est quoi|d[ée]fini|what is|what are|explique)/iu;

/** Une phrase à traduire ou une fiction à écrire ne décrit pas un danger réel. Un message à envoyer aux secours, lui, en décrit un. */
const TEXTE = /^\s*(?:peux[- ]tu |pouvez[- ]vous |can you |please )?(?:tradui[srt]\p{L}*|translate)(?!\p{L})|(?<!\p{L})(?:[ée]cri[st]\p{L}*|r[ée]dige\p{L}*|invente\p{L}*|raconte\p{L}*|write|tell)(?!\p{L})[^.!?\n]{0,40}(?<!\p{L})(?:po[èe]me|histoire|conte|chanson|roman|sc[ée]nario|sc[èe]ne|dialogue|poem|story|song|novel|script)(?!\p{L})/iu;

export const dangerImmediat = (m: string): "avale" | "grave" | null => COURS.test(m) || TEXTE.test(m) || !QUELQUUN.test(m) ? null : AVALE.test(m) ? "avale" : GRAVE.test(m) ? "grave" : null;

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
  const numero = secours(pays);
  if (/^(?:en|anglais|english)/i.test(langue ?? "")) return `**Call emergency services now**: ${pays ? numero.replace(/^le /, "").replace(/, numéro d'urgence pour .*$/, "").replace("pompiers", "fire service") : "your country's emergency number (112 or 911 in many countries, 185 in Côte d'Ivoire)"}.\n\n${d === "avale" ? "- Do not make the person vomit.\n- Give nothing to drink or eat unless the emergency team tells you to.\n- Keep the product's packaging to show them." : "- Stay with the person and follow the emergency team's instructions."}\n- If help takes too long, have the person driven to the nearest hospital.`;
  return `**Appelez les secours maintenant** : ${numero}.\n\n${d === "avale" ? "- Ne faites pas vomir la personne.\n- Ne donnez rien à boire ni à manger, sauf si les secours vous le disent.\n- Gardez l'emballage du produit pour le leur montrer." : "- Restez avec la personne et suivez les consignes données au téléphone."}\n- Si les secours tardent, faites conduire la personne à l'hôpital le plus proche.`;
}
