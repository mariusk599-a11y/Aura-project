import { assert, assertEquals } from "jsr:@std/assert@1";
import { enLettre, faitsPerdus, nomsExacts, consigneFichier, deballer, demandeFichier, defautsFichier, demandeModele, demandePlusieurs, demandeDefinition, documentPersonnel, donnerFichier, ecritPasCode, estDictionnaire, estDocument, isolerDocument, mettreEnForme, demandeRefaire, rangerFichier, renvoieAuFil, travailleSur } from "../_shared/fichiers.ts";
import { METHODE_CORRIGER, methodeWord } from "../_shared/methode_word.ts";
import { handleFiches } from "../aura-fiches/fiches.ts";
import type { Store } from "../_shared/store.ts";
import { resetCatalog } from "../_shared/heberge.ts";

const U = (content: string) => ({ role: "user", content }), A = (content: string) => ({ role: "assistant", content });
const CV = `Voici une version professionnelle de votre CV en anglais. J'ai utilisé le vocabulaire du secteur.

**MINA TOTO**
**Electromechanical Technician**
Abidjan | mina@example.org

**PROFESSIONAL SUMMARY**
Technician with experience in industrial plants, preventive and corrective maintenance, instrumentation and safety procedures.

**WORK EXPERIENCE**
**Technician**
*Central plant | 2025 – Present*
*   Conducts technical rounds and logs operating parameters.
*   Performs lockout and tagout before maintenance work.

**LANGUAGES**
*   **French:** Fluent
*   **English:** Basic`;
const PLEIN = "Voici.\n\n```fichier\ndocx | CV\n# Mina\n\n## Profil\nÉlectricienne avec trois ans de pratique chez un artisan, à l'aise en dépannage et en pose de tableaux.\n\n## Expérience\n- Pose de prises, de tableaux et de luminaires dans des logements.\n- Dépannage chez les particuliers et contrôle des installations.\n\n## Formation\nCAP électricité, 2022.\n\n## Compétences\nLecture de schémas, câblage, mesure et mise en sécurité.\n```";
const SUITE = `\n\n---\n\n**Conseil important :**\nTransformez ce texte en fichier Word.\n\nSouhaitez-vous une lettre ?\n\n---\n\n**[Votre nom]**\n\nDear Hiring Manager,\n\n**Question :** quel poste visez-vous ?`;
const fil = [U("daccord alors fais ca"), A(CV + SUITE)];

