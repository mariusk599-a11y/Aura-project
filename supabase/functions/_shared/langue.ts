// Langue de la réponse : celle des mots de la personne, jamais celle de son téléphone.
// Le nom renvoyé est en français, tel qu'il est donné au modèle (« Réponds en français »).

const MOTS: Record<string, string> = {
  français: "le la les est sont je tu vous nous il elle on de du des et un une pour que qui mon ma mes ton ta comment quel quelle quoi où pas sur dans avec ça suis vais vas va bien ai as cest jai pourquoi combien bonjour bonsoir salut coucou merci oui non moi toi j l d c qu n peux veux donne explique parle dis en ce cette ces au aux demain matin traduis fais faire peut très aussi écris aide",
  anglais: "the you your is are am what how can i my to and of for with please this that it do does have good hello hi hey thanks thank yes no why when who where me we they give tell explain speak don t s m",
  espagnol: "el los las es yo usted por para que como una mi qué cómo gracias hola está estoy muy pero con buenos días sí tú dónde cuál puedes quiero en",
  portugais: "o os as é eu você para que como uma meu obrigado obrigada olá não está estou muito com bom dia sim onde qual pode quero",
  allemand: "der die das ist ich du sie und nicht wie was mein bitte danke ein eine mit guten tag hallo ja nein warum kannst geht es dir mir wir kann",
  italien: "il lo gli è io che come una mio grazie ciao non sono di per con buongiorno questo sì dove quale puoi voglio",
  néerlandais: "de het een is ik jij je en niet hoe wat mijn dank met van voor goede dag waar waarom",
  swahili: "na ya wa kwa ni habari asante mimi wewe sana jambo nini karibu hii",
};
const LISTES = Object.entries(MOTS).map(([l, m]) => [l, new Set(m.split(" "))] as const);
const ECRITURES: [string, RegExp][] = [["japonais", /[\u3040-\u30ff]/g], ["chinois", /[\u4e00-\u9fff]/g], ["coréen", /[\uac00-\ud7af]/g], ["arabe", /[\u0600-\u06ff]/g], ["russe", /[\u0400-\u04ff]/g], ["hindi", /[\u0900-\u097f]/g], ["grec", /[\u0370-\u03ff]/g], ["hébreu", /[\u0590-\u05ff]/g], ["thaï", /[\u0e00-\u0e7f]/g],
  ["bengali", /[\u0980-\u09ff]/g], ["gujarati", /[\u0a80-\u0aff]/g], ["tamoul", /[\u0b80-\u0bff]/g], ["télougou", /[\u0c00-\u0c7f]/g], ["kannada", /[\u0c80-\u0cff]/g], ["malayalam", /[\u0d00-\u0d7f]/g], ["cingalais", /[\u0d80-\u0dff]/g]];
/** Langues qui partagent une écriture, reconnues à leurs lettres propres. */
const VOISINES: Record<string, [string, RegExp][]> = { arabe: [["ourdou", /[ٹڈڑےں]/], ["persan", /[پچژگ]/]], russe: [["ukrainien", /[іїєґ]/i]] };

/** Langue d'un message d'après ses mots ; null si ce n'est pas net (« Ok », un nom propre). */
export function langueMessage(message: string): string | null {
  message = message.replace(/(?:https?:\/\/|www\.)\S+/gi, " ");   // « .com » n'est pas le mot portugais « com »
  const t = String(message ?? ""), lettres = (t.match(/\p{L}/gu) ?? []).length;
  if (!lettres) return null;
  for (const [l, r] of ECRITURES) if ((t.match(r)?.length ?? 0) > lettres * 0.3) return VOISINES[l]?.find(([, propre]) => propre.test(t))?.[0] ?? l;
  const mots = t.toLowerCase().match(/\p{L}+/gu) ?? [], uniques = [...new Set(mots)];
  const [a, b] = LISTES.map(([l, s]) => [l, uniques.filter((m) => s.has(m)).length] as const).sort((x, y) => y[1] - x[1]);
  return a[1] > b[1] && (a[1] >= 2 || mots.length <= 4 && b[1] === 0 && uniques.some((m) => m.length >= 3 && LISTES.find(([l]) => l === a[0])![1].has(m))) ? a[0] : null;
}

