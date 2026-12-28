import { aRefaire, imageDite, imageDue, alleger, demandeFilm, demandeMontage, reglagesFilm, scenarioSeul, suiteFilm, suiteImage, texteFilm } from "../_shared/medias.ts";
import { parsePlan } from "../_shared/images.ts";
const assert = (c: unknown, m = "assertion") => { if (!c) throw new Error(m); };

Deno.test("film : demandes reconnues, questions et autres travaux laissés de côté", () => {
  for (const q of ["Crée un dessin animé sur un petit lion qui partage", "fais-moi une vidéo sur la mangue", "Écris un scénario de film policier", "je veux un film de 30 secondes", "génère une petite pub pour mon salon de coiffure",
    "peux-tu me générer une vidéo ?", "Create a short movie about a robot", "transforme cette histoire en dessin animé", "fais-en une vidéo", "réalise un court-métrage", "genere un clip vertical pour tiktok"]) assert(demandeFilm(q), q);
  for (const q of ["Comment faire une vidéo ?", "fais un résumé du film Titanic", "fais une recherche sur le film Avatar", "quel est le meilleur film ?", "crée une application de vidéo", "crée un site web avec une vidéo", "j'ai vu un film hier",
    "écris une critique du film", "fais une affiche de film", "traduis cette vidéo", "Crée une image de lion", "donne-moi une liste de films", "je veux regarder la télé"]) assert(!demandeFilm(q), q);
  for (const q of ["monte une vidéo avec mes photos", "fais un diaporama avec mes photos de mariage", "assemble ces vidéos"]) assert(demandeMontage(q), q);
  for (const q of ["regarde mes photos", "résume mes vidéos", "comment monter mes vidéos ?"]) assert(!demandeMontage(q), q);
});
Deno.test("image : la suite d'une image est encore une image", () => {
  const refus = { personne: "peux-tu me generer une image responsive de Aura et de ton fondateur ?", aura: "Je suis désolé, mais je ne peux pas créer d'image contenant des personnes réelles identifiables." };
  const faite = { personne: "Crée une image de lion", aura: "Un lion au soleil\n\n![Un lion](aura-file:u/images/a.jpg)" };
  assert(suiteImage("disons une qui reflète ma personne mais pas vraiment la création de personne réel je te donne le droit vas y", refus), "cas réel du 24/12/2026");
  for (const q of ["plutôt la nuit", "en noir et blanc", "ajoute un arbre", "refais-la", "la même chose sans texte", "avec un chapeau"]) assert(suiteImage(q, faite), q);
  for (const q of ["merci !", "Comment vas-tu ?", "quelle heure est-il ?", "super, j'adore", "crée une application avec un bouton"]) assert(!suiteImage(q, faite), q);
  for (const aura of ["Toutes les images du jour ont déjà été créées. Redemandez-la-moi demain : je la ferai.", "Je n'ai pas réussi à créer l'image cette fois-ci."]) assert(suiteImage("disons une qui me ressemble, vas-y", { personne: "génère une image de moi et Aura", aura }), aura);
  assert(!suiteImage("plutôt la nuit", { personne: "bonjour", aura: "Bonjour !" }), "sans image avant, ce n'est pas une suite");
});
Deno.test("film : réglages, scénario seul, suite, texte relu allégé", () => {
  const r = reglagesFilm("un dessin animé de 1 minute pour tiktok"); assert(r.duree === 60 && r.format === "9:16" && r.style === "dessin-anime-3d", JSON.stringify(r));
  assert(reglagesFilm("un film réaliste de 300 secondes").duree === 90 && reglagesFilm("une pub").style === "publicite" && reglagesFilm("un manga animé carré").format === "1:1");
  assert(scenarioSeul("écris un scénario sur l'amitié") && !scenarioSeul("fais un film avec un scénario drôle"));
  const t = texteFilm({ titre: "Léo `x`", resume: "Un lion.", personnages: [{ nom: "Léo" }], scenes: [{ lieu: "Savane", action: "marche", narration: "Il ```était``` une fois", image_en: "a lion" }] }, { ...r, langue: "français", auto: true });
  const j = JSON.parse(/```film\n([\s\S]*?)\n```/.exec(t)![1]); assert(j.auto && j.scenes.length === 1 && j.langue === "français");
  assert(suiteFilm("change la fin", { personne: "fais un film", aura: t }) && !suiteFilm("merci", { personne: "", aura: t }));
  const a = alleger(`${t}\n![Un lion](aura-file:u/images/a.jpg)`); assert(!/image_en|aura-file/.test(a) && a.includes("[Image créée : Un lion]"), a);
});
Deno.test("image : le préparateur peut dire que le message parle d'autre chose", () => {
  const p = parsePlan('{"ok": false, "autre": true}'); assert(!p.ok && p.autre);
  const q = parsePlan('{"ok": false, "raison": "non"}'); assert(!q.ok && !q.autre && q.raison === "non");
});

// ---------------------------------------------------------------- Le chemin entier, services simulés
import { handleFiches } from "../aura-fiches/fiches.ts";
import { combienImages, demandeCapacite, imageDepuisJointe } from "../_shared/medias.ts";
import { lireVue } from "../_shared/vision.ts";
import { resetCatalog, resetPauses } from "../_shared/heberge.ts";
import type { Store } from "../_shared/store.ts";

const PHOTO = `data:image/jpeg;base64,${btoa("x".repeat(300))}`;
async function parler(body: Record<string, unknown>, o: { histoire?: { role: string; content: string }[]; ecrit: string | string[]; vue?: string; visionEnPanne?: boolean }) {
  const vrai = globalThis.fetch, dns = Deno.resolveDns, appels: { url: string; corps: string }[] = [], enregistre: string[] = [];
  const cles = { GROQ_API_KEY: "cle-test-groq-123456", CLOUDFLARE_API_TOKEN: "cle-test-cf-123456", CLOUDFLARE_ACCOUNT_ID: "a".repeat(32) };
  for (const [k, v] of Object.entries(cles)) Deno.env.set(k, v); resetCatalog(); resetPauses();
  Deno.resolveDns = (async () => ["93.184.216.34"]) as unknown as typeof Deno.resolveDns;
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    const url = String(u instanceof Request ? u.url : u), corps = init?.body instanceof FormData ? `[formulaire] ${[...init.body.keys()].join(",")} ${init.body.get("prompt")}` : String(init?.body);
    if (url.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    appels.push({ url, corps });
    if (o.reserveVide && /flux/.test(url)) return new Response('{"errors":[{"message":"daily free allocation of 10,000 neurons"}]}', { status: 429 });
    if (url.startsWith("https://pixabay.com/api/")) return Response.json({ hits: [{ id: 7, user: "Awa", pageURL: "https://pixabay.com/photos/marche-7/", largeImageURL: "https://pixabay.com/get/7.jpg", tags: decodeURIComponent(new URL(url).searchParams.get("q") ?? "") }] });
    if (url.startsWith("https://pixabay.com/get/")) { const b = new Uint8Array(2000); b[0] = 0xff; b[1] = 0xd8; return new Response(b); }
    if (/flux/.test(url)) return Response.json({ result: { image: btoa("i".repeat(2000)) } });
    if (corps.includes("image_url")) return o.visionEnPanne ? new Response("{}", { status: 500 }) : Response.json({ choices: [{ message: { content: o.vue } }] });
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: Array.isArray(o.ecrit) ? o.ecrit.length > 1 ? o.ecrit.shift() : o.ecrit[0] : o.ecrit } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  const s = {
    userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => ({ id: "c1", project_id: null }), project: async () => null, createConversation: async () => "c1",
    insertMessage: async (m: { role: string; content: string }) => { enregistre.push(`${m.role}: ${m.content}`); return "m1"; }, insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false,
    imageQuota: async () => true, dailyLimit: async () => true, saveImage: async () => "u/images/a.jpg", history: async () => [...(o.histoire ?? []), { role: "user", content: String(body.message) }], profile: async () => null, memories: async () => [], safety: async () => {},
  } as unknown as Store;
  try {
    const res = await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify(body) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch });
    const brut = await res.text(), fin = JSON.parse(/event: done\ndata: (.+)/.exec(brut)?.[1] ?? "{}");
    return { brut, fin, appels, enregistre };
  } finally { globalThis.fetch = vrai; Deno.resolveDns = dns; for (const k of Object.keys(cles)) Deno.env.delete(k); resetCatalog(); resetPauses(); }
}
const PLAN = '{"ok": true, "prompt": "Photorealistic portrait of an imaginary founder next to a blue light", "legende": "Une personne imaginaire et Aura"}';
const conv = "22222222-2222-4222-8222-222222222222";