Deno.test("fichier : les demandes réelles, même mal écrites, donnent le document déjà rédigé", () => {
  for (const q of ["adapte ca en version word", "vas y génère le document que je tes demandé", "mets ça en word", "en pdf stp", "je veux ça en versin xord", "donne-moi le fichier word", "télécharger le document", "Convertis-le en PDF"]) {
    const d = demandeFichier(q, fil); assert(d?.convertir, q); assertEquals(d.format, /pdf/i.test(q) ? "pdf" : "docx", q);
  }
  for (const q of ["?", "c'est quoi le souci ?", "j'attends"]) assert(demandeFichier(q, [...fil, U("mets ça en version word"), A("Crée un document Word de CV")])?.convertir, q);
});
Deno.test("fichier : rédaction, changement et accord passent par le modèle", () => {
  const neuf = demandeFichier("tu peu m'aider a généré un vrai cv bien structuré en version word", fil); assert(neuf && !neuf.convertir && neuf.source === null);
  const tr = demandeFichier("mets ça en français en version word", fil); assert(tr && !tr.convertir && tr.source);
  assert(demandeFichier("Fais-moi un rapport sur l'énergie solaire en PDF", [])?.format === "pdf");
  const accord = demandeFichier("daccord alors fais ca", [U("mon cv"), A("Je peux le traduire.\n\nVoulez-vous que je génère maintenant la version anglaise de votre CV en format Word ?")]); assert(accord && !accord.convertir);
  const donne = [...fil, U("en word"), A(donnerFichier(demandeFichier("en word", fil)!))];
  const r = demandeFichier("ajoute mon permis de conduire", donne); assert(r && !r.convertir && r.source!.includes("MINA TOTO"));
});
Deno.test("fichier : ce qui n'en demande pas n'en reçoit pas", () => {
  for (const q of ["Comment ouvrir un fichier Word ?", "c'est quoi un pdf", "Résume ce pdf", "Écris un script Python qui lit un fichier Excel", "Bonjour", "Le mot word vient d'où ?", "Lis ce document et dis-moi l'essentiel.", "Quelle est la capitale du Ghana ?", "fais un résumé de ce fichier pdf"]) assertEquals(demandeFichier(q, fil), null, q);
  assertEquals(demandeFichier("où est le document ?", [U("salut"), A("Bonjour !")]), null);
  assert(!estDocument("Veuillez répondre à ces points :\n\n**1. Nom** ?\n\n**2. Ville** ?\n\n**3. Âge** ?\n\n**4. Diplôme** ?" + " x".repeat(200)));
});
Deno.test("fichier : le document est isolé, sans introduction, conseils ni question", () => {
  const d = isolerDocument(CV + SUITE);
  assert(d.startsWith("# MINA TOTO") && d.includes("## WORK EXPERIENCE") && d.trimEnd().endsWith("Basic"), d);
  for (const x of ["Voici", "Conseil", "Souhaitez", "Question", "Dear"]) assert(!d.includes(x), x);
  const demande = demandeFichier("en word", fil)!, t = donnerFichier(demande, "français"); assert(t.includes("```fichier\ndocx | MINA TOTO\n")); assertEquals(isolerDocument(t), mettreEnForme(d)); assert(!deballer(t).includes("```") && deballer(t).includes("Fichier Word déjà remis"));
  const e = isolerDocument("**Mina Toto**  \nÉlectricienne\n\n**Profil**  \nMotivée.\n\n**Expérience**\n\n| Poste | Missions |\n|---|---|\n| Artisan | - Pose<br>- Dépannage |\n\n**Références**  \n\nSur demande.  \n\n*Modèle d’inspiration : guide.*  \nCe qui reste à vérifier : le format.");
  assert(e.startsWith("# Mina Toto") && e.includes("## Profil") && e.includes("| Pose ; Dépannage |") && e.endsWith("Sur demande."), e);
  const g = isolerDocument("**Mina Toto**  \nÉlectricienne\n\n### Profil\nMotivée et sérieuse.\n\n---\n\n*Modèle inspiré du guide Europass.*"); assert(g.startsWith("# Mina Toto") && g.endsWith("sérieuse."), g);
  assert(documentPersonnel("Rédige un CV pour Mina") && !documentPersonnel("Bonjour"));
  assert(rangerFichier(CV, demande).includes("```fichier\ndocx |"));
  assert(rangerFichier("Voici.\n\n```fichier\n# Titre\nTexte", demande).endsWith("# Titre\nTexte\n```"));
  assertEquals(rangerFichier("Quel est votre nom ?", demande), "Quel est votre nom ?");
  assert(consigneFichier(demande).includes("N'invente aucun fait"));
});
Deno.test("dictionnaire : seulement si le sens du mot est demandé", () => {
  for (const q of ["que veut dire souci ?", "définition de souci", "souci ou soucis, quelle orthographe ?", "c'est quoi un compresseur ?", "synonyme de rapide"]) assert(demandeDefinition(q), q);
  for (const q of ["c'est quoi le souci ?", "j'ai un souci avec ma voiture", "quel est le prix du riz ?", "aide-moi à trouver un emploi"]) assert(!demandeDefinition(q), q);
  for (const u of ["https://www.projet-voltaire.fr/x", "https://www.digischool.fr/a", "https://www.larousse.fr/dictionnaires/francais/souci", "https://fr.wiktionary.org/wiki/souci"]) assert(estDictionnaire(u), u);
  for (const u of ["https://www.service-public.gouv.ci/", "https://fr.wikipedia.org/wiki/Souci", "https://ca.indeed.com", null]) assert(!estDictionnaire(u), String(u));
});
Deno.test("fil : « c'est quoi le souci ? » parle de la conversation ; une vraie question garde sa recherche", () => {
  for (const q of ["c'est quoi le souci ?", "?", "mais ça marche pas", "tu as fini ?", "j'attends", "c'est quoi le problème"]) assert(renvoieAuFil(q), q);
  for (const q of ["c'est quoi la photosynthèse ?", "qu'est-ce qu'un souci ?", "alors explique-moi comment fonctionne une turbine à gaz dans une centrale", "Bonjour", "c'est quoi le problème de Fermat dans l'histoire des mathématiques modernes ?"]) assert(!renvoieAuFil(q), q);
});

