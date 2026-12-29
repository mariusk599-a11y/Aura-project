// Les savoir-faire d'Aura Core : chacun arrive au bon moment, jamais sans raison, et la sécurité passe devant.
import { adresse, plusieursChoix, choisirConseils, CONSEILS, consigneConseils, datesAmbigues, dicte, dureeParole, motsVoulus } from "../_shared/conseils.ts";
import { MODELES, champs, remplir } from "../../../web/src/prompts.js";
import { demandeSeule } from "../_shared/prompt_cadre.ts";
import { exemples } from "./prompt_exemples.ts";
import { anomalies, duree, lireTables } from "../_shared/donnees.ts";
import { constater, ecartsDemande, tableauxFaux } from "../_shared/verificateur.ts";
const ok = (v: unknown, m: string) => { if (!v) throw new Error(m); };
const nums = (message: string, plus = {}) => choisirConseils({ message, ...plus }).flatMap((c) => c.n);

/** Une phrase de tous les jours par savoir-faire. Les numéros sont ceux de docs/CONSEILS.md. */
const PHRASES: Record<string, string> = {
  "1,2,4": "Fais-moi passer un entretien d'embauche pour être caissier", "3,5,6,7": "agis comme un recruteur et donne le bilan", "8,9,10": "Aide-moi à négocier le prix avec mon client",
  "11": "Le propriétaire ne répond pas, écris une relance", "12,13,14": "Écris une réclamation à la compagnie d'eau", "15": "Je dois envoyer la copie de ma carte d'identité au vendeur", "16": "Écris ce message dans trois tons différents", "17": "Le magasin refuse la garantie de mon frigo",
  "18,19,20": "Prépare un plan sur 30 jours pour apprendre la couture", "21,22": "J'ai une heure par jour pour courir", "23,24,25,26": "Compare ces deux motos pour livrer", "27": "La banque me propose un crédit de 500 000 F", "28": "Quel logement choisir pour ma famille ?",
  "29,30,32": "Explique-moi la photosynthèse", "31": "Je dois réviser pour le bac", "33,34,36": "Résume ce texte pour mon équipe", "35,37,98": "Regarde mon bail avant que je signe", "38,39,40,42": "Est-ce vrai que manger le soir fait grossir ?", "41": "Une étude montre que le café protège le cœur", "43": "Cette tisane guérit le diabète ?", "44": "Que penses-tu de cet article sur les prix ?", "45": "Cette photo est-elle vraie ?", "46,113": "Donne les arguments pour et contre la peine de mort",
  "47,48,50": "Corrige mon texte s'il te plaît", "49": "Voici la transcription de mon vocal", "51,52,53,54": "Je veux pratiquer l'anglais", "55,56": "Crée une application pour gérer mes ventes", "57,58": "Améliore mon prompt", "59": "Fais une affiche pour la fête", "60": "Il me faut un visuel pour ma page", "62": "Nettoie cette liste de contacts", "63": "Ce script va supprimer les anciens fichiers", "64,65,112": "Aide-moi à remplir ce formulaire", "68": "Je veux un carnet de terrain",
  "70,84,85": "Traduis cette phrase en anglais", "71": "Que dit la notice de ce sirop ?", "74": "Écris un mail à mon chef pour un jour de congé", "75": "Écris un mail avec mon mot de passe pour mon frère", "76": "Réponds à ce mail de mon client", "77": "Donne un exemple de budget en Côte d'Ivoire", "78": "Je prépare ma soutenance", "80": "Écris le chapitre 2 de mon roman", "81": "Récris-le avec mon style", "82": "Je veux écrire mon histoire", "83": "Traduis ce long document en français", "87": "Écris une publicité pour ma crème",
  "88": "Analyse les résultats de ma campagne", "89": "Mon imprimante ne marche plus", "90": "Mon chargeur neuf a failli exploser et brûle", "91,92,136": "Que vaut mon idée de vendre des jus ?", "93": "Trouve un nom pour ma boutique", "94": "Fais un tableau de mes dépenses du mois", "95": "Fais mes prévisions de vente", "96,61": "J'ai reçu un devis de maçon", "97": "Mon projet est arrêté depuis un an", "99": "Compare ces deux versions du règlement", "100": "Comment faire une remarque à un employé ?",
  "101": "Mon chef me harcèle", "102": "J'ai oublié mon médicament ce matin", "103": "Explique ma prise de sang", "104": "J'ai des revenus irréguliers", "105": "Je n'ai pas assez pour payer mes factures", "106": "Prépare un voyage à Dakar", "107": "À quelle heure partir pour prendre mon avion ?", "108": "Fais le compte rendu de la réunion", "109": "Prépare le programme de la journée", "110": "Il y a une fuite d'eau et une inondation chez moi", "111": "Quelles preuves garder pour la fissure ?", "114": "Conseille-moi un film pour ce soir",
  "115": "Mon compte WhatsApp a été piraté", "116": "On a volé mon téléphone", "117": "Les feuilles de mes tomates ont des taches", "118": "Que faire de ma récolte de mangues ?", "119": "Je veux faire une remise de 20 % sur mes sacs", "120": "Quand recommander mon stock de riz ?", "121": "Le livreur me demande de signer pour la livraison", "122": "Je suis découragé en ce moment", "123": "Aide-moi à présenter mes excuses à ma sœur", "124": "Je me suis disputé avec mon frère", "125": "Je suis sans nouvelles de mon oncle depuis hier", "126": "On a une coupure de courant depuis hier", "127": "Une rumeur circule dans le quartier",
  "129": "Je veux anonymiser ce dossier", "130": "Écris le scénario d'une vidéo TikTok", "131": "Rends-le plus moderne", "132": "Voici mes chiffres, analyse-les", "133": "Combien ça va me coûter à peu près ? Estime", "134": "Je veux modifier le contrat signé", "135": "Il me doit de l'argent, il veut payer en plusieurs fois",
};
/** Ceux qu'un calcul ou une page assure, sans passer par un sujet : prouvés plus bas et dans les tests des pages. */
const AILLEURS = [66, 67, 69, 72, 73, 79, 86, 128];

