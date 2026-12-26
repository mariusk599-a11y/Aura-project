/**
 * Aura Router : choisir les bonnes ressources. Il appartient à Aura et ne demande rien à un modèle connecté.
 * `aiguiller` décide du métier (quel genre de travail) ; `ordonner` décide quels modèles l'exécutent, et dans quel ordre.
 * Les modèles connectés sont des exécutants : aucun ne choisit, et chacun peut être remplacé dans `fournisseurs.ts`.
 */
import type { Intention } from "./intention.ts";
import { type Provider, SERVEUR } from "./fournisseurs.ts";
import { type Bilan, meilleur } from "./mesures.ts";

export type Metier = "rapide" | "redaction" | "raisonnement" | "code";
export type Outil = "tableau" | "calcul" | "web" | "bibliotheque" | "image" | "document";
export type Effort = "low" | "medium" | "high";
export type Signaux = {
  message: string; intention: Intention; voix: boolean; allure?: string | null; choisi: boolean; reflexion: boolean;
  code: boolean; maquette: boolean; document: boolean; sante: boolean; decision: boolean; demarche: boolean; oeuvre: boolean; calcul: boolean;
  /** Nom, date, œuvre : un petit modèle s'y trompe. */ faitPrecis: boolean; /** Démarche ou actualité. */ delicat: boolean;
  effort: Effort; effortCourt: Effort; difficulte: number | null; degre?: number | null; outils: Outil[];
};
export type Route = { metier: Metier; raison: string; outils: Outil[];
  reglages: { metier: Metier; leger: boolean; autre: boolean; epargne: boolean; effort: Effort; temperature: number; maxTokens: number } };

