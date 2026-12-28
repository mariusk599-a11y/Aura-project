import { langueLocale, consigneLocale } from "../_shared/langue.ts";
import { assertEquals, assert } from "jsr:@std/assert@1";
import { langueDemandee, langueMessage, langueReponse, messageAttente, politesseSimple } from "../_shared/langue.ts";

Deno.test("démo ratée : du français sur un téléphone réglé en anglais reçoit du français", () => {
  for (const m of ["Bonjour.", "Salut, comment tu vas?", "Je vais bien et toi, qu'est-ce que tu fais ?", "Oui", "C'est quoi la photosynthèse ?", "Explique la gravité", "Merci beaucoup"]) assertEquals(langueReponse(m, [], "anglais"), "français", m);
  assertEquals(langueReponse("please speak in french i don't understand english", [], "anglais"), "français");
  assertEquals(langueMessage("https://boutique.example.com/com/e/para"), null); assertEquals(langueReponse("https://exemple.com/", [], "français"), "français");
  assertEquals(langueReponse("Kouassi Koffi", ["please speak in french i don't understand english"], "anglais"), "français");
});
Deno.test("chaque langue garde la sienne", () => {
  for (const [m, l] of [["Hello", "anglais"], ["How are you?", "anglais"], ["Hola, ¿qué tal?", "espagnol"], ["¿Cómo puedo aprender inglés rápido? Gracias", "espagnol"], ["Olá, você pode me ajudar?", "portugais"], ["Wie geht es dir?", "allemand"], ["مرحبا كيف حالك", "arabe"], ["こんにちは、元気ですか", "japonais"], ["Привет, как дела", "russe"], ["Habari, asante sana", "swahili"], ["Can you give me two tips to save money as a student?", "anglais"], ["Est-ce que je dois quitter mon travail ?", "français"]]) assertEquals(langueMessage(m), l, m);
  for (const m of ["Ok", "123", "", "Cocody"]) assertEquals(langueMessage(m), null, m);
  assertEquals(langueReponse("Ok", ["Good morning, how are you?"], "français"), "anglais");
  assertEquals(langueReponse("Bawo ni", [], "yoruba"), "yoruba");
});
Deno.test("langue demandée : reconnue, sans confondre avec une traduction ou un sujet", () => {
  for (const [m, l] of [["Parle-moi en français", "français"], ["réponds en anglais", "anglais"], ["parle français s'il te plaît", "français"], ["speak english please", "anglais"], ["Je veux que tu me parles en espagnol", "espagnol"]] as const) assertEquals(langueDemandee(m), l, m);
  for (const m of ["Traduis bonjour en anglais", "Tu sais parler anglais ?", "Do you speak French?", "Réponds en anglais à ce mail : merci", "Ne me parle pas en anglais", "J'apprends l'anglais"]) assertEquals(langueDemandee(m), null, m);
});
Deno.test("sans modèle : phrase honnête dans la bonne langue", () => {
  assert(messageAttente("anglais").includes("unavailable")); assert(messageAttente(null).includes("ne sont pas disponibles"));
  // Une panne est dite, jamais expliquée par une cause supposée (affluence, trop de monde).
  for (const l of ["français", "anglais", "espagnol", "portugais", "allemand", "italien", "arabe"]) assert(!/beaucoup de personnes|a lot of people|mucha gente|muita gente|viele menschen|molte persone|عدد كبير/i.test(messageAttente(l)), l); assert(!/fiable|trouvé/.test(messageAttente("français")));
  assertEquals(politesseSimple("Je vais bien et toi", "français"), "Je vais bien, merci ! De quoi avez-vous envie de parler ?");
  assertEquals(politesseSimple("Hello", "anglais"), "Hello! How are you?");
});

Deno.test("langue : une écriture partagée ne confond pas l'ourdou, le persan et l'ukrainien avec leurs voisines", () => {
  for (const [t, l] of [["یہ میری آواز ہے", "ourdou"], ["چطور می‌توانم کمک بگیرم", "persan"], ["كيف حالك", "arabe"], ["Як справи, що ти робиш і де", "ukrainien"], ["Как дела", "russe"], ["আপনি কেমন আছেন", "bengali"], ["எப்படி இருக்கிறீர்கள்", "tamoul"]]) assertEquals(langueMessage(t), l, t);
});

