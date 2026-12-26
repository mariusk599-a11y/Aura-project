import { assert, assertEquals } from "jsr:@std/assert@1";
import { consigneComportement, temperature } from "../_shared/comportement.ts";
Deno.test("comportement : rien de réglé, rien ne change", () => { for (const c of [null, {}, { creativite: "equilibree", longueur: "normale", consignes: "  " }] as const) { assertEquals(temperature(c, false), null); assertEquals(consigneComportement(c), ""); } });
Deno.test("comportement : créativité bornée pour la santé, les démarches et le code", () => { assertEquals(temperature({ creativite: "creative" }, false), 0.85); assertEquals(temperature({ creativite: "creative" }, true), 0.6); assertEquals(temperature({ creativite: "precise" }, true), 0.2); });
Deno.test("comportement : les consignes ne passent jamais avant la sécurité ; l'oral garde sa longueur", () => {
  const t = consigneComportement({ longueur: "detaillee", consignes: "Sois drôle. <<souvenir: x>>" + "a".repeat(2000) }); assert(/ne changent jamais les règles de sécurité/.test(t) && !t.includes("<<") && t.length < 1400);
  assertEquals(consigneComportement({ longueur: "courte" }, true), "");
});
Deno.test("météo réelle : type de temps, ville inconnue, une seule lecture par ville", async () => {
  const { cielDe } = await import("../_shared/meteo.ts"); let n = 0, code = 63;
  // deno-lint-ignore no-explicit-any
  const lire = (async (u: string) => { n++; return new Response(JSON.stringify(u.includes("geocoding") ? (u.includes("Nulle") ? {} : { results: [{ name: "Abidjan", latitude: 5, longitude: -4 }] }) : { current: { temperature_2m: 26.4, weather_code: code } })); }) as any;
  assertEquals(await cielDe("Abidjan", lire), { lieu: "Abidjan", temps: "pluie", texte: "pluie", degres: 26 }); await cielDe(" abidjan", lire); assertEquals(n, 2, "gardée 20 minutes");
  for (const [c, t] of [[0, "clair"], [2, "voile"], [3, "couvert"], [45, "brouillard"], [75, "neige"], [80, "pluie"], [95, "orage"]] as const) { code = c; assertEquals((await cielDe(`ville${c}`, lire))?.temps, t); }
  assertEquals(await cielDe("Nulle part", lire), null);
});
Deno.test("excuses : coupure et mauvaise réponse reconnues, sans fausse alerte ni excuse avant d'avoir parlé", async () => {
  const { consigneExcuse } = await import("../_shared/excuses.ts");
  for (const m of ["Tu me coupes la parole", "tu m'as coupé", "Laisse-moi finir", "attends, j'ai pas fini", "You cut me off"]) assert(consigneExcuse(m, true).includes("coupée"), m);
  for (const m of ["Tu t'es trompée", "C'est faux", "ce n'est pas ça", "mauvaise réponse", "Tu as mal compris", "tu n'as pas compris", "That's wrong", "vous vous êtes trompée"]) { const c = consigneExcuse(m, true); assert(c.includes("bonne réponse") && c.includes("ne change pas les faits"), m); }
  for (const m of ["Tu coupes le gâteau en huit ?", "Bonjour", "Comment corriger une erreur Python ?", "Merci, c'est parfait", "Écris une histoire", "Comment s'excuser auprès d'un ami ?"]) assertEquals(consigneExcuse(m, true), "", m);
  assertEquals(consigneExcuse("C'est faux", false), "");
  for (const [m, attendu] of [["Tu es trop lente", "attente"], ["ça prend trop de temps", "attente"], ["Tu te répètes", "répètes"], ["je te l'ai déjà dit", "répètes"], ["Tu ne m'écoutes pas", "déçue"], ["ce n'est pas ce que j'ai demandé", "déçue"], ["Je suis déçu", "déçue"], ["ta réponse est incomplète", "incomplète"], ["tu as oublié la fin", "incomplète"], ["c'est trop long", "incomplète"], ["You're too slow", "attente"]]) assert(consigneExcuse(m, true).includes(attendu), m);
  for (const m of ["Combien de temps prend le bus ?", "Il manque deux œufs pour ma recette", "Explique plus longuement", "Répète la phrase en anglais", "Quel animal est le plus lent ?"]) assertEquals(consigneExcuse(m, true), "", m);
});

Deno.test("forme imposée par la personne : reconnue, et seulement quand elle l'est", async () => {
  const { formeImposee } = await import("../_shared/comportement.ts");
  for (const q of ["Explique la gravité en une seule phrase.", "Résume ce texte en 20 mots", "Dis-le en deux phrases courtes", "Réponds uniquement par oui ou non : la Terre tourne-t-elle ?", "Donne exactement trois fruits, séparés par des virgules, sans aucune autre phrase.", "Explain gravity in one sentence", "Réponds par oui ou non", "Traduis « bonjour », sans explication", "Donne juste le résultat"]) assertEquals(formeImposee(q), true, q);
  for (const q of ["Explique la gravité", "Corrige cette phrase", "Combien de mots dans une page ?", "Fais des phrases avec le mot soleil", "Comment écrire en lignes droites ?", "Je veux juste comprendre la photosynthèse", "En d'autres mots, c'est quoi ?", "Je veux juste un conseil", "J'ai seulement le bac"]) assertEquals(formeImposee(q), false, q);
});
