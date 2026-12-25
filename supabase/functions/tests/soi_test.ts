import { consigneSoi, demandeAudio, parleDAura, parleDuPasse } from "../_shared/soi.ts";
import { apostrophes } from "../_shared/ecoute.ts";
import { CHANGEANT } from "../_shared/prudence.ts";
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };

Deno.test("Aura reconnaît une question sur elle-même", () => {
  for (const m of ["Dis-moi, quelles sont toutes tes lacunes ? Qu'est-ce que tu ne fais pas ?", "quels sont tes freins ?", "Tu es sûr que tu n'as pas accès à internet.", "Tu n'as pas de mémoire?", "Ce n'est pas normal, tu dois avoir une mémoire pourtant.",
    "Te rappelles-tu de la dernière vidéo qu’on a pu générer ensemble?", "qu'est-ce que tu sais faire ?", "tu peux faire quoi", "quelles sont tes capacités de plus", "donc pour que tu sois plus amélioré qu'est ce que tu aimerais avoir", "What can you do?"]) ok(parleDAura(m), m);
  for (const m of ["Quelles sont les limites du plan ?", "comment améliorer ma mémoire ?", "Rédige un mémoire de sociologie", "Quelle est la capacité d'un camion ?", "Qui est le président de la France ?", "Tu as un fichier internet à me conseiller pour apprendre ?", "Crée une image de ta maison", "résilier mon abonnement internet"]) ok(!parleDAura(m), m);
});
Deno.test("les faits donnés à Aura sont exacts, et la mémoire suit le réglage de la personne", () => {
  const non = consigneSoi("tu n'as pas de mémoire ?", { memoire: false }), oui = consigneSoi("te souviens-tu de notre dernière vidéo ?", { memoire: true, titres: ["Une vente <au> marché"] });
  ok(/recherches sur le web/.test(non) && /Voix/.test(non) && /désactivée/.test(non), "faits");
  ok(/Elle est activée/.test(oui) && /- Une vente  ?au  ?marché/.test(oui), oui);
  ok(!consigneSoi("te souviens-tu de notre dernière vidéo ?", { memoire: false, titres: ["Secret"] }).includes("Secret"), "rien sans accord");
  ok(parleDuPasse("Te rappelles-tu de la dernière vidéo ?"), "passé");
});
Deno.test("un message audio demandé n'est jamais annoncé comme envoyé", () => {
  for (const m of ["Envoie moi un message vicale", "En audio", "envoie une note vocale"]) ok(demandeAudio(m) && /N'annonce jamais un fichier/.test(consigneSoi(m, { memoire: false })), m);
  ok(!demandeAudio("comment vendre un livre audio"), "livre"); ok(consigneSoi("bonjour", { memoire: false }) === "", "rien");
});
Deno.test("titulaire d'une fonction : information vérifiée ; apostrophes rétablies", () => {
  for (const m of ["Qui est le président de la France actuelle?", "qui est le premier ministre du Sénégal"]) ok(CHANGEANT.test(m), m);
  ok(!CHANGEANT.test("Qui était le premier roi de l'empire du Sosso"), "histoire");
  ok(apostrophes("j‡aimerais que tu m‡aides") === "j'aimerais que tu m'aides", "signe");
});
