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

import { demandePhotos, lireSujets } from "../_shared/photos.ts";
import { capaciteNiee, sansNegation } from "../_shared/verificateur.ts";
Deno.test("capacités mises en doute (discussion du 27/12) : Aura reçoit les faits au lieu de deviner", () => {
  for (const m of ["Pourquoi tu ne peux pas afficher d’image ici ?", "C’est faux tu peux bien le faire verifie bien", "Alors pourquoi tu as refuser de me l’envoyer ?", "Mais tu te trompe beaucoup sur tes possibilités tu devrais revoir ca", "Tu ne sais pas créer de vidéo ?", "Est-ce que tu peux afficher des images ici ?"]) {
    ok(parleDAura(m), m); ok(/s'affichent ici même/.test(consigneSoi(m, { memoire: true })), m);
  }
  for (const m of ["Tu peux faire une recherche sur le cacao ?", "Tu peux créer une image de lion ?", "Pourquoi mon téléphone ne peut pas afficher les images ?", "Peux-tu écrire un document sur les droits ?", "Tu peux chercher des images de lion ?", "Pourquoi il a refusé le document ?", "Tu sais faire du pain ?"]) ok(!parleDAura(m), m);
  ok(!/vraies photos/.test(consigneSoi("Tu ne peux pas afficher d'image ?", { memoire: true, photos: false })), "photos non branchées");
});
Deno.test("« trouve des images de… » : demande de vraies photos, distincte d'une création", () => {
  for (const m of ["Oui, essayez de trouver des images de cartes graphiques, des cartes de processeurs, de microprocesseurs que tu envoies", "Tu as des images a me presenter ?", "Montre-moi des photos de Bouaké", "cherche une photo de panneau solaire", "Find some pictures of a lion"]) ok(demandePhotos(m), m);
  for (const m of ["Crée une image de lion", "Range mes photos", "Trouve l'erreur dans ces images", "As-tu bien dormi ?", "Tu as vu cette photo ?", "Montre-moi le code", "Les images de cartes graphiques sont lourdes"]) ok(!demandePhotos(m), m);
  const j = lireSujets('{"ok":true,"sujets":[{"nom":"Carte](x)","recherche":"graphics card"},{"nom":"","recherche":"x"}]}'); ok(j.sujets.length === 1 && !/[\](]/.test(j.sujets[0].nom), JSON.stringify(j));
  ok(!lireSujets("non").sujets.length && lireSujets('{"ok":false,"raison":"Non."}').raison === "Non.", "refus");
});
Deno.test("une ancienne négation fausse n'est pas relue : elle se répétait de message en message", () => {
  const t = "Je suis désolé ; je ne peux pas télécharger ou afficher directement des images de cartes graphiques ou de micro‑processeurs dans cette interface. Je peux toutefois te décrire où les trouver :\n\n* **Cartes graphiques** : sites officiels NVIDIA.";
  ok(capaciteNiee(t), "niée"); const n = sansNegation(t); ok(!/je ne peux pas/.test(n) && /Phrase fausse retirée/.test(n) && /sites officiels NVIDIA/.test(n), n);
  ok(sansNegation("Un GPU affiche les images.") === "Un GPU affiche les images.", "intact");
});
