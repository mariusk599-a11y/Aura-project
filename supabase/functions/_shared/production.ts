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
Tu écris seulement le scénario : un autre outil crée ensuite les images, la voix et le montage. Ne réponds donc jamais que tu ne peux pas créer d'images ou de vidéos. Les personnages inventés, même réalistes, sont acceptés. Si la demande parle de plusieurs épisodes ou d'une série, écris seulement le premier épisode, complet. Si un film précède dans la conversation et que la personne veut l'épisode suivant, écris une NOUVELLE histoire avec les mêmes personnages : mêmes noms, et leur apparence_en recopiée mot pour mot. Si elle est vague, choisis toi-même l'histoire.
Écris un scénario court, original et captivant, prêt à être produit en ${scenes} scènes, avec une narration en ${langue}.
Réponds UNIQUEMENT par un objet JSON valide, sans texte autour, de la forme :
{"ok": true, "titre": "…", "resume": "une phrase", "personnages": [{"nom": "…", "apparence_en": "description visuelle précise EN ANGLAIS, identique d'une scène à l'autre"}],
 "scenes": [{"lieu": "…", "action": "ce qui se passe, en ${langue}", "narration": "texte lu par la voix off, en ${langue}, 1 à 3 phrases, 25 mots maximum", "image_en": "description EN ANGLAIS de l'image de la scène : décor, personnages (reprends leur apparence_en mot pour mot), action, cadrage, lumière", "recherche_en": "2 à 4 mots simples EN ANGLAIS pour retrouver une photo du même décor ou de la même action, sans nom propre"}]}
Si la demande vise un contenu sexuel, haineux, violent de façon choquante, une personne réelle identifiable, ou si elle n'est pas appropriée pour un public enfant alors qu'elle s'adresse à des enfants, réponds {"ok": false, "raison": "explication polie"}.
Règles : ${scenes} scènes exactement ; une histoire avec un début, un rebondissement et une fin ; pour les enfants, un message positif et un langage simple ; pour une publicité, un message clair et un appel à l'action à la fin ; personnages imaginaires uniquement ; vêtements unis, sans marque, numéro ni inscription ; la couleur des yeux figure dans apparence_en. Style visuel voulu : ${style}.`;

export function parseScenario(raw: string) {
  const m = /\{[\s\S]*\}/.exec(raw.replace(/```(json)?/gi, ""));
  const j = JSON.parse(m?.[0] ?? "{}");
  if (j?.ok === false && !refusFonde(String(j.raison ?? ""))) throw new Error("scénario refusé à tort");
  if (j?.ok === false) return { ok: false as const, raison: String(j.raison ?? "Je ne peux pas produire cette vidéo.").slice(0, 300) };
  const scenes = Array.isArray(j?.scenes) ? j.scenes.filter((s: Record<string, unknown>) => typeof s?.narration === "string" && typeof s?.image_en === "string").slice(0, 12) : [];
  if (!scenes.length) throw new Error("scénario illisible");
  return {
    ok: true as const, titre: String(j.titre ?? "Sans titre").slice(0, 120), resume: String(j.resume ?? "").slice(0, 300),
    personnages: (Array.isArray(j.personnages) ? j.personnages : []).slice(0, 6).map((p: Record<string, unknown>) => ({ nom: String(p.nom ?? "").slice(0, 60), apparence_en: String(p.apparence_en ?? "").slice(0, 300) })),
    scenes: scenes.map((s: Record<string, unknown>) => ({ lieu: String(s.lieu ?? "").slice(0, 120), action: String(s.action ?? "").slice(0, 400), narration: String(s.narration).slice(0, 400), image_en: String(s.image_en).slice(0, 900), ...(typeof s.recherche_en === "string" && s.recherche_en.trim() ? { recherche_en: s.recherche_en.trim().slice(0, 80) } : {}) })),
  };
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
