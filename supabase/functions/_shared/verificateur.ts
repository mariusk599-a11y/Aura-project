/**
 * Aura Verifier : contrôler le travail avant de le livrer. Il appartient à Aura : aucun modèle ne juge ici.
 * Chaque contrôle s'appuie sur une preuve indépendante : le calculateur, le journal des outils, la page elle-même, le fichier fabriqué.
 * Un modèle connecté peut refaire un passage ; son nouveau texte repasse alors les mêmes contrôles.
 */
import { evaluate } from "./calcul.ts";
import { anomalies, lireTables } from "./donnees.ts";

export type Controle = "execution" | "calculs" | "sources" | "fichier" | "demande" | "complet";
export type Etat = "ok" | "corrige" | "reserve";
export type Constat = { controle: Controle; etat: Etat };

/** Texte hors code, liens et formules : même longueur, donc mêmes positions que l'original. */
const masque = (t: string) => t.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`|https?:\/\/\S+|\$\$[\s\S]*?\$\$/g, (m) => m.replace(/[^\n]/g, "\u0001")).replace(/\*\*|__/g, "\u2060\u2060");

// ─── Calculs : toute égalité écrite est refaite par le calculateur ───
const N = "\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)*", U = "%|(?![xX](?![\\p{L}]))[\\p{L}€$][\\p{L}€$/.'’]*(?:[ \\u00a0](?![xX](?![\\p{L}]))\\p{L}+){0,2}", B = "[\\s\\u2060]", O = "[×xX*÷/+−–-]";
const TERME = `[(\\s\\u2060]{0,6}(?:${N})(?:${B}?(?:${U}))?[)\\s\\u2060]{0,6}`;
const EGALITE = new RegExp(`(${TERME}(?:${O}${TERME}){1,8})(=|≈)${B}{0,4}([-−]?(?:${N}))(?:${B}?(${U}))?`, "gu");
const JETON = new RegExp(`(${N})(?:${B}?(${U}))?|[()]|${O}`, "gu");
/** « 13.500 » : milliers ou décimales ? Les deux lectures sont essayées, une seule suffit pour ne rien reprocher. */
const lectures = (s: string): number[] => { const t = s.replace(/[\s\u00a0\u202f]/g, "").replace("−", "-"); return [...new Set([Number(t.replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", ".")), Number(t.replace(/,(?=\d{3}(?!\d))/g, "").replace(",", "."))])].filter(Number.isFinite); };
const unite = (u?: string) => (u ?? "").toLowerCase().replace(/[\s.\u00a0]/g, "").replace(/^(?:fcfa|cfa|xof|francs?|f)$/, "f").replace(/s$/, "");
export type Faux = { ecrit: string; expression: string; juste: string; debut: number; fin: number; nombres: number[] };

export function calculsFaux(texte: string): Faux[] {
  const out: Faux[] = []; let base = 0;
  for (const ligne of masque(texte).split("\n")) {
    if (ligne.length <= 1500 && /[=≈]/.test(ligne)) for (const m of ligne.matchAll(EGALITE)) {
      const [tout, gauche, signe, droite, ur] = m, avant = ligne.slice(0, m.index).trimEnd().at(-1) ?? "", apres = ligne.slice(m.index + tout.length);
      // Morceau d'une formule plus longue, équation avec une inconnue, puissance : rien n'est affirmé.
      if (/[\p{L}\d+−*×÷/^=(²³√_\\-]/u.test(avant) && !/[\p{L}]/u.test(avant) || /^[\p{L}\d]/u.test(tout) && /[\p{L}\d.,]/u.test(ligne[m.index - 1] ?? "") || /^[\s\u2060]*(?:[×*÷/^²³]|[+−-]\s*[\d(]|e\d)/u.test(apres) || /^[.,]?\d/.test(apres)) continue;
      const unites: string[] = [], nombres: string[] = []; let modele = "", plus = false;
      for (const j of gauche.matchAll(JETON)) {
        if (j[1]) { modele += `§${nombres.length}§`; nombres.push(j[1]); unites.push(unite(j[2])); }
        else { const o = j[0].replace(/[×xX]/, "*").replace("÷", "/").replace(/[−–]/, "-"); if (o === "+" || o === "-") plus = true; modele += o; }
      }
      const dites = [...new Set(unites.filter(Boolean))], res = unite(ur);
      if (dites.some((u) => /^[a-z]$/.test(u) && u !== "f") || /^(?:million|milliard|millier|k|m)/.test(res) || dites.some((u) => /^(?:million|milliard|millier|k$)/.test(u))) continue;
      if (plus && (dites.length > 1 || dites.includes("%") && unites.some((u) => u !== "%"))) continue;
      const colle = gauche.trim();   // heures (« 9 h 30 + 45 min »), « étape 1/3 », « 2x3+17 » (équation aplatie), addition en binaire
      if (plus && res && dites.length && !dites.includes(res) || /^\d+\/\d+$/.test(colle) && /\p{L}/u.test(avant) || plus && /\d[xX]\d/.test(colle) || [...nombres, droite].every((x) => /^[01]+$/.test(x))) continue;
      const change = res !== "" && dites.length > 0 && !dites.includes(res) && res !== "f";   // « 500 g × 4 = 2 kg »
      const lit = nombres.map(lectures); let juste: number | null = null, bon = false;
      for (const k of [0, 1]) {
        const v = evaluate(modele.replace(/§(\d+)§/g, (_, i) => `(${(lit[i][k] ?? lit[i][0]) / (unites[i] === "%" && res !== "%" ? 100 : 1)})`)); if (v === null) continue;
        juste ??= v;
        for (const r of lectures(droite)) {
          const dec = /[.,](\d+)$/.exec(droite)?.[1].length ?? 0, marge = Math.max((dec ? 1 : 0.51) * 10 ** -dec, Math.abs(v) * (signe === "≈" ? 0.02 : 0.001));
          const cibles = [v, ...(res === "%" ? [v * 100] : []), ...(change ? [1000, 100, 10, 60, 3600, 24, 7, 12].flatMap((f) => [v / f, v * f]) : [])];
          if (cibles.some((c) => Math.abs(c - r) <= marge)) bon = true;
        }
      }
      if (bon || juste === null) continue;
      const place = tout.lastIndexOf(droite), debut = base + m.index + place;
      const dec = Math.max(0, ...nombres.map((x) => /[.,](\d{1,2})$/.exec(x)?.[1].length ?? 0), Number.isInteger(juste) ? 0 : 2);
      const valeur = res === "%" && Math.abs(juste) <= 1 ? juste * 100 : juste;
      out.push({ ecrit: droite, expression: gauche.replace(/\u2060/g, "").trim(), juste: new Intl.NumberFormat("fr-FR", { maximumFractionDigits: Math.min(dec, 4) }).format(valeur).replace(/[\u202f\u00a0]/g, " "), debut, fin: debut + droite.length, nombres: lit.map((l) => l[0]) });
    }
    base += ligne.length + 1;
  }
  return out;
}
/** Total ou produit faux dans un tableau écrit par un modèle. */
export const tableauxFaux = (texte: string): string[] => lireTables(texte.replace(/```(?!fichier)[\s\S]*?(?:```|$)/g, "")).slice(0, 4).flatMap((t) => anomalies(t)).filter((a) => a.type === "Calcul faux" || a.type === "Total faux").slice(0, 5).map((a) => `ligne ${a.ligne}, ${a.colonne} : ${a.raison}`);

/** Un résultat isolé est remplacé sur place si tous ses nombres viennent de la personne : aucun modèle n'est utile. */
export function reparerCalculs(texte: string, dit: string): { texte: string; restants: Faux[]; repares: number } {
  const connus = new Set((dit.match(new RegExp(N, "g")) ?? []).flatMap(lectures)); let t = texte, repares = 0;
  for (const f of calculsFaux(texte).reverse()) {
    if (!f.nombres.every((n) => connus.has(n) || n === 100) || texte.split(new RegExp(`(?<![\\d.,])${f.ecrit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d])`)).length !== 2) continue;
    t = t.slice(0, f.debut) + f.juste + t.slice(f.fin); repares++;
  }
  return { texte: t, restants: calculsFaux(t), repares };
}
export const consigneCalculs = (f: Faux[], tableaux: string[]) => `Le calculateur exact d'Aura trouve des erreurs dans ta réponse :\n${[...f.slice(0, 6).map((x) => `- ${x.expression} = ${x.juste}, et non ${x.ecrit}`), ...tableaux.map((x) => `- tableau, ${x}`)].join("\n")}\nRécris toute la réponse avec les résultats justes, et corrige aussi ce qui en dépend. Ne parle pas de cette correction.`;

