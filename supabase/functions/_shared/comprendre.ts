// Comprendre un message mal écrit (fautes, style SMS, écriture phonétique, mots collés), sans modèle et sans quota.
// Seuls les mots inconnus sont rapprochés d'un mot qu'Aura connaît : un message bien écrit n'est jamais modifié.
// Le résultat sert à choisir comment répondre (compétence, code, détresse) ; le modèle reçoit toujours le message d'origine.
import { SAVOIR } from "./competences_donnees.ts";
import { USUELS } from "./mots_usuels.ts";

export const plat = (t: string) => ` ${t.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;

/** Abréviations courantes des messages ; seulement celles qui n'ont qu'un sens. */
const ABREGES: Record<string, string> = Object.fromEntries(`stp:s il te plait|exam:examen|ke:que|ke tu me fe:que tu me fais|tu me fe:tu me fais|cite internet:site internet|cite web:site web|sit internet:site internet|sit web:site web|svp:s il vous plait|cmt:comment|cmnt:comment|kmt:comment|koman:comment|coman:comment|commen:comment|pk:pourquoi|pkoi:pourquoi|pq:pourquoi|prkoi:pourquoi|pourkoi:pourquoi|koi:quoi|kel:quel|kelle:quelle|ki:qui|keske:que|kesk:que|jveu:je veux|jveux:je veux|jve:je veux|jvoudrai:je voudrais|jvoudrais:je voudrais|jvx:je veux|chui:je suis|jsuis:je suis|jpeu:je peux|jpeux:je peux|jdoi:je dois|jdois:je dois|jcherche:je cherche|jcherch:je cherche|jai:j ai|jaimerai:j aimerais|jaimerais:j aimerais|tpeu:tu peux|tpeux:tu peux|vx:veux|veu:veux|veus:veux|peu tu:peux tu|peut tu:peux tu|pe tu:peux tu|voudrai:voudrais|vodrai:voudrais|bcp:beaucoup|qd:quand|kan:quand|ds:dans|avk:avec|avc:avec|pr:pour|ptit:petit|msg:message|rdv:rendez vous|tel:telephone|dvper:developper|ecri:ecris|ecrit moi:ecris moi|ecrie moi:ecris moi|fai:fais|fait moi:fais moi|fé moi:fais moi|fe moi:fais moi|fet moi:fais moi|fair:faire|fere:faire|aid moi:aide moi|ed moi:aide moi|aider moi:aide moi|don moi:donne moi|donner moi:donne moi|donn moi:donne moi|kom:comme|lettr:lettre|letre:lettre|entretient d embauche:entretien d embauche`
  .split("|").map((x) => x.split(":").map((y) => plat(y).trim())));
const COLLES = /^(fais|fait|aide|donne|ecris|ecrit|explique|montre|trouve|propose|redige|prepare|corrige|cree|code|dis|construis|construit)(moi|nous)$/;

/** Écriture selon le son : « kestion », « question » et « questions » donnent la même clé. */
export function son(mot: string): string {
  return mot.replace(/ph/g, "f").replace(/th/g, "t").replace(/(?<=.)(ent|es|e|s|x|t|d)$/, "").replace(/(ait|ais|ai|ei|er|ez|ee)$/, "e")
    .replace(/qu|q|ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/ch/g, "1").replace(/c/g, "k").replace(/g(?=[eiy])/g, "j").replace(/gu(?=[eiy])/g, "g")
    .replace(/eau|au/g, "o").replace(/ai|ei/g, "e").replace(/ti(?=on)/g, "si").replace(/y/g, "i").replace(/[ae][nm](?![aeiou])/g, "2").replace(/h/g, "").replace(/z/g, "s").replace(/(.)\1+/g, "$1");
}

/** Distance entre deux mots (ajout, oubli, remplacement ou inversion de deux lettres), arrêtée au-delà de `max`. */
export function ecart(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let avant: number[] = [], ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const n = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) {
      n[j] = Math.min(n[j - 1] + 1, ligne[j] + 1, ligne[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], avant[j - 2] + 1);
      min = Math.min(min, n[j]);
    }
    if (min > max) return max + 1;
    avant = ligne; ligne = n;
  }
  return ligne[b.length];
}

const VERBES = "comment aide aider donne redige rediger ecris ecrire trouve propose prepare preparer cree creer corrige corriger apprendre programme programmer construis construire developpe developper realise realiser fabrique fabriquer genere generer explique expliquer raconte conseille cherche pourquoi application logiciel site internet suicide suicider mourir";
type Index = { connus: Set<string>; parLettre: Map<string, string[]>; parSon: Map<string, string[]>; rang: Map<string, number> };
let index: Index | null = null;
function construire(): Index {
  const cibles = new Set(VERBES.split(" ")), connus = new Set(USUELS.split(" "));
  for (const s of Object.values(SAVOIR)) {
    for (const x of [...s.d, ...s.m]) for (const m of x[2]) for (const w of plat(m).trim().split(" ")) if (w.length > 3) cibles.add(w);
    for (const x of [...s.d.map((d) => `${d[1]} ${d[3]} ${d[4]} ${d[5]}`), ...s.m.map((m) => `${m[1]} ${m[3]}`)]) for (const w of plat(x).trim().split(" ")) connus.add(w);
  }
  const parLettre = new Map<string, string[]>(), parSon = new Map<string, string[]>(), rang = new Map<string, number>();
  let n = 0;
  for (const c of cibles) {
    connus.add(c); rang.set(c, n++);
    const l = son(c)[0] ?? "", k = son(c);
    parLettre.set(l, [...parLettre.get(l) ?? [], c]); parSon.set(k, [...parSon.get(k) ?? [], c]);
  }
  return { connus, parLettre, parSon, rang };
}

/** Un vrai mot (« saut », « salue ») : à ne pas prendre pour une faute de frappe. */
export const motConnu = (mot: string): boolean => (index ??= construire()).connus.has(mot);

export function corrigerMot(mot: string): string {
  const ix = index ??= construire();
  if (mot.length < 4 || /\d/.test(mot)) return mot;
  if ((ix.connus.has(mot) || ix.connus.has(mot.replace(/[sx]$/, "")))) return mot;
  // « secrétaire » commence par « secretair », déjà reconnu tel quel par les compétences.
  for (let n = 5; n < mot.length; n++) if (ix.rang.has(mot.slice(0, n))) return mot;
  // « damour », « lélasticité », « mécrire » : l'apostrophe oubliée.
  const colle = /^(qu|[dlmtsnj])([aeiouh].{3,})$/.exec(mot);
  if (colle && (ix.rang.has(colle[2]) || ix.rang.has(colle[2].replace(/s$/, "")))) return `${colle[1]} ${colle[2]}`;
  const k = son(mot);
  const memeSon = k.length >= 3 ? ix.parSon.get(k) ?? [] : [];
  const max = mot.length >= 7 ? 2 : 1;   // un mot de quatre lettres : seulement s'il lui en manque une (« vrus »)
  let choix = mot, note = Infinity;
  for (const c of new Set([...memeSon, ...ix.parLettre.get(k[0] ?? "") ?? []])) {
    if (c === mot) continue;
    const pareil = memeSon.includes(c), d = ecart(mot, c, pareil ? 4 : max);
    if (d > (pareil ? 4 : max) || (!pareil && (d === 2 && mot.length < 9 && c.slice(0, 3) !== mot.slice(0, 3) || c.length < 5 || (mot.length === 4 && c.length !== 5)))) continue;
    const x = d - (pareil ? 1.5 : 0) + (ix.rang.get(c) ?? 0) / 1e6;
    if (x < note) { note = x; choix = c; }
  }
  return choix;
}

/** Le message remis en mots connus, ou `null` s'il n'y avait rien à corriger. */
export function comprendre(message: string): string | null {
  const avant = plat(message.slice(0, 1500));
  // « suiiiiper » : une lettre répétée plus de deux fois est un effet d'écriture.
  let t = avant.replace(/([a-z])\1{2,}/g, "$1");
  for (let n = 3; n; n--) t = t.replace(n === 3 ? / ([a-z]+ [a-z]+ [a-z]+)(?= )/g : n === 2 ? / ([a-z]+ [a-z]+)(?= )/g : / ([a-z]+)(?= )/g, (s, m) => Object.hasOwn(ABREGES, m) ? ` ${ABREGES[m]}` : s);
  // Les paires qui se chevauchent (« peu tu ») sont relues une fois, décalées d'un mot.
  t = t.replace(/ ([a-z]+)(?= ([a-z]+) )/g, (s, a, b) => Object.hasOwn(ABREGES, `${a} ${b}`) ? ` ${ABREGES[`${a} ${b}`].split(" ")[0]}` : s);
  t = ` ${t.trim().split(" ").map((w) => { const c = COLLES.exec(w); return c ? `${c[1].replace(/^(fait|ecrit|construit)$/, (v) => ({ fait: "fais", ecrit: "ecris", construit: "construis" })[v]!)} ${c[2]}` : corrigerMot(w); }).join(" ")} `;
  return t === avant ? null : t;
}