/** Le texte à travailler est dans le message : il n'y a aucun fait à connaître. */
const TEXTE_FOURNI = /(?<!\p{L})(?:ce|cette|mon|ma|mes|ces) (?:\p{L}+ )?(?:textes?|phrases?|messages?|paragraphes?|lettres?|mails?|e-mails?|passages?)(?!\p{L})/iu;
const SUR_TEXTE = /(?<!\p{L})(?:corrige\p{L}*|reformule\p{L}*|r[ée]sum\p{L}*|raccourci\p{L}*|(?:erreurs?|fautes?) (?:dans|de|d['’]))/iu;
/** Tâches qu'un petit modèle rapide fait bien. */
const estLegere = (i: Intention): boolean => i.operations.length > 0 && i.operations.every((o) => o.tache === "conversation" ? o.sur >= 0.55 : o.sur >= 0.9 && (o.tache === "traduction" || o.tache === "resume" && TEXTE_FOURNI.test(o.texte)));
/** Traduire, corriger ou résumer un texte fourni : une recherche web n'apporte rien et use son quota. */
export const webInutile = (message: string, i: Intention, lien = false): boolean =>
  // Un lien donné est ouvert directement : le chercher en plus userait le quota pour rien.
  lien && !/(?<!\p{L})(?:compar\p{L}*|cherch\p{L}*|avis|fiable|arnaque|r[ée]cent\p{L}*|autres?)(?!\p{L})/iu.test(message) && message.replace(/\S*[\w-]\.[a-z]{2,}\S*/gi, " ").trim().split(/\s+/).length <= 15 ||
  TEXTE_FOURNI.test(message) && SUR_TEXTE.test(message) || i.operations.length > 0 && i.operations.every((o) => o.tache === "traduction" && o.sur >= 0.9);

export function aiguiller(s: Signaux): Route {
  const profond = s.allure === "approfondi", simple = s.effort === "low";
  const sensible = s.code || s.sante || s.decision || s.demarche || s.calcul || s.delicat || s.faitPrecis || s.oeuvre;
  const ops = s.intention.operations;
  const legere = !sensible && !s.document && !profond && simple && s.effortCourt === "low" && s.intention.complexite === 1 && s.message.length <= 1500 && estLegere(s.intention);
  const demandeRapide = s.allure === "rapide" && !s.code && !s.sante && simple && !s.faitPrecis && !s.delicat && s.effortCourt === "low";
  const [metier, raison]: [Metier, string] = s.code ? ["code", "programme à écrire"]
    : profond ? ["raisonnement", "réflexion demandée"]
    : s.effort === "high" ? ["raisonnement", "problème difficile"]
    : demandeRapide ? ["rapide", "rapidité demandée"]
    : legere ? ["rapide", ops[0].tache]
    : s.effort === "medium" || s.difficulte === 3 ? ["raisonnement", "plusieurs étapes"]
    : ["redaction", ops[0]?.tache ?? "demande courante"];
  return {
    metier, raison, outils: s.outils,
    reglages: {
      metier, leger: metier === "rapide", autre: s.allure === "autre",
      // Le modèle le plus fort a un petit quota du jour : une demande simple le laisse aux demandes difficiles.
      epargne: s.difficulte !== 3 && !profond && !s.code && !s.decision && !s.demarche && !s.oeuvre && !s.calcul && !s.sante && !s.faitPrecis && simple,
      effort: profond ? "high" : s.code || s.decision && !s.voix ? "medium" : s.effort,
      temperature: s.maquette ? 0.5 : s.code ? 0.2 : s.calcul ? 0.1 : s.degre ?? 0.6,
      maxTokens: s.code || s.document || profond && !s.choisi ? 4000 : s.reflexion ? 2800 : simple ? 1200 : 2000,
    },
  };
}

/** En dessous, le modèle le plus fort n'est plus pris pour une question simple tant qu'un autre peut répondre. */
export const GARDE_FORT = 25;
export type Etape = { p: Provider; noms: string[]; voulu?: "choix" | "ailleurs" };
export type Commande = {
  metier?: Metier; oral?: boolean; eco?: boolean; leger?: boolean; epargne?: boolean; autre?: boolean; effort?: Effort;
  choisi?: { fournisseur: string; modele: string }; seul?: boolean;
  liste: (p: Provider) => string[]; /** Réponses gratuites encore possibles aujourd'hui, si le service l'a dit. */ reste?: (cle: string) => number | null;
  metiersServeur?: string[]; /** Métiers confiés à un service payant. */ confies?: (id: string) => string[];
  /** Mesures réelles d'un modèle pour ce travail ; absentes ou trop peu nombreuses, l'ordre fixe est gardé. */ mesure?: (cle: string) => Bilan | null;
};
/** Le même modèle porte un préfixe différent selon le service : « openai/gpt-oss-120b », « @cf/openai/gpt-oss-120b ». */
const nomModele = (m: string) => m.split("/").at(-1)!.replace(/:free$/, "").toLowerCase();
export const memeModele = (a: string, b: string) => nomModele(a) === nomModele(b);
export const petit = (m: string) => /(^|[^\d])(20|1[0-9]|[1-9])b\b/i.test(m);
const FORT = /gpt-oss-120b/i, CODEUR = /coder|codestral|devstral/i;

/** Aptitude d'un modèle pour un métier : le plus petit nombre passe devant. À égalité, l'ordre des fournisseurs est gardé. */
function rang(metier: Metier | undefined, p: Provider, m: string, effort?: Effort): number {
  if (petit(m)) return 9;   // jamais avant un grand modèle : il se trompe sur les noms et les œuvres
  if (metier === "raisonnement" && effort === "high") return p.id === "groq" && /qwen/i.test(m) ? 1 : 0;   // chez Groq, celui-ci répond sans réfléchir
  if (metier === "code") return FORT.test(m) ? 0 : CODEUR.test(m) ? 1 : 2;
  return 0;
}

/** Les places que les mesures ne changent pas : petit modèle, service qui réutilise les conversations, modèle retenu pour les problèmes difficiles. */
const place = (c: Commande, p: Provider, m: string) => `${petit(m)}${p.id === "mistral" || p.id === "gemini"}${p.id === SERVEUR || Boolean(p.payant)}${c.metier === "raisonnement" ? rang(c.metier, p, m, c.effort) : ""}`;
/** Un modèle mesuré nettement meilleur remonte devant son voisin de même rang. */
function selonMesures(suite: Etape[], c: Commande): Etape[] {
  if (!c.mesure || c.eco) return suite;
  const l = suite.flatMap((e) => e.noms.map((m) => ({ p: e.p, m, b: c.mesure!(`${e.p.id}/${m}`), k: place(c, e.p, m) }))); let bouge = false;
  for (let i = 1; i < l.length; i++) for (let j = i; j > 0 && l[j].k === l[j - 1].k && meilleur(l[j].b, l[j - 1].b); j--) { [l[j - 1], l[j]] = [l[j], l[j - 1]]; bouge = true; }
  if (!bouge) return suite;
  const out: Etape[] = []; for (const { p, m } of l) if (out.at(-1)?.p === p) out.at(-1)!.noms.push(m); else out.push({ p, noms: [m] });
  return out;
}

/** Qui exécute, et dans quel ordre. Chaque suivant est un remplaçant : quota vide ou panne, il prend le relais. */
export function ordonner(actifs: Provider[], c: Commande): Etape[] {
  const parService = (garde: (m: string) => boolean, liste = c.liste) => actifs.map((p) => ({ p, noms: liste(p).filter(garde) }));
  const vides = (l: Etape[]) => l.filter((e) => e.noms.length);
  const avis = c.autre ? vides(parService((m) => !petit(m) && !/gpt-oss/i.test(m))) : [];
  // Un petit modèle ne sert qu'après les grands modèles de TOUS les services, sauf pour une demande légère.
  let suite = vides(c.leger ? actifs.map((p) => ({ p, noms: [...c.liste(p).filter((m) => !petit(m)), ...c.liste(p).filter(petit)] })) : [...parService((m) => !petit(m)), ...parService(petit)]);
  if (!c.leger && (c.metier === "code" || c.metier === "raisonnement")) {
    const plat = suite.flatMap((e) => e.noms.map((m) => ({ p: e.p, m, r: rang(c.metier, e.p, m, c.effort) }))).sort((a, b) => a.r - b.r);
    suite = [];
    for (const { p, m } of plat) if (suite.at(-1)?.p === p) suite.at(-1)!.noms.push(m); else suite.push({ p, noms: [m] });
  }
  if (c.eco) suite.sort((a, b) => Number(!a.noms.some(petit)) - Number(!b.noms.some(petit))).forEach((e) => e.noms.sort((a, b) => Number(!petit(a)) - Number(!petit(b))));
  suite = selonMesures(suite, c);
  // Demande simple : chez Groq, l'autre grand modèle répond d'abord. Presque épuisé, le plus fort passe après tous les autres services.
  if (c.epargne) for (const e of [...suite]) {
    const fort = e.p.id === "groq" ? e.noms.find((m) => FORT.test(m)) : undefined;
    if (!fort) continue;
    const autres = e.noms.filter((m) => m !== fort), reste = c.reste?.(`groq/${fort}`) ?? null;
    if (reste !== null && reste <= GARDE_FORT) { e.noms = autres; suite.push({ p: e.p, noms: [fort] }); if (!autres.length) suite.splice(suite.indexOf(e), 1); }
    else { const i = autres.findIndex((m) => !petit(m)); e.noms = [...autres.slice(0, i + 1), fort, ...autres.slice(i + 1)]; }
  }
  // À l'oral : les services qui ne réutilisent pas les conversations, puis Mistral et Gemini.
  if (c.oral) { const reserve = (e: Etape) => e.p.id === "mistral" || e.p.id === "gemini"; suite = [...suite.filter((e) => !reserve(e)), ...suite.filter(reserve)]; }
  // Le serveur propre à Aura passe devant pour les seuls métiers que l'administrateur lui confie ; sinon il reste dernier.
  const alui = (e: Etape) => e.p.id === SERVEUR, confie = Boolean(c.metier && c.metiersServeur?.includes(c.metier));
  if (suite.some(alui)) suite = confie ? [...suite.filter(alui), ...suite.filter((e) => !alui(e))] : [...suite.filter((e) => !alui(e)), ...suite.filter(alui)];
  // Un service payant ne sert qu'en dernier, sauf pour un métier que l'administrateur lui a confié.
  if (suite.some((e) => e.p.payant)) { const devant = (e: Etape) => Boolean(e.p.payant && c.metier && c.confies?.(e.p.id).includes(c.metier)); suite = [...suite.filter(devant), ...suite.filter((e) => !e.p.payant), ...suite.filter((e) => e.p.payant && !devant(e))]; }
  const pc = c.choisi && actifs.find((p) => p.id === c.choisi!.fournisseur);
  const ailleurs = pc && !c.seul ? vides(actifs.filter((p) => p !== pc).map((p) => ({ p, noms: [...new Set([...c.liste(p), ...(p.aussi ?? [])])].filter((m) => memeModele(m, c.choisi!.modele)) }))) : [];
  return [...(pc ? [{ p: pc, noms: [c.choisi!.modele], voulu: "choix" as const }] : []), ...ailleurs.map((e) => ({ ...e, voulu: "ailleurs" as const })), ...(c.seul ? [] : [...avis, ...suite])];
}
