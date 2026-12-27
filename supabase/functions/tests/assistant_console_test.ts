import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { type Chiffres, type Compte, direPoint, lireDemande, repondre, type Sources } from "../_shared/assistant_console.ts";
import { type Fiche, premiersTitres, toutes } from "../_shared/competences.ts";
const ICI = new Date("2026-12-27T08:00:00Z"), C: Chiffres = { negatifs: 2, sansReponse: 0, inscrits: 1, sauvegarde: { fin: "2026-12-10T08:00:00Z", telechargee: null }, examens: [{ justes: 20, notees: 38 }, { justes: 26, notees: 38 }], fluxEnPanne: 0 };
const compte = (email: string, role = "user"): Compte => ({ id: `id-${email}`, email, role, is_anonymous: false, created_at: "2026-12-01T10:00:00Z", last_sign_in_at: null, premium_until: null, mfa: false, questions: 12 });
function monde(comptes: Compte[] = [], journalEnPanne = false) {
  const vu: string[] = [], s: Sources = { chiffres: async () => C, chercher: async (m) => m.includes("passeport") ? [{ titre: "Passeport ordinaire", genre: "Fiche", ecran: "kb" }] : [], compte: async (e) => { vu.push(`lu ${e}`); return comptes.find((c) => c.email === e) ?? null; }, noter: async (i) => { if (journalEnPanne) throw new Error("journal"); vu.push(`noté ${i}`); } };
  return { s, vu };
}
Deno.test("assistant de la console : comprend les demandes, écrites ou dictées", () => {
  for (const [m, g] of [["Fais-moi le point", "point"], ["Qu'est-ce que j'ai à faire aujourd'hui ?", "point"], ["C'est quoi l'examen de nuit ?", "explique"], ["Explique-moi Aura Verifier", "explique"], ["À quoi sert un quota ?", "explique"], ["Ouvre les réglages", "ouvre"], ["Où sont les paiements ?", "ouvre"], ["Cherche la fiche sur le passeport", "cherche"], ["Je voudrais voir le compte d'une personne", "compte"], ["Quel temps fait-il ?", "aide"]]) assertEquals(lireDemande(m).genre, g, m);
  assertEquals(lireDemande("Cherche la fiche sur le passeport"), { genre: "cherche", mots: ["passeport"] });
  for (const m of ["Ouvre le compte Awa@Exemple.com", "ouvre le compte awa arobase exemple point com."]) assertEquals(lireDemande(m), { genre: "compte", email: "awa@exemple.com" }, m);
});
Deno.test("assistant de la console : le point donne les vrais nombres et le bon écran", () => {
  const r = direPoint(C, ICI); assertEquals(r.lignes!.map((l) => l.ecran), ["feedback", "dash", "examen"]); assert(/2 avis négatifs/.test(r.lignes![0].texte) && /17 jours/.test(r.lignes![1].texte) && /3 choses/.test(r.texte) && /1 nouveau compte/.test(r.texte), JSON.stringify(r));
  const b = direPoint({ ...C, negatifs: 0, inscrits: 3, examens: [C.examens[1]], sauvegarde: { fin: "2026-12-27T01:00:00Z", telechargee: "x" } }, ICI); assert(/^Rien d'urgent/.test(b.texte) && !b.lignes!.length && /3 nouveaux comptes/.test(b.texte), b.texte);
});
Deno.test("assistant de la console : recherche", async () => {
  const { s } = monde(); assertEquals((await repondre("Cherche passeport", null, s)).lignes, [{ texte: "Fiche : Passeport ordinaire", ecran: "kb" }]); assert(/rien trouvé/.test((await repondre("Cherche zébulon", null, s)).texte));
});
Deno.test("assistant de la console : un compte s'ouvre seulement après accord, avec une trace, et jamais un compte administrateur", async () => {
  const M = "Ouvre le compte awa@exemple.com", { s, vu } = monde([compte("awa@exemple.com"), compte("chef@exemple.com", "admin")]);
  assertEquals((await repondre(M, null, s)).confirmer, "awa@exemple.com"); assertEquals((await repondre(M, "autre@exemple.com", s)).confirmer, "awa@exemple.com"); assertEquals(vu, []);
  const r = await repondre(M, "awa@exemple.com", s); assert(r.lignes!.some((l) => l.texte === "12 réponses reçues.") && !r.confirmer); assertEquals(vu, ["lu awa@exemple.com", "noté id-awa@exemple.com"]);
  const a = await repondre("Ouvre le compte chef@exemple.com", "chef@exemple.com", s); assert(/comptes administrateur/.test(a.texte) && !a.lignes); assertEquals(vu.length, 3);
  assert(/Aucun compte/.test((await repondre("Ouvre le compte non@exemple.com", "non@exemple.com", s)).texte));
  await assertRejects(() => repondre(M, "awa@exemple.com", monde([compte("awa@exemple.com")], true).s));
});
Deno.test("assistant de la console : les compétences se cherchent parmi toutes, ajoutées d'abord, désactivées exclues", () => {
  const [f] = toutes(), mien = { ...f, id: "x", titre: "Lettre à moi" } as Fiche;
  assertEquals(premiersTitres([mien], (t) => /lettre/i.test(t), 3).length, 3); assertEquals(premiersTitres([mien], (t) => /lettre/i.test(t), 3)[0], "Lettre à moi");
  assertEquals(premiersTitres([{ ...mien, actif: false }], (t) => t === "Lettre à moi"), []); assertEquals(premiersTitres([{ ...f, actif: false }], (t) => t === f.titre).length, 0);
});