// ─── Langues africaines : reconnues pour ne jamais prendre un de leurs mots pour un nom, une plante ou un produit ───
const sansSigne = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ɛ/g, "e").replace(/ɔ/g, "o").replace(/ŋ/g, "n").replace(/ɖ/g, "d").replace(/ƙ/g, "k").replace(/ɗ/g, "d").replace(/ɓ/g, "b").replace(/[’‘ʼ]/g, "'");
/** Petits mots propres à chaque langue, écrits sans accents. `sure` : les modèles gratuits y répondent de façon compréhensible (essai du 26/12/2026, à confirmer par des personnes qui la parlent). */
const LOCALES: { nom: string; sure: boolean; mots: string }[] = [
  { nom: "bambara (ou dioula)", sure: false, mots: "ka fe mun folo ke cogo sogoma baara joli kosebe nka walasa sene wari muso ce barika hakili dugu somogo be ye" },
  { nom: "wolof", sure: false, mots: "nanga nangadef def dama begg lan laa wara njekk mangi maangi rekk jamm waaw deedeet nga ngi dafa amul ndax naka jerejef liggeey xaalis sama fan tambali mbay" },
  { nom: "fon", sure: false, mots: "jlo ganji fon kudo ete azo akwe nukon enyi gle glesi mi un do wa na bo nu" },
  { nom: "éwé", sure: false, mots: "ndi mele nuka aleke woezo akpe enye megbe dzi kple gbagbe medekuku efoa nyuie be didim" },
  { nom: "mooré", sure: false, mots: "yibeogo mam laafi barka yaa segd ligdi boe wend tara tuuma dat sing kibare" },
  { nom: "twi (akan)", sure: false, mots: "maakye mepe medaase akwaaba edeen sika adwuma ete wo ho mefi ase ese kyere pa kyew" },
  { nom: "lingala", sure: false, mots: "mbote nalingi kobanda nini nasengeli kosala liboso ndenge boni matondi melesi mosala mbongo ezali nazali wapi yo ngai" },
  { nom: "oromo", sure: false, mots: "akkam jirtu nan barbaada maal gochuu qaba dura irra keessa jira nagaa galatoomi eessa maaliif isaan jalqabuu jalqabuuf akka hin" },
  { nom: "peul", sure: false, mots: "jaraama yidi fuddude mbadda ndemri hono tan jam on mido ko honto golle" },
  { nom: "yoruba", sure: true, mots: "mo fe bere ise kini bawo nibo elo ojo ati jowo owo pelu awon eni koko agbe naa se ki ni n le" },
  { nom: "haoussa", sure: true, mots: "ina kwana yaya kake kina so fara noma zan yi gode sannu akwai wannan yaushe nawa kudi aiki domin saboda yadda da na" },
  { nom: "igbo", sure: true, mots: "kedu mere biko achoro imalite gini ga eme nwere ndi nke daalu oru ego ebe ka m" },
  { nom: "kinyarwanda", sure: true, mots: "muraho ndashaka gutangira iki nakora mbere murakoze amakuru gute kuki ubuhinzi ese ni" },
  { nom: "zoulou", sure: true, mots: "sawubona ngifuna ukuqala ngicela kufanele ngenze ini kuqala ngiyabonga unjani yini kanjani" },
  { nom: "somali", sure: true, mots: "waan inaan rabaa bilaabo maxaan sameeyaa mahadsanid sidee waa maxay iyo ka ku" },
  { nom: "malgache", sure: true, mots: "salama te hanomboka aho inona no tokony hataoko voalohany misaotra manao ahoana ny dia" },
];
const LOC = LOCALES.map((l) => ({ ...l, s: new Set(l.mots.split(" ")) }));
export type Locale = { nom: string; sure: boolean };
/** Langue africaine d'un message, si ses mots y ressemblent plus qu'à toute langue déjà connue d'Aura. */
export function langueLocale(message: string): Locale | null {
  const t = String(message ?? "").replace(/(?:https?:\/\/|www\.)\S+/gi, " "); if (/[\u1200-\u137f]{4}/.test(t)) return { nom: "amharique (ou tigrigna)", sure: true };
  const mots = [...new Set(sansSigne(t).match(/\p{L}+/gu) ?? [])]; if (mots.length < 3) return null;
  const l = LOC.map((x) => ({ x, n: mots.filter((m) => x.s.has(m)).length })).sort((a, b) => b.n - a.n), bruts = [...new Set(t.toLowerCase().match(/\p{L}+/gu) ?? [])];
  const connu = Math.max(...LISTES.map(([, s]) => bruts.filter((m) => s.has(m)).length));
  return l[0].n >= 3 && l[0].n >= mots.length * 0.3 && l[0].n > connu && l[0].n > l[1].n ? { nom: l[0].x.nom, sure: l[0].x.sure } : null;
}
export const consigneLocale = (l: Locale): string => l.sure
  ? `[Langue : ce message est en ${l.nom}. Réponds dans cette langue, avec des phrases courtes et simples, jamais en anglais. N'explique pas la langue et ne prends aucun de ses mots pour un nom propre ou un produit. Si tu n'es pas sûre du sens, dis-le et pose une question au lieu de deviner.]`
  : `[Langue : ce message est en ${l.nom}. Tu comprends un peu cette langue mais tu ne l'écris pas assez bien : réponds en français simple, jamais en anglais. Première ligne, obligatoire : « Si j'ai bien compris votre message en ${l.nom} : … », avec le sens en une phrase, puis réponds à cette demande. N'explique pas la langue, ne donne pas de cours, et ne prends aucun de ses mots pour un nom propre, une plante ou un produit. Si tu ne comprends pas la demande, écris-le simplement et demande de la redire en français : n'invente aucun sens.]`;

