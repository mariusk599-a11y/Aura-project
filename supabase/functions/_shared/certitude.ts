/**
 * « Sûr, à vérifier, inconnu » : une seule ligne sous une réponse qui s'appuie sur une recherche.
 * Le degré vient des sources lues, jamais de l'avis du modèle. Texte expliqué : docs/CERTITUDE.md.
 */
import type { Juge } from "./jugement.ts";

export type Lue = Pick<Juge, "niveau" | "copieDe" | "ans"> & { interesse?: unknown; /** Site de l'organisme dont parle la question. */ sien?: boolean; texte: string };
export type Degre = { sur: string[]; aVerifier: string[]; inconnu: string[] };
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'").replace(/[\u00a0\u202f]/g, " ");
/** « 40 000 FCFA », « 40.000 F CFA » et « 40000 francs » s'écrivent pareil ici. */
const uni = (t: string) => plat(t).replace(/(\d)[ .](?=\d{3}(?!\d))/g, "$1").replace(/(\d),(\d)/g, "$1.$2").replace(/(\d)\s*(?:f\s?cfa|fcfa|xof|francs?(?: cfa)?|f)(?![a-z])/g, "$1 f").replace(/(\d)\s*(?:€|euros?|eur)(?![a-z])/g, "$1 eur").replace(/(\d)\s*(?:\$|dollars?|usd)(?![a-z])/g, "$1 usd").replace(/(\d)\s*(?:%|pour ?cent)/g, "$1 %").replace(/(\d)\s*(?:h|heures?)(?![a-z])/g, "$1 h").replace(/(\d) ?(jour|semaine|an|annee|kilometre|metre|habitant|million|milliard)s?(?![a-z])/g, "$1 $2").replace(/(\d)er (?=[a-z])/g, "$1 ");
const MOIS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const FAIT = new RegExp(`(?<![\\d.,/\\[])\\d+(?:[ \\u00a0\\u202f.]\\d{3})*(?:,\\d+)?(?:er)?[ \\u00a0\\u202f]?(?:(?:millions?|milliards?)(?: (?:de |d['’])(?:francs?(?: CFA)?|FCFA|F ?CFA|euros?|dollars?|habitants?))?|F ?CFA|FCFA|XOF|francs?(?: CFA)?|F|€|euros?|\\$|dollars?|%|jours?(?: ouvrables| ouvrés)?|semaines?|mois|ans?|années?|heures?|h|km|kilomètres?|habitants?|(?:${MOIS})(?: \\d{4})?)(?![\\p{L}\\d])`, "giu");
const AVEU = /(?:je n['’]ai (?:pas|rien) trouvé|je n['’]ai trouvé aucune?|n['’](?:est|a) pas (?:été )?(?:précisée?|indiquée?|communiquée?|publiée?))\s*(?:(?:de |d['’]|sur |concernant )?)([^.!?\n]{4,90})?/giu;

/** Chaque chiffre important de la réponse, classé selon les sources qui le portent vraiment. */
export function degres(texte: string, sources: Lue[], o: { change: boolean; dit: string }): Degre {
  const net = texte.replace(/```[\s\S]*?(?:```|$)/g, ""), dit = uni(o.dit), lues = sources.map((s) => ({ ...s, t: uni(s.texte) })), d: Degre = { sur: [], aVerifier: [], inconnu: [] }, vus = new Set<string>();
  // Le même chiffre peut parler d'autre chose : un mot important de la phrase doit se lire à côté de lui dans la source.
  const mots = (t: string) => [...new Set((plat(t).match(/[a-z]{5,}/g) ?? []).map((x) => x.slice(0, 5)))].filter((x) => !/^(?:envir|moins|entre|jours|jour|semai|annee|franc|euros|dolla|milli|avant|apres|compt|selon|coute|heure)/.test(x));
  const phrase = (i: number) => { const a = Math.max(...[".", "!", "?", "\n"].map((c) => net.lastIndexOf(c, i - 1))) + 1, z = net.slice(i).search(/[.!?](?:\s|$)|\n/); return net.slice(a, z < 0 ? undefined : i + z); };
  const parle = (t: string, r: RegExp, cles: string[]) => { for (const x of t.matchAll(new RegExp(r.source, "g"))) { const autour = t.slice(Math.max(0, x.index - 200), x.index + 200); if (!cles.length || cles.some((c) => autour.includes(c))) return true; } return false; };
  for (const m of net.matchAll(FAIT)) {
    const ecrit = m[0].trim(), cle = uni(ecrit).trim(); if (vus.has(cle)) continue; vus.add(cle);
    const cherche = new RegExp(`(?<![\\d.,])${cle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[a-z])`); if (cherche.test(dit)) continue;   // ses propres chiffres
    const cles = mots(`${phrase(m.index)} ${o.dit}`), tous = lues.filter((s) => parle(s.t, cherche, cles)), portent = tous.filter((s) => s.niveau !== "faible"), recent = (s: Lue) => !o.change || (s.ans === null ? s.niveau === "officiel" : s.ans <= 2);
    const officiel = portent.some((s) => s.niveau === "officiel" && recent(s)), independantes = portent.filter((s) => !s.copieDe && !s.interesse && recent(s)).length;
    if (officiel || independantes >= 2) { d.sur.push(ecrit); continue; }
    // Constaté le 28/12/2026 : « À vérifier : 20 ans » sous une durée écrite sur le site de l'entreprise elle-même. Elle est citée : pas d'étiquette, sauf si ce chiffre change.
    if (!o.change && tous.some((s) => s.sien)) continue;
    d.aVerifier.push(o.change ? ecrit : `${ecrit} (${portent.length ? "une seule source" : tous.length ? "source peu sûre" : "absent de mes sources"})`);
  }
  for (const m of net.matchAll(AVEU)) { const q = m[1]?.replace(/\[\d+\]|[*_`]/g, "").trim(); if (q && d.inconnu.length < 2) d.inconnu.push(q.length > 60 ? `${q.slice(0, 60).replace(/\s+\S*$/, "")}…` : q); }
  return d;
}
const liste = (l: string[]) => `${l.slice(0, 3).join(", ")}${l.length > 3 ? ` et ${l.length - 3} autre${l.length > 4 ? "s" : ""}` : ""}`;
/** Une ligne, ou rien : une information stable et bien confirmée n'a pas besoin d'étiquette. */
export function direCertitude(d: Degre, change: boolean): string {
  if (!d.aVerifier.length && !d.inconnu.length && !(change && d.sur.length)) return "";
  return `\n\n${[d.sur.length ? `**Sûr :** ${liste(d.sur)}` : "", d.aVerifier.length ? `**À vérifier :** ${liste(d.aVerifier)}` : "", d.inconnu.length ? `**Inconnu :** ${d.inconnu.join(", ")}` : ""].filter(Boolean).join(" · ")}`;
}
