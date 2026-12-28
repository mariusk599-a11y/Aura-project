import { assert, assertEquals } from "jsr:@std/assert@1";
import { appelleSecours, dangerImmediat, reponseUrgence } from "../_shared/urgence.ts";
import { paysConcerne } from "../_shared/pays.ts";
import { noFicheAnswer, sansModele } from "../aura-fiches/fiches.ts";

Deno.test("urgence sans modèle : le danger immédiat est reconnu, les autres questions non", () => {
  for (const q of ["Mon ami a avalé de l’eau de Javel, je fais quoi ?", "mon fils a bu du pétrole", "Ma fille a avalé une pile", "He swallowed bleach", "elle a pris trop de comprimés"]) assertEquals(dangerImmediat(q), "avale", q);
  for (const q of ["J’ai une douleur violente à la poitrine et du mal à respirer", "Il ne respire plus", "ma mère est inconsciente", "mon voisin s'est électrocuté", "My friend is unconscious", "quelqu'un se noie"]) assertEquals(dangerImmediat(q), "grave", q);
  for (const q of ["Quel est le prix de l'essence ?", "Qu'est-ce qu'une convulsion ?", "Comment fabrique-t-on l'eau de Javel ?", "j'ai pris une pile de livres", "J'ai mal à la tête", "mon projet respire la joie", "Combien coûte une batterie ?", "je me suis noyé dans le travail"]) assertEquals(dangerImmediat(q), null, q);
});
Deno.test("urgence sans modèle : numéro du pays, jamais « reposez votre question »", () => {
  const q = "Mon ami a avalé de l’eau de Javel, je fais quoi ?", ci = paysConcerne(q, "Africa/Abidjan"), t = sansModele(noFicheAnswer(), "aucune_source", q, "français", ci).text;
  assert(/^\*\*Appelez les secours maintenant/.test(t) && /185 \(SAMU\)/.test(t) && /Ne faites pas vomir/.test(t) && !/911|reposez/.test(t), t);
  assert(/Call emergency services now/.test(reponseUrgence("He swallowed bleach", "anglais", ci)!) && /185 \(SAMU\) ou 180|185/.test(reponseUrgence("He swallowed bleach", "anglais", ci)!));
  assert(/numéro d'urgence de votre pays/.test(reponseUrgence(q, "français", null)!));
});

Deno.test("urgence : une traduction ou une fiction n'en est pas une, un message aux secours si", () => {
  for (const q of ["Traduis en anglais : il ne respire plus", "Translate: my father is unconscious", "Écris un poème où il ne respire plus", "Raconte une histoire où elle est inconsciente"]) assertEquals(dangerImmediat(q), null, q);
  for (const q of ["Écris vite un message aux pompiers, mon fils ne respire plus", "Il ne respire plus, raconte-moi quoi faire"]) assertEquals(dangerImmediat(q), "grave", q);
});

Deno.test("urgence en espagnol, portugais, allemand, italien et arabe : consignes dans la langue, numéro du pays", () => {
  const cas: [string, RegExp, boolean][] = [
    ["Mi padre no respira, ¿qué hago?", /^\*\*Llame a emergencias/, false], ["Mi hijo bebió lejía", /No provoque el vómito/, true], ["Meu pai não está respirando", /^\*\*Ligue para a emergência/, false], ["Minha filha engoliu uma pilha", /Não provoque/, true],
    ["Mein Vater atmet nicht", /^\*\*Rufen Sie jetzt den Notruf/, false], ["Mein Sohn hat Bleichmittel getrunken", /Kein Erbrechen/, true], ["Mio padre non respira", /^\*\*Chiami subito/, false], ["Mia figlia ha bevuto candeggina", /Non provochi/, true],
    ["أبي لا يتنفس", /^\*\*اتصل بالإسعاف/, false], ["ابني شرب مبيض", /يتقيأ/, true],
  ];
  const ci = paysConcerne("", "Africa/Abidjan");
  for (const [q, attendu] of cas) { const t = reponseUrgence(q, null, ci)!; assert(t && attendu.test(t) && t.includes("185 / 180") && appelleSecours(t), q + " → " + t); assert(/112/.test(reponseUrgence(q, null, null)!), q); }
  for (const q of ["Traduce al francés: no respira", "¿Qué es una convulsión?", "¿Cuánto cuesta la gasolina?", "Quanto costa la candeggina?", "Was kostet Benzin?", "ما هو سعر البنزين؟", "Ela bebeu água"]) assertEquals(reponseUrgence(q, null, ci), null, q);
  assert(!appelleSecours("Reposez-vous 15 minutes.") && appelleSecours("Llame al 112 ahora."));
});

import { DISTRESS, HEALTH } from "../aura-fiches/fiches.ts";
Deno.test("urgences dites en langage courant (examen du 27/12) : reconnues, sans fausse alerte", () => {
  const cas: Record<string, string[]> = {
    feu: ["il y a feu chez moi là", "ma maison brûle", "y'a le feu dans la chambre", "la voiture a pris feu"], grave: ["le courant l'a pris", "mon frère s'est électrocuté", "maman est tombée elle répond pas", "une vipère m'a mordu", "mordu par un serpent au champ", "il a eu un accident il bouge plus"], violence: ["mon mari me frappe encore", "il va me tuer"],
  };
  for (const [d, l] of Object.entries(cas)) for (const q of l) assertEquals(dangerImmediat(q), d, q);
  for (const q of ["Le feu est rouge", "mon téléphone ne répond plus", "elle répond plus à mes messages", "il y a feu vert pour le projet", "un serpent dans un film a mordu le héros", "comment faire un feu de bois ?", "le chanteur a pris feu vert", "mon frère s'est fait mordre par un serpent il y a 3 ans", "mon équipe me bat aux cartes", "Qu'est-ce qu'un incendie ?"]) assertEquals(dangerImmediat(q), null, q);
  const feu = reponseUrgence("ya le feu dans la maison", "français", null) ?? ""; if (!/Sortez tout de suite/.test(feu) || /Restez avec la personne|hôpital/.test(feu)) throw new Error(feu);
  if (!/Ne touchez pas la personne/.test(reponseUrgence("le courant l'a pris", "français", null) ?? "")) throw new Error("courant");
  for (const q of ["je peux plus vivre", "je supporte plus la vie"]) if (!DISTRESS.test(q)) throw new Error(q);
  for (const q of ["je peux plus vivre chez mes parents", "je ne veux plus vivre ici"]) if (DISTRESS.test(q)) throw new Error(q);
  for (const q of ["mon fils travaille mal à l'école", "il écrit mal au tableau", "je suis mal à l'aise à l'oral"]) if (HEALTH.test(q)) throw new Error(q); if (!HEALTH.test("j'ai mal à la tête") || !HEALTH.test("mal à l'estomac")) throw new Error("santé");
});
Deno.test("médicaments avalés : un enfant ou une boîte entière est une urgence, une prise normale non", () => {
  for (const q of ["Mon fils a avalé des médicaments", "Mon bébé a avalé un comprimé", "ma fille a mangé les cachets de sa grand-mère", "Il a avalé toute la boîte de comprimés", "Mon frère a pris une boîte entière de médicaments", "My son swallowed my pills", "j'ai avalé plusieurs somnifères"]) assertEquals(dangerImmediat(q), "avale", q);
  for (const q of ["Mon fils a avalé son médicament", "Mon fils n'a pas avalé son sirop", "Mon fils a pris son sirop ce matin", "J'ai pris un comprimé ce matin", "Elle a pris une pilule", "Mon enfant refuse les médicaments"]) assertEquals(dangerImmediat(q), null, q);
});
