import { assert, assertEquals } from "jsr:@std/assert@1";
import { contexteEcoute, type Ecoute, ecouter, estBruit, incertaine, lireEcoute, mots, repeteContexte } from "../_shared/ecoute.ts";

const e = (text: string, language: string, avg = -0.3, nsp = 0.05, duree = 2) => lireEcoute({ text, language, duration: duree, segments: [{ start: 0, end: duree, avg_logprob: avg, no_speech_prob: nsp, compression_ratio: 1 }] });
/** Fausse transcription : `libre` sans langue imposée, `fr` si le français est imposé. Compte les appels. */
const faux = (libre: Ecoute, dirigee?: Ecoute) => { const appels: (string | undefined)[] = []; return { appels, f: (l?: string) => { appels.push(l); return Promise.resolve(l ? dirigee! : libre); } }; };

Deno.test("langue parlée : un mot court mal deviné revient à la langue habituelle", async () => {
  const a = faux(e("Sí.", "spanish", -0.45), e("Si.", "french", -0.6)), r = await ecouter(a.f, ["fr", "en"]);
  assertEquals([r.text, r.language, r.code, a.appels.length], ["Si.", "french", "fr", 2]);
  const b = faux(e("so", "english", -0.5), e("Sauf", "french", -0.6));
  assertEquals((await ecouter(b.f, ["fr", "en"])).language, "french");
});
Deno.test("langue parlée : une vraie phrase change la langue tout de suite, sans deuxième écoute", async () => {
  const a = faux(e("Hola, quiero aprender a cocinar", "Spanish", -0.2)), r = await ecouter(a.f, ["fr"]);
  assertEquals([r.language, r.sure, a.appels.length], ["spanish", true, 1]);
  const fr = faux(e("Oui.", "french")); assertEquals([(await ecouter(fr.f, ["fr"])).sure, fr.appels.length], [true, 1]);
});
Deno.test("langue parlée : autre langue nettement plus sûre gardée, mais pas retenue pour la suite", async () => {
  const r = await ecouter(faux(e("Good morning", "english", -0.1), e("Goude mornine", "french", -1)).f, ["fr"]);
  assertEquals([r.text, r.language, r.sure], ["Good morning", "english", false]);
});
Deno.test("phrase étrangère mal entendue : rien plutôt qu'une phrase inventée", async () => {
  assertEquals((await ecouter(faux(e("Go there.", "english", -0.95), e("", "french")).f, ["fr", "en"])).text, "");
  assertEquals((await ecouter(faux(e("C", "japanese", -0.75), e("", "french")).f, ["fr", "en"])).text, "");
  assertEquals((await ecouter(faux(e("Hello.", "english", -0.77), e("", "french")).f, ["fr", "en"])).text, "Hello.");
  assert(estBruit(e("ご視聴ありがとうございました。", "japanese")));
});
Deno.test("oral du 26/12 : une phrase anglaise inventée n'est jamais retenue", async () => {
  for (const [t, c] of [["Just get your pockets in the air.", -0.83], ["Thank you.", -0.59], ["I will see you on the other side", -0.92]] as const) assertEquals((await ecouter(faux(e(t, "english", c), e("", "french")).f, ["fr", "en"])).text, "", t);
  assertEquals((await ecouter(faux(e("What is the weather like today", "english", -0.2)).f, ["fr", "en"])).text, "What is the weather like today");
});
Deno.test("bruit : silences et formules inventées écartés, vrais mots courts gardés", () => {
  for (const x of [e("", "french"), e("Sous-titrage ST' 501", "french"), e("Thanks for watching!", "english"), e("so", "english", -0.8), e("Sí.", "spanish", -0.3, 0.5), e("...", "english"), e("Bonjour", "french", -0.2, 0.9)]) assert(estBruit(x), x.text);
  for (const x of [e("Merci.", "french", -0.2, 0.01), e("Oui.", "french"), e("Bonjour Aura", "french"), e("你好吗", "chinese")]) assert(!estBruit(x), x.text);
  assertEquals([mots("C'est-à-dire que oui"), mots("你好吗")], [3, 2]);
});

Deno.test("contexte d'écoute : court et sans balises ; recopié sur un bruit, il est écarté", () => {
  assertEquals(contexteEcoute("**Bonjour**\n<b>Kouassi</b> [1]"), "Bonjour b Kouassi /b 1"); assertEquals(contexteEcoute("a".repeat(900)).length, 400);
  const c = "Je peux t'aider à trouver un emploi à Cocody.";
  assert(repeteContexte(e("trouver un emploi à Cocody", "french", -0.5, 0.3), c) && !repeteContexte(e("trouver un emploi à Cocody", "french", -0.1, 0.01), c) && !repeteContexte(e("Oui.", "french", -0.5, 0.3), "Oui. Non."));
  assert(incertaine(e("Le lé dans la rue", "french", -0.7)) && !incertaine(e("Quel temps fait-il ?", "french", -0.2)));
});
Deno.test("démo ratée : du français court sur un téléphone en anglais reste du français", async () => {
  for (const t of ["Bonjour.", "Salut, comment tu vas?"]) {
    const a = faux(e(t, "french", -0.3), e(t, "english", -0.35)), r = await ecouter(a.f, ["en", "fr"]);
    assertEquals([r.language, r.code, r.sure, a.appels.length], ["french", "fr", true, 1], t);
    assertEquals((await ecouter(faux(e(t, "french", -0.3), e(t, "english", -0.35)).f, ["en"])).language, "french", t);
  }
});
Deno.test("langue inattendue et peu sûre : réécoutée dans la langue de la conversation", async () => {
  const r = await ecouter(faux(e("Eu diria que o primeiro princípio", "portuguese", -0.45), e("Que dit le premier principe ?", "french", -0.5)).f, ["fr", "en"]);
  assertEquals([r.text, r.language], ["Que dit le premier principe ?", "french"]);
  const vrai = await ecouter(faux(e("Eu gostaria de aprender a cozinhar", "portuguese", -0.2), e("x", "french", -1)).f, ["fr", "en"]);
  assertEquals([vrai.language, vrai.sure], ["portuguese", true]);
});

Deno.test("écoute : confusions connues réparées, le reste intact", async () => {
  const { malEntendus } = await import("../_shared/ecoute.ts");
  assertEquals(malEntendus("Que dit le premier président de la thème dynamique"), "Que dit le premier principe de la thermodynamique");
  for (const t of ["Qui est le premier président de la Côte d'Ivoire ?", "Un thème dynamique pour mon site", "Une photo de synthèse"]) assertEquals(malEntendus(t), t);
});
