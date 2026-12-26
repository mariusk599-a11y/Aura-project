import { assert, assertEquals } from "jsr:@std/assert@1";
import { evaluate } from "../_shared/calcul.ts";
import { accord, controler, direSolution, donneSolution, lireConclusion, probleme, resoudreEquations } from "../_shared/resoudre.ts";

Deno.test("problème : chaque genre est reconnu, sans modèle", () => {
  for (const [q, g] of [
    ["Tous les zorbs sont bleus. Certains objets bleus sont lourds. Peut-on dire que certains zorbs sont lourds ?", "logique"],
    ["Awa dit toujours la vérité, Koffi ment toujours. L'un d'eux dit « je suis menteur ». Qui parle ?", "logique"],
    ["Résous le système : x + y = 10 et x - y = 2", "maths"], ["Résous 3(x - 2) = 9", "maths"],
    ["Un train part à 8 h à 90 km/h, un autre à 9 h à 120 km/h. Au bout de combien de temps le second le rattrape ?", "maths"],
    ["Trouve les contradictions dans ce contrat : il dure 12 mois. Il finit après 6 mois.", "contradictions"],
    ["Compare ces deux solutions : louer ou acheter une moto pour livrer", "comparaison"],
    ["Organise la rénovation de ma boutique en 3 semaines avec deux ouvriers", "planification"],
    ["Mon imprimante ne marche plus depuis hier, que faire ?", "technique"],
    ["Fais une analyse critique de cet article", "critique"],
    ["Quelle est la différence entre corrélation et causalité dans une étude sur le café ?", "sciences"],
  ]) assertEquals(probleme(q)?.genre, g, q);
});
Deno.test("problème : une question courante garde sa réponse rapide", () => {
  for (const q of ["Bonjour, comment vas-tu ?", "Quelle est la capitale du Japon ?", "C'est quoi une équation ?", "Définis la logique", "c'est logique", "Explique la photosynthèse", "Écris un poème sur la pluie", "Donne-moi une recette de riz gras", "Je suis assis à côté de la fenêtre", "Quel temps fait-il à Bouaké ?", "Résume l'actualité du monde", "Il est plus grand que moi", "t = 5", "Mon mot de passe x=3 ne sert plus"]) assertEquals(probleme(q), null, q);
});
Deno.test("équations : résolues exactement, ou laissées de côté", () => {
  for (const [q, r] of [
    ["Résous 2x + 3 = 11", "x = 4"], ["3(x - 2) = 9", "x = 5"], ["Résous x² - 5x + 6 = 0", "x = 2 ; x = 3"], ["x^2 + 1 = 0", "aucune solution réelle"], ["-x² + 4 = 0", "x = −2 ; x = 2"],
    ["Résous : x + y = 10 et x - y = 2", "x = 6 et y = 4"], ["4x = 1", "x = 0,25"], ["x² = 2", "x = −1,414214 ; x = 1,414214"], ["2x + 1 = x - 4", "x = −5"],
  ]) { const e = resoudreEquations(q); assert(e, q); assertEquals(direSolution(e), r, q); }
  for (const q of ["x³ = 8", "2x = 2x", "x + y = 3", "sin(x) = 1", "2 + 2 = 4", "a = 3", "x + 1 > 2", "1/x = 2"]) assertEquals(resoudreEquations(q), null, q);
  assertEquals([evaluate("-3^2"), evaluate("(-3)^2"), evaluate("2*-3"), evaluate("2^-1"), evaluate("5--2")], [-9, 9, -6, 0.5, 7]);
});
Deno.test("équations : la réponse doit contenir toutes les solutions", () => {
  const deux = resoudreEquations("x² - 5x + 6 = 0")!, neg = resoudreEquations("2x + 1 = x - 4")!, tiers = resoudreEquations("3x = 1")!;
  assert(donneSolution(deux, "Les solutions sont x = 2 et x = 3.")); assert(!donneSolution(deux, "La solution est x = 2."));
  assert(donneSolution(neg, "x = −5")); assert(!donneSolution(neg, "x = 5")); assert(donneSolution(tiers, "x = 1/3")); assert(donneSolution(tiers, "x ≈ 0,33"));
  assert(donneSolution(resoudreEquations("x² + 1 = 0")!, "Il n'y a pas de solution réelle.")); assert(!donneSolution(resoudreEquations("x² + 1 = 0")!, "x = 1"));
});
Deno.test("accord : même conclusion malgré d'autres mots, désaccord vu", () => {
  assert(accord("Luc est le plus petit", "**Luc** est le plus petit des trois.\n\nPaul dépasse Jean.")); assert(!accord("Luc est le plus petit", "Jean est le plus petit des trois."));
  assert(accord("42", "Le nombre suivant est **42**. Les écarts augmentent de 2.")); assert(!accord("42", "Le nombre suivant est 40."));
  assert(accord("Non, on ne peut pas conclure", "Non : l'énoncé ne permet pas de conclure.")); assert(!accord("Non, pas forcément", "Oui, certains zorbs sont lourds."));
  assertEquals(lireConclusion("a\n**CONCLUSION :** Luc"), "Luc"); assertEquals(lireConclusion("rien"), null);
});
const P = { genre: "logique", fige: true } as const, jouer = async (reponse: string, dits: Record<string, string>, enonce = "Qui est le plus petit ?") => { const vus: string[] = []; const r = await controler({ enonce, reponse, p: P, exact: resoudreEquations(enonce) }, (m, q) => { vus.push(q); if (q === "seconde") assert(!JSON.stringify(m).includes(reponse), "la seconde résolution ne voit pas la première réponse"); return Promise.resolve(dits[q] ?? ""); }); return { ...r, vus }; };
Deno.test("contrôle : confirmé, corrigé, douteux ou non contrôlé — jamais une fausse confirmation", async () => {
  let r = await jouer("Luc est le plus petit.", { seconde: "CONCLUSION : Luc est le plus petit" }); assertEquals([r.etat, r.vus.length], ["confirme", 1]);
  r = await jouer("Jean est le plus petit.", { seconde: "CONCLUSION : Luc est le plus petit", arbitre: "VERDICT : B\nLuc est le plus petit : Jean dépasse Luc." }); assertEquals(r.etat, "corrige"); assert(r.texte.startsWith("Luc"));
  r = await jouer("Jean est le plus petit.", { seconde: "CONCLUSION : Luc est le plus petit", arbitre: "VERDICT : A" }); assertEquals([r.etat, r.texte], ["confirme", "Jean est le plus petit."]);
  for (const a of ["VERDICT : INCERTAIN", "VERDICT : B\nPaul est le plus petit des trois.", "VERDICT : B"]) { r = await jouer("Jean est le plus petit.", { seconde: "CONCLUSION : Luc est le plus petit", arbitre: a }); assertEquals(r.etat, "doute", a); assert(/je n'arrive pas à confirmer/.test(r.texte)); }
  r = await jouer("Jean est le plus petit.", {}); assertEquals([r.etat, r.texte], ["non_controle", "Jean est le plus petit."]);
});
Deno.test("contrôle : une équation fausse est refaite, sinon le résultat exact est donné", async () => {
  const q = "Résous 2x + 3 = 11"; let r = await jouer("x = 4", {}, q); assertEquals([r.etat, r.vus.length], ["prouve", 0]);
  r = await jouer("x = 7", { reprise: "x = 4, car 2x = 8." }, q); assertEquals([r.etat, r.texte], ["corrige", "x = 4, car 2x = 8."]);
  r = await jouer("x = 7", { reprise: "x = 9" }, q); assertEquals(r.etat, "doute"); assert(r.texte.startsWith("**Résultat exact :** x = 4."));
});