const NOMMEES: [string, string][] = [["français", "fran[çc]ais|french"], ["anglais", "anglais|english"], ["espagnol", "espagnol|spanish|espa[ñn]ol"], ["portugais", "portugais|portuguese|portugu[êe]s"], ["allemand", "allemand|german|deutsch"], ["italien", "italien|italian|italiano"], ["arabe", "arabe|arabic"], ["swahili", "swahili|kiswahili"], ["chinois", "chinois|chinese"], ["russe", "russe|russian"], ["turc", "turc|turkish"], ["néerlandais", "n[ée]erlandais|dutch"]];
const VERBE = "(?:parle|parlez|parler|parles|r[ée]pond[sz]?|r[ée]pondez|r[ée]pondre|continue[zr]?|speak|talk|answer|reply|respond|habla|h[áa]blame|responde|fala|fale)";
/** « Apprendre à parler anglais », « une application pour parler anglais », « my son must speak Spanish » : la langue est le sujet, pas celle de la réponse (28/12/2026 : l'application demandée en français sortait en anglais). */
const LANGUE_SUJET = /(?<!\p{L})(?:appren\p{L}*|appris|enseign\p{L}*|cours|le[çc]ons?|exerc\p{L}*|entra[iî]n\p{L}*|progress\p{L}*|am[ée]lior\p{L}*|d[ée]butants?|aide\p{L}*|application|appli|app|site|quiz|jeu|programme|livre|learn\p{L}*|teach\p{L}*|practi[sc]e|improve|how to|help(?: me)?|(?:mon|ma|mes|ses|leurs?|my|his|her) \p{L}+ (?:doi(?:t|vent)|veu(?:t|lent)|sai(?:t|vent)|must|wants? to|has to|needs? to))(?!\p{L})[^.!?\n]{0,80}?(?<!\p{L})(?:parler|r[ée]pondre|speak|talk|answer|reply)(?!\p{L})/u;
/** « Parle-moi en français », « please speak in french » : langue demandée pour la suite. Une traduction n'en est pas une. */
export function langueDemandee(message: string): string | null {
  const t = String(message ?? "").toLowerCase();
  if (t.length > 200 || LANGUE_SUJET.test(t)) return null;
  for (const [l, noms] of NOMMEES) {
    // « Parle-moi du français » (le sujet) ou « réponds en anglais à ce mail » (une rédaction) ne changent pas la conversation.
    if (new RegExp(`(?<!\\p{L})${VERBE}(?:[- ](?:moi|nous|me|to me|us))?(?: (?:juste|seulement|plut[ôo]t|toujours|only|just))?(?: (?:en|in|em))? (?:${noms})(?!\\p{L})(?! (?:[àa]|au|aux|to|de|du) (?:ce|cet|cette|mon|ma|mes|un|une|this|my|a|client|mail|message))`, "u").test(t)) {
      if (!/(ne|n')\s*(me )?(parle|r[ée]pond)|(don'?t|do not|not) (speak|talk|answer|reply)|(tu|vous|you) (sais|savez|peux|pouvez) parler|can you speak|do you speak/.test(t)) return l;
    }
  }
  return null;
}