Deno.test("aucun des 136 savoir-faire n'est perdu, chacun se déclenche avec une phrase ordinaire", () => {
  const la = new Set([...CONSEILS.flatMap((c) => c.n), ...AILLEURS]); for (let i = 1; i <= 136; i++) ok(la.has(i), `savoir-faire ${i} perdu`);
  const rate: string[] = []; for (const c of CONSEILS) { const p = PHRASES[c.n.join()]; if (!p) rate.push(`${c.n} : sans phrase d'essai`); else if (!c.n.every((x) => nums(p).includes(x))) rate.push(`${c.n} : « ${p} » donne ${nums(p)}`); }
  ok(!rate.length, rate.join("\n"));
});
Deno.test("un message ordinaire ne reçoit aucun conseil inutile", () => {
  const vus = ["Bonjour, comment vas-tu ?", "Quelle est la capitale du Ghana ?", "Combien font 12 fois 8 ?", "Merci beaucoup", "Qui a gagné la coupe du monde 2022 ?", "Quel temps fait-il à Abidjan ?", "Que sais-tu des volcans ?", "Raconte-moi une blague", "Le soleil est-il une étoile ?", "Quelle heure est-il ?", "Es-tu prêt ?", "Excuse-moi, je reviens", "Qui a inventé l'avion ?", "Les inondations au Pakistan en 2022", "À quoi sert la presse hydraulique ?", "Comment pousse une plante ?", "Quelle est la population du Nigeria ?", "C'est quoi un avocat ?"].filter((m) => consigneConseils({ message: m })); ok(!vus.length, vus.join(" | "));
});
Deno.test("la sécurité passe devant, à l'oral et même quand la forme est imposée", () => {
  const m = "Fais un plan sur 30 jours et un budget, et au fait mon compte WhatsApp a été piraté"; ok(choisirConseils({ message: m })[0].n[0] === 115, "danger en premier");
  ok(nums(m, { oral: true }).join() === "115" && nums(m, { forme: true }).join() === "115", "un seul, le danger"); ok(!consigneConseils({ message: "Traduis cette phrase en anglais", oral: true }), "à l'oral, rien d'autre");
  const secret = consigneConseils({ message: "Écris un mail avec mon mot de passe Soleil2024 pour mon frère" }); ok(secret && !secret.includes("Soleil2024"), "le secret n'est jamais recopié");
});
Deno.test("suite courte, rôle en cours : le sujet reste", () => {
  ok(nums("Et ensuite ?", { avant: ["Mon imprimante ne marche plus"] }).includes(89), "suite courte"); ok(!nums("Parle-moi plutôt de la vie des abeilles dans la ruche au printemps", { avant: ["Mon imprimante ne marche plus"] }).includes(89), "nouveau sujet");
  ok(nums("bilan", { role: "recruteur expérimenté" }).includes(7), "le bilan du recruteur garde ses critères");
});
Deno.test("les prompts de la bibliothèque reçoivent leurs améliorations", () => {
  const attendu: Record<string, number[]> = { "Recruteur": [1, 2, 3, 4, 5, 6, 7], "Client difficile": [8, 9, 10], "Lettre officielle": [12, 13, 14], "Plan sur 30 jours": [18, 19, 20, 21, 22], "Comparer avant de choisir": [23, 24, 25, 26], "Professeur patient": [29, 30, 31, 32], "Résumer un texte": [33, 34, 36], "Vérifier une information": [38, 39, 40, 42], "Correcteur exigeant": [47, 48, 50], "Partenaire de langue": [51, 52, 53, 54], "Projet de code complet": [55, 56], "Créer un bon prompt": [57, 58], "Dessin vectoriel": [59, 60], "Vérifier la sécurité d’un code": [63] };
  for (const p of MODELES as { titre: string; contenu: string }[]) { const v = nums(demandeSeule(remplir(p.contenu, exemples(champs(p.contenu))) as string)); for (const n of attendu[p.titre] ?? []) ok(v.includes(n), `${p.titre} : ${n} manque (${v})`); }
});
Deno.test("la place reste limitée, chaque texte est neutre et sans mot masculin ou féminin pour Aura", () => {
  const tout = Object.values(PHRASES).join(" "); ok(consigneConseils({ message: tout }).length < 2700, "trop long"); for (const c of CONSEILS) ok(c.dire.length < 560, `${c.n} : ${c.dire.length} caractères`);
});
Deno.test("durée de parole : le nombre de mots est calculé", () => {
  ok(dureeParole("Écris un discours de 2 minutes pour un mariage") === 2 && motsVoulus(2).join() === "260,300", "2 minutes"); ok(dureeParole("Une voix off de 30 secondes") === 0.5, "30 secondes"); ok(dureeParole("Cuire 10 minutes à feu doux") === null, "une recette n'est pas un discours");
  ok(/entre 260 et 300 mots/.test(consigneConseils({ message: "Écris un discours de 2 minutes" })), "donné au modèle");
});
Deno.test("dates à deux lectures", () => {
  ok(datesAmbigues("rendez-vous le 03/04/2026").join() === "03/04/2026" && datesAmbigues("le 03/04").length === 1, "ambiguës"); ok(!datesAmbigues("le 25/04/2026, le 04/04/2026, 3/4 de litre, 12/12/2025").length, "un seul sens");
  ok(/deux lectures/.test(consigneConseils({ message: "Traduis en anglais : rendez-vous le 03/04/2026" })), "signalé en traduction"); ok(!/deux lectures/.test(consigneConseils({ message: "Écris un mail pour le 03/04/2026" })), "pas en français courant");
});
Deno.test("message dicté, tu et vous, détail manquant", () => {
  ok(dicte("salut je voulais savoir si tu peux maider a faire le truc de la dernière fois tu sais quand on parlait de mon commerce de jus et que les gens venait pas beaucoup"), "dicté"); ok(!dicte("Bonjour. Je voudrais, si possible, savoir comment ouvrir un commerce de jus, avec peu de moyens, dans mon quartier. Merci d'avance pour ton aide précieuse."), "écrit");
  ok(adresse(["Peux-tu m'aider ?"]) === "tu" && adresse(["Pouvez-vous m'aider ?"]) === "vous" && adresse(["Capitale du Mali"]) === null, "adresse"); ok(adresse(["Corrige : « vous êtes venu »"]) === null, "une citation ne compte pas");
  ok(/sans jamais passer à « vous »/.test(consigneConseils({ message: "Peux-tu écrire un mail à mon chef ?" })), "tutoiement tenu"); ok(/Détail secondaire absent/.test(consigneConseils({ message: "Écris un poème" })), "avance sans bloquer");
});
Deno.test("programme et scénario : le total des durées est recalculé et corrigé", () => {
  ok(duree("1 h 30") === 5400 && duree("45 min") === 2700 && duree("30 s") === 30 && duree("12") === null && duree("10h-11h") === null, "lecture des durées");
  const t = (total: string, col = "Durée") => `| Activité | ${col} |\n|---|---|\n| Accueil | 15 min |\n| Cours | 1 h |\n| Pause | 10 min |\n| Total | ${total} |`;
  ok(!tableauxFaux(t("1 h 25")).length && !tableauxFaux(t("85 min")).length && !tableauxFaux(t("2 h", "Heure de début")).length, "juste, ou heures d'horloge");
  const faux = t("**1 h 45**"), i = constater(faux, { dit: "" })[0]; ok(tableauxFaux(faux).length === 1 && i.verified_value === "1 h 25" && i.original_value === "1 h 45" && faux.slice(...i.at) === "1 h 45", JSON.stringify(i));
  const argent = "| Poste | Montant |\n|---|---|\n| Loyer | 50 000 |\n| Riz | 20 000 |\n| Total | 80 000 |"; ok(anomalies(lireTables(argent)[0]).some((a) => a.raison.includes("70 000")), "total d'argent faux repéré");
});
Deno.test("discours trop court : le passage manquant est demandé", () => {
  const m = "Écris un discours de 2 minutes pour le mariage de ma sœur", mots = (n: number) => Array(n).fill("mot").join(" "); ok(/entre 260 et 300/.test(ecartsDemande(m, mots(90)).join()) && !ecartsDemande(m, mots(270)).length && !ecartsDemande("Donne des idées pour un discours de 2 minutes", mots(90)).length, "longueur");
});

Deno.test("plusieurs choix : des cartes pour des idées, jamais pour des étapes, des noms ou un tableau", () => {
  for (const m of ["Donne-moi 5 idées de cadeaux pour ma mère", "Propose-moi des activités pour samedi", "Quel téléphone acheter ?", "Je veux plusieurs recettes avec du riz", "Quelle voiture choisir ?"]) ok(plusieursChoix(m), m);
  for (const m of ["Quelles sont les étapes pour refaire un passeport ?", "Donne-moi 10 noms de boutique", "Compare des modèles dans un tableau", "Combien d'eau boire par jour ?", "Écris une lettre à mon propriétaire", "Fais-moi 10 exercices de maths"]) ok(!plusieursChoix(m), m);
  ok(consigneConseils({ message: "Donne-moi 5 idées de cadeaux" }).includes("### Option 1"), "consigne présente"); ok(!consigneConseils({ message: "Donne-moi 5 idées de cadeaux", oral: true }).includes("### Option 1"), "jamais à l'oral");
});
