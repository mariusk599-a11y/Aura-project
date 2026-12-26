import { assert, assertEquals } from "jsr:@std/assert@1";
import { attendLecture, comparerVoix, demandeEssaiVoix, menerEssaiVoix, motsEntendus, N, notes, PHRASES, THEMES } from "../_shared/essai_voix.ts";
import { DISTRESS } from "../aura-fiches/fiches.ts";
const juste = (a: string, b: string) => { const c = comparerVoix(a, b); assertEquals([c.bons, c.ecarts], [c.total, []], `${a} / ${b}`); };
Deno.test("voix : ce qui s'entend pareil n'est pas une erreur", () => {
  juste(PHRASES[8], "ce téléphone coute quatre-vingt-cinq mille francs CFA livraison comprise"); juste(PHRASES[8], "Ce téléphone coûte 85 000 FCFA, livraison comprise."); juste(PHRASES[9], "J'ai payé douze mille cinq cents francs et il me reste trois mille sept cent cinquante francs.");
  juste(PHRASES[10], "Le rendez-vous est fixé au dix-sept mars à 9h30."); juste(PHRASES[11], "Je mets quinze pour cent de mon salaire de côté chaque mois"); juste(PHRASES[4], "Aicha Kone habite à Yo Pougon, près du grand marché."); juste(PHRASES[5], "Mon cousin Mamadou travaille à Bouaké depuis 3 ans.");
  juste("vingt et un jours", "21 jours"); juste("soixante-quinze", "75"); juste("deux cent trente", "230"); for (const p of PHRASES) juste(p, p);
});
Deno.test("voix : un mot mal entendu est compté et montré avec ses accents", () => {
  const c = comparerVoix(PHRASES[4], "Aïcha Koné habite ayo pour gond près du grand marché"); assertEquals(c.total - c.bons, 2); assertEquals(c.ecarts, [{ dit: "à Yopougon", entendu: "ayo pour gond" }]);
  const d = comparerVoix(PHRASES[8], "Ce téléphone coûte 95 000 francs CFA"); assertEquals(d.ecarts.map((e) => e.dit), ["85000", "livraison comprise"]);
});
Deno.test("voix : 20 phrases, 4 par sujet, et rien ne ressemble à une urgence", () => {
  assertEquals([N, THEMES.length, new Set(PHRASES).size], [20, 5, 20]); for (const p of PHRASES) { assert(!DISTRESS.test(p), p); const n = motsEntendus(p).length; assert(n >= 7 && n <= 14, `${n} : ${p}`); }
  for (const m of ["Teste ma voix", "Lance le test de voix", "Fais-moi lire les 20 phrases", "commence le test vocal"]) assert(demandeEssaiVoix(m), m); for (const m of ["Fais un test de personnalité", "Teste mon code", "Vérifie ma lettre", "Donne-moi 20 idées", ...PHRASES]) assert(!demandeEssaiVoix(m), m);
});
Deno.test("voix : Aura dirige, fait relire, passe, puis donne le résultat", async () => {
  const fil: { role: "user" | "assistant"; content: string }[] = [], dire = async (m: string) => { const dernier = fil.at(-1)?.content ?? null; fil.push({ role: "user", content: m }); const r = await menerEssaiVoix(m, { dernier, fil: () => Promise.resolve(fil) }); if (r) fil.push({ role: "assistant", content: r }); return r; };
  assertEquals(await dire("Bonjour Aura"), null); fil.length = 0;
  let r = (await dire("Teste ma voix"))!; assert(attendLecture(r) && r.includes(PHRASES[0]) && /Le son n'est pas gardé/.test(r));
  r = (await dire("Merci."))!; assert(/^Je n'ai pas reconnu/.test(r) && r.includes("Phrase 1 sur 20")); r = (await dire(PHRASES[0]))!; assert(/^✅ Tout entendu\.\n\n\*\*Phrase 2 sur 20/.test(r), r);
  r = (await dire("Passer"))!; assert(/^Phrase passée/.test(r) && r.includes("Phrase 3"));
  for (let i = 3; i <= N; i++) r = (await dire(i === 5 ? "Aïcha Koné habite ayo pour gond près du grand marché" : PHRASES[i - 1]))!;
  const n = notes(fil), total = n.notes.reduce((s, x) => s + x.total, 0); assertEquals([n.notes.length, n.relues], [19, 1]);
  assert(r.startsWith(`**Test de voix terminé : ${total - 2} mots bien entendus sur ${total} (99 %).**`), r); assert(r.includes("- « à Yopougon » → « ayo pour gond »") && r.includes("Seulement 19 phrases sur 20") && r.includes("1 phrase relue") && !attendLecture(r));
  assertEquals(await dire("Merci beaucoup"), null);
  r = (await dire("Teste ma voix"))!; r = (await dire("Arrête le test"))!; assert(/n'ai rien mesuré/.test(r), r);
});
