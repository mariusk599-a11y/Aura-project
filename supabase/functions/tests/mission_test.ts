import { assert, assertEquals } from "jsr:@std/assert@1";
import { consigneEchecs, direFiche, enregistrer, ficheDe, ficheDemarche, ficheDocument } from "../_shared/mission.ts";
import { comprendreDemande } from "../_shared/intention.ts";
import { defautsFichier, documentsDesBlocs, sansRubriquesVides } from "../_shared/fichiers.ts";
import { executer, menerTableau } from "../_shared/planificateur.ts";

Deno.test("mission : « fait » exige une preuve et rien en attente", () => {
  assertEquals([ficheDe("x", { faites: ["a"], preuve: "relu" }), ficheDe("x", { faites: ["a"] }), ficheDe("x", { faites: ["a"], preuve: "relu", restent: [{ quoi: "b" }] }), ficheDe("x", { faites: [], preuve: "relu" })].map((f) => f.etat), ["fait", "partie", "partie", "impossible"]);
  assertEquals(direFiche(ficheDe("x", { faites: ["a"], preuve: "plan relu" })), "**C'est fait :** plan relu.");
  assertEquals(direFiche(ficheDe("x", { faites: [], restent: [{ quoi: "l'envoi", pourquoi: "service coupé" }], suite: "Réessayez demain" })), "**Je n'ai pas pu le faire :** l'envoi (service coupé). Réessayez demain.");
  assert(!direFiche(ficheDe("x", { faites: ["a"] })).includes("C'est fait"));
});
const CSV = "| Produit | Quantité | Prix | Total |\n|---|---|---|---|\n| Riz | 10 | 500 | 5000 |\n| Huile | 4 | 1200 | 4800 |\n| Sucre | 3 | 800 | 9999 |\n| Lait | 5 | 600 | 3000 |\n| Savon | 6 | 300 | 1800 |";
Deno.test("mission tableau : preuve chiffrée, fichier raté ou fichier coupé jamais présentés comme finis", async () => {
  const i = comprendreDemande("Analyse ce fichier Excel, trouve les anomalies et prépare un rapport PDF.", { piece: true }), bon = (await menerTableau(i, { nom: "stock.xlsx", texte: CSV }))!;
  assertEquals(bon.fiche.etat, "fait"); assert(/\*\*C'est fait :\*\* 5 lignes lues, 1 anomalie retrouvée dans votre tableau, rapport PDF contrôlé\./.test(bon.texte), bon.texte);
  const rate = (await menerTableau(i, { nom: "stock.xlsx", texte: CSV, fabriquer: () => { throw new Error("panne interne 42"); } }))!;
  assertEquals(rate.fiche.etat, "partie"); assert(rate.texte.includes("**Fait en partie.**") && rate.texte.includes("Reste : le fichier") && !rate.texte.includes("```fichier") && !rate.texte.includes("42") && !rate.texte.includes("C'est fait"), rate.texte);
  const vide = (await menerTableau(i, { nom: "stock.xlsx", texte: CSV, fabriquer: () => "```fichier\npdf | x\n# Vide\n```" }))!; assertEquals([vide.fiche.etat, vide.texte.includes("```fichier")], ["partie", false]);
  const coupe = (await menerTableau(i, { nom: "stock.xlsx", texte: CSV, coupe: true }))!; assertEquals(coupe.fiche.etat, "partie"); assert(coupe.texte.includes("la suite de votre fichier"));
});
Deno.test("mission : temps maximum, l'indispensable reste fait et le reste est dit", async () => {
  const c: string[] = [], e = (id: string, indispensable = false) => ({ id, titre: id, indispensable, faire: async () => { await new Promise((r) => setTimeout(r, 30)); c.push(id); } });
  const r = await executer([e("a"), e("b"), e("c", true)], c, { temps: 20 }); assertEquals(c, ["a", "c"]); assertEquals(r.trace.map((t) => [t.etat, t.note]), [["faite", undefined], ["sautee", "temps dépassé"], ["faite", undefined]]);
});
Deno.test("mission document : les défauts de fond encore présents sont dits, les autres non", () => {
  assertEquals(ficheDocument("docx", ["# CV\nTexte complet."], ["il manque des rubriques avec des titres ##"]).etat, "fait");
  const f = ficheDocument("pdf", ["Texte [montant du loyer] et [durée du bail]"], ["calcul faux : 2 + 2 = 4", "il manque des informations du document d'origine, à remettre à leur place : 2019"], { coupe: true }), t = direFiche(f);
  assertEquals([f.etat, f.restent.length], ["partie", 4]); assert(t.includes("2 passages entre crochets") && t.includes("2019") && t.includes("2 + 2 = 4"), t);
  const l = ficheDocument("docx", ["Lettre [Votre nom], [Ville]"], []); assertEquals(l.etat, "fait"); assert(direFiche(l).includes("À remplir par vous : votre nom, ville"), direFiche(l));   // elle seule connaît son nom
  const m = ficheDocument("docx", ["[Prénom Nom] [Ville] [Téléphone]"], [], { modele: true }); assertEquals(m.etat, "fait"); assert(direFiche(m).includes("3 champs entre crochets à remplir"));
});
Deno.test("mission démarche : enregistrée sans doublon ; non enregistrée, elle est dite en partie faite", async () => {
  const plan = { etapes: [1, 2], documents: [], sources: [1] }; assertEquals(ficheDemarche(plan, true).etat, "fait"); assertEquals(ficheDemarche(plan, false).etat, "partie"); assertEquals(ficheDemarche({ ...plan, sources: [] }, true).etat, "partie");
  let ecrits = 0, dedans = false; const pause = () => Promise.resolve();
  // La base a bien écrit, mais la réponse s'est perdue : on relit, on n'écrit pas une seconde fois.
  assertEquals(await enregistrer({ pause, ecrire: () => { ecrits++; dedans = true; return Promise.reject(new Error("coupure")); }, relire: () => Promise.resolve({ data: dedans ? "ligne" : null }) }), { data: "ligne", erreur: null }); assertEquals(ecrits, 1);
  ecrits = 0; assertEquals(await enregistrer({ pause, ecrire: () => Promise.resolve(++ecrits < 2 ? { data: null, error: { message: "non" } } : { data: "ok", error: null }), relire: () => Promise.resolve({ data: null }) }), { data: "ok", erreur: null });
  ecrits = 0; assertEquals(await enregistrer({ pause, ecrire: () => { ecrits++; return Promise.resolve({ data: null, error: { message: "non" } }); }, relire: () => Promise.resolve({ data: null }) }), { data: null, erreur: "non" }); assertEquals(ecrits, 2);
});
Deno.test("mission : un outil resté en panne est dit au modèle, un outil réparé non", () => {
  const r = { outil: "chercher_web", cause: "passagere" as const, essais: 2, ms: 1 };
  assertEquals(consigneEchecs([{ ...r, issue: "reparee" }]), ""); assertEquals(consigneEchecs([{ ...r, cause: "limite", issue: "arretee" }]), "");
  assert(consigneEchecs([{ ...r, issue: "arretee" }]).includes("la recherche sur internet n'a pas abouti (le service n'a pas répondu)"));
});
// Constaté en vrai le 26/12/2026 : une demande de lettre complète était refusée à cause des coordonnées entre crochets.
Deno.test("mission document : une lettre aux coordonnées à remplir est remise ; un CV creux reste refusé", () => {
  const corps = "Madame, Monsieur,\n\nJe sollicite un congé de cinq jours, du 11 au 15 janvier 2027, pour une raison familiale. Je préparerai la passation de mes dossiers avant mon départ et resterai joignable en cas d'urgence.\n\nJe vous remercie de votre attention et vous prie d'agréer mes salutations distinguées.";
  const lettre = `# Demande de congé\n\n## Expéditeur\n[Prénom Nom]\n[Fonction]\n[Adresse]\n\n## Destinataire\n[Nom du directeur]\n[Entreprise]\n\n## Objet : demande de congé\n${corps}\n\n## Signature\n[Signature]`;
  assertEquals(defautsFichier(lettre, "docx").bloquants, []);
  assertEquals(defautsFichier(`# CV\n\n## Profil\n[Profil]\n\n## Expériences\n[Expériences]\n\n## Formation\n[Formation]\n\n${corps}`.replace(corps, ""), "docx").bloquants.length > 0, true);
  const troue = `Voici.\n\n\`\`\`fichier\ndocx | Lettre\n${lettre}\n\n## Pièces jointes\n\n## Annexes\n[à compléter]\n\`\`\``, net = sansRubriquesVides(troue);
  assertEquals(net.retirees, ["Pièces jointes", "Annexes"]); const d = documentsDesBlocs(net.texte)[0]; assert(d.includes("## Signature") && d.includes("cinq jours") && !d.includes("Annexes")); assertEquals(sansRubriquesVides(net.texte), { texte: net.texte, retirees: [] });
  assert(direFiche(ficheDocument("docx", [d], [], { retirees: net.retirees })).includes("« Annexes », retiré du document"));
});
