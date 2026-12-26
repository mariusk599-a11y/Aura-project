import { assert, assertEquals } from "jsr:@std/assert@1";
import { avecContexte, courrielAEcrire, defauts, demandeCourriel, lireLettre, montrer, rediger, sansDateAjoutee } from "../_shared/methode_courriel.ts";
const D = "Envoie un e-mail à a@b.fr pour dire que la réunion est lundi à 9 h, salle 4", BON = "OBJET : Réunion lundi à 9 h, salle 4\n\nBonjour,\n\nLa réunion se tiendra lundi à 9 h en salle 4.\n\nCordialement,\n\nMANQUE : rien";
const l = (t: string) => lireLettre(t)!;
Deno.test("e-mail : la réponse du modèle est lue, sans décoration ni ligne de service", () => {
  assertEquals(l(BON), { objet: "Réunion lundi à 9 h, salle 4", texte: "Bonjour,\n\nLa réunion se tiendra lundi à 9 h en salle 4.\n\nCordialement,", manque: null });
  assertEquals(l("**Objet :** Congé\n\nBonjour,\nJe serai absent.\n\n**MANQUE :** la date de l'absence").manque, "la date de l'absence"); assertEquals(lireLettre("Je ne peux pas."), null);
});
Deno.test("e-mail : un bon e-mail ne reçoit aucun reproche", () => {
  assertEquals(defauts(l(BON), D), []);
  assertEquals(defauts(l("OBJET: Facture 45 000 FCFA à régler\n\nMadame Koné,\n\nVotre facture de 45 000 FCFA reste à régler avant le 12 mars. Pouvez-vous me confirmer la date du paiement ?\n\nCordialement,\nAwa"), "relance Mme Koné pour la facture de 45000 FCFA avant le 12 mars\nAwa"), []);
  assertEquals(defauts(l("Subject: Meeting on Monday\n\nHi Paul,\n\nThe meeting is on Monday.\n\nBest regards,\nAwa"), "write in English, meeting Monday"), []);
  assertEquals(defauts(l("OBJET : Merci pour ton aide\n\nSalut Paul,\n\nMerci pour ton aide, tu m'as sauvé. Nous nous voyons bientôt ?\n\nÀ bientôt,\nAwa"), "remercie Paul"), []);
});
Deno.test("e-mail : inventions, champs vides et maladresses sont trouvés", () => {
  const cas: [string, RegExp][] = [["Bonjour [Nom],\n\nRéunion lundi.\n\nCordialement,", /champ/], ["Bonjour,\n\nRéunion lundi à 10 h.\n\nCordialement,", /chiffre.*10/], ["Bonjour,\n\nRéunion mardi.\n\nCordialement,", /jour.*mardi/], ["Bonjour,\n\nVoir le plan ci-joint.\n\nCordialement,", /pièce jointe/], ["La réunion est lundi et je vous attends pour la salle.\n\nCordialement,", /salutation/],
    ["Bonjour,\n\nJ'espère que ce message vous trouve en bonne santé.\n\nCordialement,", /creuse/], ["Bonjour,\n\nMerci de ton aide, je vous attends.\n\nCordialement,", /mélangés/], ["Bonjour,\n\nLa la réunion est lundi.\n\nCordialement,", /deux fois/], ["Bonjour,\n\nÉcrivez à x@y.fr.\n\nCordialement,", /adresse/], ["Bonjour,\n\nLa réunion est lundi et", /coupé/]];
  for (const [t, r] of cas) { const d = defauts({ objet: "Réunion de lundi", texte: t, manque: null }, D); assert(d.some((x) => r.test(x)), `${r} : ${d.join(" ; ")}`); }
  assert(defauts({ ...l(BON), objet: "Important" }, D).some((x) => /objet/.test(x)));
});
Deno.test("e-mail : relu une fois, repris s'il reste un défaut, jamais remplacé par pire", async () => {
  const jouer = async (r: string[]) => { let n = 0; const x = await rediger(D, null, () => Promise.resolve(r[n++] ?? "")); return { ...x, n }; };
  const FAUTE = BON.replace("se tiendra", "ce tiendras"), a = await jouer([FAUTE, BON]); assertEquals([a.n, a.lettre.texte.includes("se tiendra"), a.reserves], [2, true, []]);
  const b = await jouer([BON.replace("Bonjour,", "Bonjour [Nom],"), BON.replace("Bonjour,", "Bonjour [Nom],"), BON]); assertEquals([b.n, b.reserves], [3, []]);
  const c = await jouer([BON, BON.replace(/9 h/g, "10 h")]); assert(/9 h/.test(c.lettre.texte) && /relecture/.test(c.reserves.join()));
  const d = await jouer([BON.replace("rien", "le lieu exact"), BON]); assert(d.reserves.some((x) => /lieu exact/.test(x)));
  const e = await jouer(["illisible", BON, BON]); assertEquals(e.reserves, []); let rate = false; await jouer(["", ""]).catch(() => { rate = true; }); assert(rate);
});
Deno.test("e-mail : la méthode est jointe quand on demande une rédaction, pas ailleurs", () => {
  for (const m of ["Écris un e-mail à mon patron pour un congé", "Peux-tu rédiger un mail de relance ?", "Corrige ce mail : bonjour", "Réponds à ce courriel"]) assert(demandeCourriel(m), m);
  for (const m of ["Écris un poème", "Comment créer une adresse mail ?", "Écris un script qui envoie un e-mail", "Fais un formulaire avec un champ e-mail"]) assert(!demandeCourriel(m), m);
});
Deno.test("e-mail pour tous : seul un e-mail neuf et assez précis passe par la relecture", () => {
  for (const m of ["Écris un e-mail à mon responsable, Monsieur Koné, pour demander un jour de congé vendredi", "Peux-tu rédiger un mail pour relancer un client qui n'a pas payé sa facture ?"]) assert(courrielAEcrire(m, false), m);
  assert(courrielAEcrire("Écris-lui un mail pour ça", true)); assert(!courrielAEcrire("Écris-lui un mail", false));
  for (const m of ["Écris-moi trois mails de relance pour des clients qui ne paient pas leur facture", "Corrige ce mail avant que je l'envoie à mon patron : bonjour je veu un congé", "Donne-moi un modèle, écris un modèle de mail pour demander un congé à son patron", "Comment écrire un mail professionnel à son patron quand on est en retard ?"]) assert(!courrielAEcrire(m, true), m);
});
Deno.test("e-mail pour tous : présentation, contexte et pièce jointe", async () => {
  const r = await rediger(D, null, () => Promise.resolve(BON), { envoi: false }); assertEquals(montrer(r), "**Objet : Réunion lundi à 9 h, salle 4**\n\nBonjour,\n\nLa réunion se tiendra lundi à 9 h en salle 4.\n\nCordialement,");
  assert(montrer({ ...r, reserves: ["la date"] }).endsWith("**À vérifier avant d'envoyer :**\n- la date")); assert(avecContexte("Écris-lui", [{ role: "user", content: "Paul est malade" }]).includes("Personne : Paul est malade")); assertEquals(avecContexte("x", []), "x");
  const cv = { objet: "Candidature au poste de vendeuse", texte: "Madame,\n\nVous trouverez mon CV en pièce jointe.\n\nCordialement,", manque: null };
  assertEquals(defauts(cv, "écris un mail avec mon CV joint", false), []); assert(defauts(cv, "écris un mail avec mon CV joint").length);
});
Deno.test("e-mail : une date ajoutée à un jour est retirée, une date donnée reste", () => {
  const x = (texte: string, d: string) => sansDateAjoutee({ objet: texte, texte, manque: null }, d).objet;
  assertEquals(x("Demande de congé le vendredi 28/09", "congé vendredi"), "Demande de congé le vendredi"); assertEquals(x("Réunion lundi 3 mars 2025 à 9 h", "réunion lundi à 9 h"), "Réunion lundi à 9 h");
  assertEquals(x("Réunion lundi 3 mars", "réunion le 3 mars, un lundi"), "Réunion lundi 3 mars"); assertEquals(x("Réunion lundi 9 heures", "réunion lundi"), "Réunion lundi 9 heures");
});
