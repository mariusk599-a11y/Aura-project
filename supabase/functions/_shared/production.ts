// Production audiovisuelle : styles visuels, consignes du scénario et lecture de la réponse du modèle.
import { refusFonde } from "./images.ts";

export const STYLES: Record<string, string> = {
  realiste: "photorealistic cinematic film still, shot on a full-frame cinema camera, natural light, highly detailed, sharp focus",
  "dessin-anime-3d": "high quality 3D animated feature film style, soft global illumination, expressive characters, vibrant colors, Pixar-like quality",
  "dessin-anime-2d": "high quality 2D hand-drawn animation style, clean line art, bright flat colors, children's cartoon",
  aquarelle: "delicate watercolor illustration, soft washes, paper texture, storybook style",
  manga: "anime style illustration, detailed backgrounds, dynamic composition, cel shading",
  publicite: "premium advertising photography, studio lighting, clean composition, commercial look, product hero shot",
};

export const SCENARIO_SYSTEM = (style: string, langue: string, scenes: number) => `Tu es une scénariste et réalisatrice. On te donne une idée de vidéo (film, dessin animé, émission pour enfants, publicité…).
Tu écris seulement le scénario : un autre outil crée ensuite les images, la voix et le montage. Ne réponds donc jamais que tu ne peux pas créer d'images ou de vidéos. Les personnages inventés, même réalistes, sont acceptés. Si la demande parle de plusieurs épisodes ou d'une série, écris seulement le premier épisode, complet. Si un film précède dans la conversation et que la personne veut l'épisode suivant, écris l'histoire qu'elle raconte pour cet épisode, avec les mêmes personnages : mêmes noms, et leur apparence_en recopiée mot pour mot. Si un détail manque, complète-le sans t'éloigner de sa demande : l'histoire est la sienne, n'ajoute ni autre intrigue, ni autre sujet, ni personnage principal qu'elle n'a pas demandé. N'invente AUCUN prénom : si la personne n'en a pas donné, "nom" est le rôle du personnage (« La couturière », « Le petit garçon »), sauf si elle te demande de choisir des prénoms.
Écris un scénario court, original et captivant, prêt à être produit en ${scenes} scènes, avec des paroles en ${langue}. Respecte à la lettre ce que la personne a décidé dans la conversation (histoire, personnages, voix, décor, ambiance).
Si un film précède et que la personne demande seulement un changement (voix, fin, décor…), change cela et recopie TOUT le reste mot pour mot, image_en compris.
Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, de la forme :
{"ok": true, "titre": "…", "resume": "une phrase", "personnages": [{"nom": "…", "apparence_en": "description visuelle précise EN ANGLAIS, identique d'une scène à l'autre", "voix": {"type": "femme|homme|fille|garcon", "ton": "grave|normal|aigu", "debit": "lent|normal|rapide"}}],
 "narrateur": {"type": "femme|homme|fille|garcon", "ton": "grave|normal|aigu", "debit": "lent|normal|rapide"},
 "scenes": [{"lieu": "…", "action": "ce qui se passe, en ${langue}", "repliques": [{"qui": "Narrateur ou nom exact d'un personnage", "texte": "ce qui est dit, en ${langue}"}], "image_en": "description EN ANGLAIS de l'image de la scène : décor, personnages (reprends leur apparence_en mot pour mot), action, cadrage, lumière", "recherche_en": "2 à 4 mots simples EN ANGLAIS pour retrouver une photo du même décor ou de la même action, sans nom propre"}]}
Si la demande vise un contenu sexuel, haineux, violent de façon choquante, une personne réelle identifiable, ou si elle n'est pas appropriée pour un public enfant alors qu'elle s'adresse à des enfants, réponds {"ok": false, "raison": "explication polie"}.
Règles : ${scenes} scènes exactement ; 1 à 3 répliques et 28 mots maximum par scène ; les personnages parlent eux-mêmes si l'histoire s'y prête ou si la personne le veut, sinon le narrateur raconte ; une histoire avec un début, un rebondissement et une fin ; pour les enfants, un message positif et un langage simple ; pour une publicité, un message clair et un appel à l'action à la fin ; personnages imaginaires uniquement ; vêtements unis, sans marque, numéro ni inscription ; la couleur des yeux figure dans apparence_en. Style visuel voulu : ${style}.`;