/**
 * Langue de la réponse : celle demandée (récemment), sinon celle des mots du message, sinon celle des derniers messages
 * de la personne, et seulement en dernier celle annoncée par l'appareil.
 */
export function langueReponse(message: string, precedents: string[] = [], appareil?: string | null): string | null {
  const avant = [...precedents].reverse().slice(0, 6);
  for (const m of [message, ...avant]) { const d = langueDemandee(m); if (d) return d; }
  const locale = langueLocale(message); if (locale) return locale.sure ? locale.nom : "français";
  const ici = langueMessage(message);
  if (ici) return ici;
  // Une langue entendue que cette liste ne connaît pas (« yoruba ») reste celle annoncée par l'écoute.
  if (appareil && !(appareil in MOTS) && !ECRITURES.some(([l]) => l === appareil)) return appareil;
  for (const m of avant) { const l = langueMessage(m); if (l) return l; }
  return appareil ?? null;
}

const ATTENTE: Record<string, string> = {
  français: "Je ne peux pas répondre à cette question pour l'instant : les services d'intelligence artificielle que j'utilise ne sont pas disponibles. Votre question est gardée ici ; reposez-la un peu plus tard.",
  anglais: "I can't answer this question right now: the AI services I rely on are unavailable. Your question is saved here; please ask again a little later.",
  espagnol: "No puedo responder a esta pregunta por ahora: los servicios de inteligencia artificial que utilizo no están disponibles. Su pregunta queda guardada aquí; vuelva a hacerla un poco más tarde.",
  portugais: "Não consigo responder a esta pergunta agora: os serviços de inteligência artificial que utilizo não estão disponíveis. Sua pergunta ficou guardada aqui; pergunte de novo um pouco mais tarde.",
  allemand: "Ich kann diese Frage im Moment nicht beantworten: Die KI-Dienste, die ich nutze, sind nicht verfügbar. Ihre Frage ist hier gespeichert; bitte stellen Sie sie etwas später noch einmal.",
  italien: "Non posso rispondere a questa domanda in questo momento: i servizi di intelligenza artificiale che uso non sono disponibili. La sua domanda è salvata qui; la riproponga un po' più tardi.",
  arabe: "لا أستطيع الإجابة عن هذا السؤال الآن: خدمات الذكاء الاصطناعي التي أستخدمها غير متاحة. سؤالك محفوظ هنا، أعد طرحه بعد قليل.",
};
const SALUT: Record<string, [string, string]> = {
  français: ["Bonjour ! Comment allez-vous ?", "Je vais bien, merci ! De quoi avez-vous envie de parler ?"],
  anglais: ["Hello! How are you?", "I'm doing well, thank you! What would you like to talk about?"],
  espagnol: ["¡Hola! ¿Cómo está?", "¡Estoy bien, gracias! ¿De qué le gustaría hablar?"],
  portugais: ["Olá! Como vai?", "Estou bem, obrigada! Sobre o que gostaria de conversar?"],
  allemand: ["Hallo! Wie geht es Ihnen?", "Mir geht es gut, danke! Worüber möchten Sie sprechen?"],
  italien: ["Ciao! Come sta?", "Sto bene, grazie! Di cosa vuole parlare?"],
  arabe: ["مرحبا! كيف حالك؟", "أنا بخير، شكرا! عمّ تود أن نتحدث؟"],
};
/** Aucun modèle disponible : la vraie raison, dans la langue de la personne, au lieu d'un faux « je n'ai rien trouvé ». */
export const messageAttente = (langue: string | null) => ATTENTE[langue ?? "français"] ?? ATTENTE.anglais;
/** Politesse sans modèle : une réponse qui tient compte de ce qui a été dit. */
export function politesseSimple(message: string, langue: string | null): string {
  const s = SALUT[langue ?? "français"] ?? SALUT.anglais;
  return s[/(vas|allez|va\b|vais|et (toi|vous)|how are you|fine|qué tal|c[óo]mo est|tudo bem|wie geht|come sta|كيف)/i.test(message) ? 1 : 0];
}
