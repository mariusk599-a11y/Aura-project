import { assert, assertEquals } from "jsr:@std/assert@1";
import { completer, ficheParties, partieAbsente, partiesDe } from "../_shared/parties.ts";
import { fidele, incoherences, reparer } from "../_shared/coherence.ts";
import { direFiche } from "../_shared/mission.ts";

const M = "Écris un petit article sur le recyclage du plastique, résume-le en deux phrases et traduis le résumé en anglais.";
const ARTICLE = "Le recyclage du plastique commence par le tri dans chaque foyer. Les bouteilles sont ensuite lavées puis broyées.";
Deno.test("parties : une demande composée est découpée, une demande simple ne l'est pas", () => {
  const p = partiesDe(M);
  assertEquals(p.length, 3, JSON.stringify(p)); assertEquals(p[2].tache, "traduction"); assertEquals(p[2].langue, "anglais");
  for (const q of ["Bonjour", "Écris un poème sur la mer", "Quelle est la capitale du Japon ?", "J'ai 20 ans et je vis à Man. Que me conseilles-tu ?"]) assertEquals(partiesDe(q), [], q);
});
Deno.test("parties : ce qui est là n'est pas refait, ce qui manque est écrit dans l'ordre", async () => {
  const parties = partiesDe(M); let appels = 0;
  const complet = `${ARTICLE}\n\n**Résumé**\nOn trie, puis on broie.\n\n**In English**\nThe plastic is sorted at home and then it is washed.`;
  const rien = await completer({ message: M, parties, texte: complet, extraits: "", juge: () => true, demander: () => { appels++; return Promise.resolve(""); } });
  assertEquals([appels, rien.texte, rien.restent.length], [0, complet, 0]); assertEquals(ficheParties(parties, []), null);
  const r = await completer({ message: M, parties, texte: ARTICLE, extraits: "", juge: () => true, demander: (m) => { appels++; return Promise.resolve(/traduis/.test(m[1].content.split("Partie à écrire :")[1]) ? "**English**\nThe plastic is sorted at home and then it is washed." : "**Résumé**\nOn trie puis on broie les bouteilles."); } });
  assertEquals([appels, r.ajouts.length, r.restent], [2, 2, []]); assert(r.texte.startsWith(ARTICLE) && r.texte.indexOf("Résumé") < r.texte.indexOf("English"));
});
Deno.test("parties : un échec est dit, jamais caché, et le reste de la réponse est gardé", async () => {
  const parties = partiesDe(M); let appels = 0;
  const r = await completer({ message: M, parties, texte: `${ARTICLE}\n\nEn bref : on trie.`, extraits: "", juge: () => true, demander: () => { appels++; return Promise.resolve("Le plastique est trié à la maison, puis lavé."); } });
  assertEquals([appels, r.ajouts.length, r.restent.length], [2, 0, 1]); assert(r.texte.startsWith(ARTICLE)); assertEquals(partieAbsente(parties[2], r.texte), true);
  const dit = direFiche(ficheParties(parties, r.restent)!); assert(/Fait en partie/.test(dit) && /2 parties sur 3/.test(dit) && /anglais/.test(dit), dit);
});
Deno.test("cohérence : numérotation, annonce et doublon réparés sans modèle", () => {
  const r = reparer("Voici 5 conseils :\n1. Trier les déchets\n2. Laver les bouteilles\n4. Réduire les emballages\n", "Des conseils pour recycler");
  assertEquals(r.texte, "Voici 3 conseils :\n1. Trier les déchets\n2. Laver les bouteilles\n3. Réduire les emballages\n"); assertEquals(r.faites.map((x) => x.type), ["numerotation", "annonce"]);
  const voulu = "Voici cinq conseils :\n\n- un\n- deux\n- trois\n"; assertEquals(reparer(voulu, "Donne-moi 5 conseils").texte, voulu);
  assertEquals(reparer("- Trier les déchets dans deux bacs séparés\n- Autre chose de vraiment différent ici\n- Trier les déchets dans deux bacs séparés.", "").faites.map((x) => x.type), ["doublon"]);
  for (const t of ["```js\n1. a\n4. b\n```", "1. a\n2. b\n\n**Autre**\n1. c\n2. d", "2020. Une année\n", "| 1 | 2 |\n|---|---|", "Voici 3 raisons :\n1. a\n2. b\n3. c", "1. a\n1. b\n1. c"]) assertEquals(reparer(t, "").texte, t);
});
Deno.test("cohérence : mélange de ton, autre langue, renvoi vide et phrase coupée sont vus ; un texte normal ne l'est pas", () => {
  const v = (t: string, o = {}) => incoherences(t, { langue: "français", ...o }).map((x) => x.type);
  assertEquals(v("Vous devez préparer votre dossier. Ensuite tu gardes ton reçu."), ["ton"]); assertEquals(v("Vous devez préparer votre dossier. Ensuite tu gardes ton reçu.", { redaction: true }), []);
  assertEquals(v("Regardez le tableau ci-dessous."), ["renvoi"]); assertEquals(v("Regardez le tableau ci-dessous.\n\n| a | b |\n|---|---|\n| 1 | 2 |"), []);
  assertEquals(v("Il faut trois pièces et"), ["fin"]);
  assertEquals(v("Il faut trier.\n\nThe plastic is washed and then you have to put it in the machine with the other bottles that are clean."), ["langue"]);
  for (const t of ["Vous pouvez dire « tu es ton propre patron, toi ».", "Le ton est donné. Vous avez votre dossier.", "Prenez rendez-vous.\n- une photo\n- un acte", "Voici le code :\n```js\nlet a\n```"]) assertEquals(v(t), [], t);
  assert(fidele("Prix : 13 500 F [1] sur https://x.ci", "Le prix : 13 500 F [1] sur https://x.ci")); assert(!fidele("Prix : 13 500 F [1]", "Prix : 13 600 F [1]")); assert(!fidele("Il faut 3 pièces [1].", "Il faut 3 pièces."));
});
Deno.test("images : une panne passagère est reprise une fois ; un refus ou une réserve vide, jamais", async () => {
  const { ImagesEpuisees, reprendreImage } = await import("../_shared/images.ts"), rien = () => Promise.resolve();
  const suite = async (...r: (Error | null)[]) => { let n = 0; const x = await reprendreImage(() => { const e = r[n++]; return e ? Promise.reject(e) : Promise.resolve(new Uint8Array([1])); }, rien).then(() => "ok", (e) => e.message); return [n, x]; };
  assertEquals(await suite(null), [1, "ok"]); assertEquals(await suite(new Error("image : HTTP 503"), null), [2, "ok"]); assertEquals(await suite(new Error("image : réponse inattendue"), null), [2, "ok"]);
  assertEquals(await suite(new Error("image : HTTP 500"), new Error("image : HTTP 502")), [2, "image : HTTP 502"]); assertEquals(await suite(new Error("image : HTTP 400"), null), [1, "image : HTTP 400"]);
  assertEquals((await suite(new ImagesEpuisees(), null))[0], 1);
});
