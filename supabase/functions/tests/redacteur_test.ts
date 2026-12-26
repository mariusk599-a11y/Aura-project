import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { accepter, lirePassages, reecrire, signaler, trace } from "../_shared/redacteur.ts";
import { constater, type Contexte } from "../_shared/verificateur.ts";

/** Un exécutant simulé : il répond ce qu'on lui dit ; `vus` garde ce qu'il a reçu. */
const essai = async (texte: string, ctx: Partial<Contexte> = {}, reponses: string[] = [], essais = 2) => {
  const c: Contexte = { dit: "", ...ctx }, vus: string[] = [];
  const r = accepter(await reecrire({ texte, ctx: c, essais }, (m) => { vus.push(m[1].content as string); const x = reponses[vus.length - 1]; return x === undefined ? Promise.reject(new Error("quota")) : Promise.resolve({ texte: x, modele: "essai" }); }), c);
  return { ...r, vus, appels: vus.length };
};
const src = (t: string) => `<sources><extraits>[1] ${t}</extraits></sources>`;

Deno.test("rewriter 1 : faute grammaticale certaine, corrigée sans modèle", async () => {
  const r = await essai("Si j'aurais su, je serais venu avec avec vous. Malgré que ce soit loin."); assertEquals(r.rewritten_text, "Si j'avais su, je serais venu avec vous. Bien que ce soit loin."); assertEquals([r.status, r.appels, r.verification.status], ["rewritten", 0, "accepted"]);
});
Deno.test("rewriter 2 : mauvaise formulation clarifiée avec une autre correction, jamais un appel pour le style seul", async () => {
  const longue = "Pour ouvrir votre boutique " + "vous devez préparer un dossier et le déposer au bureau et attendre une réponse et ".repeat(4) + "revenir ensuite."; assert(constater(longue, { dit: "" }).some((i) => i.type === "unclear")); assertEquals((await essai(longue)).appels, 0);
  const deux = `${longue}\nLe dossier coûte 7000 F [1].`, r = await essai(deux, { faits: true, extraits: src("Le dossier coûte 5000 F.") }, ["<p1>Préparez un dossier pour ouvrir votre boutique. Déposez-le au bureau. Attendez une réponse. Revenez ensuite. Vous devez le préparer et le déposer avant de revenir au bureau.</p1><p2>Le dossier coûte 5000 F [1].</p2>"]);
  assertEquals(r.appels, 1); assertMatch(r.rewritten_text, /^Préparez un dossier/); assertMatch(r.rewritten_text, /5000 F \[1\]/);
});
Deno.test("rewriter 3 : calcul erroné, valeur du calculateur, même repris plus loin (exemple du cahier des charges)", async () => {
  const r = await essai("Le bénéfice est de 35500 FCFA.", { dit: "37 sacs vendus 13750 achetés 12300, transport 18500", resultat: { nom: "bénéfice", operation: "37 * 1450 - 18500", resultat: 35150 } });
  assertEquals(r.rewritten_text, "Le bénéfice est de 35150 FCFA."); assertEquals(r.changes, [{ type: "calculation_error", old_value: "35500", new_value: "35150", evidence_used: true, evidence: "37 * 1450 - 18500 = 35 150" }]); assertEquals(r.appels, 0);
  const s = await essai("Achat : 40 × 13 500 = 530 000 F. Avec 60 000 F de transport : 530 000 + 60 000 = 590 000 F. Prévoyez donc 590 000 F.", { dit: "40 sacs à 13 500 F et 60 000 F de transport" });
  assertEquals(s.rewritten_text, "Achat : 40 × 13 500 = 540 000 F. Avec 60 000 F de transport : 540 000 + 60 000 = 600 000 F. Prévoyez donc 600 000 F."); assertEquals([s.appels, s.status], [0, "rewritten"]);
});
Deno.test("rewriter 4 : mauvaise unité corrigée seulement avec une preuve", async () => {
  assertEquals((await essai("Le sac coûte 13 750 €.", { dit: "Je vends le sac à 13 750 F" })).rewritten_text, "Le sac coûte 13 750 F.");
  for (const [t, dit] of [["Le sac coûte 13 750 €.", "Combien coûte un sac ?"], ["13 750 F font 20,96 €.", "Convertis 13 750 F en euros"], ["Il pèse 50 kg.", "un sac de 50 kg"]]) assertEquals((await essai(t, { dit })).rewritten_text, t);
});
Deno.test("rewriter 5 : information non vérifiée, incertitude signalée et rien d'inventé", async () => {
  const c = { faits: true, extraits: src("Le timbre se paie en ligne."), dit: "Combien coûte le timbre ?" }, r = await essai("Le timbre coûte 7000 F [1].", c, ["<p1>Le timbre coûte 9000 F [1].</p1>", "<p1>Le timbre coûte 6500 F [1].</p1>"]);
  assertEquals(r.rewritten_text, "Le timbre coûte 7000 F [1]."); assertEquals([r.status, r.appels], ["unresolved", 2]); assertMatch(signaler(r.unresolved), /À vérifier.*7000/); assertMatch(r.vus[1], /refusée/);
  assertMatch((await essai("Le timbre coûte 7000 F [1].", c, ["<p1>Le prix du timbre est à vérifier : les sources ne le donnent pas [1].</p1>"])).rewritten_text, /à vérifier/);
  assertEquals((await essai("L'inscription est gratuite pour tous [1].", { faits: true, dit: "Est-ce payant ?", extraits: src("L'inscription des enfants ne se paie pas.") }, ["<p1>L'inscription des enfants ne se paie pas [1].</p1>"])).rewritten_text, "L'inscription des enfants ne se paie pas [1].");
});
Deno.test("rewriter 6 : aucun lien ni source fabriqués", async () => {
  const c = { faits: true, extraits: src("Le dossier coûte 5000 F.") };
  for (const mauvais of ["Le dossier coûte 5000 F, voir https://faux.ci [1].", "Le dossier coûte 5000 F [1] [4]."]) assertEquals((await essai("Le dossier coûte 7000 F [1].", c, [`<p1>${mauvais}</p1>`])).rewritten_text, "Le dossier coûte 7000 F [1].");
});
Deno.test("rewriter 7 : fausse déclaration de fichier (contrôle du niveau 5 toujours actif)", async () => {
  const { actionsFausses } = await import("../_shared/verificateur.ts"); assert(!/J'ai créé/.test(actionsFausses("J'ai créé votre fichier PDF.", { outils: [], fichier: false, boutons: false }).texte));
});
Deno.test("rewriter 8 : contradiction tranchée par la preuve, sinon signalée", async () => {
  const t = "Le timbre fiscal coûte 5 000 F. Préparez vos papiers. Le timbre fiscal coûte 7 000 F.", r = await essai(t, { dit: "", extraits: src("timbre fiscal : 5 000 F") }); assertEquals(r.rewritten_text, t.replace("7 000", "5 000")); assertEquals(r.appels, 0);
  const s = await essai(t); assertEquals([s.rewritten_text, s.status], [t, "unresolved"]); assertMatch(signaler(s.unresolved), /7 000/);
  for (const ok of ["Le loyer mensuel est de 50 000 F. Après travaux, le loyer mensuel est de 60 000 F.", "## Option A\nLe loyer mensuel est de 50 000 F.\n## Option B\nLe loyer mensuel est de 60 000 F.", "Le trajet en bus coûte 500 F. Le trajet en taxi coûte 2 000 F."]) assertEquals(constater(ok, { dit: "" }), []);
});
Deno.test("rewriter 9 : texte déjà correct, aucune modification et aucun appel", async () => {
  for (const t of ["Bonjour ! Comment puis-je vous aider ?", "**Bénéfice** : 35 150 F.\n\n1. **Négocier** : cherchez mieux.\n2. **Suivre** : un tableau.", "| Article | Prix |\n|---|---|\n| Riz | 13 500 |\n| Huile | 1 200 |", "```js\nlet a = 2 + 2 == 5;\n```", "On dit : « Si j'aurais su » est une faute.", "Nous nous voyons demain. Vous vous levez tôt.", "- Le riz se cuit 15 minutes.\n- L'eau bout à 100 °C."]) { const r = await essai(t); assertEquals([r.rewritten_text, r.status, r.appels], [t, "unchanged", 0], t); }
});
Deno.test("rewriter 10 : tableau incomplet reconstruit, total refait, données valides gardées", async () => {
  assertEquals((await essai("| Article | Prix | Stock |\n|---|---|---|\n| Riz | 13 500 |\n| Huile | 1 200 | 4 |\n\nBonne vente.")).rewritten_text, "| Article | Prix | Stock |\n|---|---|---|\n| Riz | 13 500 | — |\n| Huile | 1 200 | 4 |\n\nBonne vente.");
  const r = await essai("| Article | Montant |\n|---|---|\n| Riz | 1000 |\n| Huile | 2000 |\n| Savon | 500 |\n| Total | 4500 |\n\nVous payez 4500 F."); assertEquals(r.rewritten_text, "| Article | Montant |\n|---|---|\n| Riz | 1000 |\n| Huile | 2000 |\n| Savon | 500 |\n| Total | 3500 |\n\nVous payez 3500 F.");
});
Deno.test("rewriter 11 : deux erreurs dans un paragraphe, deux corrections, le reste intact", async () => {
  const r = await essai("Début. Le riz : 10 × 500 = 6 000 F. Le savon : 20 × 300 = 5 000 F. Fin.", { dit: "10 riz à 500 et 20 savons à 300" }); assertEquals(r.rewritten_text, "Début. Le riz : 10 × 500 = 5 000 F. Le savon : 20 × 300 = 6 000 F. Fin."); assertEquals(r.changes.length, 2);
  // La mauvaise valeur est aussi le résultat juste d'un autre calcul : celui-ci ne bouge pas.
  assertEquals((await essai("A : 10 × 500 = 5 000 F. B : 20 × 300 = 5 000 F.", { dit: "10 à 500, 20 à 300" })).rewritten_text, "A : 10 × 500 = 5 000 F. B : 20 × 300 = 6 000 F.");
});
Deno.test("rewriter 12 : une correction qui introduit une erreur est refusée ; deux essais au plus", async () => {
  const t = "Comptez 40 × 14 000 = 530 000 F.", r = await essai(t, {}, ["<p1>Comptez 40 × 14 000 = 570 000 F.</p1>", "<p1>Comptez 40 × 14 000 = 550 000 F.</p1>", "<p1>jamais lu</p1>"]);
  assertEquals([r.rewritten_text, r.appels, r.attempts, r.status], [t, 2, 2, "unresolved"]); assertMatch(signaler(r.unresolved), /calculateur/);
  const s = await essai(t, {}, ["n'importe quoi", "<p1>Comptez 40 × 14 000 = 560 000 F.</p1>"]); assertEquals([s.rewritten_text, s.appels, s.status, s.model_used], ["Comptez 40 × 14 000 = 560 000 F.", 2, "rewritten", "essai"]);
  assertEquals((await essai(t, {}, [])).rewritten_text, t);   // plus de quota : la réponse reste, une seule tentative
});
Deno.test("rewriter : le résultat reste en attente jusqu'au second passage ; ordres cachés neutralisés ; journal complet", async () => {
  const c = { dit: "10 riz à 500" }, r = await reecrire({ texte: "10 × 500 = 6 000 F", ctx: c, essais: 2 }, null); assertEquals(r.verification.status, "pending"); assertEquals(accepter(r, c).verification.status, "accepted");
  const triche = accepter({ ...r, rewritten_text: "10 × 500 = 7 000 F et 2 + 2 = 5" }, c); assertEquals([triche.verification.status, triche.rewritten_text], ["refused", "10 × 500 = 6 000 F"]);
  assertEquals(lirePassages("<p1>a</p1> bla <p2></p2>", 3), ["a", "", null]);
  assertEquals(Object.keys(trace(r, null)).sort(), ["attempts", "conversation_id", "correction_type", "evidence", "model_used", "original_text", "rewrite_id", "rewritten_text", "verification_status"]);
});

Deno.test("rewriter : un calcul vérifiable ne coûte aucun appel ; une erreur qui reste n'est jamais notée « acceptée »", async () => {
  // Nombres écrits ailleurs dans la réponse, tirés des sources ou courants : le calculateur suffit.
  const a = await essai("Le sac coûte 500 F et il vous en faut 3. Total : 3 × 500 = 1 800 F."); assertEquals([a.rewritten_text, a.appels, a.verification.status], ["Le sac coûte 500 F et il vous en faut 3. Total : 3 × 500 = 1 500 F.", 0, "accepted"]);
  const b = await essai("Sur un an : 12 × 5 000 = 50 000 F [1].", { extraits: src("L'abonnement coûte 5 000 F par mois.") }); assertEquals([b.appels, b.rewritten_text], [0, "Sur un an : 12 × 5 000 = 60 000 F [1]."]);
  // Rien ne dit de quel côté est l'erreur : la valeur n'est pas imposée, et l'échec est dit.
  const c = await essai("Comptez 41 × 14 000 = 530 000 F.", {}, []); assertEquals([c.status, c.verification.status], ["unresolved", "refused"]); assertMatch(signaler(c.unresolved), /calculateur/);
  // Un second passage sur un texte corrigé ne change plus rien.
  assertEquals((await essai(a.rewritten_text)).changes, []);
});
Deno.test("rewriter : le journal ne garde ni adresse, ni téléphone, ni clé ; identifiant unique complet", async () => {
  const { masquer } = await import("../_shared/redacteur.ts");
  assertEquals(masquer("Écrivez à mina@exemple.com ou au +225 07 00 00 00 00, clé sk-abcdef1234567890."), "Écrivez à [adresse] ou au [numéro], clé [clé].");
  assertEquals(masquer("Total : 1 350 000 F, soit 35 150 F ; 12 × 5 000 = 60 000 F en 2026."), "Total : 1 350 000 F, soit 35 150 F ; 12 × 5 000 = 60 000 F en 2026.");
  const ids = await Promise.all(Array.from({ length: 50 }, async () => (await essai("Bonjour.")).rewrite_id)); assertEquals(new Set(ids).size, 50); assertEquals(ids[0].length, 39);
});

Deno.test("rewriter : part fausse d'un total, corrigée par le calculateur sans modèle, le reste intact", async () => {
  const dit = "Je vends 37 sacs de riz à 13 750 F et je les ai achetés 12 300 F pièce, transport 18 500 F. Quel est mon bénéfice ?";
  const r = await essai("**Bénéfice** : 35 150 F.\n\n2. **Optimisez le transport** : le coût de 18 500 F représente environ 13 % du chiffre d’affaires total.", { dit, valides: [35150] });
  assertEquals(r.rewritten_text, "**Bénéfice** : 35 150 F.\n\n2. **Optimisez le transport** : le coût de 18 500 F représente environ 3,6 % du chiffre d’affaires total.");
  assertEquals([r.status, r.appels, r.verification.status], ["rewritten", 0, "accepted"]);
});
