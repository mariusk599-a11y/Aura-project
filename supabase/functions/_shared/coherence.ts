/**
 * Étape 9 d'Aura Core : la réponse est relue comme un tout avant d'être remise. Ce qui est certain est réparé ici, sans modèle.
 * Le reste (ton mélangé, passage dans une autre langue, renvoi à un tableau absent) demande une réécriture, acceptée seulement si rien d'exact n'a bougé.
 */
import { langueMessage } from "./langue.ts";
import type { ChatMessage } from "./ollama.ts";

export type Incoherence = { type: "ton" | "langue" | "renvoi" | "annonce" | "numerotation" | "doublon" | "fin"; detail: string };
const plat = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Hors code, citations, tableaux et guillemets : ce qu'Aura dit elle-même. */
const parole = (t: string) => t.replace(/```[\s\S]*?(?:```|$)/g, "\n").replace(/^\s*[>|].*$/gm, "").replace(/`[^`\n]*`|«[^»]*»|"[^"\n]*"|“[^”]*”|\([^)\n]*\)/g, " ");
const morceaux = (t: string) => t.split(/(^```[\s\S]*?(?:^```\s*$|$(?![\s\S])))/m);
const NOMBRES = ["", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze"];
const CHOSES = "(?:idées?|exemples?|conseils?|astuces?|raisons?|étapes?|points?|avantages?|erreurs?|solutions?|options?|façons?|méthodes?|règles?|questions?|pistes?)";
const ANNONCE = new RegExp(`((?:[Vv]oici|[Vv]oilà) (?:les |mes |vos |tes )?)(\\d{1,2}|${NOMBRES.slice(2).join("|")})( (?:\\p{L}+ )?${CHOSES}(?!\\p{L})[^\\n]*:\\**[ \\t]*\\n+)((?:[ \\t]*(?:\\d{1,2}[.)]|[-*•])[ \\t]+[^\\n]*(?:\\n[ \\t]+[^\\n]*)*\\n*)+)`, "u");

/** Réparations certaines. `message` : un nombre voulu par la personne n'est jamais corrigé vers le bas. */
export function reparer(texte: string, message: string): { texte: string; faites: Incoherence[] } {
  const faites: Incoherence[] = [];
  const t = morceaux(texte).map((bout, k) => {
    if (k % 2) return bout;
    // 1, 2, 4 : la liste est renumérotée. Une liste qui repart à 1 est une autre liste.
    let n = 0; const lignes = bout.split("\n");
    for (let i = 0; i < lignes.length; i++) {
      const m = /^(\d{1,2})([.)])(\s+\S.*)$/.exec(lignes[i]);
      if (!m) { if (/^#{1,6}\s|^\*\*[^*]+\*\*:?\s*$/.test(lignes[i])) n = 0; continue; }
      const v = Number(m[1]);
      if (n > 0 && v > n + 1 && v <= n + 3) { lignes[i] = `${n + 1}${m[2]}${m[3]}`; faites.push({ type: "numerotation", detail: `${v} devient ${n + 1}` }); n++; } else n = v;
    }
    // La même idée écrite deux fois dans une liste.
    const vus = new Map<string, number>();
    let b = lignes.filter((l, i) => {
      const m = /^\s{0,3}[-*•]\s+(.{25,})$/.exec(l); if (!m) { if (/^#{1,6}\s/.test(l)) vus.clear(); return true; }
      const cle = plat(m[1]).replace(/[^a-z0-9]+/g, " ").trim();
      if (vus.has(cle) && !/^\s{2,}\S/.test(lignes[i + 1] ?? "")) { faites.push({ type: "doublon", detail: m[1].slice(0, 80) }); return false; }
      vus.set(cle, i); return true;
    }).join("\n");
    // « Voici 5 conseils : » suivi de 4 : le nombre annoncé devient le nombre réel, sauf si la personne en voulait 5.
    b = b.replace(ANNONCE, (tout, a: string, dit: string, suite: string, liste: string) => {
      const l = liste.split("\n"), num = l.filter((x) => /^\d{1,2}[.)]\s/.test(x)).length, puces = l.filter((x) => /^[-*•]\s/.test(x)).length, reel = num || puces, v = Number(dit) || NOMBRES.indexOf(dit);
      if (reel < 2 || reel === v || reel >= NOMBRES.length || new RegExp(`(?<![\\p{L}\\d])(?:${v}|${NOMBRES[v] ?? v})(?![\\p{L}\\d])`, "iu").test(message)) return tout;
      faites.push({ type: "annonce", detail: `${dit} annoncés, ${reel} donnés` });
      return `${a}${/\d/.test(dit) ? reel : NOMBRES[reel]}${suite}${liste}`;
    });
    return b;
  }).join("");
  return { texte: t, faites };
}

/** Ce qui reste à harmoniser. `redaction` : le texte demandé peut parler autrement qu'Aura (lettre, dialogue, traduction). */
export function incoherences(texte: string, o: { langue: string | null; redaction?: boolean; traduction?: boolean }): Incoherence[] {
  const out: Incoherence[] = [], p = parole(texte), fr = /^fr/i.test(o.langue ?? "fr");
  if (fr && !o.redaction && !o.traduction) {
    const s = plat(p), tu = (s.match(/(?<![a-z])(?:tu|toi|ton|ta|tes|t'(?=[a-z]))(?![a-z])/g) ?? []).length, vous = (s.match(/(?<![a-z])(?:vous|votre|vos)(?![a-z])/g) ?? []).length;
    if (Math.min(tu, vous) >= 2) out.push({ type: "ton", detail: `la réponse mélange « tu » et « vous » : garde partout ${tu > vous ? "« tu »" : "« vous »"}` });
  }
  if (!o.traduction && !o.redaction && o.langue) {
    const autre = p.split(/\n+/).map((l) => l.replace(/[*_#]/g, " ").trim()).find((l) => l.length >= 80 && !/https?:/.test(l) && (langueMessage(l) ?? o.langue) !== o.langue);
    if (autre) out.push({ type: "langue", detail: `ce passage n'est pas en ${o.langue} : « ${autre.slice(0, 80)} »` });
  }
  if (/(?<!\p{L})(?:tableau|schéma|graphique) (?:ci-dessous|suivant|ci-dessus|ci-après)(?!\p{L})/iu.test(p) && !/^\s*\|.*\|/m.test(texte) && !/```/.test(texte) && !/!\[/.test(texte)) out.push({ type: "renvoi", detail: "la réponse renvoie à un tableau ou un schéma qui n'y est pas : écris-le si ses données sont déjà dans la réponse, sinon retire ce renvoi" });
  const dernier = texte.trimEnd().split("\n").at(-1) ?? "";
  if (!/```\s*$/.test(texte.trimEnd()) && !/^\s*(?:[-*•]|\d+[.)]|\|)/.test(dernier) && /(?:[:,;]|(?<!\p{L})(?:et|ou|de|du|des|la|le|les|un|une|pour|avec|que))\s*$/iu.test(dernier)) out.push({ type: "fin", detail: `la réponse s'arrête au milieu d'une phrase : « ${dernier.slice(-80)} »` });
  return out;
}
export const messagesHarmoniser = (texte: string, defauts: Incoherence[], langue: string | null): ChatMessage[] => [
  { role: "system", content: `Tu relis la réponse d'un assistant avant sa remise. Récris-la en entier en réparant SEULEMENT les défauts indiqués. Garde à l'identique tout le reste : idées, ordre, titres, listes, nombres, noms, liens, numéros de sources entre crochets. N'ajoute aucun fait. Langue : ${langue ?? "celle de la réponse"}. Réponds par le texte réparé seul, sans commentaire.` },
  { role: "user", content: `Défauts :\n${defauts.map((d) => `- ${d.detail}`).join("\n")}\n\nRéponse à réparer :\n${texte}` },
];
const signes = (t: string, r: RegExp) => [...new Set(t.match(r) ?? [])].sort().join(" ");
/** Une harmonisation n'est gardée que si les nombres, les liens et les sources sont les mêmes, et la longueur voisine. */
export function fidele(avant: string, apres: string): boolean {
  const n = apres.trim().length / Math.max(1, avant.trim().length); if (n < 0.75 || n > 1.35) return false;
  const nombres = (t: string) => signes(t.replace(/^\s*\d{1,2}[.)]\s/gm, "").replace(/(\d)[\s\u00a0\u202f](?=\d{3})/g, "$1"), /\d+(?:[.,]\d+)?/g);
  return nombres(avant) === nombres(apres) && [/https?:\/\/[^\s)\]]+/g, /\[\d{1,2}\]/g].every((r) => signes(avant, r) === signes(apres, r)) && (avant.match(/^#{1,4}\s/gm) ?? []).length === (apres.match(/^#{1,4}\s/gm) ?? []).length;
}