// ─── Exécution : une action annoncée doit figurer au journal des outils ───
export type Preuves = { outils: string[]; fichier: boolean; boutons: boolean };
const ACTIONS: { dit: RegExp; prouve: (p: Preuves) => boolean; vrai: (p: Preuves) => string }[] = [
  { dit: /(?<!\p{L})je (?:vous |te |t['’]|l['’]|lui |leur )?(?:l['’])?ai (?:bien )?(?:envoyé|transmis|expédié)(?:e|s|es)? [^.!?\n]{0,60}(?:e-?mail|courriel|sms|whatsapp|message)/iu, prouve: () => false, vrai: () => "Je ne peux pas envoyer de message à votre place : copiez le texte pour l'envoyer vous-même." },
  { dit: /(?<!\p{L})j['’]ai (?:bien )?(?:programmé|créé|ajouté|réglé|mis) [^.!?\n]{0,30}(?:rappel|alarme|rendez-vous|événement)/iu, prouve: () => false, vrai: () => "Je n'ai pas créé de rappel : notez-le dans votre téléphone." },
  { dit: /(?<!\p{L})(?:j['’]ai (?:bien )?(?:créé|généré|fabriqué|préparé|joint|exporté) [^.!?\n]{0,30}|(?:voici|vous pouvez (?:maintenant )?télécharger|cliquez (?:ici )?pour télécharger) (?:votre|ton) (?:\p{L}+ )?)(?:fichier|pdf|document word|classeur excel|pièce jointe)(?!\p{L})/iu, prouve: (p) => p.fichier, vrai: (p) => p.boutons ? "Les boutons **Word** et **PDF** sous ce message vous donnent le fichier." : "Je n'ai pas encore fabriqué le fichier." },
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:cherch|vérifi|consult|regard)(?:é|er) [^.!?\n]{0,25}(?:sur (?:internet|le web|le net|google)|en ligne)/iu, prouve: (p) => p.outils.some((o) => o === "chercher_web" || o === "lire_lien"), vrai: () => "" },
];
/** Une phrase qui annonce une action sans preuve est remplacée par ce qui est vrai. */
export function actionsFausses(texte: string, p: Preuves): { texte: string; n: number } {
  let n = 0;
  const net = texte.split(/(```[\s\S]*?(?:```|(?![\s\S]))|^>.*$)/m).map((bout, i) => i % 2 ? bout : bout.replace(/[^.!?\n]+[.!?]*(?: |(?=\n)|$)/g, (ph) => {
    if (/[«"“]/.test(ph)) return ph;   // paroles citées, modèle de lettre
    const a = ACTIONS.find((x) => x.dit.test(ph) && !x.prouve(p)); if (!a) return ph;
    n++; const v = a.vrai(p); return v ? `${/^\s*/.exec(ph)![0]}${v}${/ $/.test(ph) ? " " : ""}` : "";
  })).join("");
  return { texte: n ? net.replace(/\n{3,}/g, "\n\n").trim() : texte, n };
}

// ─── Sources : un lien que rien ne justifie doit au moins exister ───
const LIEN = /https?:\/\/[^\s<>()\[\]"'`|]+/g, net = (u: string) => u.replace(/[.,;:!?*»”]+$/, "");
const cle = (u: string) => net(u).replace(/^https?:\/\/(?:www\.)?/i, "").replace(/\/+$/, "").toLowerCase();
export function liensInconnus(texte: string, connus: string): string[] {
  const vus = new Set((connus.match(LIEN) ?? []).map(cle));
  return [...new Set((texte.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`/g, " ").match(LIEN) ?? []).map(net))].filter((u) => !vus.has(cle(u)) && !/^https?:\/\/(?:wa\.me|localhost|(?:www\.)?(?:example|exemple)\.)/i.test(u)).slice(0, 4);
}
/** Le lien mort disparaît, son texte reste. */
export const retirerLien = (texte: string, u: string): string => {
  const e = u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return texte.replace(new RegExp(`\\[([^\\]\\n]+)\\]\\(${e}\\)`, "g"), (_, t) => /^https?:/i.test(t) ? "(adresse à vérifier)" : t).replace(new RegExp(`<?${e}(?![\\w/])>?`, "g"), "(adresse à vérifier)");
};

// ─── Demande : nombre et forme voulus ───
const LETTRES: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20 };
const VOULU = new RegExp(`(?<!\\p{L})(?:donn|propos|cit|trouv|list|écri|ecri|fai|cré|cre|prépar|prepar|génèr|gener|invent|veux|voudrais)\\p{L}*[- ](?:moi |nous )?(?:\\p{L}+ )?(\\d{1,2}|${Object.keys(LETTRES).join("|")}) (?:\\p{L}+ )?(?:idées?|exemples?|conseils?|astuces?|noms?|titres?|questions?|raisons?|étapes?|slogans?|recettes?|avantages?|arguments?|exercices?|métiers?|villes?|pays|livres?|activités?|erreurs?|points?)(?!\\p{L})`, "iu");
const compter = (t: string) => {
  const l = t.replace(/```[\s\S]*?(?:```|$)/g, "").split("\n"), n = (r: RegExp) => l.filter((x) => r.test(x)).length;
  return Math.max(n(/^\s{0,3}(?:\*\*|#{1,4}\s*(?:\*\*)?)?\d{1,2}\s?[.)°]/), n(/^\s{0,1}[-*•]\s/), n(/^#{2,4}\s/), Math.max(0, n(/^\s*\|.*\|\s*$/) - 2));
};
/** Ce que la demande fixe clairement et que la réponse n'a pas. */
export function ecartsDemande(message: string, texte: string): string[] {
  const out: string[] = [], m = VOULU.exec(message);
  if (m && !/(?:au plus|maximum|au max|jusqu'à)/i.test(message)) { const v = Number(m[1]) || LETTRES[m[1].toLowerCase()], c = compter(texte); if (v >= 2 && v <= 30 && c >= 1 && c < v) out.push(`la personne demande ${v} éléments, la réponse en donne ${c} : ajoute seulement les ${v - c} qui manquent, dans la même forme`); }
  if (/(?<!\p{L})(?:en|sous forme (?:de|d['’]un)|dans un|avec un) tableau(?!\p{L})/iu.test(message) && !/^\s*\|?\s*:?-{3,}:?\s*\|/m.test(texte)) out.push("la personne demande un tableau et il n'y en a pas : écris-le, à partir de la réponse");
  return out;
}

// ─── Étapes incomplètes ───
export const estIncomplet = (texte: string, coupe: boolean): boolean => coupe || (texte.match(/^```/gm) ?? []).length % 2 === 1 || /(?<!\p{L})(?:à compléter plus tard|suite au prochain message|je continue dans le prochain message)(?!\p{L})/iu.test(texte);
export const RESERVE_CALCUL = "\n\n> ⚠️ **À vérifier :** un résultat de cette réponse ne correspond pas à mon calculateur. Refaites ce calcul avant de l'utiliser.";
