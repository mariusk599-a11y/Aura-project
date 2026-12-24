// Réponses redonnées sans IA : seulement pour des questions générales, stables et sourcées.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { capitale } from "../_shared/capitales.ts";
import { definitionDirecte, petitModele, presenterDefinition, questionGenerale, sourcesStables } from "../_shared/reponses_gardees.ts";

Deno.test("questions générales : gardées ; personnelles, changeantes, santé ou création : jamais", () => {
  for (const q of ["Quelle est la capitale du Ghana ?", "capitale du Ghana svp", "Bonjour, c'est quoi la photosynthèse ?", "Pourquoi le ciel est bleu ?", "Comment fonctionne un moteur ?", "Qui a écrit Les Misérables ?"]) assert(questionGenerale(q), q);
  for (const q of ["Qui est le président du Ghana ?", "Quel est le prix du riz ?", "Quel temps fait-il à Abidjan ?", "Comment soigner mon paludisme ?", "Quels sont les symptômes du paludisme ?", "Comment réussir mon examen ?", "Comment puis-je payer quand j'ai perdu ma carte ?",
    "Quelle heure est-il ?", "Quelle est la population du Ghana ?", "Quelles idées pour un anniversaire ?", "Quelles sont les actualités ?", "Bonjour", "Raconte une blague", "Comment va Monsieur Kouassi ?", "Quelle est la dernière version de Python ?", "Que faire au 0707070707 ?"]) assert(!questionGenerale(q), q);
});

Deno.test("bibliothèque seule : l'article doit porter exactement sur le sujet et le définir", () => {
  const src = (title: string) => [{ n: 1, type: "web", title: `${title} — Wikipédia`, publisher: "Wikipédia (fr) · licence CC BY-SA", date: null, trust: 3 }];
  const photo = "La photosynthèse est le processus par lequel les plantes fabriquent leur matière organique grâce à la lumière du soleil.\n\n**Source :** [Photosynthèse — Wikipédia](https://fr.wikipedia.org) [1]";
  assert(definitionDirecte("C'est quoi la photosynthèse ?", photo, src("Photosynthèse")));
  assert(definitionDirecte("Bonjour, qu'est-ce que la photosynthèse", photo, src("Photosynthèse")));
  const p = presenterDefinition(photo, "Photosynthèse — Wikipédia");
  assert(p.startsWith("**En bref**\n\nLa **photosynthèse** est") && p.includes("**Source :**") && p.endsWith("?"), p);
  assert(!definitionDirecte("C'est quoi la photosynthèse artificielle ?", photo, src("Photosynthèse")), "sujet plus précis");
  assert(!definitionDirecte("Quelle est la capitale du Ghana ?", "Le Ghana est un pays d'Afrique de l'Ouest situé au bord du golfe de Guinée, dont la langue officielle est l'anglais.", src("Ghana")), "l'extrait ne répond pas");
  assert(!definitionDirecte("C'est quoi les droits de l'homme ?", "En 1843, Karl Marx ne voit dans ces textes que des principes purement formels, ne profitant qu'à la bourgeoisie de son temps.", src("Droits de l'homme")), "passage pris au milieu");
});

Deno.test("sources stables : ni actualité datée, ni forum, ni réponse sans citation", () => {
  const s = (x: object) => ({ n: 1, type: "web", title: "t", date: null, trust: 3, ...x });
  assert(sourcesStables([1], [s({})])); assert(sourcesStables([1], [s({ type: "local", date: "vérifié le 2026-12-21", trust: 4 })]));
  assertEquals([sourcesStables([], [s({})]), sourcesStables([1], []), sourcesStables([1], [s({ date: "2026-12-20" })]), sourcesStables([1], [s({ trust: 1 })]), sourcesStables([1], [s({ type: "file" })])], [false, false, false, false, false]);
});

Deno.test("capitales : exactes et sourcées ; les cas à nuancer sont laissés à Aura", () => {
  const t = (q: string) => capitale(q)?.texte.split("\n")[0] ?? null;
  assertEquals(t("Quelle est la capitale du Ghana ?"), "La capitale du Ghana est **Accra** [1].");
  assertEquals(t("Bonjour ! Quelle est la capitale de l’Australie ?"), "La capitale de l’Australie est **Canberra** [1].");
  assertEquals(t("quelle est la capitale de la cote d'ivoire svp"), "La capitale de la Côte d'Ivoire est **Yamoussoukro** [1].");
  assertEquals(t("capitale Sénégal"), "Sénégal : la capitale est **Dakar** [1].");
  assertEquals(capitale("capitale du Ghana")!.url, "https://api.worldbank.org/v2/fr/country/GH");
  for (const q of ["capitale du Bénin", "capitale de l'Afrique du Sud", "capitale économique de la Côte d'Ivoire", "Quelle est la capitale du Ghana et sa monnaie ?", "capitale du monde", "Quelle est l'ancienne capitale du Nigeria ?"]) assertEquals(t(q), null, q);
});

Deno.test("petit modèle : sa réponse n'est pas gardée", () => {
  for (const m of ["openai/gpt-oss-20b", "llama-3.1-8b-instant", "gemma-9b"]) assert(petitModele(m), m);
  for (const m of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "gemini-3.5-flash-lite"]) assert(!petitModele(m), m);
});
