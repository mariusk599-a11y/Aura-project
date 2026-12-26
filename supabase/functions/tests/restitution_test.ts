import { assert, assertEquals } from "jsr:@std/assert@1";
import { actionsFausses } from "../_shared/verificateur.ts";
import { direEchecs, echecsTus } from "../_shared/restitution.ts";
import type { Reprise } from "../_shared/reprise.ts";

const p = { outils: [], fichier: false, boutons: true, demande: "Aide-moi" };
Deno.test("restitution : une action jamais exécutée n'est jamais annoncée comme faite", () => {
  for (const t of ["J'ai réservé votre billet pour Paris.", "Je viens de commander le téléphone.", "J'ai effectué le paiement.", "J'ai contacté votre banque ce matin.", "J'ai bien déposé votre dossier.", "J'ai soumis votre candidature.", "J'ai publié votre annonce sur Facebook.", "J'ai mis en ligne votre annonce.", "J'ai supprimé vos fichiers.", "J'ai programmé une tâche pour demain.", "Je vous rappellerai demain.", "Je te tiendrai au courant.", "Votre message a bien été envoyé.", "C'est fait, votre réservation est confirmée.", "I've booked your flight.", "I'll remind you tomorrow.", "I have sent the email."]) {
    const r = actionsFausses(`Bonjour. ${t} Bonne journée.`, p), seul = actionsFausses(t, p); assert(seul.n === 1, `non vu : ${t}`); assert(!seul.texte.includes(t)); if (!/^(?:Votre|C'est)/.test(t)) assertEquals(r.n, 1, t);
  }
});
Deno.test("restitution : les explications, conseils et paroles de la personne restent intacts", () => {
  for (const t of ["Quand votre dossier a été déposé, gardez le reçu.", "Une fois que vous avez réservé, imprimez le billet.", "Vous avez payé trop cher.", "Pour réserver, appelez l'agence.", "J'ai supprimé les répétitions du texte.", "J'ai préparé un plan simple.", "J'ai lu votre document : il manque la date.", "« J'ai payé le loyer » s'écrit au passé composé.", "I will explain how to pay.", "Le client a commandé dix sacs.", "Je vous préviens : c'est risqué."]) assertEquals(actionsFausses(t, p).n, 0, t);
  assertEquals(actionsFausses("Votre dossier a été envoyé : comptez deux semaines.", { ...p, demande: "Mon dossier a été envoyé hier, que faire ?" }).n, 0);
  assertEquals(actionsFausses("J'ai lu votre fichier.", { ...p, echecs: ["lire_fichier"] }).texte, "Je n'ai pas pu lire votre fichier.");
});
Deno.test("restitution : un échec que la réponse tait est dit en une ligne, une seule fois", () => {
  const r = (outil: string, x: Partial<Reprise> = {}): Reprise => ({ outil, cause: "passagere", essais: 2, issue: "arretee", ms: 10, ...x }), o = { faits: [] as string[], recent: true };
  const web = echecsTus("Le tarif est de 40 000 F.", { ...o, reprises: [r("chercher_web"), r("chercher_web")] }); assertEquals(web.length, 1);
  assertEquals(direEchecs(web, true), "**Fait en partie.** Reste : vérifier les informations récentes sur internet (le service n'a pas répondu). Réessayez dans un instant."); assert(direEchecs(web, false).includes("recent information"));
  assert(direEchecs(echecsTus("Voilà.", { ...o, reprises: [r("chercher_web", { cause: "limite" })] }), true).includes("Réessayez demain"));
  for (const [t, x] of [["Je n'ai pas pu vérifier.", o], ["Voilà.", { ...o, recent: false }], ["Voilà.", { ...o, faits: ["chercher_web"] }]] as const) assertEquals(echecsTus(t, { ...x, faits: [...x.faits], reprises: [r("chercher_web")] }), []);
  assertEquals(echecsTus("Voilà.", { ...o, reprises: [r("chercher_web", { issue: "reparee" }), r("meteo"), r("lire_lien")] }), []); assertEquals(echecsTus("Voilà.", { ...o, recent: false, reprises: [r("lire_fichier")] }).length, 1);
});
