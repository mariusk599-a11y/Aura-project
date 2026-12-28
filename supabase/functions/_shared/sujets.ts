// Sujets à ajouter : quand aucune compétence ne correspond à un travail demandé, Aura note le sujet, jamais le message.
// Trois mots au plus, tous pris dans le vocabulaire des compétences : un nom, une adresse, un numéro ou un mot rare n'y entre pas.
// Aura ne crée rien seule : l'administrateur garde ou écarte chaque sujet dans la console.
import { plat, SAVOIR_MOTS } from "./sujets_vocabulaire.ts";

const VERBES: [RegExp, string][] = [
  [/^(?:ecris|ecrire|redige\w*)$/, "écrire"], [/^(?:prepare\w*)$/, "préparer"], [/^(?:organise\w*)$/, "organiser"], [/^(?:cree|creer|creez|fabrique\w*|construi\w*)$/, "créer"],
  [/^(?:fais|faire|faites)$/, "faire"], [/^(?:apprends|apprendre|enseigne\w*)$/, "apprendre"], [/^(?:choisi\w*)$/, "choisir"], [/^(?:repare\w*)$/, "réparer"], [/^(?:planifie\w*)$/, "planifier"], [/^(?:calcule\w*)$/, "calculer"],
];
const DEMANDE = / (?:ecris|ecrire|redige\w*|prepare|preparer|organise|organiser|cree|creer|fabrique\w*|construire|apprends|apprendre|enseigne|choisir|reparer|planifie\w*|calcule\w*|aide moi|aidez moi|fais moi|faites moi|comment (?:faire|je|on|puis|peut)) /;
/** Santé, intimité, violence, croyances, argent en difficulté, justice : rien n'est noté, même en trois mots. */
const INTIME = / (sante|malad\w*|medec\w*|medicament\w*|traitement\w*|douleur\w*|mal|sang|enceinte|grossesse|avort\w*|regles|vih|sida|cancer|depress\w*|suicid\w*|mourir|mort\w*|deces|deuil|drogue\w*|alcool\w*|sex\w*|amour\w*|amant\w*|infidel\w*|rupture|rompre|divorc\w*|viol\w*|frapp\w*|menac\w*|agress\w*|police|prison|plainte|avocat\w*|tribunal|juge\w*|dettes?|dieu|priere\w*|eglise|mosquee|relig\w*|musulm\w*|chretien\w*|politi\w*|vot\w*|parti|syndic\w*|handicap\w*|homosex\w*|gay|papiers|clandestin\w*|mot de passe|codes?) /;
const VIDES = new Set("pour avec dans sans plus moins tres bien mais donc comme tout tous toute toutes cette cela elle elles nous vous leur leurs mon mes ses son une des les aux par sur sous entre vers chez avoir etre fait faire faut veux voudrais peux peut dois doit aide aidez aider merci bonjour salut bonsoir besoin chose choses quelque quelques petit petite grand grande nouveau nouvelle simple simplement rapidement maintenant aujourd demain hier jour jours comment quoi quel quelle quels quelles pourquoi quand combien ici aussi alors encore mieux beaucoup personne personnes".split(" "));

/** Le sujet en quelques mots courants, ou null quand rien ne doit être noté. */
export function sujetANoter(message: string): string | null {
  const t = message.trim(); if (t.length < 12 || t.split(/\s+/).length > 40 || /```|https?:|@/.test(t)) return null;
  const p = plat(t); if (!DEMANDE.test(p) || INTIME.test(p)) return null;
  const mots = p.trim().split(" "), verbe = mots.map((m) => VERBES.find(([re]) => re.test(m))?.[1]).find(Boolean) ?? "faire";
  const l: string[] = [];
  for (const m of mots) {
    if (m.length < 4 || VIDES.has(m) || VERBES.some(([re]) => re.test(m))) continue;
    const connu = SAVOIR_MOTS().get(m); if (connu && !l.includes(connu)) l.push(connu);
    if (l.length === 3) break;
  }
  return l.length ? `${verbe} : ${l.join(", ")}`.slice(0, 80) : null;
}
