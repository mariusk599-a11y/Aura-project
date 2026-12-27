// Quotas : limites par personne et par jour, réglées dans la console (« Réglages »), et alertes avant qu'elles soient atteintes.
import { type Limit, LIMITS, type LimitKind, limitFor } from "./premium.ts";

/** Réponses plus légères données une fois la limite du jour atteinte. */
export const RESERVE_ECO: Limit = { free: 50, premium: 200, site: 600, sitePremium: 1000 };
export const SEUIL = 0.8;   // l'alerte part à 80 % : il reste le temps d'agir
export const NOMS: Partial<Record<LimitKind, string>> = { conversation: "Questions", oral: "Phrases à voix haute", image: "Images", prodimage: "Images de vidéos", scenario: "Scénarios et vidéos", vision: "Photos regardées", media: "Fichiers audio et vidéo", document: "Pages de documents traduites ou corrigées", web: "Recherches web" };
export type Regles = { minute?: number; limites?: Partial<Record<LimitKind, Partial<Limit>>>; /** Plafonds du mois : absents, rien n'est limité au mois. */ mois?: { free: number; premium: number; site: number } | null };
export type PlafondMois = NonNullable<Regles["mois"]>;
/** Plafond du mois, seulement si ses trois nombres sont lisibles. */
export function plafondMois(r: Regles | null | undefined): PlafondMois | null {
  const m = r?.mois, bon = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 10_000_000;
  return m && bon(m.free) && bon(m.premium) && bon(m.site) ? m : null;
}

/** Limite en vigueur : la valeur de la console, sinon celle du serveur. Une valeur illisible est ignorée. */
export function limiteEnVigueur(kind: LimitKind, regles: Regles | null | undefined, env?: (k: string) => string | undefined): Limit {
  const l = { ...(env ? limitFor(kind, env) : limitFor(kind)) }, r = regles?.limites?.[kind];
  if (r) for (const k of Object.keys(l) as (keyof Limit)[]) { const v = r[k]; if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 1_000_000) l[k] = v; }
  return l;
}
/** Ce qu'on dit à la personne : rien tant qu'il lui reste plus de 20 %. */
export const aPrevenir = (utilise: number, max: number): { reste: number; max: number } | null => utilise >= max * SEUIL ? { reste: Math.max(0, max - utilise), max } : null;

export interface Conso { type: LimitKind; nom: string; limites: Limit; total: number; personnes: number; record: number; proches: number; atteints: number; niveau: "ok" | "attention" | "atteint" }
/** Consommation du jour, sans jamais nommer personne : seulement des nombres. */
export function bilan(lignes: { key: string; n: number }[], regles: Regles | null, jour: string): Conso[] {
  return (Object.keys(NOMS) as LimitKind[]).map((type) => {
    const limites = limiteEnVigueur(type, regles), fin = `:${jour}`;
    const perso = lignes.filter((l) => l.key.startsWith(`${type}:user:`) && l.key.endsWith(fin)).map((l) => l.n), total = lignes.find((l) => l.key === `${type}:jour${fin}`)?.n ?? 0;
    const proches = perso.filter((n) => n >= limites.free * SEUIL && n < limites.free).length, atteints = perso.filter((n) => n >= limites.free).length;
    return { type, nom: NOMS[type]!, limites, total: Math.min(total, limites.site), personnes: perso.length, record: Math.max(0, ...perso), proches, atteints, niveau: total >= limites.site ? "atteint" : total >= limites.site * SEUIL ? "attention" : "ok" };
  });
}
export const estQuota = (k: string): k is LimitKind => k in LIMITS;
export function courrielAlerte(nom: string, total: number, max: number, site: string, periode: "jour" | "mois" = "jour") {
  const url = /^https:\/\//.test(site) ? site : "#";
  return { sujet: `Aura : ${nom.toLowerCase()} à ${Math.round((total / max) * 100)} % de la limite du ${periode}`, html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1c2433"><p>Bonjour,</p><p><b>${nom}</b> : ${total} utilisées sur ${max} pour tout le site ${periode === "mois" ? "ce mois-ci" : "aujourd'hui"}.</p><p>Quand la limite sera atteinte, ce service s'arrêtera jusqu'à minuit (temps universel). Vous pouvez la modifier dans la console, rubrique « Réglages ».</p><p><a href="${url}/admin#settings">Ouvrir les réglages</a></p></div>` };
}