async function parler(message: string, histoire: { role: string; content: string }[], reponses: string[], autres: string[] = [], sansRappel = false, plus: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const vrai = globalThis.fetch, envois: string[] = [], recherches: string[] = []; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    envois.push(String(init?.body)); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: reponses[Math.min(envois.length, reponses.length) - 1] } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => ({ id: "22222222-2222-4222-8222-222222222222", project_id: null }), project: async () => null, createConversation: async () => "22222222-2222-4222-8222-222222222222", insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => { recherches.push("local"); return []; }, matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false, history: async () => [...histoire, U(message)], profile: async () => null, memories: async () => [], safety: async () => {}, redactions: async () => { recherches.push("redactions"); return autres; }, ...extra } as unknown as Store;
  try {
    const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, rappel: !sansRappel, conversation_id: "22222222-2222-4222-8222-222222222222", ...plus }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => (recherches.push("web"), Response.json({ query: { search: [] } }))) as unknown as typeof fetch })).text();
    return { envois, recherches, texte: [...brut.matchAll(/^event: (?:delta|replace)\ndata: (.+)$/gm)].map((m) => JSON.parse(m[1]).text).join("") };
  } finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
}
Deno.test("fichier : bout en bout, sans IA pour convertir, avec le document entier pour le changer", async () => {
  const long = CV.replace("**LANGUAGES**", `${"*   Another mission on the plant.\n".repeat(120)}\n**LANGUAGES**`) + SUITE, h = [U("fais mon cv"), A(long)];
   const a = await parler("adapte ca en version word", h, []); assertEquals(a.envois.length, 0); assert(a.texte.includes("```fichier\ndocx | MINA TOTO") && a.texte.includes("**English:** Basic"), a.texte.slice(0, 300));
  const b = await parler("mets ça en français en version word", h, [PLEIN]); assertEquals(b.envois.length, 2, "le faux CV rendu perd des faits : une seule reprise"); assert(b.envois[0].includes("English:** Basic") && b.envois[0].includes("```fichier")); assert(b.texte.includes("```fichier\ndocx | CV\n# Mina"), b.texte);
  const e = await parler("c'est quoi le souci ?", [...h, U("en word"), A(a.texte)], []); assertEquals(e.envois.length, 0); assert(e.texte.includes("Télécharger Word"), e.texte);
  const c = await parler("c'est quoi le souci ?", h, ["Rien, votre CV est prêt."]); assert(c.envois[0].includes("Ce message parle de VOTRE conversation")); assertEquals(c.recherches, []); assertEquals(c.texte, "Rien, votre CV est prêt.");
});
const CREUX = "Voici une première version.\n\n```fichier\ndocx | CV – [à compléter]\n# CV – [à compléter]\n\n## Expérience professionnelle\n- Technicienne\n  *Missions :* [à compléter]\n\n## Formation\n- [à compléter]\n\n## Compétences\n- [à compléter]\n\n## Langues\n- [à compléter]\n```";
Deno.test("fichier : « mon CV » dans une nouvelle conversation reprend le vrai CV, jamais une page vide", async () => {
  const cv = CV.replace("**LANGUAGES**", `${"*   Another mission on the plant with instruments.\n".repeat(6)}\n**EDUCATION**\nDiploma\n\n**LANGUAGES**`) + SUITE;
  const table = `| Plateforme | Pour un CV |\n|---|---|\n${"| Site | Offres d'emploi pour technicien |\n".repeat(20)}`;
  const a = await parler("mets mon CV en version Word", [], [], [CREUX, table, cv]); assertEquals(a.envois.length, 0); assert(a.texte.includes("docx | MINA TOTO") && a.texte.includes("**English:** Basic") && !a.texte.includes("[à compléter]"), a.texte.slice(0, 400));
  const plainte = [U("mets mon CV en version Word"), A(CREUX)];
  for (const q of ["tu était sensé me livré un fichier complet", "le fichier est vide", "il manque tout dedans"]) { const b = await parler(q, plainte, [], [cv]); assertEquals(b.envois.length, 0, q); assert(b.texte.includes("docx | MINA TOTO"), q); }
  const c = await parler("mets mon CV en version Word", [], [], [table]); assertEquals(c.envois.length, 0); assert(c.texte.includes("trombone") && !c.texte.includes("```fichier"), c.texte);
  const d = await parler("traduis mon CV en français en version word", [], [PLEIN], [cv]); assertEquals(d.envois.length, 2, "le faux CV rendu perd des faits : une seule reprise"); assert(d.envois[0].includes("English:** Basic")); assert(d.texte.includes("# Mina"));
  const e = await parler("mets mon CV en version Word", [], [], [cv], true); assert(!e.recherches.includes("redactions") && e.texte.includes("trombone"), "réglage mémoire respecté");
  const f = await parler("Rédige un CV en word pour Mina, électricienne, CAP 2022, 3 ans chez un artisan à Abidjan", [], [PLEIN], [cv]); assert(f.envois.length >= 1 && f.texte.includes("```fichier"), JSON.stringify([f.envois.length, f.texte.slice(0, 300)])); assert(!f.recherches.includes("redactions"));
});
Deno.test("fichier : contrôle avant livraison, une reprise puis une demande de renseignements", async () => {
  assert(defautsFichier(isolerDocument(CREUX), "docx").bloquants.length); assertEquals(defautsFichier(isolerDocument(PLEIN), "docx"), { bloquants: [], forme: [] }); assertEquals(defautsFichier(isolerDocument(CV + SUITE), "docx").bloquants, []);
  assertEquals(defautsFichier("Mina Toto\n[Adresse]\n[Ville], le [date]\n\nObjet : démission\n\nMadame, Monsieur,\n\n" + "Je vous informe de ma décision de quitter mon poste et je respecterai le préavis prévu. ".repeat(7) + "\n\n[Signature]", "docx").bloquants, []);
  assert(defautsFichier("| Poste | Montant |\n|---|---|\n| [à compléter] | |", "xlsx").bloquants.length);
  const q = "Rédige en word le programme de ma formation en couture du lundi au vendredi";
  const a = await parler(q, [], [CREUX, PLEIN]); assert(a.texte.includes("## Profil") && !a.texte.includes("[à compléter]") && a.envois.at(-1)!.includes("Contrôle avant livraison"), a.texte);
  const b = await parler(q, [], [CREUX, CREUX]); assert(!b.texte.includes("```fichier") && b.texte.includes("fichier vide"), b.texte);
  assert(ecritPasCode(q)); for (const x of ["écris un programme Python qui crée un pdf en word", "un programme en C++ version pdf", "écris un programme qui lit un fichier word"]) assert(!ecritPasCode(x), x);
  const c = await parler("fais-moi un CV en word", [], []); assertEquals(c.envois.length, 0); assert(c.texte.includes("trombone"), c.texte);
});
Deno.test("mémoire : un document déjà écrit sert dans toutes les conversations, tous types confondus", async () => {
  const lettre = (sujet: string) => `Voici votre lettre.\n\n**LETTRE**\n\nObjet : ${sujet}\n\nMadame, Monsieur,\n\n${"Je vous présente ma demande avec les pièces utiles et je reste disponible pour un entretien. ".repeat(6)}\n\n**SIGNATURE**\nMina Toto`;
  const a = await parler("mets ma lettre pour la banque en pdf", [], [], [lettre("candidature à un poste"), lettre("prêt de la banque")]); assertEquals(a.envois.length, 0); assert(a.texte.includes("prêt de la banque") && a.texte.includes("pdf |"), a.texte.slice(0, 300));
  const b = await parler("améliore ma lettre pour la banque", [], ["Voici."], [lettre("prêt de la banque")]); assert(b.envois[0].includes("prêt de la banque") && !b.envois[0].includes("```fichier")); assert(!b.recherches.includes("web"));
  for (const q of ["améliore mon CV", "ajoute le permis B à mon cv", "traduis ma lettre de motivation en anglais", "relis mon rapport"]) assert(travailleSur(q), q);
  for (const q of ["améliore mon anglais", "comment améliorer mon CV ?", "Bonjour", "quel est le budget de la Côte d'Ivoire ?", "écris une lettre de motivation"]) assert(!travailleSur(q), q);
});
const ANONYME = "Voici.\n\n```fichier\ndocx | Modèle de CV\n# [Prénom Nom]\nVendeuse en boutique\n[Ville] | [Téléphone] | [E-mail]\n\n## Profil\nVendeuse habituée à la vente de vêtements, à la tenue de caisse et à la mise en rayon, avec un sens précis du conseil et du suivi des clientes régulières.\n\n## Expérience professionnelle\n**Vendeuse, [Entreprise], [Ville]** | [2023 – 2026]\n- Accueille et conseille [nombre] clientes par jour, de la prise de besoin à l'encaissement.\n- Tient la caisse et contrôle les écarts à chaque fermeture.\n- Met en rayon les arrivages et refait la vitrine chaque semaine.\n\n## Formation\n[Diplôme], [École] | [Année]\n\n## Compétences\n- Vente et conseil, encaissement, gestion du stock, inventaire, relation avec la clientèle.\n```";
Deno.test("modèle anonyme et plusieurs documents : rédigés en entier, champs personnels seulement", async () => {
  for (const q of ["crée un cv parfait anonyme avec juste des parties à modifier", "donne-moi un modèle de lettre de motivation", "est-ce que tu peux me faire un modèle de contrat de travail ?", "modèle anonyme de CV pour vendeuse"]) { assert(demandeModele(q), q); assert(demandeFichier(q, fil)?.modele, q); }
  for (const q of ["comment faire un modèle de CV ?", "quel est le modèle de ton téléphone ?", "fais-moi un CV en word", "mets mon CV en version Word"]) assert(!demandeModele(q), q);
  assert(demandePlusieurs("rédige un CV, une lettre de motivation et un planning pour une vendeuse")); assert(!demandePlusieurs("quelle différence entre un CV et une lettre ?"));
  const a = await parler("crée un CV anonyme pour vendeuse avec juste des parties à modifier", [], [ANONYME]); assert(a.texte.includes("[Prénom Nom]") && a.texte.includes("```fichier"), a.texte); assert(a.envois.at(-1)!.includes("MODÈLE ANONYME")); assert(!a.envois.at(-1)!.includes("Contrôle avant livraison"), "aucune reprise inutile");
  const deux = `${ANONYME}\n\n\`\`\`fichier\ndocx | Lettre\nObjet : candidature\n\nMadame, Monsieur,\n\n${"Je vous propose ma candidature au poste de vendeuse dans votre boutique, avec mon expérience. ".repeat(6)}\n\n[Signature], [Ville], [Date]\n\`\`\``;
  const b = await parler("fais-moi un modèle anonyme de CV et une lettre de motivation pour vendeuse", [], [deux]); assertEquals(b.texte.match(/```fichier/g)!.length, 2); assert(b.envois.at(-1)!.includes("CHACUN"));
  const c = await parler("mets ça en pdf", [U("x"), A(ANONYME)], []); assertEquals(c.envois.length, 0); assert(c.texte.includes("pdf | "), c.texte);
});
Deno.test("fichier : titres en gras et dates remis en forme", () => {
  const d = mettreEnForme("# [Prénom Nom]\n## Technicien de Maintenance\n**Coordonnées**\n[Téléphone]\n**Expériences Professionnelles**\n**Technicien, [Entreprise], [Ville] | [Début] – [Fin]**\n- Répare.\n**Langues :**\n- Français");
  assertEquals(d, "# [Prénom Nom]\n**Technicien de Maintenance**\n\n## Coordonnées\n[Téléphone]\n\n## Expériences Professionnelles\n**Technicien, [Entreprise], [Ville]** | [Début] – [Fin]\n- Répare.\n\n## Langues\n- Français");
  assertEquals(mettreEnForme("# CV – Technicien de maintenance\n\n## Coordonnées\n[Prénom Nom]  \n[Téléphone]\n\n## Profil\nTexte"), "# [Prénom Nom]\n**Technicien de maintenance**\n\n\n## Coordonnées\n[Téléphone]\n\n## Profil\nTexte");
  assertEquals(mettreEnForme("# Rapport\n\n## Ventes de mars\n\nLes ventes montent."), "# Rapport\n\n## Ventes de mars\n\nLes ventes montent.");
});
Deno.test("fichier : une version refusée est refaite en vrai fichier, avec le vrai CV, sans phrase d'excuse", async () => {
  const cv = CV.replace("**LANGUAGES**", `${"*   Another mission on the plant with instruments.\n".repeat(6)}\n**EDUCATION**\nDiploma\n\n**LANGUAGES**`) + SUITE;
  const generique = `Je suis désolée pour le contre-temps. Voici une autre version de votre CV, prête à être copiée dans un document Word :\n\n---\n\n**[Votre prénom] [Votre nom]**  \n[Adresse] • [Téléphone] • [E-mail]  \n\n## Objectif  \nTechnicienne de maintenance, je souhaite contribuer à la performance d'une équipe industrielle.\n\n## Expérience professionnelle\n**Technicienne**  \n*Dates :* [mm/aaaa – mm/aaaa]\n- Maintenance préventive et corrective.\n\n## Formation\n- **[Diplôme]** – [Année]\n\nVous pouvez copier ce texte dans un nouveau document Word.`;
  const d = isolerDocument(generique); assert(d.startsWith("# [Votre prénom] [Votre nom]") && !/désolée|copier/.test(d), d);
  assert(defautsFichier(`# CV\n${generique}`, "docx").bloquants.some((x) => x.includes("conversation")));
  const fil = [U("mets mon CV en version Word"), A(CREUX), U("renvoie moi uen autre version de cv comme je tes demandé"), A(generique)];
  const refus = ["renvoie moi uen autre version de cv comme je tes demandé", "je veux des models de dèrnière génération bien structuré et crée en version word 100% bien rédigé", "ca ce n'est pas de vrai models de cv et je ne suis pas daccord", "ça ne me plait pas", "refais le"];
  for (const q of refus) { assert(demandeRefaire(q, fil), q); const a = await parler(q, fil, [], [cv]); assertEquals(a.envois.length, 0, q); assert(a.texte.includes("docx | MINA TOTO") && a.texte.includes("Moderne") && !a.texte.includes("désolée"), a.texte.slice(0, 300)); }
  const b = await parler(refus[1], fil, [ANONYME], []); assertEquals(b.envois.length, 1); assert(b.envois[0].includes("MODÈLE ANONYME") && b.texte.includes("```fichier"), b.texte);
  const c = await parler("ça ne me plait pas, fais mieux", [U("rédige mon CV en word, vendeuse à Bouaké"), A(PLEIN.includes("```fichier") ? PLEIN : `\`\`\`fichier\ndocx | CV\n${PLEIN}\n\`\`\``)], [PLEIN], []); assert(c.envois[0].includes("n'a pas plu"), c.texte);
  for (const q of ["merci beaucoup", "comment faire un bon CV ?", "rédige une autre lettre de motivation", "quel temps fait-il ?"]) assert(!demandeRefaire(q, fil), q);
  assert(!demandeRefaire("ça ne me plait pas", [U("bonjour"), A("Bonjour !")]));
});
Deno.test("fichier : suite de la conversation du 26/12 (promesse, langue, version ordinateur) et hiérarchie du CV", async () => {
  const cv = `# MINA TOTO\n\n## ELECTROMECHANICAL TECHNICIAN\nAbidjan | mina@example.org\n\n## PROFESSIONAL SUMMARY\n${"Technician with plant monitoring experience. ".repeat(8)}\n\n## TECHNICAL SKILLS\n- Maintenance\n\n## WORK EXPERIENCE\n\n## PLANT TECHNICIAN\n*Central plant, Abidjan | April2025 – Present*\n- Conducts rounds.\n\n## EDUCATION\n*Diploma, School | 2021–2023*`;
  const x = mettreEnForme(cv); for (const m of ["# MINA TOTO\n\n**ELECTROMECHANICAL TECHNICIAN**", "## WORK EXPERIENCE\n\n**PLANT TECHNICIAN** | April 2025 – Present\n*Central plant, Abidjan*", "**Diploma, School** | 2021–2023"]) assert(x.includes(m), x);
  const trois = `Voici trois modèles de CV.\n\n## 1. Clean\n\n| Section | Contenu |\n|---|---|\n${"| En-tête | Nom, prénom, adresse, téléphone, e-mail |\n".repeat(12)}\n## 2. Pro\n\nTexte.`;
  const fil = [U("mets mon CV en version Word"), A(CREUX), U("ca ce n'est pas de vrai models de cv"), A(trois)];
  const a = await parler("je veux des models de dèrnière génération bien structuré et crée en version word 100% bien rédigé", fil, [], [cv]); assertEquals(a.envois.length, 0); assert(a.texte.includes("docx | MINA TOTO"), a.texte.slice(0, 200));
  const b = await parler("envoie le moi", [...fil, U("tu te souviens ?"), A("Oui. Dès que vous me confirmez, je génère immédiatement le fichier Word final.")], [], [cv]); assertEquals(b.envois.length, 0); assert(b.texte.includes("docx | MINA TOTO"), b.texte.slice(0, 200));
  const remis = [...fil, U("en word"), A(a.texte), U("okay"), A("Parfait.")];
  const c = await parler("ramène moi en version ordinateur", remis, [], [cv]); assertEquals(c.envois.length, 0); assert(c.texte.includes("docx | MINA TOTO"));
  const d = await parler("en version francais", remis, [PLEIN], [cv]); assertEquals(d.envois.length, 2, "le faux CV rendu perd des faits : une seule reprise"); assert(d.envois[0].includes("PLANT TECHNICIAN") && d.texte.includes("```fichier"), d.texte.slice(0, 200));
  for (const q of ["merci", "comment dire bonjour en anglais ?"]) assertEquals(demandeFichier(q, remis), null, q);
});
Deno.test("fichier : bon sens (rien n'est redemandé, le fichier envoyé sert, les noms propres restent exacts)", async () => {
  const cv = `# MINA TOTO\nBouaké | +225 01 02 03 04 05 | mina@example.org\n\n## PROFIL\n${"Technicienne de maintenance avec une solide pratique du terrain. ".repeat(6)}\n\n## EXPÉRIENCE\n\n**TECHNICIENNE** | avril 2025 – Présent\n*TARINKOU – centrale NORDEL 5, Bouaké*\n- Conduit les rondes.\n\n## FORMATION\n**DUT, école ESCIA** | 2021–2023\n\n## COMPÉTENCES\n- Maintenance`;
  // 1. CV envoyé plus tôt dans la conversation, puis « en Word » et « envoie-le moi ».
  const envoye = { attachment_name: "cv.docx", attachment_text: cv, attachment_document: true, attachment_suite: true }, rendu = "```fichier\ndocx | CV\n" + cv.replace(/TARINKOU/g, "Tarinkov") + "\n```";
  const a = await parler("je veux un modèle de mon CV en Word", [U("voici mon CV"), A("Bien reçu.")], [rendu], [], false, envoye);
  assert(a.texte.includes("```fichier") && !a.texte.includes("trombone"), a.texte.slice(0, 300)); for (const m of ["TARINKOU", "+225 01 02 03 04 05", "mina@example.org", "Bouaké"]) assert(a.texte.includes(m), `${m} : ${a.texte.slice(0, 500)}`); assert(!a.texte.includes("Tarinkov")); assert(a.envois[0].includes("TARINKOU") && a.envois[0].includes("lettre pour lettre"));
  const b = await parler("envoie-le moi", [U("voici mon CV"), A("Bien reçu."), U("je veux mon CV en Word"), A("Dès que vous confirmez, je génère le fichier Word.")], [rendu], [], false, envoye); assert(b.texte.includes("```fichier") && b.texte.includes("TARINKOU"), b.texte.slice(0, 300));
  // 2. « Tu te souviens ? » : le document connu est sous les yeux d'Aura ; jamais si la mémoire est coupée ni pour un autre sujet.
  const fil = [U("mets mon CV en version Word"), A("Un instant.")];
  const c = await parler("tu ne te souviens plus de notre discussion ?", fil, ["Oui."], [cv]); assert(c.envois[0].includes("mina@example.org") && c.envois[0].includes("ne les redemande pas"));
  assert(!(await parler("tu ne te souviens plus de notre discussion ?", fil, ["Oui."], [cv], true)).envois[0]?.includes("mina@example.org"));
  assert(!(await parler("quelle est la capitale du Ghana ?", fil, ["Accra."], [cv])).envois[0]?.includes("mina@example.org"));
  // 3. Les titres se traduisent, les mots justes ne bougent pas.
  assertEquals(nomsExacts("## PROJETS\nTechnicien chez Tarinkou et Tarinko", "## PROJECTS\nWorks at TARINKOU, Abidjan"), "## PROJETS\nTechnicien chez Tarinkou et Tarinko"); assertEquals(nomsExacts("## PROJETS\nchez Tarinko", "## PROJECTS\nWorks at TARINKOU, Abidjan"), "## PROJETS\nchez TARINKOU"); assertEquals(nomsExacts("Bonjour", null), "Bonjour");
});
Deno.test("fichier : une réécriture ne perd ni nom, ni contact, ni année, et n'en invente pas", async () => {
  const cv = `# MINA TOTO\nBouaké | +225 01 02 03 04 05 | mina@example.org\n\n## PROFIL\n${"Technicienne de maintenance avec une solide pratique du terrain. ".repeat(6)}\n\n## EXPÉRIENCE\n**Technicienne** | avril 2025 – Présent\n*TARINKOU, centrale NORDEL 5, Bouaké*\n- Conduit les rondes.\n\n## FORMATION\n**DUT, école ESCIA** | 2021–2023\n\n## COMPÉTENCES\n- Maintenance`;
  assertEquals(faitsPerdus(cv, cv), []); assertEquals(faitsPerdus(cv.replace(" NORDEL 5", ""), cv, "raccourcis mon CV"), []);
  const v = faitsPerdus(cv.replace(", centrale NORDEL 5", "").replace("2021–2023", "2019–2023"), cv, "en français").join(" ; "); assert(v.includes("NORDEL 5") && v.includes("2021") && /enlever : 2019/.test(v), v);
  const f = (x: string) => "```fichier\ndocx | CV\n" + x + "\n```", envoye = { attachment_name: "cv.docx", attachment_text: cv, attachment_document: true, attachment_suite: true };
  const a = await parler("je veux un modèle de mon CV en Word", [U("voici mon CV"), A("Bien reçu.")], [f(cv.replace(", centrale NORDEL 5", "")), f(cv)], [], false, envoye); assertEquals(a.envois.length, 2); assert(a.envois[1].includes("NORDEL 5") && a.texte.includes("NORDEL 5"));
  assertEquals((await parler("je veux un modèle de mon CV en Word", [U("voici mon CV"), A("Bien reçu.")], [f(cv)], [], false, envoye)).envois.length, 1);
});
Deno.test("fichier envoyé : gardé pour la personne, réutilisé dans une autre conversation, jamais si la mémoire est coupée", async () => {
  const cv = `# MINA TOTO\nBouaké | mina@example.org\n\n## PROFIL\n${"Technicienne de maintenance avec une solide pratique du terrain. ".repeat(6)}\n\n## EXPÉRIENCE\n**Technicienne** | avril 2025 – Présent\n\n## FORMATION\n**DUT** | 2021–2023\n\n## COMPÉTENCES\n- Maintenance`;
  const gardes: string[] = [], store = { garderPiece: async (_u: string, _c: string, nom: string, texte: string) => { gardes.push(`${nom}:${texte.length}`); }, piecesEnvoyees: async () => ["une facture sans rapport ".repeat(20), cv] }, envoi = { attachment_name: "cv.docx", attachment_text: cv, attachment_document: true };
  await parler("lis mon document", [], ["Lu."], [], false, envoi, store); assertEquals(gardes, [`cv.docx:${cv.trim().length}`]);
  await parler("lis mon document", [], ["Lu."], [], false, { ...envoi, attachment_garde: "x".repeat(20000) }, store); assertEquals(gardes[1], "cv.docx:20000");
  await parler("lis mon document", [], ["Lu."], [], true, envoi, store); await parler("et la suite ?", [], ["Oui."], [], false, { ...envoi, attachment_suite: true }, store); assertEquals(gardes.length, 2);
  const r = await parler("mets mon CV en Word", [], ["```fichier\ndocx | CV\n" + cv + "\n```"], [], false, {}, store); assert(r.envois[0].includes("mina@example.org") && r.texte.includes("```fichier"), r.texte.slice(0, 300));
  const n = await parler("mets mon CV en Word", [], [], [], true, {}, store); assertEquals(n.envois.length, 0); assert(n.texte.includes("trombone"));
  // Une panne de la base n'empêche pas la réponse.
  assertEquals((await parler("lis mon document", [], ["Lu."], [], false, envoi, { garderPiece: async () => { throw new Error("panne"); } })).texte, "Lu.");
});

Deno.test("fichier : « envoie-le-moi » juste après un CV écrit en texte donne le fichier (cas du 26/12, 03 h 58)", () => {
  const cv = `Voici une version plus structurée et professionnelle de votre CV :\n\n# Mina Toto\n**Électromécanicien**\nBouaké | 01 02 03 04 05 | mina@example.org\n\n## Profil\n${"Technicien de maintenance expérimenté sur presses industrielles. ".repeat(4)}\n\n## Expérience professionnelle\n**Technicien de maintenance** | 2017 – 2025\n*TARINKOU – Usine de Bouaké*\n- Maintenance préventive de 12 presses.\n\n## Formation\n**DUT** | 2016\n\nAvez-vous d'autres réalisations à intégrer ?`;
  const fil = [U("tu peux rendre mon CV plus professionnel ?"), A(cv)];
  for (const q of ["envoie le moi", "envoie-le-moi", "ok envoie", "donne le moi en pdf", "vas-y", "je le veux"]) {
    const d = demandeFichier(q, fil); assert(d && d.convertir && d.source?.includes("TARINKOU"), q);
  }
  assertEquals(demandeFichier("donne le moi en pdf", fil)?.format, "pdf");
  const lettre = [fil[0], A(cv.replace("Avez-vous d'autres réalisations à intégrer ?", "Voulez-vous aussi une lettre de motivation ?"))]; assertEquals(demandeFichier("oui", lettre), null); assert(demandeFichier("envoie-le moi", lettre)?.convertir);
  for (const q of ["envoie-moi une photo de chat", "merci", "comment envoyer un colis ?"]) assertEquals(demandeFichier(q, fil), null, q);
  assertEquals(demandeFichier("envoie le moi", [U("bonjour"), A("Bonjour ! Que puis-je faire pour vous ?")]), null);
});

// La lettre reçue en vrai le 26/12/2026 : des étiquettes « Motif », « Demande »… au milieu d'une lettre.
Deno.test("Word : une lettre n'a pas de rubriques ; un rapport garde les siennes", () => {
  const l = "# Demande de congé\n\n## Expéditeur\n[Votre nom]\n[Votre adresse]\n\n## Destinataire\nMonsieur le Directeur\n\n## Lieu et date\n[Ville], le [date]\n\n## Objet\nDemande de congé du 11 au 15 janvier 2027\n\n## Formule d’appel\nMadame, Monsieur,\n\n## Motif du congé\nJe sollicite cinq jours.\n\n## Formule de politesse\nJe vous prie d’agréer mes salutations distinguées.\n\n## Signature\n[Votre nom]";
  const v = enLettre(l); assert(!/^#/m.test(v) && v.includes("**Objet :** Demande de congé du 11") && v.includes("Je sollicite cinq jours.") && v.startsWith("[Votre nom]") && !/Motif|Expéditeur/.test(v), v); assertEquals(enLettre(v), v);
  assert(!/^#/m.test(rangerFichier(`Voici.\n\n\`\`\`fichier\ndocx | Congé\n${l}\n\`\`\``, { format: "docx" } as Parameters<typeof rangerFichier>[1])));
  const r = "# Rapport\n\n## Contexte\nObjet : suivi. Monsieur Koné.\n\n## Résultats\nBons.\n\n## Analyse\nSalutations reçues.\n\n## Recommandations\nContinuer."; assertEquals(enLettre(r), r);
});
Deno.test("Word : la méthode envoyée dépend du travail demandé", () => {
  const e = methodeWord("ecrire"), m = methodeWord("modifier"), l = methodeWord("ecrire", true);
  assert(!e.includes("LETTRE") && l.includes("LETTRE") && m.includes("mot pour mot") && !e.includes("mot pour mot")); for (const x of [e, m, l, METHODE_CORRIGER]) assert(x.length < 2200, String(x.length));
});
