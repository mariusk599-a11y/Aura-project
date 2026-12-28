import { assert, assertEquals } from "jsr:@std/assert@1";
import { salutDeTrop, salutEnCours, sansSalut } from "../_shared/salut.ts";
import { demandeFichier, donnerFichier } from "../_shared/fichiers.ts";

Deno.test("salut : une question sans salut reçoit une réponse directe", () => {
  assert(salutDeTrop("J'ai le DUT en electromecanique et le bac g2 aide moi a trouver une opportunité ailleurs"));
  for (const q of ["Salut, aide-moi à partir", "bonjour", "slt tu connais Paris ?", "Écris une lettre à mon voisin", "Comment dit-on bonjour en japonais ?", "traduis « hello »", "Réponds à ce mail"]) assert(!salutDeTrop(q), q);
  assertEquals(sansSalut("Salut ! Avec ton DUT, tu as un profil recherché."), "Avec ton DUT, tu as un profil recherché.");
  assertEquals(sansSalut("Bonjour Marius, voici le plan."), "Voici le plan."); assertEquals(sansSalut("Salut ! 👋\n\nvoici"), "Voici");
  for (const t of ["Salut !", "Bonjour Paul,\n\nJe vous écris", "Bonjour se dit hello.", "Histoire de France", "Hier, il a plu."]) assertEquals(sansSalut(t), t);
});
Deno.test("salut : pendant l'écriture, il n'apparaît jamais, même mot à mot", () => {
  for (const [t, attendu] of [["Salut ! Avec ton DUT, trois pays.", "Avec ton DUT, trois pays."], ["Hier, il a plu.", "Hier, il a plu."], ["Bonjour se dit hello en anglais, et hola en espagnol, selon les pays.", "Bonjour se dit hello en anglais, et hola en espagnol, selon les pays."]]) for (const pas of [1, 3, 200]) {
    let tenu = "", vu = "", entame = true;
    for (let i = 0; i < t.length; i += pas) { tenu += t.slice(i, i + pas); if (entame) { if (salutEnCours(tenu)) continue; entame = false; tenu = sansSalut(tenu); } vu += tenu; tenu = ""; }
    assertEquals(vu + tenu, attendu);
  }
});
Deno.test("Excel à la demande : le tableau déjà écrit est donné tel quel", () => {
  const fil = [{ role: "user" as const, content: "un plan" }, { role: "assistant" as const, content: "Voici.\n\n| Mois | Action |\n|---|---|\n| 1 | Visa |\n| 2 | Billet |\n\nSouhaites-tu plus de détails ?" }];
  for (const q of ["mets-le en excel", "télécharge ce tableau en excel", "je veux le tableau en excel", "donne moi ça en Excel", "Excel", "en excel", "peux-tu me le donner en fichier excel ?", "can I have it in Excel"]) { const d = demandeFichier(q, fil); assert(d?.convertir && d.format === "xlsx", q); const t = donnerFichier(d); assert(t.includes("| 1 | Visa |") && /```fichier\nxlsx/.test(t) && !/Souhaites/.test(t), t); }
  for (const q of ["fais un tableau de budget en excel", "crée la liste des pays en excel", "comment ouvrir un fichier excel ?", "merci"]) assert(!demandeFichier(q, fil)?.convertir, q);
  assertEquals(demandeFichier("Excel", []), null);
});
