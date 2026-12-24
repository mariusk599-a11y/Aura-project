// Messages mal écrits : la demande doit être reconnue quand même, et un bavardage doit rester un bavardage.
import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { demandeCode } from "../_shared/code.ts";
import { choisirCompetence } from "../_shared/competences.ts";
import { comprendre } from "../_shared/comprendre.ts";
import { DISTRESS } from "../aura-fiches/fiches.ts";
import { DEMANDES, LOTS, SANS_FICHE } from "./demandes_competences.ts";

Deno.test("comprendre : fautes, style SMS, mots collés", () => {
  for (const [q, id] of [
    ["Construit une aplication responsiv", "metiers-developpeur"], ["devlope moi un cite internet", "metiers-developpeur"],
    ["peu tu mecrire une letre de motivasion", "administration-chomage-lettre"], ["jveu ke tu me fé un cv", "administration-chomage"],
    ["mon proprietere refuse de rendre ma cotion", "administration-bail"], ["ecri moi un poeme damour", "creation-poeme"],
  ]) assertMatch(choisirCompetence(q)?.id ?? "aucune", new RegExp(`^${id}`), q);
  assert(demandeCode(comprendre("devlope moi un cite internet") ?? ""));
  assertMatch(comprendre("jveu me suisider") ?? "", DISTRESS);
  for (const q of ["bonjour sa va", "merci bocou", "cv et toi", "mdr trop drole"]) assertEquals(choisirCompetence(q), null, q);
});

Deno.test("comprendre : examen avec des mots abîmés au hasard (tirage fixe), et silences respectés", () => {
  let g = 7;
  const de = (n: number) => (g = (g * 1103515245 + 12345) % 2147483648) % n;
  const faute = (w: string) => {
    if (w.length < 5) return w;
    const i = 1 + de(w.length - 2);
    return [w.slice(0, i) + w.slice(i + 1), w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2), w.slice(0, i) + w[i] + w.slice(i), w.replace(/eau|au/, "o").replace(/qu/, "k").replace(/ph/, "f").replace(/ent$|es$|s$/, "")][de(4)];
  };
  const abime = (q: string, p: number) => q.split(" ").map((w) => de(100) < p ? faute(w) : w).join(" ");
  const total = DEMANDES.length + LOTS.length;
  // Mesuré le 24/12/2026 : 86 %, 83 % et 74 % (avant cette couche : 56 %, 28 % et 6 %).
  for (const [p, seuil] of [[30, .82], [60, .78], [100, .68]]) {
    const ok = [...DEMANDES, ...LOTS].filter(([q, a]) => { const id = choisirCompetence(abime(q, p))?.id ?? "—"; return a.split("|").some((x) => id.startsWith(x)); }).length;
    assert(ok >= total * seuil, `${p} % de mots abîmés : ${ok}/${total}`);
  }
  const rompus = SANS_FICHE.filter((q) => choisirCompetence(abime(q, 60)));
  assert(rompus.length <= 1, rompus.join(" | "));
});