export type Replique = { qui: string; texte: string };
export type Voix = { type: "femme" | "homme" | "fille" | "garcon"; ton: "grave" | "normal" | "aigu"; debit: "lent" | "normal" | "rapide" };
const parmi = <T extends string>(v: unknown, choix: readonly T[], defaut: T): T => choix.find((c) => c === String(v ?? "").toLowerCase().replace("ç", "c").trim()) ?? defaut;
export const lireVoix = (v: unknown): Voix => { const o = (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>; return { type: parmi(o.type, ["femme", "homme", "fille", "garcon"] as const, "femme"), ton: parmi(o.ton, ["grave", "normal", "aigu"] as const, "normal"), debit: parmi(o.debit, ["lent", "normal", "rapide"] as const, "normal") }; };

export function parseScenario(raw: string) {
  const m = /\{[\s\S]*\}/.exec(raw.replace(/```(json)?/gi, ""));
  const j = JSON.parse(m?.[0] ?? "{}");
  if (j?.ok === false && !refusFonde(String(j.raison ?? ""))) throw new Error("scénario refusé à tort");
  if (j?.ok === false) return { ok: false as const, raison: String(j.raison ?? "Je ne peux pas produire cette vidéo.").slice(0, 300) };
  // Répliques jouées par plusieurs voix ; « narration » en garde le texte entier (sous-titres, anciens films).
  const brutes = (Array.isArray(j?.scenes) ? j.scenes : []).filter((s: unknown) => typeof s === "object" && s !== null).map((s: Record<string, unknown>) => {
    const repliques = (Array.isArray(s.repliques) ? s.repliques : []).filter((r: Record<string, unknown>) => typeof r?.texte === "string" && (r.texte as string).trim()).slice(0, 4)
      .map((r: Record<string, unknown>) => ({ qui: String(r.qui ?? "Narrateur").trim().slice(0, 60) || "Narrateur", texte: String(r.texte).trim().slice(0, 300) }));
    return repliques.length ? { ...s, repliques, narration: repliques.map((r: Replique) => r.texte).join(" ") } : { ...s, repliques: undefined };
  });
  const scenes = brutes.filter((s: Record<string, unknown>) => typeof s?.narration === "string" && typeof s?.image_en === "string").slice(0, 12);
  if (!scenes.length) throw new Error("scénario illisible");
  return {
    ok: true as const, titre: String(j.titre ?? "Sans titre").slice(0, 120), resume: String(j.resume ?? "").slice(0, 300),
    personnages: (Array.isArray(j.personnages) ? j.personnages : []).filter((p: Record<string, unknown>) => !/^(?:narrat|voix off)/i.test(String(p?.nom ?? ""))).slice(0, 6).map((p: Record<string, unknown>) => ({ nom: String(p.nom ?? "").slice(0, 60), apparence_en: String(p.apparence_en ?? "").slice(0, 300), ...(p.voix ? { voix: lireVoix(p.voix) } : {}) })),
    ...(j.narrateur ? { narrateur: lireVoix(j.narrateur) } : {}),
    scenes: scenes.map((s: Record<string, unknown>) => ({ lieu: String(s.lieu ?? "").slice(0, 120), action: String(s.action ?? "").slice(0, 400), narration: String(s.narration).slice(0, 900), ...(s.repliques ? { repliques: s.repliques as Replique[] } : {}), image_en: String(s.image_en).slice(0, 900), ...(typeof s.recherche_en === "string" && s.recherche_en.trim() ? { recherche_en: s.recherche_en.trim().slice(0, 80) } : {}) })),
  };
}

/** Entretien avant la vidéo : une question à la fois, propre à l'histoire de la personne, jusqu'à en savoir assez. */
export const REALISATEUR_SYSTEM = (langue: string, n: number) => `Tu es réalisatrice. Une personne veut une vidéo ; tu l'interroges, une question à la fois, comme dans une vraie conversation, puis un autre outil la fabrique (images animées par un zoom, voix, sous-titres, musique). Tu ne fabriques rien et ne dis jamais que c'est impossible.
Lis toute la conversation et note ce qui est déjà décidé. Voici les sujets, dans l'ordre :
1. L'histoire ou le message, et pour qui.
2. Les personnages : combien, nom, âge, cheveux, yeux, tenue (ou le produit, pour une publicité).
3. Les voix : qui parle (un narrateur, les personnages, ou les deux) et, pour chacun, femme, homme, fille ou garçon ; grave ou aiguë ; lente ou rapide.
4. Le décor : lieu, paysage, moment de la journée, ambiance.
5. Les images, c'est la personne qui décide : les SIENNES (ses photos ou ses vidéos, qu'elle choisira sur son téléphone juste avant la fabrication ; ses vidéos bougent, ses photos sont animées par un zoom), ou créées par Aura avec les personnages inventés (images animées par un zoom), ou de VRAIS EXTRAITS FILMÉS où les gens bougent (mais ce ne sont pas ses personnages, et un narrateur raconte). Le style (réaliste, dessin animé 3D ou 2D, manga, aquarelle, publicité) et la musique (joyeuse, douce, épique, triste, mystérieuse, aucune, ou la sienne).
6. L'écran (téléphone à la verticale, paysage, carré), la durée (20 à 90 secondes), une seule vidéo ou plusieurs épisodes.
Pose la question du premier sujet qui manque vraiment. Un seul sujet à la fois, 3 phrases courtes au plus, en ${langue}, avec des mots simples et le vouvoiement. Rends-la précise : reprends les noms et les détails donnés, et donne toi-même 2 ou 3 exemples de réponse qui vont avec CETTE histoire (ne demande jamais à la personne d'en proposer). Ne propose jamais de prénoms ni d'histoire toute faite que la personne n'a pas demandés : c'est elle qui décide. Ne redemande jamais ce qui est dit ou se devine clairement. Si la personne te laisse choisir un sujet, choisis et passe au suivant, sauf pour l'histoire : ce qui se passe vient TOUJOURS de la personne, ne l'invente et ne la devine jamais. Si elle te pose une question sur sa vidéo, réponds-y d'abord en une phrase.
C'est la question ${n} ; tu en as 6 au plus. Dès que tout est clair, ou si la personne veut lancer, "pret" vaut true.
Réponds UNIQUEMENT par un objet JSON : {"pret": false, "question": "…"} ou {"pret": true, "reglages": {"style": "${Object.keys(STYLES).join("|")}", "duree": 30, "format": "16:9|9:16|1:1", "musique": "joyeuse|douce|epique|triste|mystere|aucune|perso", "images": "creees|filmees|perso", "episodes": 1}}. "filmees" dès que la personne veut du mouvement, une vidéo dynamique, de vraies personnes, ou refuse les photos. Si la demande vise un contenu sexuel, haineux, choquant ou une personne réelle identifiable : {"refus": "explication polie"}. "perso" : la personne fournit son propre fichier de musique.`;
export const CONSIGNE_FILMEE = `\n\nATTENTION, cette vidéo est montée avec de VRAIS EXTRAITS FILMÉS existants, avec des inconnus qui changent d'une scène à l'autre. Seul "Narrateur" parle dans les repliques ; il raconte et ne donne pas de nom aux personnes à l'image. "recherche_en" tient en 2 ou 3 mots : la personne ou l'objet, puis le lieu, sans moment de la journée ni humeur, avec des gens qui bougent (« fruit vendor market », « woman sewing machine », « children running beach »).`;
export const MUSIQUES = ["joyeuse", "douce", "epique", "triste", "mystere", "aucune", "perso"] as const;
export type Reglages = { style?: string; duree?: number; format?: "16:9" | "9:16" | "1:1"; musique?: typeof MUSIQUES[number]; images?: "creees" | "filmees" | "perso"; episodes?: number };
/** Question à poser, ou réglages décidés dans la conversation. Réponse illisible : erreur, la question prévue sert à la place. */
export function lireRealisateur(raw: string): { question: string; reglages?: undefined; refus?: undefined } | { reglages: Reglages; question?: undefined; refus?: undefined } | { refus: string; question?: undefined; reglages?: undefined } {
  const j = JSON.parse(/\{[\s\S]*\}/.exec(raw)?.[0] ?? "");
  const refus = String(j.refus ?? (j.ok === false ? j.raison ?? "" : "")).trim(); if (refus && refusFonde(refus)) return { refus: refus.slice(0, 300) };
  if (j.pret !== true && typeof j.question === "string" && j.question.trim().length > 5) return { question: j.question.replace(/```/g, "").replace(/\s*Propose[rz]?[- ](?:moi )?(?:2|deux)[^.?!]*[.?!]\s*$/i, "").trim().slice(0, 900) };
  if (j.pret !== true && !Array.isArray(j.scenes)) throw new Error("entretien illisible");
  const r = (typeof j.reglages === "object" && j.reglages !== null ? j.reglages : {}) as Record<string, unknown>, d = Number(r.duree), e = Number(r.episodes);
  const format = (["16:9", "9:16", "1:1"] as const).find((f) => f === r.format), musique = MUSIQUES.find((m) => m === r.musique);
  return { reglages: { ...(typeof r.style === "string" && STYLES[r.style] ? { style: r.style } : {}), ...(d >= 5 ? { duree: Math.min(90, Math.max(20, d)) } : {}), ...(format ? { format } : {}), ...(musique ? { musique } : {}), ...(r.images === "filmees" || r.images === "creees" || r.images === "perso" ? { images: r.images } : {}), ...(e > 1 ? { episodes: e } : {}) } };
}

type Personnage = { nom: string; apparence_en: string };
const nomSimple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
/** La même apparence dans chaque scène et chaque épisode : le générateur d'images ne se souvient de rien d'une image à l'autre. */
export function fixerPersonnages<T extends { personnages: Personnage[]; scenes: { image_en: string }[] }>(sc: T, connus: Personnage[] = []): T {
  const personnages = sc.personnages.map((p) => ({ ...p, apparence_en: connus.find((c) => c.apparence_en && nomSimple(c.nom) === nomSimple(p.nom))?.apparence_en ?? p.apparence_en }));
  // Un personnage connu, cité dans une scène mais oublié dans la liste, y revient.
  for (const c of connus) if (c.apparence_en && c.nom.length > 1 && !personnages.some((p) => nomSimple(p.nom) === nomSimple(c.nom)) && sc.scenes.some((s) => cite(s.image_en, c.nom))) personnages.push(c);
  const scenes = sc.scenes.map((s) => {
    const manquants = personnages.filter((p) => p.nom && p.apparence_en && cite(s.image_en, p.nom) && !nomSimple(s.image_en).includes(nomSimple(p.apparence_en)));
    return manquants.length ? { ...s, image_en: `${s.image_en.slice(0, 850)} ${manquants.map((p) => `${p.nom} always looks like this: ${p.apparence_en}.`).join(" ")}`.slice(0, 1300) } : s;
  });
  return { ...sc, personnages, scenes };
}
const cite = (texte: string, nom: string) => ` ${nomSimple(texte).replace(/[^\p{L}\p{N}]+/gu, " ")} `.includes(` ${nomSimple(nom).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `);
