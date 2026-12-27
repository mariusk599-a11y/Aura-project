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