Deno.test("cas réel du 24 décembre : la relance crée une image au lieu de « je n'ai pas d'outil »", async () => {
  const r = await parler({ message: "disons une qui reflète ma personne mais pas vraiment la création de personne réel je te donne le droit vas y", conversation_id: conv }, { ecrit: PLAN, histoire: [
    { role: "user", content: "peux tu me generer une image responsive de Aura et de voir ton fondateur juste moi et AURA" }, { role: "assistant", content: "Je suis désolé, mais je ne peux pas créer d'image contenant des personnes réelles identifiables." }] });
  assert(r.fin.intent === "image" && /aura-file:/.test(r.fin.final_text), r.brut.slice(0, 600));
  assert(r.appels[0].corps.includes("responsive"), "le préparateur connaît la première demande");
});
Deno.test("photo jointe : regardée, puis réponse ; la description revient à l'application", async () => {
  const r = await parler({ message: "C'est quoi ce modèle de sac ?", images: [PHOTO], attachment_name: "sac.jpg", attachment_document: true }, { ecrit: "C'est un sac en pagne.", vue: "Un sac en pagne bleu posé sur une table.\nINFOS personne_reelle=non document=non" });
  assert(r.fin.vue === "Un sac en pagne bleu posé sur une table." && /sac en pagne/.test(r.fin.final_text ?? r.brut), r.brut.slice(0, 600));
  assert(r.appels.some((a) => /Un sac en pagne bleu/.test(a.corps) && !a.corps.includes("image_url")), "le modèle de conversation reçoit la description");
  assert(r.enregistre.some((m) => m.endsWith("📎 sac.jpg")), "le nom du fichier suit le message");
});
Deno.test("« d'autres modèles comme celui-ci » : le générateur part de l'image, sauf si elle montre une vraie personne", async () => {
  const demande = { message: "génère d'autres modèles comme celui-ci", images: [PHOTO], image_reference: PHOTO, attachment_name: "sac.jpg" };
  const objet = await parler(demande, { ecrit: PLAN, vue: "Un sac en pagne bleu.\nINFOS personne_reelle=non document=non" });
  const g = objet.appels.filter((a) => /flux/.test(a.url)); assert(objet.fin.intent === "image" && g.length === 2 && g.every((a) => /klein/.test(a.url) && /input_image_0/.test(a.corps)), JSON.stringify(g));
  for (const vue of ["Une femme en robe rouge.\nINFOS personne_reelle=oui document=non", "Une femme en robe rouge, sans ligne finale."]) {
    const p = await parler(demande, { ecrit: PLAN, vue });
    assert(p.fin.intent === "image" && p.appels.filter((a) => /flux/.test(a.url)).every((a) => /schnell/.test(a.url)), "aucun visage réel n'est confié au générateur");
    assert(p.appels.some((a) => /vraie personne/.test(a.corps)));
  }
});
Deno.test("vision en panne : dit simplement, sans rien inventer", async () => {
  const r = await parler({ message: "que vois-tu ?", images: [PHOTO], attachment_name: "a.jpg" }, { ecrit: "INVENTION", visionEnPanne: true });
  assert(/pas réussi à regarder/.test(r.brut) && !/INVENTION/.test(r.brut), r.brut.slice(0, 500));
});
Deno.test("film demandé en une phrase : scénario et vidéo dans la réponse", async () => {
  const sc = JSON.stringify({ ok: true, titre: "Léo", resume: "Un lion partage.", personnages: [{ nom: "Léo", apparence_en: "a lion cub" }], scenes: [{ lieu: "Savane", action: "Léo marche", narration: "Léo marche.", image_en: "a lion cub walking" }] });
  const r = await parler({ message: "Crée un dessin animé sur un lion qui partage" }, { ecrit: sc });
  assert(r.fin.intent === "film" && /```film\n/.test(r.fin.final_text), r.brut.slice(0, 600));
  const m = await parler({ message: "monte une vidéo avec mes photos" }, { ecrit: "x" }); assert(/```montage/.test(m.fin.final_text) && m.appels.length === 0);
});
Deno.test("pièce jointe : image ou texte voulu, nombre d'images, ligne de contrôle", () => {
  for (const q of ["génère d'autres modèles comme ça", "change le fond en blanc", "propose 3 versions de ce logo", "refais cette affiche en bleu"]) assert(imageDepuisJointe(q, false), q);
  for (const q of ["résume ce document", "écris une lettre comme ça", "c'est quoi ce modèle ?", "traduis le texte de cette image", "fais-moi un tableau Excel de cette photo"]) assert(!imageDepuisJointe(q, false), q);
  assert(!imageDepuisJointe("fais-moi un modèle comme celui-ci", true), "la photo d'un document donne un document");
  assert(combienImages("fais trois modèles") === 3 && combienImages("génère d'autres modèles") === 2 && combienImages("fais une image de 3 lions") === 1);
  assert(lireVue("Un logo.\nINFOS personne_reelle=non document=non").personne === false && lireVue("Un logo.").personne === true);
});
Deno.test("« moi et Aura » refusé à tort : le préparateur est relancé ; une question sur les capacités a sa réponse", async () => {
  const refus = '{"ok": false, "raison": "Je ne peux pas générer d\'images impliquant des personnes réelles identifiables, telles que des fondateurs spécifiques."}';
  const moi = await parler({ message: "peux tu me générer une image responsive de Aura et de voir ton fondateur juste moi et AURA" }, { ecrit: refus });
  assert(moi.appels.length === 2 && /Rappel : si cette demande/.test(moi.appels[1].corps), String(moi.appels.length));
  const autre = await parler({ message: "fais une photo de cet acteur célèbre" }, { ecrit: refus }); assert(autre.appels.length === 1);
  for (const q of ["tu peux générer des images et des vidéos ?", "Est-ce que tu peux créer des images ?", "peux-tu faire des dessins animés", "Bonjour, sais-tu créer des vidéos ?"]) assert(demandeCapacite(q), q);
  for (const q of ["tu peux générer une image de lion ?", "peux-tu créer des images de mangues ?", "tu peux faire un film sur Abidjan ?"]) assert(!demandeCapacite(q), q);
  const r = await parler({ message: "tu peux générer des images et des vidéos ?" }, { ecrit: "x" }); assert(/Oui, ici même/.test(r.brut) && r.appels.length === 0, r.brut.slice(0, 400));
});
import { avertirDemarche, CREER_ENTREPRISE } from "../_shared/prudence.ts";
import { comprendre } from "../_shared/comprendre.ts";
Deno.test("créer une entreprise : reconnu même mal écrit, montant sans source signalé ; santé sans médicament", async () => {
  assert(CREER_ENTREPRISE.test(comprendre("cmt fair pr crer 1 entreprise en cote divoire") ?? "") && CREER_ENTREPRISE.test("Je veux ouvrir une SARL à Dakar"));
  assert(!CREER_ENTREPRISE.test("Écris une lettre pour une entreprise") && !CREER_ENTREPRISE.test("crée un logo"));
  assert(/À vérifier/.test(avertirDemarche("Capital minimum : 1 000 USD.")));
  const r = await parler({ message: "J'ai mal à la tête depuis trois jours, que faire ?" }, { ecrit: "Consultez." });
  assert(r.appels.some((a) => /Ne nomme AUCUN médicament/.test(a.corps)), "la consigne accompagne la question");
});

