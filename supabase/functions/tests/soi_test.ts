import { demandeMeteo, meteo, villeDite } from "../_shared/meteo.ts";
import { consigneSoi, demandeAudio, demandeSurMoi, parleDAura } from "../_shared/soi.ts";
import { apostrophes } from "../_shared/ecoute.ts";
import { CHANGEANT } from "../_shared/prudence.ts";
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };

Deno.test("Aura reconnaît une question sur elle-même", () => {
  for (const m of ["Dis-moi, quelles sont toutes tes lacunes ? Qu'est-ce que tu ne fais pas ?", "quels sont tes freins ?", "Tu es sûr que tu n'as pas accès à internet.", "Tu n'as pas de mémoire?", "Ce n'est pas normal, tu dois avoir une mémoire pourtant.",
    "qu'est-ce que tu sais faire ?", "tu peux faire quoi", "quelles sont tes capacités de plus", "donc pour que tu sois plus amélioré qu'est ce que tu aimerais avoir", "What can you do?"]) ok(parleDAura(m), m);
  for (const m of ["Quelles sont les limites du plan ?", "comment améliorer ma mémoire ?", "Rédige un mémoire de sociologie", "Quelle est la capacité d'un camion ?", "Qui est le président de la France ?", "Tu as un fichier internet à me conseiller pour apprendre ?", "Crée une image de ta maison", "résilier mon abonnement internet"]) ok(!parleDAura(m), m);
});
Deno.test("les faits donnés à Aura sont exacts, et la mémoire suit le réglage de la personne", () => {
  const non = consigneSoi("tu n'as pas de mémoire ?", { memoire: false }), oui = consigneSoi("tu n'as pas de mémoire ?", { memoire: true });
  ok(/recherches sur le web/.test(non) && /Voix/.test(non) && /l'a arrêtée/.test(non), "faits"); ok(/hier, avant-hier/.test(oui), oui);
});
Deno.test("« que sais-tu de moi ? » : Aura s'appuie sur sa mémoire, ne la nie jamais et n'invente rien", () => {
  for (const m of ["Que sais-tu de moi ?", "Bonjour Aura, que sais-tu de moi ?", "Qu'est ce que tu as retenu sur moi", "Tu te souviens de moi ?", "Qui suis-je ?", "Comment je m'appelle ?", "tu sais quoi sur moi", "Quelles informations gardes-tu sur moi ?", "Que sais tu à mon sujet", "What do you know about me?"]) ok(demandeSurMoi(m), m);
  for (const m of ["Que sais-tu de Napoléon ?", "Écris un poème sur moi", "Garde ça pour moi", "Tu sais de quoi souffre mon père ?", "J'ai quatre pattes le matin et deux à midi. Qui suis-je ?", "Que sais-tu de moi et de mon entreprise ? Fais un business plan"]) ok(!demandeSurMoi(m), m);
  ok(parleDAura("As-tu une mémoire ?"), "mémoire");
  const q = "Que sais-tu de moi ?", vide = consigneSoi(q, { memoire: true }), plein = consigneSoi(q, { memoire: true, connu: true }), arret = consigneSoi(q, { memoire: false });
  ok(/Tu as une mémoire/.test(vide) && /ne sais encore rien/.test(vide), vide); ok(/Résume-le/.test(plein) && !/encore rien/.test(plein), plein); ok(/a arrêté ta mémoire/.test(arret), arret);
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

Deno.test("météo : la demande et la ville sont comprises", () => {
  for (const [q, v] of [["Quel temps fait-il à Abidjan ?", "Abidjan"], ["météo Bouaké demain", "Bouaké"], ["va-t-il pleuvoir demain à San Pedro ?", "San Pedro"], ["Donne-moi la météo de Paris aujourd'hui", "Paris"], ["quel temps fait-il ?", null], ["la météo de demain svp", null], ["weather in London today", "London"], ["quelle température fait-il à la Paz", "Paz"]] as const) {
    ok(demandeMeteo(q), q); if (v !== "Paz") ok(villeDite(q) === v, `${q} → ${villeDite(q)}`);
  }
  for (const q of ["Explique la météo aux enfants", "Crée une application météo", "Quel temps fait-on en marathon ?", "Je n'ai pas le temps", "Quel métier choisir ?"]) ok(!demandeMeteo(q), q);
});
Deno.test("météo : relevé mis en mots, ville inconnue signalée", async () => {
  const faux = (async (u: string) => new Response(JSON.stringify(u.includes("geocoding") ? (u.includes("Zzz") ? {} : { results: [{ name: "Abidjan", country: "Côte d’Ivoire", latitude: 5.3, longitude: -4 }] })
    : { current: { time: "2026-12-25T08:00", temperature_2m: 27, apparent_temperature: 32.2, relative_humidity_2m: 84, weather_code: 0, wind_speed_10m: 6.5 }, daily: { time: ["2026-12-25", "2026-12-26"], weather_code: [53, 95], temperature_2m_max: [30.5, 30], temperature_2m_min: [25.3, 25], precipitation_probability_max: [40, null] } }))) as unknown as Parameters<typeof meteo>[1];
  const r = await meteo("Abidjan", faux);
  ok(r && /27 °C \(ressenti 32 °C\), ciel dégagé/.test(r.texte) && /demain : 25 à 30 °C, orage, risque de pluie inconnu/.test(r.texte), r?.texte ?? "vide");
  ok(await meteo("Zzz", faux) === null, "inconnue");
});

import { chercherWikimedia, lireSens, memeSujet, questionDImage, secoursSens, secoursSujets } from "../_shared/photos.ts";
import { capaciteNiee, sansNegation, webNie } from "../_shared/verificateur.ts";
Deno.test("capacités mises en doute (discussion du 27/12) : Aura reçoit les faits au lieu de deviner", () => {
  for (const m of ["Pourquoi tu ne peux pas afficher d’image ici ?", "C’est faux tu peux bien le faire verifie bien", "Alors pourquoi tu as refuser de me l’envoyer ?", "Mais tu te trompe beaucoup sur tes possibilités tu devrais revoir ca", "Tu ne sais pas créer de vidéo ?", "Est-ce que tu peux afficher des images ici ?"]) {
    ok(parleDAura(m), m); ok(/s'affichent ici même/.test(consigneSoi(m, { memoire: true })), m);
  }
  for (const m of ["Tu peux faire une recherche sur le cacao ?", "Tu peux créer une image de lion ?", "Pourquoi mon téléphone ne peut pas afficher les images ?", "Peux-tu écrire un document sur les droits ?", "Tu peux chercher des images de lion ?", "Pourquoi il a refusé le document ?", "Tu sais faire du pain ?"]) ok(!parleDAura(m), m);
  ok(!/vraies photos/.test(consigneSoi("Tu ne peux pas afficher d'image ?", { memoire: true, photos: false })), "photos non branchées");
});
Deno.test("images : le sens est demandé au modèle quels que soient les mots ; il n'est pas dérangé pour le reste", () => {
  const elysee = [{ role: "user", content: "Montre moi une photo de l’Elysé" }, { role: "assistant", content: "Je n'ai pas encore créé l'image." }];
  for (const m of ["Montre moi une photo de l’Elysé", "t'as pas une photo du truc ?", "balance des images de voitures", "à quoi ressemble la tour Eiffel ?", "fais voir l'Élysée", "je veux voir un baobab", "quiero ver fotos de París", "أرني صورة أسد"]) ok(questionDImage(m, []), m);
  for (const m of ["Non fait une recherche et trouve sur internet", "Pourquoi tu ne peux pas ?", "et l'intérieur ?", "vas-y cherche"]) ok(questionDImage(m, elysee), m);
  for (const m of ["Quelle est la capitale du Mali ?", "écris une lettre pour ma banque", "merci"]) ok(!questionDImage(m, []), m);
  ok(!questionDImage("merci !", elysee), "merci");
  ok(secoursSens("Montre moi une photo de l’Elysé") === "trouver" && secoursSens("Trouve l'erreur dans ces images") === "autre" && secoursSens("Range mes photos") === "autre", "secours");
  ok(secoursSujets("Montre moi une photo de l’Elysé")[0]?.nom === "Elysé" && !secoursSujets("montre des photos").length, "sujet de secours");
  const j = lireSens('ok {"action":"trouver","sujets":[{"nom":"Palais](x) de l\'Élysée","recherche":"Elysee Palace","precis":true},{"nom":""}]}'); ok(j?.sujets.length === 1 && j.sujets[0].precis && !/[\](]/.test(j.sujets[0].nom), JSON.stringify(j));
  ok(lireSens("non") === null && lireSens('{"action":"pirater"}') === null, "illisible");
});
Deno.test("photo d'un nom propre : la bonne page, une licence libre, l'auteur ; jamais un autre lieu", async () => {
  ok(memeSujet("Palais de l'Élysée", "Palais de l'Élysée") && !memeSujet("Palais de l'Élysée", "Palais du Luxembourg") && memeSujet("Tour Eiffel", "Tour Eiffel") && !memeSujet("Emmanuel Macron", "Brigitte Macron Trogneux".replace("Macron ", "")), "titres");
  const jpg = new Uint8Array(3000); jpg[0] = 0xff; jpg[1] = 0xd8;
  const faux = (licence: string, titre = "Palais de l'Élysée") => (async (u: string) => u.includes("generator=search") ? Response.json({ query: { pages: [{ title: "Avenue", index: 2, pageimage: "B.jpg" }, { title: titre, index: 1, pageimage: "Elysee_(Paris).jpg" }] } })
    : u.includes("imageinfo") ? Response.json({ query: { pages: [{ imageinfo: [{ mime: "image/jpeg", thumburl: "https://upload.wikimedia.org/x/1280px-a.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Elysee_(Paris).jpg", extmetadata: { Artist: { value: '<a href="x">Remi](y)</a>' }, LicenseShortName: { value: licence } } }] }] } }) : new Response(jpg)) as unknown as typeof fetch;
  const p = await chercherWikimedia("Palais de l'Élysée", { fetchImpl: faux("CC BY-SA 3.0") });
  ok(p?.licence === "CC BY-SA 3.0" && p.auteur.startsWith("Remi") && !/[\](]/.test(p.auteur) && p.page.endsWith("Elysee_%28Paris%29.jpg"), JSON.stringify({ ...p, octets: 0 }));
  ok(await chercherWikimedia("Palais de l'Élysée", { fetchImpl: faux("Fair use") }) === null, "licence"); ok(await chercherWikimedia("Palais de l'Élysée", { fetchImpl: faux("CC BY 4.0", "Palais du Luxembourg") }) === null, "autre lieu");
});
Deno.test("« je ne peux pas parcourir le web » est faux et reconnu ; une vraie limite reste dite", () => {
  for (const t of ["Je suis désolée, je ne peux pas parcourir le web ni récupérer directement des photos depuis Internet.", "Je ne peux pas accéder à Internet pour télécharger ou afficher des photos, car l’interface que nous utilisons ne me permet pas de parcourir le Web en temps réel.", "I can't browse the web."]) { ok(webNie(t), t); ok(!/ne peux pas|can't/.test(sansNegation(t)), sansNegation(t)); }
  for (const t of ["Je ne peux pas ouvrir cette page : elle refuse la lecture.", "Votre téléphone ne peut pas accéder à Internet.", "Je n'ai pas trouvé l'information sur le web.", "Je ne peux pas acheter en votre nom."]) ok(!webNie(t), t);
});
Deno.test("une ancienne négation fausse n'est pas relue : elle se répétait de message en message", () => {
  const t = "Je suis désolé ; je ne peux pas télécharger ou afficher directement des images de cartes graphiques ou de micro‑processeurs dans cette interface. Je peux toutefois te décrire où les trouver :\n\n* **Cartes graphiques** : sites officiels NVIDIA.";
  ok(capaciteNiee(t), "niée"); const n = sansNegation(t); ok(!/je ne peux pas/.test(n) && /Phrase fausse retirée/.test(n) && /sites officiels NVIDIA/.test(n), n);
  ok(sansNegation("Un GPU affiche les images.") === "Un GPU affiche les images.", "intact");
});
import { modelePrecis, trouverPhoto } from "../_shared/photos.ts";
Deno.test("carte graphique : jamais une carte de vœux ; un modèle précis, ou la chose en général dite comme telle", async () => {
  Deno.env.set("PIXABAY_API_KEY", "12345678-0123456789abcdef0123");
  const jpg = new Uint8Array(3000); jpg[0] = 0xff; jpg[1] = 0xd8;
  const hit = (id: number, tags: string, titre = "x") => ({ id, user: "u", pageURL: `https://pixabay.com/photos/${titre}-${id}/`, largeImageURL: `https://pixabay.com/get/${id}.jpg`, tags });
  const info = [{ mime: "image/jpeg", thumburl: "https://thumb.wikimedia.org/a.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:A.jpg", extmetadata: { LicenseShortName: { value: "CC BY 4.0" } } }];
  const faux = (o: { hits?: unknown[]; fichiers?: unknown }) => (async (u: string) => u.includes("pixabay.com/api") ? Response.json({ hits: o.hits ?? [] }) : u.includes("gsrnamespace=6") ? Response.json(o.fichiers ?? { error: { code: "cirrussearch-too-busy-error" } })
    : u.includes("generator=search") ? Response.json({ query: { pages: [{ title: "Carte graphique", index: 1, pageimage: "KL_ATI.jpg" }] } }) : u.includes("imageinfo") ? Response.json({ query: { pages: [{ imageinfo: info }] } }) : new Response(jpg)) as unknown as typeof fetch;
  const s = { nom: "Carte graphique", recherche: "graphics card", precis: false };
  const coeur = hit(1, "heart, flowers, graphic, love, greeting card"), vraie = hit(2, "gpu, graphics card, computer", "gpu-graphics-card");
  ok((await trouverPhoto(s, { fetchImpl: faux({ hits: [coeur, vraie] }) }))?.id === "2", "bonne étiquette");
  ok((await trouverPhoto(s, { fetchImpl: faux({ hits: [coeur] }) }))?.source === "Wikimedia Commons", "encyclopédie plutôt que le cœur");
  const rtx = { nom: "Carte graphique NVIDIA GeForce RTX 3080", recherche: "RTX 3080", precis: true };
  ok(JSON.stringify(modelePrecis(rtx.nom)) === JSON.stringify({ modele: "NVIDIA GeForce RTX 3080", chose: "Carte graphique" }) && modelePrecis("Palais de l'Élysée") === null, "modèle");
  const f = (titre: string) => ({ query: { pages: [{ title: titre, index: 1, imageinfo: info }] } });
  const exact = await trouverPhoto(rtx, { fetchImpl: faux({ fichiers: f("File:NVIDIA GeForce RTX 3080 Founders Edition.jpg") }) }); ok(exact && !exact.general, "modèle exact");
  ok((await trouverPhoto(rtx, { fetchImpl: faux({ fichiers: f("File:NVIDIA GeForce RTX 2080.jpg") }) }))?.general === "Carte graphique", "autre modèle refusé"); ok((await trouverPhoto(rtx, { fetchImpl: faux({}) }))?.general === "Carte graphique", "recherche occupée");
});
Deno.test("« pas ça » : la photo déjà montrée n'est pas proposée de nouveau", async () => {
  const jpg = new Uint8Array(3000); jpg[0] = 0xff; jpg[1] = 0xd8;
  const h = (id: number) => ({ id, user: "u", pageURL: `https://pixabay.com/photos/gpu-${id}/`, largeImageURL: `https://pixabay.com/get/${id}.jpg`, tags: "gpu, graphics card" });
  const f = (async (u: string) => u.includes("pixabay.com/api") ? Response.json({ hits: [h(1), h(2)] }) : new Response(jpg)) as unknown as typeof fetch;
  const p = await trouverPhoto({ nom: "Carte graphique", recherche: "graphics card", precis: false }, { fetchImpl: f, exclure: new Set(["https://pixabay.com/photos/gpu-1/"]) }); ok(p?.id === "2", JSON.stringify(p?.page));
});
import { aVerifier, consigneVerification, sujetAVerifier } from "../_shared/recherche.ts";
Deno.test("ce qui se vérifie : liste, existence, chiffre, doute, origine ; pas la conversation ni le travail sur un texte", () => {
  for (const m of ["Donne moi le nom de toutes les centrale de Cote d'Ivoire", "Donne moi le nom de toutes les centrale electrique de Cote d'Ivoire", "Est ce que la centrale thermique Atinkou existe en cote d'ivoire", "Quelle est la capacité de la centrale de Soubré ?", "Liste les barrages du Ghana"]) ok(aVerifier(m, false) === "fait", `${m} → ${aVerifier(m, false)}`);
  ok(aVerifier("Tu es sûr que Atinkou a une capacité de 1200 MW ? Fais bien tes vérifications, est-ce que tu es sûr ?", true) === "doute", "doute");
  for (const m of ["Moi je veux savoir où est-ce que tu as pris cette information pour pouvoir dire que la capacité était de 1200 MW ?", "D'où vient ce chiffre ?", "quelles sont tes sources ?"]) ok(aVerifier(m, true) === "origine", `${m} → ${aVerifier(m, true)}`);
  for (const m of ["Donne-moi trois idées de repas rapides avec du riz", "Raconte une blague sur Abidjan", "Explique la photosynthèse", "Vérifie mon texte s'il te plaît", "Bonjour Aura", "Écris une lettre à la mairie d'Abidjan", "Donne-moi des idées de noms pour ma boutique à Bouaké"]) ok(aVerifier(m, true) === null, `${m} → ${aVerifier(m, true)}`);
  const q = ["Est ce que la centrale thermique Atinkou existe en cote d'ivoire", "Tu es sûr que Atinkou a une capacité de 1200 MW ?"];
  ok(/centrale thermique Atinkou/.test(sujetAVerifier("où as-tu pris cette information ?", "origine", q)), "sujet repris");
  ok(/N'écris aucun chiffre/.test(consigneVerification("fait", false)) && /n'invente ni source/i.test(consigneVerification("origine", true)) && consigneVerification(null, true) === "", "consignes");
});
import { etaitSourcee, fautChercher as chercheQ } from "../_shared/recherche.ts";
import { aRefaire as refaireQ, questionPanne } from "../_shared/medias.ts";
import { hostedChat, resetCatalog as videCatalogue } from "../_shared/heberge.ts";
Deno.test("conversation du 27/12 : reprise après une panne, vraie raison, origine sourcée, politesse anglaise", () => {
  const panne = "Votre application n'est pas terminée : les services d'IA gratuits…", h = [{ role: "user", content: "Oui, construis l’application" }, { role: "assistant", content: panne }];
  for (const m of ["repond", "continue", "Réessaie", "vas-y", "ok continue la construction"]) ok(refaireQ(m, h) === "Oui, construis l’application", m);
  ok(refaireQ("Réponds à ma mère qui demande l'heure", h) === null && refaireQ("continue", [{ role: "user", content: "a" }, { role: "assistant", content: "b" }]) === null, "pas de fausse reprise");
  ok(questionPanne("on construisait une application et tu tes arreter en route pourquoi ?", h) && questionPanne("et tu utilisais qu'elle server d'IA ?", h) && !questionPanne("Quelle est la capitale du Mali ?", h) && !questionPanne("pourquoi tu t'es arrêté ?", []), "raison");
  ok(etaitSourcee("Où as-tu pris ça ?", ["Oui, 390 MW [1]."]) && !etaitSourcee("où as-tu pris 1200 MW ?", ["Environ 1 200 MW.", "Non, 390 MW [2]."]), "origine");
  ok(!chercheQ("what are you doing ?") && !chercheQ("How are you?") && chercheQ("What is photosynthesis?"), "anglais");
});
Deno.test("délai passé au milieu d'un long travail : le début est gardé, la suite peut être demandée", async () => {
  Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); videCatalogue(); const enc = new TextEncoder();
  const f = (async (u: string, i?: RequestInit) => String(u).endsWith("/models") ? Response.json({ data: [{ id: "openai/gpt-oss-120b" }] }) : new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "x".repeat(900) } }] })}\n\n`)); i?.signal?.addEventListener("abort", () => c.error(i.signal!.reason)); } }))) as unknown as typeof fetch;
  try { const r = await hostedChat([{ role: "user", content: "code" }], () => {}, { fetchImpl: f, deadlineMs: 2500, timeoutMs: 2500 }); ok(r.coupe === true && r.text.length === 900, JSON.stringify({ ...r, text: r.text.length })); }
  finally { Deno.env.delete("GROQ_API_KEY"); videCatalogue(); }
});
Deno.test("photo : le portefeuille étiqueté « graphics card » ne passe pas ; clés de mémoire de 64 caractères", async () => {
  const jpg = new Uint8Array(3000); jpg[0] = 0xff; jpg[1] = 0xd8; const cles: string[] = [];
  const h = (id: number, p: string) => ({ id, user: "u", pageURL: `https://pixabay.com/photos/${p}-${id}/`, largeImageURL: `https://pixabay.com/get/${id}.jpg`, tags: "graphics card" });
  const f = (async (u: string) => u.includes("pixabay.com/api") ? Response.json({ hits: [h(1, "leather-wallet-business-cards-visa"), h(2, "graphics-card-computer-parts")] }) : new Response(jpg)) as unknown as typeof fetch;
  const p = await trouverPhoto({ nom: "carte graphique", recherche: "graphics card", precis: false }, { fetchImpl: f, memoire: { webMemoire: async (c) => { cles.push(c); return null; }, retenirWeb: async () => {} } });
  ok(p?.id === "2" && cles.every((c) => c.length === 64), JSON.stringify([p?.page, cles]));
});