Deno.test("« en » et « je » sont français aussi : jamais de réponse en néerlandais par erreur", () => {
  for (const m of ["Traduis en anglais : je pars demain matin.", "je suis en retard", "je reviens en bus"]) assertEquals(langueReponse(m, [], "français"), "français", m);
  assertEquals(langueReponse("Ik wil graag een brief, het is voor mijn werk", [], "français"), "néerlandais");
  assertEquals(langueReponse("Vivo en Madrid y quiero una carta", [], "français"), "espagnol");
});

Deno.test("langues africaines : reconnues avec ou sans accents, jamais à la place d'une langue connue", () => {
  for (const [t, l] of [["I ni ce. N b'a fɛ ka sɛnɛ kɛ. N ka kan ka mun kɛ fɔlɔ ?", "bambara"], ["n b'a fe ka baara ke, mun folo", "bambara"], ["Nanga def? Dama bëgg tàmbali mbay. Lan laa wara njëkk def?", "wolof"], ["Akkam jirtu? Qonna jalqabuu nan barbaada. Dura maal gochuu qaba?", "oromo"], ["A fɔ́n ganji à? Un jló na bɛ́ glesi azɔ̌. Etɛ un ka ɖó na wa jɛ nukɔn?", "fon"],
    ["Ẹ n lẹ. Mo fẹ́ bẹ̀rẹ̀ iṣẹ́ àgbẹ̀. Kí ni kí n kọ́kọ́ ṣe?", "yoruba"], ["Sannu, ina so in fara noma, me zan yi?", "haoussa"], ["Mbote, nalingi kobanda mosala, nini nasengeli kosala liboso?", "lingala"], ["Muraho, ndashaka gutangira ubuhinzi, nakora iki mbere?", "kinyarwanda"], ["Sawubona, ngifuna ukuqala, kufanele ngenze ini?", "zoulou"], ["ሰላም እንዴት ነህ", "amharique"]]) assert(langueLocale(t)?.nom.startsWith(l), `${t} → ${langueLocale(t)?.nom}`);
  for (const t of ["Bonjour, je voudrais commencer l'agriculture, par quoi commencer ?", "slt cv bn, tu fais koi demain", "Habari. Nataka kuanza kilimo. Nifanye nini kwanza?", "Hello, how can I start a farm? What do I do first?", "Me puedes ayudar con mi trabajo, ni idea de como empezar", "Mi chiamo Anna e non so cosa fare", "Merhaba, tarıma başlamak istiyorum, ne yapmalıyım", "Saya ingin mulai bertani, apa yang harus saya lakukan", "Ina et Kwana arrivent demain", "Xin chào, tôi muốn bắt đầu làm nông, tôi nên làm gì"]) assertEquals(langueLocale(t), null, t);
  assertEquals([langueReponse("Mo fẹ́ bẹ̀rẹ̀ iṣẹ́ àgbẹ̀, kí ni kí n ṣe?"), langueReponse("Un jló na bɛ́ glesi azɔ̌, etɛ un ka wa")], ["yoruba", "français"]);
  assert(/n'invente aucun sens/.test(consigneLocale({ nom: "fon", sure: false })) && /jamais en anglais/.test(consigneLocale({ nom: "yoruba", sure: true })));
});

Deno.test("la langue qu'on veut apprendre n'est pas celle de la réponse (28/12/2026)", () => {
  for (const m of ["Crée une application pour apprendre à parler anglais", "Je veux apprendre à parler anglais", "aide-moi à parler anglais", "mon fils doit parler espagnol à l'école", "un quiz pour bien parler allemand"]) assertEquals(langueReponse(m, [], "français"), "français", m);
  assertEquals(langueReponse("oui", ["Crée une application pour apprendre à parler anglais"], "français"), "français");
  assertEquals(langueReponse("I want to learn to speak French", [], "anglais"), "anglais");
  for (const [m, l] of [["Aide-moi, et parle en français", "français"], ["parle-moi en anglais s'il te plaît", "anglais"], ["please speak English", "anglais"]]) assertEquals(langueDemandee(m), l, m);
});