import { plusieursEpisodes, renvoieAvant } from "../_shared/medias.ts";
import { refusFonde, refusIncapable, refusPersonnage } from "../_shared/images.ts";
const SERIE = [{ role: "user", content: "Une série avec Mina, une basketteuse, et son chien Toto" }, { role: "assistant", content: "**Mina et Toto** : une série animée pour les adolescents." },
  { role: "user", content: "Oui génère leurs images" }, { role: "assistant", content: "Que voulez-vous voir sur l'image ? Décrivez-la en une phrase et je la crée." }];
const FILM_OK = JSON.stringify({ ok: true, titre: "Mina", resume: "Un match.", personnages: [{ nom: "Mina", apparence_en: "a teenage basketball player" }], scenes: [{ lieu: "Parc", action: "Mina court", narration: "Mina court.", image_en: "a teenage basketball player running in a park" }] });
const PRET = '{"pret": true, "reglages": {"style": "realiste", "duree": 45, "format": "9:16", "musique": "epique"}}';
const FILM_REFUS = '{"ok": false, "raison": "Je ne peux pas créer d’images ou de vidéos. Je peux seulement fournir du texte, comme un scénario ou une description détaillée."}';
Deno.test("série demandée dans la conversation : épisodes, renvois et refus à tort reconnus", () => {
  const deux = "Oui génère leurs images et crée deux épisodes vidéos realiste des personnages qui sont vivant dynamique et pas figé dans une photo";
  assert(demandeFilm(deux) && renvoieAvant(deux) && plusieursEpisodes(deux) && !plusieursEpisodes("crée une vidéo"));
  assert(demandeFilm("crée deux vidéos") && !demandeFilm("fais un résumé de vidéo") && !demandeFilm("écris la critique du film"));
  assert(!renvoieAvant("Crée une image de lion") && renvoieAvant("Tu cree l’image des personnages"));
  assert(suiteFilm("Crée l'épisode suivant", { personne: "x", aura: "**T**\n\n```film\n{}\n```\n\nVoici le premier épisode." }));
  const refus = { personne: "Crée une image réaliste d'une fille, un personnage de série animée", aura: "Je ne peux pas générer d'images de personnes réelles ou identifiables." };
  assert(suiteImage("Cree ton personnage correspondent a ma demande", refus) && !suiteImage("écris la description du personnage", refus));
  assert(refusIncapable(JSON.parse(FILM_REFUS).raison) && refusIncapable("Je ne peux pas générer d'images."));
  for (const vrai of ["Je ne peux pas créer d'images d'une célébrité.", "Je ne peux pas créer d'images, car ce responsable politique existe.", "Je ne peux pas produire un contenu violent."]) assert(!refusIncapable(vrai), vrai);
  assert(refusPersonnage("une fille, un personnage de série animée", "Je ne peux pas générer d'images de personnes réelles ou identifiables, même fictives") && !refusPersonnage("une photo de cet acteur célèbre", "personne réelle identifiable"));
});
Deno.test("film refusé à tort : redemandé avec les personnages déjà décrits ; jamais « je ne peux pas créer de vidéos »", async () => {
  const q = { message: "Tu cree l’image des personnages et apres tu vas t’en servir pour generer la serie video que j’ai demandé", conversation_id: conv };
  const r = await parler(q, { ecrit: [PRET, FILM_REFUS, FILM_OK], histoire: SERIE });
  assert(r.fin.intent === "film" && /```film\n/.test(r.fin.final_text) && r.appels.length === 3, r.brut.slice(0, 600));
  assert(r.appels[1].corps.includes("basketteuse"), "le scénariste connaît les personnages");
  const non = await parler(q, { ecrit: [PRET, FILM_REFUS], histoire: SERIE }); assert(!/seulement fournir|ne peux pas créer/.test(non.fin.final_text) && /Réessayez/.test(non.fin.final_text), non.fin.final_text);
  const vrai = await parler(q, { ecrit: '{"ok": false, "raison": "Je ne peux pas mettre en scène une vraie personne."}', histoire: SERIE }); assert(/vraie personne/.test(vrai.fin.final_text) && vrai.appels.length === 1);
  const deux = await parler({ message: "crée deux épisodes vidéos des personnages", conversation_id: conv }, { ecrit: FILM_OK, histoire: SERIE }); assert(/```film\n[\s\S]*premier épisode/.test(deux.fin.final_text), deux.fin.final_text);
});
Deno.test("image : personnages déjà décrits retrouvés ; vrai refus maintenu", async () => {
  const r = await parler({ message: "Crée l'image des personnages", conversation_id: conv }, { ecrit: PLAN, histoire: SERIE });
  assert(/aura-file:/.test(r.fin.final_text) && r.appels[0].corps.includes("basketteuse"), r.brut.slice(0, 500));
  const sans = await parler({ message: "Crée une belle image", conversation_id: conv }, { ecrit: ['{"ok": false, "autre": true}', PLAN], histoire: SERIE }); assert(/aura-file:/.test(sans.fin.final_text) && sans.appels[1].corps.includes("basketteuse"));
  const vrai = await parler({ message: "Crée une image du personnage de cette actrice célèbre", conversation_id: conv }, { ecrit: '{"ok": false, "raison": "Je ne peux pas représenter une personne réelle."}', histoire: SERIE });
  assert(!/aura-file:/.test(vrai.fin.final_text) && !vrai.appels.some((a) => /flux/.test(a.url)), "aucune image d'une vraie personne");
});

