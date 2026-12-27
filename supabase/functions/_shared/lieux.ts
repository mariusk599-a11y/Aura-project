// Un lieu cité pour une ville doit être situé dans cette ville par la source. Une page qui parle de tout un pays range chaque lieu
// sous sa propre ville : ce contrôle retire d'une réponse sur X ce que les sources ne rattachent qu'à un autre endroit.
import { paysConcerne } from "./pays.ts";

const net = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2010-\u2015]/g, "-").replace(/[’`]/g, "'").toLowerCase();
const VISITE = /(?<!\p{L})(?:voir|visit\p{L}*|que faire|quoi faire|d[ée]couvrir|activit[ée]s?|sites?|monuments?|mus[ée]es?|lieux|endroits?|sorties?|sortir|se promener|tourist\p{L}*|incontournables?|things to do|what to (?:see|do)|places?|attractions?|landmarks?)(?!\p{L})/iu;
const A_LIEU = /(?<!\p{L})(?:à|a|au|aux|in|at)\s+((?:\p{L}[\p{L}'’-]{2,})(?:\s+\p{Lu}[\p{L}'’-]+){0,2})/giu;
const COMMUNS = /^(?:parcs?|national\p{L}*|lacs?|mus[ée]es?|grande?s?|march[ée]s?|places?|palais|basilique|mosqu[ée]e|cath[ée]drale|[ée]glise|for[êe]t|jardins?|plages?|ville|quartier|centre|monuments?|fondation|visite[rz]?|d[ée]couvr\p{L}*|explor\p{L}*|admire\p{L}*|observ\p{L}*|profite\p{L}*|pour|vous|dans|avec|cette|the|visit|see|park|lake|museum|market|great|mosque|enfin|aussi|puis|autre)$/iu;

/** Ville visée par « que voir à X ? », seulement si une source en parle dans son titre ou dans une de ses parties ; null pour un pays entier. */
export function lieuDemande(message: string, sources: { titre: string; texte: string }[]): string | null {
  if (!VISITE.test(message)) return null;
  for (const [, brut] of [...message.matchAll(A_LIEU)].reverse()) {
    const x = brut.replace(/['’-]+$/, ""), n = net(x), p = paysConcerne(x);
    if (p && net(p.nom) === n) continue;
    if (sources.some((s) => new RegExp(`(?<![\\p{L}])${n.replace(/[^\p{L}\p{N} '-]/gu, "")}(?![\\p{L}])`, "u").test(net(s.titre)))) return x;
  }
  return null;
}
const parties = (t: string) => t.split(/(?=(?:^|\s)#{1,4}\s)|\[(?:\.\.\.|…)\]/);

/** Retire les lieux que les sources ne situent qu'ailleurs. Une phrase qui dit elle-même où se trouve le lieu est laissée. */
export function lieuxAilleurs(reponse: string, message: string, sources: { titre: string; texte: string }[]): { texte: string; retires: string[] } {
  const x = lieuDemande(message, sources), retires: string[] = [];
  if (!x) return { texte: reponse, retires };
  const nx = net(x), morceaux = sources.flatMap((s) => net(s.titre).includes(nx) ? [{ ici: true, t: net(s.texte) }] : parties(s.texte).map((p) => ({ ici: net(p).includes(nx), t: net(p) })));
  const ailleurs = (item: string) => {
    const mots = [...item.matchAll(/\p{Lu}[\p{L}]{3,}/gu)].map((m) => m[0]).filter((m) => !COMMUNS.test(m) && !nx.includes(net(m)));
    const vus = mots.map((m) => morceaux.filter((p) => new RegExp(`(?<!\\p{L})${net(m)}(?!\\p{L})`, "u").test(p.t)));
    return vus.some((v) => v.length) && vus.every((v) => !v.some((p) => p.ici));
  };
  const situe = (t: string) => /\d\s*(?:km|kilom|heures?|minutes?)/i.test(t) || [...t.matchAll(/(?<!\p{L})(?:à|près d[e'’]|vers|in|near)\s*(\p{Lu}[\p{L}'’-]+)/gu)].some((m) => !nx.includes(net(m[1])));
  const lignes = reponse.split("\n").map((ligne) => {
    if (/^\s*(?:[-*•]|\d+[.)])\s+/.test(ligne)) {
      const titre = /\*\*(.+?)\*\*/.exec(ligne)?.[1] ?? ligne.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").split(/[:(–—.]/)[0];
      if (ailleurs(titre) && !situe(ligne)) { retires.push(titre.trim()); return null; }
      return ligne;
    }
    // Énumération dans une phrase : « A, B et C ». L'élément mal situé sort, la phrase est refermée proprement.
    return ligne.replace(/[^.!?]+/g, (phrase) => {
      const fin = /(?:\s*(?:\*\*|\[\d{1,2}\]))*\s*$/.exec(phrase)![0], corps = phrase.slice(0, phrase.length - fin.length), els = corps.split(/(,\s*(?:(?:et|ou|ainsi que|and)\s+)?|\s+(?:et|ainsi que|and)\s+)/);
      if (els.length < 3 || situe(corps.slice(els[0].length))) return phrase;
      const items = els.filter((_, i) => i % 2 === 0), gardes = items.filter((i, k) => k === 0 || !ailleurs(i));
      if (gardes.length === items.length) return phrase;
      retires.push(...items.filter((i) => !gardes.includes(i)).map((i) => i.trim()));
      const et = /\band\b/.test(corps) ? " and " : " et ";
      return (gardes.length > 1 ? gardes.slice(0, -1).map((g) => g.trimEnd()).join(", ") + et + gardes.at(-1)!.trimStart() : gardes[0]) + fin;
    });
  });
  return retires.length ? { texte: lignes.filter((l) => l !== null).join("\n"), retires } : { texte: reponse, retires };
}
