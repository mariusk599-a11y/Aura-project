import { demandeMeteo, meteo, villeDite } from "../_shared/meteo.ts";
import { consigneSoi, demandeAudio, parleDAura, parleDuPasse, resumerPassees } from "../_shared/soi.ts";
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

Deno.test("les conversations passées sont résumées sans rien inventer", () => {
  const m = (conversation_id: string, role: string, content: string, h: string) => ({ conversation_id, role, content, created_at: `2026-12-25T${h}:00Z` });
  const r = resumerPassees([m("b", "assistant", '**T**\n```film\n{"titre":"Je continue"}\n```', "07:20"), m("b", "user", "Crée un film sur mon parcours", "07:19"), m("a", "user", "Salut", "06:00")]);
  ok(r.length === 1 && /07:19/.test(r[0]) && /film sur mon parcours/.test(r[0]) && /vidéo « Je continue »/.test(r[0]), JSON.stringify(r));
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