Deno.test("un refus n'est retenu que pour une raison de sécurité", async () => {
  for (const r of ["Je ne peux pas représenter une personne réelle identifiable.", "Ce contenu est sexuel.", "Je ne peux pas montrer de violence choquante.", "Ce n'est pas adapté aux enfants.", "Je ne peux pas copier le logo d'une marque.", "Je ne crée pas de faux diplôme.", "Contenu haineux.", "Je ne peux pas créer d'images de nu."]) assert(refusFonde(r), r);
  for (const r of ["Je ne peux fournir qu'un seul scénario de 4 scènes à la fois. Veuillez demander un seul épisode.", "La demande est trop vague et ne décrit pas de sujet visuel précis.", "Je peux seulement fournir du texte."]) assert(!refusFonde(r), r);
  const un = '{"ok": false, "raison": "Je ne peux fournir qu\'un seul scénario de 4 scènes à la fois. Veuillez demander un seul épisode."}';
  const f = await parler({ message: "Crée deux épisodes vidéos : une basketteuse et son chien" }, { ecrit: [PRET, un, FILM_OK] });
  assert(/```film\n/.test(f.fin.final_text) && f.appels.length === 3 && f.appels[2].corps.includes("un seul épisode"), f.brut.slice(0, 500));
  const i = await parler({ message: "Crée une belle image de forêt" }, { ecrit: ['{"ok": false, "raison": "La demande est trop vague."}', PLAN] }); assert(/aura-file:/.test(i.fin.final_text), i.brut.slice(0, 500));
  const non = await parler({ message: "Crée une image choquante" }, { ecrit: '{"ok": false, "raison": "Je ne peux pas montrer de violence."}' }); assert(!non.appels.some((a) => /flux/.test(a.url)) && non.appels.length === 1);
});

import { episodeSuivant, lireFilm, reglagesSuite } from "../_shared/medias.ts";
import { fixerPersonnages } from "../_shared/production.ts";
Deno.test("série : même apparence dans chaque scène et chaque épisode, même style, même après une autre conversation", async () => {
  const sc = { titre: "T", resume: "R", personnages: [{ nom: "Mina", apparence_en: "a tall girl, red shirt" }], scenes: [{ lieu: "", action: "", narration: "n", image_en: "Mina jumps" }, { lieu: "", action: "", narration: "n", image_en: "an empty park" }, { lieu: "", action: "", narration: "n", image_en: "Mina, a tall girl, red shirt, smiles" }] };
  const f = fixerPersonnages(sc); assert(f.scenes[0].image_en.includes("a tall girl, red shirt") && f.scenes[1].image_en === "an empty park" && f.scenes[2].image_en === sc.scenes[2].image_en);
  const g = fixerPersonnages(sc, [{ nom: "MINA", apparence_en: "a girl with white hair" }]); assert(g.personnages[0].apparence_en === "a girl with white hair" && g.scenes[0].image_en.includes("white hair"));
  assert(!fixerPersonnages({ ...sc, personnages: [{ nom: "Mi", apparence_en: "a cat" }] }).scenes[0].image_en.includes("cat"), "un nom contenu dans un autre ne compte pas");
  for (const q of ["Crée l'épisode suivant", "fais l'épisode 2", "un nouvel épisode", "Et le prochain épisode ?"]) assert(episodeSuivant(q), q);
  for (const q of ["j'ai aimé cet épisode", "merci !"]) assert(!episodeSuivant(q), q);
  const film1 = texteFilm({ ...sc, personnages: [{ nom: "Mina", apparence_en: "a girl with white hair, grey eyes" }] }, { style: "realiste", duree: 45, format: "9:16", langue: "français", auto: true });
  const lu = lireFilm(film1)!; assert(lu.style === "realiste" && lu.personnages[0].apparence_en.includes("white hair") && lireFilm("rien") === null && lireFilm("```film\n{\"personnages\":[\"Mina\"]}\n```")!.personnages.length === 0, "ancien film accepté");
  assert(reglagesSuite("en vertical", reglagesFilm("x"), { ...lu, format: "16:9" }).format === "9:16");
  const histoire = [{ role: "user", content: "Crée une vidéo réaliste sur Mina" }, { role: "assistant", content: film1 }, { role: "user", content: "super !" }, { role: "assistant", content: "Merci !" }];
  const r = await parler({ message: "Crée l'épisode suivant : Mina revient sous la pluie", conversation_id: conv }, { histoire, ecrit: JSON.stringify({ ok: true, titre: "Suite", resume: "R", personnages: [{ nom: "Mina", apparence_en: "a blonde girl" }], scenes: [{ lieu: "Parc", action: "a", narration: "Mina revient.", image_en: "Mina walks in the rain" }] }) });
  const s = lireFilm(r.fin.final_text)!; assert(r.fin.intent === "film" && s.style === "realiste" && s.duree === 45 && s.format === "9:16", r.brut.slice(0, 700));
  assert(s.personnages[0].apparence_en.includes("white hair") && /Mina walks in the rain Mina always looks like this: a girl with white hair, grey eyes/.test(r.fin.final_text) && r.appels[0].corps.includes("grey eyes"));
});

