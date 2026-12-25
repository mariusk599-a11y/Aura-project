import { assert, assertEquals } from "jsr:@std/assert@1";
import { choisirCorrection, consigneCorrection } from "../_shared/corrections.ts";
const c = (id: string, question: string, formulations = "") => ({ id, question, formulations, consigne: "Dire que le timbre coûte 40 000 F." });
const L = [c("passeport", "Quel est le prix du passeport ?", "combien coûte un passeport\ntarif du passeport ivoirien"), c("photo", "C'est quoi la photosynthèse ?"), c("riz", "Comment cultiver du riz en saison sèche sans irrigation ?")];
const id = (m: string) => choisirCorrection(m, L)?.id ?? null;
Deno.test("une question semblable retrouve la correction, écrite autrement ou sans accents", () => {
  for (const m of ["Combien coute un passeport", "Bonjour Aura, quel est le prix du passeport ?", "tarif passeport ivoirien svp"]) assertEquals(id(m), "passeport", m);
  assertEquals(id("Explique la photosynthèse"), "photo"); assertEquals(id("cultiver le riz en saison sèche, sans irrigation, comment faire"), "riz");
});
Deno.test("au moindre doute, aucune correction", () => {
  for (const m of ["Où faire mon passeport ?", "Quel est le prix du riz ?", "J'ai perdu mon passeport à l'aéroport de Paris et le prix du billet a augmenté, que faire avec la compagnie aérienne et l'ambassade ?", "Salut", "Écris un poème sur les plantes, la lumière, la photosynthèse et la mer immense"]) assertEquals(id(m), null, m);
  assertEquals(choisirCorrection("prix du passeport", []), null);
});
Deno.test("la consigne garde les règles de sécurité", () => assert(/sécurité/.test(consigneCorrection(L[0])) && /40 000/.test(consigneCorrection(L[0]))));
