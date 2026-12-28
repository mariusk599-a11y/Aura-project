import { assert, assertEquals } from "jsr:@std/assert@1";
import { comparer, consigneComparer } from "../_shared/comparer_sources.ts";
const s = (n: number, texte: string, o = {}) => ({ n, texte, niveau: "ordinaire" as const, copieDe: null, ...o });
const genre = (q: string, a: string, b: string) => { const r = comparer(q, [s(1, a), s(2, b)]); return !r.length ? "rien" : r[0].genre === "accord" ? "accord" : "contre"; };
Deno.test("sens : négation, mots contraires, valeurs et noms différents s'opposent ; dire la même chose autrement ne s'oppose pas", () => {
  for (const [q, a, b, att] of [
    ["Le café est-il dangereux pour le cœur ?", "Le café augmente le risque de maladies du cœur chez l'adulte.", "Le café n'augmente pas le risque de maladies du cœur chez l'adulte.", "contre"],
    ["La production de cacao augmente-t-elle ?", "La production de cacao a augmenté en Côte d'Ivoire en 2024.", "En Côte d'Ivoire, la production de cacao est en baisse en 2024.", "contre"],
    ["Quelle est la durée de vie de la tortue luth ?", "La tortue luth vit environ 50 ans dans la nature.", "Dans la nature, la tortue luth vit environ 90 ans.", "contre"],
    ["Qui a découvert la pénicilline ?", "Alexander Fleming a découvert la pénicilline en 1928.", "La pénicilline a été découverte par Howard Florey.", "contre"],
    ["La chasse est-elle autorisée ?", "La chasse est autorisée dans le parc national.", "La chasse n'est pas interdite dans le parc national.", "accord"],
    ["Le train circule-t-il ?", "Le train ne circule que le week-end entre les deux villes.", "Le train circule le week-end entre les deux villes.", "accord"],
    ["Quelle est la longueur du fleuve Niger ?", "Le fleuve Niger a une longueur de 4 184 km.", "La longueur du fleuve Niger est de 4 180 km environ.", "accord"],
    ["Le paludisme est-il contagieux ?", "Le paludisme ne se transmet pas directement d'une personne à une autre.", "Le paludisme se transmet par la piqûre de moustiques infectés.", "rien"],
    ["Le riz contient-il du gluten ?", "Le riz ne contient pas de gluten.", "Le blé contient du gluten, contrairement au maïs.", "rien"],
    ["Le thé vert fait-il maigrir ?", "Le thé vert fait maigrir selon plusieurs fabricants.", "Aucune étude sérieuse ne prouve que le thé vert fait maigrir.", "contre"],
    ["Combien de morts sur les routes ?", "Les accidents de la route ont provoqué 1 200 décès en 2023.", "En 2023, 1 200 personnes sont mortes dans des accidents de la route.", "accord"],
    ["Le lac Tchad disparaît-il ?", "The surface of Lake Chad has decreased since 1963.", "La surface du lac Tchad a diminué depuis 1963.", "accord"],
    ["Quand a été fondée l'entreprise ?", "L'entreprise a été fondée en 1998 à Dakar.", "L'entreprise a été créée à Dakar en 2004.", "contre"],
    ["Peut-on conduire à 16 ans ?", "Il n'est pas permis de conduire une voiture à 16 ans.", "Il est interdit de conduire une voiture à 16 ans.", "accord"],
    ["Quel est le délai du passeport ?", "Le délai de délivrance du passeport est de 48 heures.", "Le passeport coûte 40 000 F CFA et reste valable 5 ans.", "rien"],
  ]) assertEquals(genre(q, a, b), att, q);
});
Deno.test("sens : dans une longue phrase, la mesure va au bon nom, même en anglais (Shira, 28/12/2026)", () => {
  const fr = "Cette montagne est composée de trois volcans : le Shira à l'ouest, culminant à 3 962 mètres d'altitude, le Mawenzi à l'est, s'élevant à 5 149 mètres d'altitude.", en = "It is composed of the Mawenzi at 5,149 m (16,893 ft) and the Shira, the lowest at 4,005 m (13,140 ft).";
  const r = comparer("hauteur du Kilimandjaro", [s(1, fr), s(2, en)]); assertEquals(r.map((p) => [p.genre, p.sur]), [["valeur", "shira"]]); assert(consigneComparer(r, [1, 2]).includes("à propos de shira"));
});
Deno.test("sens : une copie ou une source faible ne contredit personne ; une seule source, rien à comparer", () => {
  const a = "La tortue luth vit environ 50 ans dans la nature.", b = "Dans la nature, la tortue luth vit environ 90 ans.";
  assertEquals(comparer("durée de vie tortue luth", [s(1, a), s(2, b, { niveau: "faible" })]), []); assertEquals(comparer("durée de vie tortue luth", [s(1, a), s(2, b, { copieDe: "https://a" })]), []);
  assertEquals(consigneComparer([], [1]), ""); assert(consigneComparer([], [1, 2]).includes("N'invente pas de désaccord")); assert(comparer("durée de vie tortue luth", Array.from({ length: 6 }, (_, i) => s(i + 1, i % 2 ? a : b))).length <= 4);
});
