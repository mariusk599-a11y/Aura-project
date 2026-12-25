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
  assert(messageAttente("anglais").startsWith("A lot")); assert(messageAttente(null).startsWith("Beaucoup")); assert(!/fiable|trouvé/.test(messageAttente("français")));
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