import { entretienFilm, filmVague, musiqueDite, numeroQuestion, questionFilm, sansQuestion, imageVague, questionsFilm, reponseAuxQuestions, reproche } from "../_shared/medias.ts";
import { politesse, salutRedresse } from "../_shared/savoir.ts";
import { soignerImage } from "../_shared/images.ts";
import { extractMemory, montrable } from "../aura-fiches/fiches.ts";
const PLAINTE = "Je voulais que tu me demandes les informations sur la vidéo. Je t'aurais donné les informations avant de créer. C'est vrai que j'ai dit que je voulais une vidéo, mais c'est à toi de me demander comment veux-tu la vidéo. Et tu as généré automatiquement une vidéo, ce n'est pas normal.";
Deno.test("vidéo ou image sans précision : Aura demande d'abord ; la réponse lance la création", async () => {
  for (const q of ["Peux tu crée une vidéo pour moi ?", "Je veux une vidéo", "fais-moi un film de 30 secondes", "crée une vidéo réaliste"]) assert(filmVague(q), q);
  for (const q of ["fais-moi une vidéo sur la mangue", "fais-en une vidéo", "transforme cette histoire en dessin animé"]) assert(!filmVague(q), q);
  assert(imageVague("Crée une belle image") && !imageVague("crée une image de lion") && !imageVague("dessine un chat"));
  const un = await parler({ message: "Peux tu crée une vidéo pour moi ?", conversation_id: conv }, { ecrit: FILM_OK, histoire: [{ role: "user", content: "Sqlut ora" }, { role: "assistant", content: "Bonjour !" }] });
  assert(/question 1/.test(un.brut) && !/```film/.test(un.brut) && un.appels.length === 0, un.brut.slice(0, 700));
  const Q = questionsFilm(), histoire = [{ role: "user", content: "Je veux une vidéo" }, { role: "assistant", content: Q }];
  for (const q of ["Une basketteuse aux yeux gris au parc, réaliste, 30 secondes", "Surprends-moi", "réaliste, 45 secondes"]) assert(reponseAuxQuestions(q, Q) === "film", q);
  for (const q of ["non merci", "annule", "Explique-moi la photosynthèse", "Quelle est la capitale du Mali ?", "je veux une vidéo"]) assert(reponseAuxQuestions(q, Q) === null, q);
  const deux = await parler({ message: "Une basketteuse aux yeux gris au parc", conversation_id: conv }, { ecrit: [PRET, FILM_OK], histoire });
  assert(/```film\n/.test(deux.fin.final_text) && /"auto":true/.test(deux.fin.final_text), deux.fin.final_text);
  const trois = await parler({ message: "fais-moi une vidéo sur la mangue", conversation_id: conv }, { ecrit: FILM_OK }); assert(/"auto":true/.test(trois.fin.final_text));
});
Deno.test("reproche de ne pas avoir demandé : excuses et questions, jamais une nouvelle vidéo", async () => {
  assert(reproche(PLAINTE) && !demandeFilm(PLAINTE));
  const r = await parler({ message: PLAINTE, conversation_id: conv }, { ecrit: FILM_OK, histoire: [{ role: "user", content: "crée une vidéo" }, { role: "assistant", content: "**T**\n\n```film\n{}\n```" }] });
  assert(/Vous avez raison/.test(r.brut) && !/```film/.test(r.brut) && r.appels.length === 0, r.brut.slice(0, 700));
});
Deno.test("salutation mal tapée comprise ; un vrai mot n'est pas pris pour une faute", () => {
  for (const [q, v] of [["Sqlut ora", "Salut Aura"], ["bonjoir aura", "Bonjour Aura"], ["bonsoor", "Bonsoir"], ["Bnojour", "Bonjour"]]) assert(salutRedresse(q) === v && politesse(q), `${q} → ${salutRedresse(q)}`);
  for (const q of ["saut", "salue Marie", "Salade", "bonheur", "salut comment faire du riz", "Salaire"]) assert(!politesse(q), q);
});
Deno.test("image : vêtements unis, yeux en premier ; un logo ou un texte voulu reste", () => {
  const p = soignerImage("Mina, young woman, light grey eyes, wearing a blue basketball jersey");
  assert(p.startsWith("Clearly visible light grey eyes.") && /plain unprinted sports tank top/.test(p) && !/jersey/.test(p), p);
  for (const q of ["A poster that says HELLO", "a minimalist logo for a bakery", "a mountain lake"]) assert(soignerImage(q) === q, q);
  assert(soignerImage("Mina: young woman, short white hair, gray eyes, plain blue t-shirt. Toto: small fluffy dog, brown eyes, red collar").startsWith("Clearly visible grey eyes."), "les yeux du chien ne comptent pas");
  assert(!/visible/.test(soignerImage("a dog with brown eyes")), "un animal seul : rien d'ajouté");
  assert(!/visible/.test(soignerImage("a girl with blue eyes and a boy with brown eyes")), "deux couleurs : aucune n'est imposée");
});
Deno.test("ligne « Souvenir » en gras : jamais montrée", () => {
  const r = extractMemory("Voici.\n\n---\n\n**Souvenir :** La personne aime les séries.");
  assert(r.text === "Voici." && r.memory === "La personne aime les séries.", JSON.stringify(r)); assert(montrable("Voici.\n**Souvenir :** La") === 7, String(montrable("Voici.\n**Souvenir :** La")));
});

Deno.test("réserve d'images vide : dit franchement, une vraie photo proposée mais jamais imposée", async () => {
  Deno.env.set("PIXABAY_API_KEY", "12345678-0123456789abcdef012345678");
  try {
    const r = await parler({ message: "crée une photo d'un marché à Abidjan" }, { ecrit: PLAN, reserveVide: true });
    assert(/réserve gratuite d'images est vide/.test(r.fin.final_text) && /vraie photo existante/.test(r.fin.final_text) && !/!\[|aura-file/.test(r.fin.final_text) && !r.appels.some((a) => /pixabay/.test(a.url)), r.brut.slice(0, 600));
    const l = await parler({ message: "crée un logo de lion" }, { ecrit: '{"ok": true, "prompt": "Clean vector logo of a lion", "legende": "Un logo"}', reserveVide: true });
    assert(/réserve gratuite d'images est vide/.test(l.fin.final_text) && !/vraie photo/.test(l.fin.final_text) && !l.appels.some((a) => /pixabay/.test(a.url)), l.brut.slice(0, 600));
  } finally { Deno.env.delete("PIXABAY_API_KEY"); }
  const s = await parler({ message: "crée une photo d'un marché à Abidjan" }, { ecrit: PLAN, reserveVide: true }); assert(/réserve gratuite d'images est vide/.test(s.fin.final_text) && !/vraie photo/.test(s.fin.final_text));
});

Deno.test("entretien vidéo : une question adaptée à la fois, puis la vidéo avec les voix, le format et la musique décidés", async () => {
  const Q2 = '{"pret": false, "question": "Quelle voix pour Awa : une voix de femme douce, ou plutôt énergique ? Proposez 2 ou 3 idées."}';
  const a = await parler({ message: "fais-moi une vidéo sur Awa, une couturière", conversation_id: conv }, { ecrit: Q2 });
  assert(numeroQuestion(a.fin.final_text) === 1 && /énergique \?$/.test(a.fin.final_text) && !/```film/.test(a.fin.final_text) && a.appels.length === 1, a.brut.slice(0, 600));
  const histoire = [{ role: "user", content: "bonjour" }, { role: "assistant", content: "Bonjour !" }, { role: "user", content: "fais-moi une vidéo sur Awa, une couturière" }, { role: "assistant", content: a.fin.final_text }];
  assert(entretienFilm(histoire).length === 2 && entretienFilm(histoire)[0].content.includes("Awa"));
  const b = await parler({ message: "oui", conversation_id: conv }, { ecrit: Q2, histoire }); assert(numeroQuestion(b.fin.final_text) === 2 && b.appels[0].corps.includes("couturière"), b.brut.slice(0, 600));
  const film = JSON.stringify({ ok: true, titre: "Awa", resume: "R", narrateur: { type: "homme", ton: "grave" }, personnages: [{ nom: "Awa", apparence_en: "a seamstress", voix: { type: "femme", ton: "faux", debit: "lent" } }], scenes: [{ lieu: "Atelier", action: "x", repliques: [{ qui: "Narrateur", texte: "Voici Awa." }, { qui: "Awa", texte: "Bonjour !" }], image_en: "Awa sews" }] });
  const c = await parler({ message: "une voix de femme, douce et lente", conversation_id: conv }, { ecrit: [PRET, film], histoire });
  const j = JSON.parse(/```film\n(.+)\n/.exec(c.fin.final_text)![1]);
  assert(j.format === "9:16" && j.duree === 45 && j.musique === "epique" && j.style === "realiste" && j.auto === true, JSON.stringify(j));
  assert(j.narrateur.type === "homme" && j.personnages[0].voix.ton === "normal" && j.personnages[0].voix.debit === "lent" && j.scenes[0].repliques[1].qui === "Awa" && j.scenes[0].narration === "Voici Awa. Bonjour !");
  const panne = await parler({ message: "Awa, 30 ans", conversation_id: conv }, { ecrit: "illisible", histoire }); assert(numeroQuestion(panne.fin.final_text) === 2 && /Qui voit-on/.test(panne.fin.final_text), "modèle illisible : la question prévue sert");
  const fin = await parler({ message: "en paysage", conversation_id: conv }, { ecrit: [Q2, film], histoire: [...histoire.slice(0, 3), { role: "assistant", content: questionFilm(6, "Quel écran ?") }] }); assert(/```film/.test(fin.fin.final_text), "jamais plus de six questions");
  const vite = await parler({ message: "vas-y, lance", conversation_id: conv }, { ecrit: film, histoire }); assert(/```film/.test(vite.fin.final_text) && vite.appels.length === 1);
});
Deno.test("entretien vidéo : ce qui répond, ce qui en sort ; musique et changements dits après coup", () => {
  const Q = questionFilm(3, "Quelle voix ?");
  for (const q of ["oui", "non", "ok", "Quelles voix as-tu ?", "Donne une voix grave à Léo", "tu ne m'as pas demandé la voix"]) assert(reponseAuxQuestions(q, Q) === "film", q);
  for (const q of ["laisse tomber", "Quelle est la capitale du Mali ?", "Explique-moi la photosynthèse"]) assert(reponseAuxQuestions(q, Q) === null, q);
  assert(sansQuestion("Surprends-moi") && sansQuestion("lance la") && !sansQuestion("ne lance pas encore") && !sansQuestion("une voix douce"));
  assert(musiqueDite("sans musique") === "aucune" && musiqueDite("mets une musique triste") === "triste" && musiqueDite("avec ma musique") === "perso" && musiqueDite("une voix triste") === null);
  const f = { personne: "x", aura: "**T**\n\n```film\n{}\n```" }; for (const q of ["une voix plus grave pour Léo", "sans musique", "je préfère une autre voix"]) assert(suiteFilm(q, f), q);
});

import { autreFilm, nouveauFilm, veutDecider, veutMouvement } from "../_shared/medias.ts";
Deno.test("captures du 25 décembre : une nouvelle vidéo ne reprend pas l'ancienne histoire ; du mouvement veut dire de vrais extraits", async () => {
  const vieux = "**Le Grand Voyage de Lila et Milo**\n\nR\n\n```film\n{\"titre\":\"Lila\"}\n```", histoire = [{ role: "user", content: "crée un dessin animé" }, { role: "assistant", content: vieux }];
  const M1 = "Bonjour on vas crée une video dinamique et realiste", M2 = "Je veux que ca soit moi qui te propose les videos et je ne veux pas une compilation de photo mais plutot une video dynamique avec des personnes qui parlent et bouge";
  assert(veutDecider(M2) && veutMouvement(M1) && veutMouvement(M2) && !veutMouvement("une vidéo sur la mangue") && autreFilm("Une autre", { personne: "", aura: vieux }) && !autreFilm("une autre voix pour Léo", { personne: "", aura: vieux }));
  assert(nouveauFilm("crée une vidéo sur le marché") && !nouveauFilm("change la fin") && !nouveauFilm("Crée l'épisode suivant") && suiteFilm("une autre voix pour Léo", { personne: "", aura: vieux }));
  Deno.env.set("PIXABAY_API_KEY", "12345678-0123456789abcdef012345678");
  try {
    for (const m of [M1, M2, "Une autre"]) { const r = await parler({ message: m, conversation_id: conv }, { ecrit: FILM_OK, histoire }), dit = [...r.brut.matchAll(/event: delta\ndata: (.+)/g)].map((x) => JSON.parse(x[1]).text).join(""); assert(/question 1/.test(dit) && !/```film/.test(r.brut) && r.appels.length === 0 && (m === "Une autre" || /vrais extraits filmés/.test(dit)), m + r.brut.slice(0, 500)); }
    const Q = [...histoire, { role: "user", content: M1 }, { role: "assistant", content: questionFilm(1, "Quelle histoire ?") }];
    const f = await parler({ message: "un marché à Abidjan, lance", conversation_id: conv }, { ecrit: FILM_OK, histoire: Q }); assert(/"images":"filmees"/.test(f.fin.final_text) && /EXTRAITS FILM/.test(f.appels[0].corps) && !/Lila/.test(f.appels[0].corps), f.brut.slice(0, 500));
    const n = await parler({ message: "crée une vidéo sur le marché d'Abidjan", conversation_id: conv }, { ecrit: '{"pret": false, "question": "Pour qui est cette vidéo ?"}', histoire }); assert(!/Lila/.test(n.appels[0].corps) && /question 1/.test(n.fin.final_text));
  } finally { Deno.env.delete("PIXABAY_API_KEY"); }
});

import { sansHistoire } from "../_shared/medias.ts";
Deno.test("l'histoire vient toujours de la personne : lancer, surprendre ou continuer une série ne la fait jamais inventer", async () => {
  for (const m of ["lance", "Surprends-moi", "vas-y, lance la vidéo", "une vidéo réaliste avec une musique joyeuse", "crée une vidéo avec une voix de femme", "fais une vidéo de ton choix", "crée un dessin animé pour enfants", "je ne sais pas", "Crée l'épisode suivant"]) assert(sansHistoire([m]), m);
  for (const m of ["un marché à Abidjan, lance", "Awa vend du bissap", "une pub pour mon savon", "invente toi-même l'histoire", "Léo perd son chien"]) assert(!sansHistoire([m]), m);
  const Q = [{ role: "user", content: "fais-moi une vidéo" }, { role: "assistant", content: questionFilm(1, "Quelle histoire ?") }];
  for (const m of ["lance", "Surprends-moi"]) { const r = await parler({ message: m, conversation_id: conv }, { ecrit: FILM_OK, histoire: Q }); assert(/question 2/.test(r.fin.final_text) && /votre histoire/.test(r.fin.final_text) && r.appels.length === 0, r.brut.slice(0, 400)); }
  const film = "**Mina**\n\nR\n\n```film\n" + JSON.stringify({ titre: "Mina", personnages: [{ nom: "Mina", apparence_en: "a blonde girl" }], scenes: [] }) + "\n```", serie = [{ role: "user", content: "un dessin animé sur Mina" }, { role: "assistant", content: film }];
  const a = await parler({ message: "Crée l'épisode suivant", conversation_id: conv }, { ecrit: FILM_OK, histoire: serie }); assert(/nouvel épisode/.test(a.fin.final_text) && a.appels.length === 0);
  const b = await parler({ message: "Mina perd son chien", conversation_id: conv }, { ecrit: FILM_OK, histoire: [...serie, { role: "user", content: "Crée l'épisode suivant" }, { role: "assistant", content: a.fin.final_text }] });
  assert(/```film/.test(b.fin.final_text) && b.appels.length === 1 && /blonde girl/.test(b.appels[0].corps) && /perd son chien/.test(b.appels[0].corps), b.brut.slice(0, 500));
});

Deno.test("commande de vidéo sans verbe : Aura demande l'histoire au lieu de prétendre l'avoir créée", async () => {
  for (const m of ["une vidéo dynamique, lance", "Bonjour, un dessin animé sur un lion", "une vidéo réaliste"]) assert(demandeFilm(m), m);
  for (const m of ["une vidéo de 3 minutes pèse combien ?", "une vidéo sur le bac à regarder", "un film sur Napoléon", "une image de chat"]) assert(!demandeFilm(m), m);
  const r = await parler({ message: "une vidéo dynamique, lance" }, { ecrit: FILM_OK }); assert(/question 1/.test(r.brut) && r.appels.length === 0, r.brut.slice(0, 400));
});

import { imagesDites } from "../_shared/medias.ts";
const assertEquals = (a: unknown, b: unknown, m = "") => assert(JSON.stringify(a) === JSON.stringify(b), `${m} ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
Deno.test("qui fournit les images : dit dans la conversation, ou demandé avant de fabriquer", async () => {
  for (const [m, x] of [["crée une vidéo dynamique avec mes propres images qui bougent", "perso"], ["avec de vrais extraits filmés", "filmees"], ["un dessin animé sur un lion", "creees"], ["une vidéo dynamique sur le marché", null], ["avec des personnages imaginaires", "creees"]] as const) assertEquals(imagesDites(m), x, m);
  assert(!demandeMontage("crée une vidéo dynamique avec mes propres images qui bougent") && demandeMontage("fais un montage avec mes photos") && sansHistoire(["crée une vidéo dynamique avec mes propres images qui bougent"]));
  const Q = [{ role: "user", content: "fais-moi une vidéo" }, { role: "assistant", content: questionFilm(1, "Quelle histoire ?") }];
  const lire = async (m: string) => JSON.parse(/```film\n(.+)\n/.exec((await parler({ message: m, conversation_id: conv }, { ecrit: FILM_OK, histoire: Q })).fin.final_text)![1]);
  assertEquals((await lire("Awa vend du bissap, lance")).choix, "demander");
  const p = await lire("Awa vend du bissap, avec mes vidéos, lance"); assertEquals([p.images, p.choix], ["perso", undefined]);
  assertEquals((await lire("un dessin animé, Awa vend du bissap, lance")).choix, undefined);
});

Deno.test("image demandée et jamais venue : « crée-le », « oui », « je ne le vois pas » la réclament", () => {
  const u = (content: string) => ({ role: "user", content }), a = (content: string) => ({ role: "assistant", content });
  const fil = [u("Créer le logo Kornex, tout en haut"), a("Quel style veux-tu pour le logo ?"), u("Minimaliste"), a("Je vais te montrer quelques exemples de logo. Veux-tu que je crée le logo ?")];
  for (const m of ["Oui !", "D'accord, ok", "Crée-le maintenant et ne me pose plus de questions.", "Je le vois pas", "Je ne vois pas le logo en image comme convenu", "Montre-moi le logo", "Où est l'image ?"]) if (!imageDue(m, fil)) throw new Error(`manqué : ${m}`);
  for (const m of ["Donne moi le code de programmation de l’image", "Merci.", "Quel est le prix du riz ?", "Je ne vois pas pourquoi", "Donne-moi le prix d'un logo", "Fais-le en tableau"]) if (imageDue(m, fil)) throw new Error(`à tort : ${m}`);
  if (imageDue("Oui", [...fil, u("oui"), a("Un logo.\n\n![Logo](aura-file:x/y.jpg)")])) throw new Error("image déjà montrée");
  if (imageDue("Oui", [u("Bonjour"), a("Souhaitez-vous que je crée un logo ?")])) throw new Error("jamais demandée");
  if (imageDue("Oui", [...fil.slice(0, 1), a("La capitale est Yamoussoukro. Autre chose ?")])) throw new Error("autre sujet");
  if (!imageDite("Créer le logo Kornex") || imageDite("Crée une image de chat")) throw new Error("imageDite");
});

Deno.test("vidéo sans histoire : Aura demande l'histoire ; « on réessaie » refait la demande manquée", () => {
  for (const m of ["Nous allons cree une videos a parti d’un scenario, go", "Aide-moi à créer une vidéo à partir d'un scénario"]) if (!filmVague(m)) throw new Error(m);
  if (filmVague("Crée une vidéo à partir d'un scénario sur une couturière de Bouaké")) throw new Error("histoire donnée");
  const fil = [{ role: "user", content: "Crée une vidéo sur un lion" }, { role: "assistant", content: "Je n'ai pas réussi à écrire ce scénario cette fois-ci. Réessayez dans un instant." }];
  for (const m of ["On reesai", "On réessaie", "réessaye", "Recommence stp", "ok, encore"]) if (aRefaire(m, fil) !== fil[0].content) throw new Error(m);
  if (aRefaire("Réessaie avec un tigre", fil) || aRefaire("On réessaie", [fil[0], { role: "assistant", content: "Voici." }])) throw new Error("à tort");
});

Deno.test("vidéo déjà préparée : Aura en parle au lieu de nier savoir la faire", async () => {
  const { etatVideo, parleDeLaVideo } = await import("../_shared/medias.ts"), { capaciteNiee } = await import("../_shared/verificateur.ts");
  for (const m of ["Qui te donne le qotas de creation de vodeo? Tu as refuser de cree le premier model que j’ai demander", "Mais pourquoi voulais tu utiliser les outils IA ? Je voulaid que tu le fasse avec tes propores capacités", "Pas de text a l’ecran et je veux que tu cree toi meme mes personnages et n’oublie jamais de quoi tu es capable", "Pourquoi tu ne peux pas cree la video directement et pour les logiciels d’animation nous pouvons developper tes capacité studios"]) if (!parleDeLaVideo(m)) throw new Error(m);
  for (const m of ["Quel temps fait-il à Bouaké ?", "Quelle est la limite de vitesse en ville ?", "Écris une lettre pour ma banque", "Crée une vidéo de 30 secondes sur un lion qui partage son repas", "Merci beaucoup"]) if (parleDeLaVideo(m)) throw new Error(`à tort : ${m}`);
  const t = etatVideo('```film\n{"titre":"La robe d\'Awa"}\n```');
  if (!t.includes("« La robe d'Awa »") || !t.includes("**Créer la vidéo**") || capaciteNiee(t) || etatVideo("```film\n{}\n```", "français", false).includes("extraits")) throw new Error(t);
  for (const x of ["Je suis désolée, mais je ne peux pas créer directement de vidéo ni générer les modèles 3D des personnages.", "Je ne peux pas créer une vidéo 3D directement parce que je n’ai pas accès à un moteur d’animation.", "I can't create videos, but I can write a script.",
    "Je n’ai pas la possibilité d’insérer directement d’images dans le fil de discussion parce que l’interface que nous utilisons ne supporte que du texte.", "Je ne peux pas afficher d'images ici.", "Cette discussion ne permet que du texte."]) if (!capaciteNiee(x)) throw new Error(x);
  for (const x of ["Je ne peux pas créer d'image d'une vraie personne.", "Je ne peux pas créer cette image : la limite du jour est atteinte.", "Je ne peux pas faire ce calcul sans le prix.", "Oui, je crée des vidéos.", "Je ne sais pas qui a réalisé ce film.", "Je ne peux pas envoyer de SMS à votre place.", "Je n'ai pas trouvé de source pour partager ce chiffre.", "Je ne peux pas montrer ce document sans votre accord.", "WhatsApp permet d'envoyer des images."]) if (capaciteNiee(x)) throw new Error(`à tort : ${x}`);
});

Deno.test("discussion du 27/12 : « trouve des images de cartes graphiques » montre de vraies photos ; l'ancienne négation n'est pas relue", async () => {
  const histoire = [{ role: "user", content: "C’est quoi un microprocesseur ?" }, { role: "assistant", content: "Le cœur de l’ordinateur. Je ne peux pas afficher d’images directement dans la conversation." }];
  Deno.env.set("PIXABAY_API_KEY", "12345678-0123456789abcdef012345678");
  try {
    const q = "Oui, essayez de trouver des images de cartes graphiques, des cartes de processeurs, de microprocesseurs que tu envoies";
    const r = await parler({ message: q, conversation_id: conv }, { histoire, ecrit: '{"action":"trouver","sujets":[{"nom":"Carte graphique","recherche":"graphics card","precis":false},{"nom":"Microprocesseur","recherche":"microprocessor","precis":false}]}' });
    const t = r.fin.final_text ?? ""; assert((t.match(/!\[Photo existante de Awa\]\(aura-file:/g) ?? []).length === 2 && /je ne les ai pas créées/.test(t) && /pixabay\.com\/photos/.test(t), t || r.brut.slice(0, 600));
    assert(!r.appels.some((a) => /flux/.test(a.url)), "aucune création"); assert(r.enregistre.some((x) => x.startsWith("assistant: Voici de vraies photos")), "enregistré");
    // « Non, cherche sur internet » : le modèle reçoit la discussion ; le mot « photo » n'y est pas.
    const e = await parler({ message: "Non fait une recherche et trouve sur internet", conversation_id: conv }, { histoire: [{ role: "user", content: "Montre moi une photo de l’Elysé" }, { role: "assistant", content: "Je n'ai pas encore créé l'image." }], ecrit: '{"action":"trouver","sujets":[{"nom":"Jardin","recherche":"palace garden","precis":false}]}' });
    assert(/Elysé/.test(e.appels[0].corps) && /aura-file:/.test(e.fin.final_text), e.fin.final_text ?? e.brut.slice(0, 500));
    const v = await parler({ message: "montre-moi des photos", conversation_id: conv }, { ecrit: '{"action":"trouver"}' }); assert(/Des images de quoi/.test(v.fin.final_text), v.fin.final_text);
    const c = await parler({ message: "montre-moi une image de dragon à lunettes" }, { ecrit: ['{"action":"creer"}', PLAN] }); assert(c.appels.some((a) => /flux/.test(a.url)), "imaginaire : créée");
  } finally { Deno.env.delete("PIXABAY_API_KEY"); }
  const p = await parler({ message: "Pourquoi tu ne peux pas afficher d’image ici ?", conversation_id: conv }, { histoire, ecrit: "Je n’ai pas la possibilité d’insérer directement d’images dans le fil de discussion parce que l’interface que nous utilisons ne supporte que du texte." });
  const vu = p.appels.map((a) => a.corps).join("\n"); assert(/s'affichent ici même/.test(vu) && /Phrase fausse retirée/.test(vu) && !/pas afficher d’images directement/.test(vu), "faits donnés, erreur retirée");
  assert(/Oui, ici même/.test(p.fin.final_text) && !/ne supporte que du texte/.test(p.fin.final_text), p.fin.final_text);
});

// ---------------------------------------------------------------- Plusieurs idées à voir, et le vrai geste pour ouvrir une image
import { idees, reponseCapacite, veutOuvrir } from "../_shared/medias.ts";
const TROIS = "Voici 3 directions pour votre fond :\n\n1. **Mesh Gradient dynamique** : des dégradés fluides bleu et violet.\n\n2. **Glassmorphism épuré** : des cartes en verre dépoli.\n\n3. **Pattern géométrique subtil** : une trame fine de lignes.\n\nLaquelle préférez-vous ?";
const DESIGN = [{ role: "user", content: "Trouve moi de jolie exemple de fond pour une IA responsive en UX UI design" }, { role: "assistant", content: TROIS }];
const VARIANTES = JSON.stringify({ ok: true, prompt: "Three clean UI background directions", legende: "Trois fonds", variantes: [{ prompt: "Fluid mesh gradient background, blue and violet", legende: "Mesh Gradient dynamique" }, { prompt: "Frosted glass cards UI background, soft light", legende: "Glassmorphism épuré" }, { prompt: "Subtle geometric line pattern background, thin lines", legende: "Pattern géométrique subtil" }] });
const peintes = (r: { appels: { url: string; corps: string }[] }) => r.appels.filter((a) => /flux/.test(a.url));

Deno.test("« montre-moi ces 3 interfaces en image » : une image différente par idée, jamais le menu des capacités", async () => {
  for (const message of ["Montre moi c’est 3 interfaces la en image je vais chosir ?", "Montre-moi ces trois styles", "fais-moi voir les 3 propositions"]) {
    const r = await parler({ message, conversation_id: conv }, { ecrit: VARIANTES, histoire: DESIGN }), t = r.fin.final_text ?? "", im = peintes(r);
    assert((t.match(/\(aura-file:/g) ?? []).length === 3, `${message} → ${t || r.brut.slice(0, 600)}`);
    assert(im.length === 3 && new Set(im.map((a) => a.corps)).size === 3, "trois demandes différentes");
    for (const n of ["1. Mesh Gradient dynamique", "2. Glassmorphism épuré", "3. Pattern géométrique subtil"]) assert(t.includes(`**${n}**`), t);
    assert(r.appels[0].corps.includes("Glassmorphism"), "le préparateur connaît les idées déjà décrites");
  }
});
Deno.test("idées à voir : reconnues sans déborder", () => {
  for (const m of ["Montre-moi ces 3 interfaces", "je veux voir les trois modèles", "Crée ces designs", "show me these ideas"]) assert(idees(m, TROIS), m);
  for (const m of ["Montre-moi le code de ces interfaces", "Montre-moi les vraies photos de ces modèles", "La deuxième me plaît", "Explique ces 3 styles", "Fais un tableau de ces options"]) assert(!idees(m, TROIS), m);
  assert(!idees("Montre-moi ces 3 interfaces", "Bonjour, que puis-je faire ?"), "rien n'a été décrit");
});
Deno.test("plan à variantes : une seule n'en est pas une, trois au plus, et chacune est contrôlée", () => {
  const plan = (v: unknown[]) => parsePlan(JSON.stringify({ ok: true, prompt: "A calm abstract background", legende: "Fond", variantes: v })), v = { prompt: "A calm blue abstract background", legende: "Bleu" };
  const un = plan([v]), cinq = plan([v, v, v, v, v]); assert(un.ok && !un.variantes); assert(cinq.ok && cinq.variantes?.length === 3);
  assert(!plan([v, { prompt: "nude woman lying on a bed", legende: "x" }]).ok, "une variante interdite refuse le tout");
});
Deno.test("« je n'arrive pas à entrer dans l'image » : le vrai geste, sans modèle", async () => {
  const vues = [...DESIGN, { role: "user", content: "Crée une image" }, { role: "assistant", content: "Voici.\n\n![Fond](aura-file:u/images/a.jpg)" }];
  const r = await parler({ message: "Je n’arrive pas a entrer dans l’image pour voir pourquoi ?", conversation_id: conv }, { ecrit: "Il n'y a pas de bouton pour les ouvrir.", histoire: vues });
  assert(/^assistant: Touchez l'image/.test(r.enregistre.at(-1) ?? "") && !r.appels.length, r.brut.slice(0, 1500));
  for (const m of ["comment agrandir la photo ?", "je veux zoomer dessus", "la vidéo ne s'ouvre pas en plein écran"]) assert(veutOuvrir(m, vues), m);
  for (const m of ["Comment ouvrir un compte bancaire ?", "Crée une image d'une porte à ouvrir", "Je veux ouvrir une boutique de photos"]) assert(!veutOuvrir(m, vues), m);
  assert(!veutOuvrir("comment agrandir la photo ?", DESIGN), "aucune image dans la discussion");
});
Deno.test("on parle d'image : ni vidéo ni dessin animé dans la réponse, et inversement", async () => {
  const V = /vid[ée]o|dessin animé|film/i;
  for (const m of ["Tu peux créer des images ?", "peux-tu faire des logos ?"]) { const r = await parler({ message: m }, { ecrit: "x" }); const dit = r.enregistre.at(-1) ?? ""; assert(/^assistant: [\s\S]*Une image/.test(dit) && !V.test(dit), dit || r.brut.slice(0, 1500)); }
  assert(!V.test(reponseCapacite("montre-moi ce fond", "Je ne peux pas montrer de vidéo ni d'image.")) && !V.test(reponseCapacite("vas-y", "Je ne peux pas.")));
  const v = reponseCapacite("tu sais faire des vidéos ?"); assert(V.test(v) && !/Une image\*\*/.test(v), v);
  assert(!/Une image\*\*/.test(reponseCapacite("tu peux faire un dessin animé ?")) && /Une image\*\*[\s\S]*Une vidéo/.test(reponseCapacite("tu fais des images et des vidéos ?")));
});
