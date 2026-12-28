/**
 * Aura Verifier : contrôler le travail avant de le livrer. Il appartient à Aura : aucun modèle ne juge ici.
 * Chaque contrôle s'appuie sur une preuve indépendante : le calculateur, le journal des outils, la page elle-même, le fichier fabriqué.
 * Un modèle connecté peut refaire un passage ; son nouveau texte repasse alors les mêmes contrôles.
 */
import { evaluate } from "./calcul.ts";
import { anomalies, lireTables } from "./donnees.ts";
import { dureeParole, motsVoulus } from "./conseils.ts";
// @ts-ignore module partagé avec le navigateur
import { unfaithfulParts } from "../../../web/src/local-ai.js";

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
export const lectures = (s: string): number[] => { const t = s.replace(/[\s\u00a0\u202f]/g, "").replace("−", "-"); return [...new Set([Number(t.replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", ".")), Number(t.replace(/,(?=\d{3}(?!\d))/g, "").replace(",", "."))])].filter(Number.isFinite); };
const unite = (u?: string) => (u ?? "").toLowerCase().replace(/[\s.\u00a0]/g, "").replace(/^(?:fcfa|cfa|xof|francs?|f)$/, "f").replace(/(?<=.)s$/, "");
export type Faux = { ecrit: string; expression: string; juste: string; debut: number; fin: number; nombres: number[] };

// « 80 × 0,75 = 80 − 18 = 62 » : chaque morceau se tient, mais pas la chaîne. « 90 km/h × 2 h 30 = 270 km » : durée mal comptée.
const COTE = `(${N})${B}?(${U})?${B}{0,3}(${O})${B}{0,3}(${N})${B}?(${U})?`, CHAINE = new RegExp(`${COTE}${B}{0,3}=${B}{0,3}${COTE}${B}{0,3}=${B}{0,3}(${N})(?:${B}?(${U}))?`, "gu");
const TRAJET = new RegExp(`(${N})${B}?km/h${B}{0,3}[×xX*]${B}{0,3}(\\d{1,2})${B}?h(?:eures?)?(?:${B}?(\\d{2})(?:${B}?min\\p{L}*)?)?${B}{0,3}=${B}{0,3}(${N})${B}?km(?![\\p{L}/])`, "gu");
function enchaines(ligne: string): Faux[] {
  const out: Faux[] = [], ecrire = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n).replace(/[\u202f\u00a0]/g, " ");
  const seul = (m: RegExpMatchArray) => !/[\p{L}\d+−*×÷/^=(²³√_\\)-]$/u.test(ligne.slice(0, m.index).trimEnd()) && !/^[\s\u2060]*[×*÷/^²³+=−–(\d-]|^[.,]?\d/u.test(ligne.slice(m.index! + m[0].length));
  for (const m of ligne.matchAll(CHAINE)) {
    const u = [m[2], m[5], m[7], m[10], m[12]].map(unite), dites = new Set(u.filter((x) => x && x !== "%"));
    if (!seul(m) || dites.size > 1 || [m[1], m[4], m[6], m[9], m[11]].some((x) => lectures(x).length !== 1)) continue;
    const val = (x: string, un: string) => lectures(x)[0] / (un === "%" ? 100 : 1), faire = (a: number, o: string, b: number) => /[×xX*]/.test(o) ? a * b : /[÷/]/.test(o) ? a / b : o === "+" ? a + b : a - b;
    const a = val(m[1], u[0]), b = val(m[4], u[1]), un = faire(a, m[3], b), deux = faire(val(m[6], u[2]), m[8], val(m[9], u[3])), fin = val(m[11], u[4]);
    if (![un, deux].every(Number.isFinite) || (u[1] === "%" || u[3] === "%") && /[+−–-]/.test(m[3] + m[8]) || Math.abs(deux - fin) > 0.01 * Math.abs(fin) || Math.abs(un - fin) <= Math.max(1, 0.02 * Math.abs(un))) continue;
    const debut = m.index! + m[0].indexOf("=") + 1, vide = /^[\s\u2060]*/.exec(ligne.slice(debut))![0].length;
    out.push({ ecrit: ligne.slice(debut + vide, m.index! + m[0].length), expression: m[0].slice(0, m[0].indexOf("=")).replace(/\u2060/g, "").trim(), juste: `${ecrire(u[4] === "%" ? un * 100 : un)}${m[12] ? ` ${m[12]}` : ""}`, debut: debut + vide, fin: m.index! + m[0].length, nombres: [a, b] });
  }
  for (const m of ligne.matchAll(TRAJET)) {
    const v = lectures(m[1]), d = lectures(m[4]), h = Number(m[2]) + Number(m[3] ?? 0) / 60; if (!seul(m) || v.length !== 1 || Number(m[3] ?? 0) > 59 || d.some((x) => Math.abs(x - v[0] * h) <= Math.max(1, 0.02 * v[0] * h))) continue;
    const debut = m.index! + m[0].lastIndexOf(m[4]);
    out.push({ ecrit: m[4], expression: m[0].slice(0, m[0].indexOf("=")).replace(/\u2060/g, "").trim(), juste: ecrire(v[0] * h), debut, fin: debut + m[4].length, nombres: [v[0], Number(m[2]), ...(m[3] ? [Number(m[3])] : [])] });
  }
  return out;
}

export function calculsFaux(texte: string): Faux[] {
  const out: Faux[] = []; let base = 0;
  for (const ligne of masque(texte).split("\n")) {
    if (ligne.length <= 1500 && /[=≈]/.test(ligne)) for (const m of ligne.matchAll(EGALITE)) {
      const [tout, gauche, signe, droite, ur] = m, avant = ligne.slice(0, m.index).trimEnd().at(-1) ?? "", apres = ligne.slice(m.index + tout.length);
      // Morceau d'une formule plus longue, équation avec une inconnue, puissance : rien n'est affirmé.
      if (/[\p{L}\d+−*×÷/^=(²³√_\\-]/u.test(avant) && !/[\p{L}]/u.test(avant) || /^[\p{L}\d]/u.test(tout) && /[\p{L}\d.,]/u.test(ligne[m.index - 1] ?? "") || /^[\s\u2060]*(?:[×*÷/^²³]|x\s*\d|[+−–-]\s*[$€]?[\d(]|[+−–*×-]\s*\p{L}(?!\p{L})|-\p{L}|e\d)/u.test(apres) || /^[.,]?\d/.test(apres)) continue;
      if (/(?<!\p{L})\p{L}\s*[-‐‑‒–−+*×÷/]\s*$/u.test(ligne.slice(0, m.index + (/^\s*/.exec(tout)?.[0].length ?? 0)))) continue;   // « n‑1 + 4 = 12 » : l'inconnue est juste avant, quel que soit le tiret
      if (/[=+*×÷/−–-]\s*[$€£]\s*$|\d\s+(?:and|et)\s*$/.test(ligne.slice(0, m.index + (/^\s*/.exec(tout)?.[0].length ?? 0))) || /(?<![\d.,]|\d[ \u00a0\u202f])0\d/.test(tout)) continue;   // suite d'une formule, « 1 et 1/4 », heure « 0900 »
      const unites: string[] = [], nombres: string[] = []; let modele = "", plus = false;
      for (const j of gauche.matchAll(JETON)) {
        if (j[1]) { modele += `§${nombres.length}§`; nombres.push(j[1]); unites.push(unite(j[2])); }
        else { const o = j[0].replace(/[×xX]/, "*").replace("÷", "/").replace(/[−–]/, "-"); if (o === "+" || o === "-") plus = true; modele += o; }
      }
      if ((modele.match(/\//g) ?? []).length > 1 && !modele.includes("(")) continue;   // « 25 / 1/3 » : deux lectures possibles
      const dites = [...new Set(unites.filter(Boolean))], res = unite(ur);
      if (/^cent/.test(res) || dites.some((u) => /^[a-z]$/.test(u) && u !== "f") || /^(?:million|milliard|millier|k|m)/.test(res) || dites.some((u) => /^(?:million|milliard|millier|k$)/.test(u))) continue;
      if (plus && (dites.length > 1 || dites.includes("%") && unites.some((u) => u !== "%"))) continue;
      const colle = gauche.trim();   // heures (« 9 h 30 + 45 min »), « étape 1/3 », « 2x3+17 » (équation aplatie), addition en binaire
      if (plus && res && dites.length && !dites.includes(res) || /^\d+\/\d+$/.test(colle) && /\p{L}/u.test(avant) || plus && /\d[xX]\d/.test(colle) || [...nombres, droite].every((x) => /^[01]+$/.test(x))) continue;
      const change = res !== "" && dites.length > 0 && !dites.includes(res) && res !== "f";   // « 500 g × 4 = 2 kg »
      const lit = nombres.map(lectures); let juste: number | null = null, bon = false;
      for (const k of [0, 1]) {
        const v = evaluate(modele.replace(/§(\d+)§/g, (_, i) => `(${(lit[i][k] ?? lit[i][0]) / (unites[i] === "%" ? 100 : 1)})`)); if (v === null) continue;
        juste ??= v;
        for (const r of lectures(droite)) {
          const dec = /[.,](\d+)$/.exec(droite)?.[1].length ?? 0, marge = Math.max((dec ? 1 : 0.51) * 10 ** -dec, Math.abs(v) * (signe === "≈" ? 0.02 : 0.001));
          const cibles = [v, ...(res === "%" || gauche.includes("100%") || gauche.includes("100 %") || /^\s*(?:\.{3}|…)/.test(apres) ? [v * 100] : []), ...(modele.includes("/") && res !== "" && !/^(?:f|€|\$|%|euro|dollar)$/.test(res) && v >= 2 && !/[.,]/.test(droite) ? [Math.floor(v), Math.ceil(v)] : []), ...(change ? [1000, 100, 10, 60, 3600, 24, 7, 12].flatMap((f) => [v / f, v * f]) : [])];
          if (cibles.some((c) => Math.abs(c - r) <= marge)) bon = true;
        }
      }
      if (bon || juste === null) continue;
      const place = tout.lastIndexOf(droite), debut = base + m.index + place;
      const dec = Math.max(0, ...nombres.map((x) => /[.,](\d{1,2})$/.exec(x)?.[1].length ?? 0), Number.isInteger(juste) ? 0 : 2);
      const valeur = res === "%" ? juste * 100 : juste;
      out.push({ ecrit: droite, expression: gauche.replace(/\u2060/g, "").trim(), juste: new Intl.NumberFormat("fr-FR", { maximumFractionDigits: Math.min(dec, 4) }).format(valeur).replace(/[\u202f\u00a0]/g, " "), debut, fin: debut + droite.length, nombres: lit.map((l) => l[0]) });
    }
    if (ligne.length <= 1500) for (const f of enchaines(ligne)) out.push({ ...f, debut: f.debut + base, fin: f.fin + base });
    base += ligne.length + 1;
  }
  return out;
}
/** Total ou produit faux dans un tableau écrit par un modèle. */
export const tableauxFaux = (texte: string): string[] => lireTables(texte.replace(/```(?!fichier)[\s\S]*?(?:```|$)/g, "")).slice(0, 4).flatMap((t) => anomalies(t)).filter((a) => a.type === "Calcul faux" || a.type === "Total faux").slice(0, 5).map((a) => `ligne ${a.ligne}, ${a.colonne} : ${a.raison}`);


// ─── Exécution : une action annoncée doit figurer au journal des outils ───
export type Preuves = { outils: string[]; fichier: boolean; boutons: boolean; /** Outils arrêtés sur un échec. */ echecs?: string[]; /** Ses mots : « mon dossier a été envoyé » peut être redit. */ demande?: string };
const ACTIONS: { dit: RegExp; prouve: (p: Preuves) => boolean; vrai: (p: Preuves) => string }[] = [
  { dit: /(?<!\p{L})je (?:vous |te |t['’]|l['’]|lui |leur )?(?:l['’])?ai (?:bien )?(?:envoyé|transmis|expédié)(?:e|s|es)? [^.!?\n]{0,60}(?:e-?mail|courriel|sms|whatsapp|message)/iu, prouve: () => false, vrai: () => "Je n'ai envoyé aucun message : copiez le texte pour l'envoyer vous-même." },
  { dit: /(?<!\p{L})j['’]ai (?:bien )?(?:programmé|créé|ajouté|réglé|mis) [^.!?\n]{0,30}(?:rappel|alarme|rendez-vous|événement)/iu, prouve: () => false, vrai: () => "Je n'ai pas créé de rappel : ajoutez-le dans le menu **Rappels**." },
  { dit: /(?<!\p{L})(?:j['’]ai (?:bien )?(?:créé|généré|fabriqué|préparé|joint|exporté) [^.!?\n]{0,30}|(?:voici|vous pouvez (?:maintenant )?télécharger|cliquez (?:ici )?pour télécharger) (?:votre|ton) (?:\p{L}+ )?)(?:fichier|pdf|document word|classeur excel|pièce jointe)(?!\p{L})/iu, prouve: (p) => p.fichier, vrai: (p) => p.boutons ? "Les boutons **Word** et **PDF** sous ce message vous donnent le fichier." : "Je n'ai pas encore fabriqué le fichier." },
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:cherch|vérifi|consult|regard)(?:é|er) [^.!?\n]{0,25}(?:sur (?:internet|le web|le net|google)|en ligne)/iu, prouve: (p) => p.outils.some((o) => o === "chercher_web" || o === "lire_lien"), vrai: () => "" },
  // Ce qu'Aura n'a aucun moyen de faire : acheter, réserver, appeler, déposer, publier, effacer, revenir vers la personne plus tard.
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:réserv|command|achet|pay)(?:é|er)(?:e|s|es)? (?:votre|vos|ton|tes|le|la|les|un|une|l['’])[^.!?\n]*|(?<!\p{L})j['’]ai (?:bien )?(?:effectué|réalisé|validé) (?:le |votre |ton )(?:paiement|virement|achat)/iu, prouve: () => false, vrai: () => "Je ne peux ni payer, ni commander, ni réserver à votre place : c'est à vous de le faire." },
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:contact|appel|joindre|joint |téléphon)(?:é|er)?(?:e|s|es)? ?(?:à )?(?:votre|vos|ton|tes|le|la|l['’]) ?(?:\p{L}+ )?(?:banque|service|client|agence|mairie|ambassade|consulat|hôpital|médecin|employeur|école|entreprise|administration|police|assurance|vendeur|support)/iu, prouve: () => false, vrai: () => "Je ne peux contacter personne à votre place." },
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:dépos|soum|inscri|enregistr)(?:é|er|is|ettre|t|re)(?:e|s|es)? (?:votre|vos|ton|ta|tes) (?:dossier|candidature|demande|déclaration|plainte|inscription|formulaire)/iu, prouve: () => false, vrai: () => "Je n'ai rien déposé à votre place : c'est à vous d'envoyer le dossier." },
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:publi|post|mettre|mis)(?:é|er)?(?:e|s|es)? (?:(?:votre|ton|le|la|cette|cet|ce) [^.!?\n]{0,40}(?:sur (?:facebook|instagram|tiktok|linkedin|whatsapp|votre (?:site|page)|internet)|en ligne)|en ligne (?:votre|ton))/iu, prouve: () => false, vrai: () => "Je n'ai rien publié : copiez le texte pour le publier vous-même." },
  { dit: /(?<!\p{L})(?:j['’]ai|je viens de) (?:bien )?(?:supprim|effac)(?:é|er)(?:e|s|es)? (?:votre|vos|ton|tes) (?:compte|fichiers?|données|conversations?|e-?mails?|messages|photos)/iu, prouve: () => false, vrai: () => "Je n'ai rien supprimé." },
  { dit: /(?<!\p{L})j['’]ai (?:bien )?(?:programmé|planifié) [^.!?\n]{0,30}(?:tâche|relance|notification|envoi)/iu, prouve: () => false, vrai: () => "Je n'ai rien programmé : dites-moi le jour et l'heure pour le préparer." },
  { dit: /(?<!\p{L})je (?:vous|te|t['’]) ?(?:l['’]|les? |la )?(?:enverrai|appellerai|rappellerai|recontacterai|préviendrai|notifierai|tien(?:s|drai) (?:au courant|informée?s?))(?!\p{L})/iu, prouve: () => false, vrai: () => "Je ne reviendrai pas vers vous de moi-même pour cela : écrivez-moi quand vous voulez." },
  { dit: /(?<!\p{L})j['’]ai (?:bien )?(?:lu|ouvert|parcouru|analysé|consulté) (?:votre|ton|le|ce) (?:document|fichier|pdf|tableau|classeur)/iu, prouve: (p) => !p.echecs?.some((o) => o === "lire_fichier" || o === "analyser_tableau"), vrai: () => "Je n'ai pas pu lire votre fichier." },
  // Tournure passive : seulement en tête de phrase, et jamais si la personne l'a dit elle-même.
  { dit: /^\s*(?:[-*•✅]\s*)*(?:c['’]est fait[ ,:!.]*)?(?:votre|ton|ta) (?:message|e-?mail|courriel|sms|dossier|candidature|réservation|commande|paiement|rendez-vous|rappel) (?:a (?:bien )?été|est (?:bien |maintenant )?)\s?(?:envoyé|transmis|déposé|réservé|effectué|passé|validé|confirmé|programmé|enregistré)/iu, prouve: (p) => /(?:envoy|transmi|dépos|réserv|effectu|pass|valid|confirm|programm|enregistr)(?:é|is)/i.test(p.demande ?? ""), vrai: () => "Je n'ai pas fait cette opération : c'est à vous de la faire." },
  { dit: /(?<![\w'])I(?:['’]ve| have| just)? (?:just |now |already )?(?:sent (?:the |your |an? )?(?:e-?mail|message|text)|e-?mailed|booked|ordered|purchased|paid (?:for|your|the)|scheduled (?:a|an|your|the)|published your|submitted your|contacted (?:the|your)|deleted your)(?!\w)/i, prouve: () => false, vrai: () => "I haven't done this: I have only prepared the text or the steps." },
  { dit: /(?<![\w'])I(?:['’]ll| will) (?:e-?mail|remind|notify|call|text|get back to) you(?!\w)/i, prouve: () => false, vrai: () => "I won't contact you about this by myself: write to me whenever you want." },
];
/** « Voici ton logo », « le logo est prêt » : dit sans qu'aucune image ne soit montrée. */
const IMAGE_DITE = /(?<!\p{L})(?:(?:voici|voilà) (?:ton |votre |le |la |l['’]|une? )(?:nouve\p{L}+ |version (?:\p{L}+ )?(?:du |de l['’])|premi\p{L}+ )?(?:logo|image|illustration)(?!\p{L})(?! (?:mentale|que|qui|à retenir))|(?:le |ton |votre |l['’])(?:logo|image|illustration)(?!\p{L})[^.!?\n]{0,40} (?:est|sont) (?:maintenant |bien |enfin |déjà )?(?:prête?|créée?|générée?|terminée?)(?!\p{L})|j['’]ai (?:bien )?(?:créé|généré|dessiné|réalisé) (?:ton |votre |le |la |l['’]|une? )(?:logo|image|illustration)(?!\p{L})|je vais (?:te |vous )?(?:créer|générer|dessiner) (?:ton |votre |le |la |l['’]|une? )(?:logo|image|illustration)(?!\p{L})[^.!?\n]*(?:maintenant|tout de suite|immédiatement))/iu;
const FAUX_CADRE = /\[\s*(?:image|photo|illustration|visuel|vidéo|picture)s?\s+(?:générée?|créée?|affichée?|insérée?|jointe?|trouvée?|envoyée?|réelle|generated|attached)s?(?!\p{L})[^\]\n]{0,400}\](?!\()/giu;
/** Aura n'est ni homme ni femme : ses excuses non plus. La compassion (« désolé d'apprendre… ») n'est pas touchée. */
const EXCUSES = /(?<!\p{L})(?:je suis |j['’]en suis )?(?:(?:vraiment|sincèrement|profondément|tellement) )?désolée?(?!\p{L})(?= (?:pour|de) (?:la |cette |ma |mon |l['’]|le |ce )(?:confusion|erreur|gêne|malentendu|oubli|réponse|désagrément)|, (?:mais |j['’]ai (?:mal|dit|fait|oublié|indiqué)|je (?:ne|n['’]|me suis)))/giu;
export const excusesNeutres = (t: string): string => t.replace(EXCUSES, (m) => /^\p{Lu}/u.test(m) ? "Toutes mes excuses" : "toutes mes excuses");
/** « Voici un schéma montrant… » suivi de rien : ni tableau, ni flèches, ni liste. « Voici le schéma à suivre : » annonce un texte et reste. */
const SCHEMA_DIT = /(?<!\p{L})(?:voici|voilà) (?:(?:ton|votre|le|un|une|l['’]) ?)(?:nouve\p{L}+ |petite? )?(?:schéma|diagramme|infographie|visuel|croquis)(?!\p{L})[^.!?\n:]*[.!]/iu;
const TRACE = /[→⇒│├└─▶]|-{1,2}>|^\s*\|.*\||^\s*(?:[-*•]|\d+[.)])\s/m;
export const SANS_IMAGE = "Je n'ai pas encore créé l'image : dites « Crée l'image » et je la fais.";
/** « Je ne peux pas créer de vidéo » : faux, l'application le fait. Un refus qui tient au sujet (vraie personne, marque, violence) n'est pas concerné. */
const NIE = /(?<!\p{L})(?:je (?:ne |n['’])(?:peux|sais|suis|dispose|possède|ai)\p{L}* ?(?:malheureusement )?pas|je suis incapable|il m['’]est impossible)(?!\p{L})[^.!?\n]{0,60}?(?:cr[ée]er|g[ée]n[ée]rer|produire|r[ée]aliser|faire|fabriquer|dessiner|moteur|logiciel)[^.!?\n]{0,40}?(?<!\p{L})(?:vid[ée]os?|images?|films?|dessins? anim[ée]s?|animations?|rendu)(?!\p{L})|(?<![\w'])I (?:can(?:no|['’])t|am (?:not able|unable) to) (?:directly )?(?:create|generate|make|produce) [^.!?\n]{0,30}(?:videos?|images?|animations?)(?!\w)/iu;
/** « Je n'ai pas la possibilité d'insérer d'images ici », « l'interface ne supporte que du texte » : tout aussi faux. Une image précise (« cette image ») n'est pas concernée. */
const NIE_MONTRER = /(?<!\p{L})(?:je (?:ne |n['’])(?:peux|sais|suis|dispose|possède|ai)\p{L}* ?(?:malheureusement )?pas|je suis incapable|il m['’]est impossible)(?!\p{L})[^.!?\n]{0,45}?(?:insérer|afficher|montrer|envoyer|joindre|intégrer|partager|fournir|transmettre)(?!\p{L})[^.!?\n]{0,30}?(?:d['’]|des |de |les )(?:images|image|visuels?|schémas?|illustrations?|vidéos?)(?!\p{L})|(?:interface|discussion|conversation|application)[^.!?\n]{0,40} ne (?:supporte|prend en charge|permet|gère|accepte|affiche)\p{L}* que (?:du |le )texte|(?<![\w'])I (?:can(?:no|['’])t|am (?:not able|unable) to) (?:directly )?(?:display|show|send|insert|share|attach) (?:images|pictures|videos)(?!\w)/iu;
/** « Je ne peux pas parcourir le web », « l'interface ne me permet pas d'accéder à Internet » : faux, Aura cherche en ligne. Un site précis qui refuse la lecture n'est pas concerné. */
const NIE_WEB = /(?<!\p{L})(?:je (?:ne |n['’])(?:peux|sais|suis|dispose|possède|ai)\p{L}* ?(?:malheureusement )?pas|je suis incapable|il m['’]est impossible|ne me permet pas)(?!\p{L})[^.!?\n]{0,30}?(?:parcourir|naviguer|accéder|accès|chercher|rechercher|récupérer|connecté\p{L}*)(?!\p{L})[^.!?\n]{0,45}?(?<!\p{L})(?:web|internet|en ligne)(?!\p{L})|(?<![\w'])I (?:can(?:no|['’])t|don['’]t have|am (?:not able|unable) to) [^.!?\n]{0,30}(?:browse|access|search|surf)[^.!?\n]{0,25}(?:web|internet|online)(?!\w)/iu;
export const webNie = (texte: string): boolean => texte.replace(/```[\s\S]*?(?:```|(?![\s\S]))|^>.*$/gm, "").split(/(?<=[.!?])\s|\n/).some((ph) => !/[«"“]/.test(ph) && NIE_WEB.test(ph));
export const REPONSE_WEB = "Si, je sais chercher sur internet et montrer de vraies photos ici même. J'ai dit le contraire à tort. Redites-moi simplement ce que vous cherchez, et je le fais.";
const NIE_FONDE = /visage|vraie? personne|personne r[ée]elle|c[ée]l[ée]brit|identifiable|prot[ée]g|droits? d['’]auteur|marque|violen|sexuel|nue?s?(?!\p{L})|mineur|haine|trompeu|fausse?|officiel|limite|[ée]puis|aujourd['’]hui|demain|plus de \d|real person|celebrit|copyright/iu;
export const capaciteNiee = (texte: string): boolean => texte.replace(/```[\s\S]*?(?:```|(?![\s\S]))|^>.*$/gm, "").split(/(?<=[.!?])\s|\n/).some((ph) => !/[«"“]/.test(ph) && (NIE.test(ph) && !NIE_FONDE.test(texte) || NIE_MONTRER.test(ph) && !NIE_FONDE.test(ph)));
/** Une ancienne réponse où Aura niait ce qu'elle sait faire : relue telle quelle, elle se répète. La phrase fausse est retirée, le reste est gardé. */
export const sansNegation = (texte: string): string => !capaciteNiee(texte) && !webNie(texte) ? texte
  : texte.split(/(?<=[.!?])(?=\s)|(?<=\n)/).map((ph) => capaciteNiee(ph) || webNie(ph) ? " [Phrase fausse retirée : Aura cherche sur internet, crée et montre des images et des vidéos dans la conversation.]" : ph).join("").trim();
// ─── Ce qu'Aura dit d'elle-même : elle regarde les images, et elle est Aura ───
const VUE_NIEE = /(?<!\p{L})(?:je (?:ne |n['’])(?:peux|sais|suis)\p{L}* ?(?:malheureusement )?pas|je suis incapable|il m['’]est impossible)(?!\p{L})(?: (?:capable|en mesure))?(?: de| d['’])?(?: \p{L}+ment)? ?(?:voir|visualiser|regarder|analyser|lire|ouvrir|traiter|interpréter)(?: \p{L}+ment)? (?:(?:les|des|vos|tes) (?:fichiers? )?(?:images?|photos?|captures?)|d['’]images?|de photos?)(?!\p{L})|(?:pas|sans|aucune?) (?:de )?(?:module|capacité|fonction)\p{L}* (?:de vision|visuel\p{L}*)|je ne (?:traite|lis|comprends|gère) que (?:du|le) texte|(?<![\w'])I (?:can(?:no|['’])t|am (?:not able|unable) to) (?:directly )?(?:see|view|analy[sz]e|read|process) (?:images|photos|pictures|screenshots)(?!\w)/iu;
/** La même négation pour l'image de cette discussion : fausse seulement si elle a bien été regardée. */
const CETTE_VUE_NIEE = /(?<!\p{L})je (?:ne |n['’])(?:peux|pouvais|ai)\p{L}* ?pas(?: pu)? (?:\p{L}+ment )?(?:voir|visualiser|regarder|analyser|ouvrir)(?: \p{L}+ment)? (?:l['’]image|la photo|(?:cette|votre|ta) (?:image|photo|capture)|(?:le|ce|votre|ton) fichier)(?!\p{L})|(?<!\p{L})(?:la|une) description (?:textuelle|(?:qui (?:m['’]a été|est) |que (?:vous|tu) (?:m['’]?)?(?:avez|as) )?(?:fournie|donnée|transmise))/iu;
const NOM_IA = String.raw`(?:GPT|ChatGPT|OpenAI|Open AI|Llama|Meta(?: AI)?|Mistral|Gemini|Google|Claude|Anthropic|Qwen|DeepSeek|Copilot)(?![\p{L}])`;
/** Seulement une présentation (« je suis », « je fonctionne avec le modèle de langage… ») suivie du nom d'une autre IA ; « ravie de comparer Gemini » reste. */
const AUTRE_IA = new RegExp(String.raw`(?<!\p{L})(?:je (?:suis|fonctionne|m['’]appuie|repose|tourne|me base)|j['’](?:ai été|utilise)|mon modèle est)(?: (?:actuellement|en fait|basée?|développée?|créée?|conçue?|entraînée?|propulsée?|alimentée?|sur|avec|grâce|à|au|par|de|du|des|un|une|le|la|les|grande?|modèles?|langage|langue|assistante?|IA|version|famille|technologie|architecture|intelligence|artificielle|conversationnelle?|et|appelée?|nommée?),?| ?[dl]['’](?:IA|intelligence|assistante?|architecture)| d['’]?| l['’]?){0,10} ?(?:d['’]|l['’])?${NOM_IA}|(?<![\w'])I(?:['’]m| am| was| run| use)(?: (?:actually|based|built|made|created|developed|trained|powered|on|by|with|a|an|the|large|language|model|AI|assistant|from|called),?){0,8} ${NOM_IA}`, "iu");
/** `vue` : une image de cette discussion a été regardée. Les phrases fausses partent ; la première est remplacée par la vérité. */
export function soiFaux(texte: string, vue: boolean): { texte: string; n: number } {
  let n = 0, ditVue = false, ditNom = false;
  const net = texte.split(/(```[\s\S]*?(?:```|(?![\s\S]))|^>.*$)/m).map((bout, i) => i % 2 ? bout : bout.replace(/(?:[^.!?\n]|\.(?=\p{L}|\d))+[.!?]*(?: |(?=\n)|$)/gu, (ph) => {
    const nu = ph.replace(/\*\*|__/g, "").replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, ""), anglais = /(?<![\w'])I(?:['’]m)? /.test(nu), bord = (v: string) => `${/^\s*/.exec(ph)![0]}${v}${/ $/.test(ph) ? " " : ""}`;
    if (AUTRE_IA.test(nu)) { n++; if (ditNom) return ""; ditNom = true; return bord(anglais ? "I'm Aura, and I rely on several AI models, chosen for each request." : "Je suis Aura, et je m'appuie sur plusieurs modèles d'IA, choisis selon la demande."); }
    if (!VUE_NIEE.test(nu) && !(vue && CETTE_VUE_NIEE.test(nu))) return ph;
    n++; if (ditVue || /\?\s*$/.test(ph)) return ""; ditVue = true;
    return bord(vue ? (anglais ? "I did look at the attached image." : "J'ai bien regardé l'image jointe.") : anglais ? "I can look at images: just attach one." : "Je peux regarder les images : il suffit d'en joindre une.");
  })).join("");
  return { texte: n ? net.replace(/\n{3,}/g, "\n\n").trim() : texte, n };
}
// ─── Origine d'Aura : aucune société ni aucun site inventé ───
const NOM_PROPRE = String.raw`(?:\*\*|«\s?|"|“)?(\p{Lu}[\p{L}\d]{2,}(?:[ -]\p{Lu}[\p{L}\d]+)*)`;
const LIEN_DIT = String.raw`(?:intégrée?|appart(?:ient|enant)|(?:développée?|créée?|conçue?|éditée?|proposée?|hébergée?|exploitée?|détenue?)(?= )|produit|projet|service|filiale|chatbot|site|page d['’]accueil|belongs|developed|created|owned|built|product)`;
const ORIGINE_DITE = [new RegExp(String.raw`(?<!\p{L})Aura(?!\p{L})[^.!?\n]{0,90}?(?<!\p{L})${LIEN_DIT} (?:[^.!?\n]{0,40}? )?(?:à|par|de|du|chez|to|by|of|from) (?:la |le |l['’]|the )?(?:société |entreprise |projet |groupe |site |company )?${NOM_PROPRE}`, "gu"),
  new RegExp(String.raw`(?<!\p{L})(?:[Jj]e (?:fais partie|appartiens)|(?:[Jj]e suis|[Jj]['’]ai été|I was|I am|I['’]m)(?: (?:une?|an?) [^.!?\n]{0,40}?)? (?:intégrée?|développée?|créée?|conçue?|éditée?|proposée?|hébergée?|developed|created|built|made|owned)) (?:à|par|de|du|chez|to|by) (?:la |le |l['’]|the )?(?:société |entreprise |projet |groupe |site |company )?${NOM_PROPRE}`, "gu"),
  new RegExp(String.raw`(?:section|page|rubrique|chatbot|assistante?|IA) (?:« ?|"|“)?(?:\*\*)?Aura(?:\*\*)?(?: ?»|"|”)? (?:du|de la|de|chez|d['’]) ?(?:projet |site |société |entreprise )?${NOM_PROPRE}`, "gu")];
/** Le nom d'un propriétaire d'Aura que ni la personne ni une source n'a cité ; sinon rien. */
export function origineFausse(texte: string, connus: string): string | null {
  const nu = texte.replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/^>.*$/gm, " "), su = connus.toLowerCase();
  for (const r of ORIGINE_DITE) for (const m of nu.matchAll(r)) if (!/(?<!\p{L})(?:ne|n['’]|not|pas|aucun\p{L}*)(?!\p{L})/iu.test(m[0]) && !/^(?:Aura|Core|Premium|Internet|Abidjan|Afrique|Côte|IA|AI|Europe|France|Monde)(?!\p{L})/iu.test(m[1]) && !su.includes(m[1].toLowerCase())) return m[1];
  return null;
}
export const reponseOrigine = (langue: string, dirige: boolean): string => /^(?:fr|français)/i.test(langue)
  ? `Aura, c'est moi, et c'est l'application où vous m'écrivez en ce moment. C'est un projet indépendant : il n'appartient à aucune autre entreprise ni à aucun autre site.${dirige ? " C'est votre projet." : ""} D'autres projets portent aussi le nom « Aura », sans aucun lien avec moi.\n\nSi j'ai dit autre chose plus tôt, c'était une erreur de ma part.`
  : `Aura is me, and it is the app you are using right now. It is an independent project: it does not belong to any other company or website.${dirige ? " It is your project." : ""} Other projects are also called “Aura”; they are unrelated to me.\n\nIf I said otherwise earlier, that was my mistake.`;
/** Une phrase qui annonce une action sans preuve est remplacée par ce qui est vrai. */
export function actionsFausses(texte: string, p: Preuves): { texte: string; n: number } {
  let n = 0, image = false;
  // Une adresse d'image n'est vraie que si la personne l'a donnée : un modèle en invente de très vraisemblables.
  const connue = (u: string) => /^https?:/.test(u) && Boolean(p.demande?.includes(u.trim()));
  // Une image écrite avec une adresse inventée ne montre rien : seules celles qu'Aura a vraiment rangées restent.
  const montre = (/!\[[^\]\n]*\]\((?:aura-file:|data:)/.test(texte) || [...texte.matchAll(/!\[[^\]\n]*\]\((https?:[^)\s]+)/g)].some((m) => connue(m[1]))) || /```/.test(texte);
  const vu = texte.split(/(```[\s\S]*?(?:```|(?![\s\S])))/).map((b, i) => i % 2 ? b : b.replace(/!\[[^\]\n]*\]\((?!aura-file:|data:)([^)\n]*)\)(?:\s*\[image\])?/gi, (m, u) => connue(u) ? m : (n++, ""))).join("");
  // « [Image générée : vue de l'Élysée…] » : une étiquette entre crochets n'est pas une image.
  const dit = montre ? vu : vu.replace(FAUX_CADRE, () => { n++; if (image) return ""; image = true; return SANS_IMAGE; });
  const net = dit.split(/(```[\s\S]*?(?:```|(?![\s\S]))|^>.*$)/m).map((bout, i) => i % 2 ? bout : bout.replace(/[^.!?\n]+[.!?]*(?: |(?=\n)|$)/g, (ph) => {
    if (/[«"“]/.test(ph)) return ph;   // paroles citées, modèle de lettre
    if (!montre && (IMAGE_DITE.test(ph) || !TRACE.test(texte) && SCHEMA_DIT.test(ph))) { n++; if (image) return ""; image = true; return `${/^\s*/.exec(ph)![0]}${SANS_IMAGE}${/ $/.test(ph) ? " " : ""}`; }
    if (image && /^\s*(?:il|elle) est (?:\p{L}+ )?(?:prête?|créée?|disponible|terminée?)(?!\p{L})/iu.test(ph)) { n++; return ""; }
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
  const min = dureeParole(message);
  if (min && !/(?:plan|idées?|conseils?|corrig|résum)/i.test(message)) { const [bas, haut] = motsVoulus(min), n = (texte.replace(/```[\s\S]*?```/g, "").match(/[\p{L}\d]+(?:['’-][\p{L}\d]+)*/gu) ?? []).length; if (n >= 40 && n < bas * 0.7) out.push(`le texte à dire compte environ ${n} mots, il en faut entre ${bas} et ${haut} pour la durée demandée : ajoute le passage qui manque, dans le même ton`); }
  return out;
}

// ─── Étapes incomplètes ───
export const estIncomplet = (texte: string, coupe: boolean): boolean => coupe || (texte.match(/^```/gm) ?? []).length % 2 === 1 || /(?<!\p{L})(?:à compléter plus tard|suite au prochain message|je continue dans le prochain message)(?!\p{L})/iu.test(texte);
export const RESERVE_CALCUL = "\n\n> ⚠️ **À vérifier :** un résultat de cette réponse ne correspond pas à mon calculateur. Refaites ce calcul avant de l'utiliser.";

// ─── Constats : la forme normalisée que le Verifier transmet au Rewriter ───
export type Type = "calculation_error" | "table_error" | "table_incomplete" | "unit_error" | "unsupported_fact" | "meaning_shift" | "contradiction" | "repetition" | "grammar" | "unclear";
/** `at` : l'élément fautif ; `phrase` : le passage à corriger. Sans `verified_value`, aucune valeur juste n'est prouvée. */
export type Issue = { type: Type; severity: "high" | "medium" | "low"; original_value: string; verified_value: string | null; evidence: { kind: "calculator" | "source" | "user" | "rule"; detail: string } | null; at: [number, number]; phrase: [number, number]; sure: boolean };
export type Contexte = { dit: string; extraits?: string; faits?: boolean; valides?: number[]; resultat?: { nom: string; operation: string; resultat: number } | null };

const plat = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'");
export const nombresDe = (t: string): number[] => (t.match(new RegExp(N, "g")) ?? []).flatMap(lectures);
/** Même écriture que l'original : « 35500 » devient « 35150 », « 35 500 » devient « 35 150 ». */
export const commeAvant = (juste: string, avant: string) => /[\s\u00a0\u202f]/.test(avant.trim()) || !/\d{4}/.test(avant) ? juste : juste.replace(/[\s\u00a0\u202f]/g, "");
/** Bornes de la phrase autour d'une position, sans la puce ni le numéro de liste ; une ligne de tableau reste entière. */
export function bornes(t: string, pos: number): [number, number] {
  const a = t.lastIndexOf("\n", pos - 1) + 1, z0 = t.indexOf("\n", pos), z = z0 < 0 ? t.length : z0, l = t.slice(a, z); if (/^\s*\|/.test(l)) return [a, z];
  let debut = a + (/^\s*(?:>\s*)?(?:#{1,6}\s+)?(?:[-*•]\s+|\d{1,2}[.)]\s+)?/.exec(l)?.[0].length ?? 0), fin = z;
  for (const m of l.matchAll(/[.!?…]+(?:\*\*)?(?:\s*\[\d{1,2}\])*\s+(?=[\p{Lu}«*"“\d])/gu)) { const x = a + m.index + m[0].length; if (x <= pos && x > debut) debut = x; else if (x > pos) { fin = x; break; } }
  while (fin > debut && /\s/.test(t[fin - 1])) fin--;
  return [debut, fin];
}

const COURANTS = new Set([7, 12, 24, 30, 52, 60, 365]);
const FAMILLES: Record<string, string[]> = { argent: ["f", "€", "$", "euro", "dollar"], masse: ["kg", "g", "tonne", "mg"], longueur: ["km", "m", "cm", "mm"] };
const VALEUR = new RegExp(`(?<![\\d.,])(${N})[ \\u00a0]?(F ?CFA|FCFA|XOF|francs?|F|€|euros?|\\$|dollars?|kg|mg|g|tonnes?|km|cm|mm|m)(?![\\p{L}²³/])`, "giu");
const memeU = (u: string) => { const x = unite(u); return x === "euro" ? "€" : x === "dollar" ? "$" : x; };
const DOUTE = /environ|entre|au moins|a partir|jusqu|avant|apres|puis|pass[ea]|au lieu|ancien|nouve|option|sinon|parfois|selon|si |ou |par |en \d{4}|minimum|maximum|remise|promo/;
const MONTANT = new RegExp(`(?<!\\p{L})(?:l[ea]s? |l['’]|votre |vos )([\\p{L}][\\p{L}'’ -]{3,60}?) (?:coûte(?:nt)?|est (?:fixée? à|de)|s['’]élève(?:nt)? à|dure(?:nt)?|vaut|valent) \\*{0,2}(${N})[ \\u00a0]?([\\p{L}€$]+)`, "giu");
const GENERAL = /^(?:prix|cout|total|montant|duree|tarif|resultat|somme|valeur|reste|frais)$/;
const SENS: [RegExp, RegExp, string][] = [
  [/(?<!\p{L}|non )gratuite?s?(?!\p{L})/iu, /gratuit|sans frais|offert|free|no charge|gratis|0 f/, "gratuit"],
  [/(?<!\p{L}|non |pas )obligatoires?(?!\p{L})/iu, /obligat|exig|requis|doi(?:t|vent)|necessaire|impos|must|require|mandatory/, "obligatoire"],
  [/(?<!\p{L}|pas )interdite?s?(?!\p{L})/iu, /interdi|prohib|defen|ne peu|pas autoris|illegal|forbid|ban|not allowed/, "interdit"],
  [/pour (?:tous|toutes|tout le monde)(?!\p{L})/iu, /tous|toute?s?|chaque|ensemble|all|every|any/, "pour tous"],
];
/** Fautes certaines, avec leur écriture juste. Le reste relève du jugement : rien n'est affirmé. */
const FAUTES: [RegExp, (m: RegExpExecArray) => string][] = [
  [/(?<!\p{L})(le|les|des|un|une|du|de|et|à|est|dans|pour|avec|sur|que|qui|sont) \1(?!\p{L})/giu, (m) => m[1]],
  [/(?<!\p{L})(si )(j['’]aurais|tu aurais|il aurait|elle aurait|on aurait|nous aurions|vous auriez|ils auraient|elles auraient)(?!\p{L})/giu, (m) => m[1] + m[2].replace(/aurais/i, m[2][0].toLowerCase() === "j" || /^tu/i.test(m[2]) ? "avais" : "avait").replace(/aurait/i, "avait").replace(/aurions/i, "avions").replace(/auriez/i, "aviez").replace(/auraient/i, "avaient")],
  [/(?<!\p{L})malgré que(?!\p{L})/giu, (m) => m[0][0] === "M" ? "Bien que" : "bien que"],
  [/(?<!\p{L})au jour d['’]aujourd['’]hui(?!\p{L})/giu, (m) => m[0][0] === "A" ? "Aujourd’hui" : "aujourd’hui"],
  [/(?<!\p{L})comme même(?!\p{L})/giu, () => "quand même"],
];

/** Tableaux écrits « | a | b | » avec leur place dans le texte. */
const blocsTableau = (t: string) => [...t.matchAll(/(?:^[ \t]*\|.*\|?[ \t]*(?:\n|$)){2,}/gm)].map((m) => ({ debut: m.index, lignes: m[0].replace(/\n$/, "").split("\n") }));
const nbCases = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").length;

/** Tout ce que le Verifier peut prouver ou mettre en doute dans un texte. Aucun modèle n'est appelé. */
// « 18 500 F représentent 13 % du chiffre d'affaires » : la part se vérifie quand le total est connu.
const E = "[\\s\\u2060]*", ARGENT = "(?:f(?:rancs?)?(?:[ \\u00a0]?cfa)?|fcfa|xof|€|euros?|\\$)(?![\\p{L}])";
const PART = new RegExp(`(?<![\\d.,])(${N})${E}${ARGENT}[^.!?\\n%\\d]{0,40}?(?:repr[ée]sent\\p{L}+|correspond(?:ent)? [àa]|[ée]quiva(?:ut|lent) [àa]|soit)${E}(?:(?:environ|pr[èe]s de|[àa] peu pr[èe]s|presque|seulement|donc)${E})*(${N})${E}%${E}(?:du|de (?:votre|ton|la|son)|des?)${E}(chiffre d['’]affaires|b[ée]n[ée]fice|budget|prix (?:de vente|d['’]achat)|co[ûu]t total|total)(?![\\p{L}])(?!${E}(?:hors|net|brut|mensuel|annuel|par|d['’]achat|de vente))`, "giu");
const VENTE = new RegExp(`(?<!\\p{L})(?:vend\\p{L}*|vendu\\p{L}*)${E}(${N})${E}[\\p{L}'’ -]{2,40}?${E}[àa]${E}(${N})${E}${ARGENT}`, "giu");
/** Total portant ce nom : écrit une seule fois dans la demande ou la réponse, ou quantité × prix de vente de la demande. */
function totalNomme(nom: string, dit: string, net: string): { n: number; detail: string } | null {
  const vus = new Map<number, string>(), r = new RegExp(`(?<!\\p{L})${nom.replace(/['’]/g, "['’]")}(?:${E}total)?${E}(?::|=|est de|est|s['’][ée]l[èe]ve [àa]|de)${E}(${N})${E}${ARGENT}`, "giu");
  for (const m of `${dit}\n${net}`.matchAll(r)) vus.set(lectures(m[1])[0], m[1].trim());
  if (!vus.size && /affaires/i.test(nom)) for (const m of dit.matchAll(VENTE)) vus.set(lectures(m[1])[0] * lectures(m[2])[0], `(${m[1].trim()} × ${m[2].trim()})`);
  return vus.size === 1 ? { n: [...vus][0][0], detail: [...vus][0][1] } : null;
}

export function constater(texte: string, c: Contexte): Issue[] {
  const out: Issue[] = [], net = masque(texte), connus = new Set([...nombresDe(c.dit), ...(c.valides ?? []), 100]), ref = plat(`${c.dit} ${c.extraits ?? ""}`);
  // Un nombre est établi s'il vient de la personne, des sources, d'un usage courant, ou s'il est écrit ailleurs dans la réponse :
  // le calculateur suffit alors, sans modèle. Sinon, rien ne dit de quel côté de l'égalité se trouve l'erreur.
  const sourcesN = new Set(nombresDe(c.extraits ?? "")), coef = (n: number) => n > 0 && n < 2 && !Number.isInteger(n) && [n * 100, (1 - n) * 100, (n - 1) * 100].some((x) => x > 0 && connus.has(Math.round(x * 100) / 100)), etabli = (n: number, f: Faux) => connus.has(n) || coef(n) || COURANTS.has(n) || sourcesN.has(n) || (() => { const [a, z] = [texte.lastIndexOf(f.expression, f.debut), f.fin]; return a >= 0 && nombresDe(`${texte.slice(0, a)} § ${texte.slice(z)}`).includes(n); })();
  const dire = (i: Omit<Issue, "phrase">) => out.push({ ...i, phrase: bornes(texte, i.at[0]) });
  for (const f of calculsFaux(texte)) dire({ type: "calculation_error", severity: "high", original_value: f.ecrit, verified_value: commeAvant(f.juste, f.ecrit), evidence: { kind: "calculator", detail: `${f.expression} = ${f.juste}` }, at: [f.debut, f.fin], sure: f.nombres.every((n) => etabli(n, f)) });
  for (const m of net.matchAll(PART)) {
    const t = totalNomme(m[3], c.dit.split("\n")[0], net), x = lectures(m[1])[0], p = lectures(m[2])[0]; if (!t || !(t.n > 0) || x > t.n) continue;
    const vrai = x / t.n * 100; if (Math.abs(vrai - p) <= Math.max(0.6, vrai * 0.1)) continue;
    const j = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(vrai), at = m.index + m[0].indexOf(m[2], m[1].length);
    dire({ type: "calculation_error", severity: "high", original_value: m[2], verified_value: j, evidence: { kind: "calculator", detail: `${m[1].trim()} ÷ ${t.detail} = ${j} %` }, at: [at, at + m[2].length], sure: connus.has(x) });
  }
  // Résultat attendu, calculé par Aura, remplacé dans la réponse par un autre nombre que rien ne justifie.
  if (c.resultat && !/[=≈]/.test(net)) {
    const r = c.resultat, pres = nombresDe(net).some((n) => Math.abs(n - Math.abs(r.resultat)) <= Math.max(0.005, Math.abs(r.resultat) * 0.005)), noms = (plat(r.nom).match(/[a-z]{5,}/g) ?? []);
    const vus = pres ? [] : [...net.matchAll(new RegExp(`(?<![\\d.,])(?:${N})(?![\\d])`, "g"))].filter((m) => Math.max(...lectures(m[0])) >= 100 && !lectures(m[0]).some((n) => connus.has(n)) && noms.some((n) => { const [a, z] = bornes(texte, m.index), ph = plat(texte.slice(a, z)); return ph.includes(n) && !/\bbrut|avant|\bsans\b|\bhors\b|\bpar\b|chaque|unitaire|environ|presque/.test(ph); }));
    if (vus.length === 1) { const m = vus[0], j = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(r.resultat).replace(/[\u202f\u00a0]/g, " "); dire({ type: "calculation_error", severity: "high", original_value: m[0], verified_value: commeAvant(j, m[0]), evidence: { kind: "calculator", detail: `${r.operation} = ${j}` }, at: [m.index, m.index + m[0].length], sure: true }); }
  }
  for (const b of blocsTableau(net)) {
    const n = nbCases(b.lignes[0]), sep = /^[\s|:-]+$/.test(b.lignes[1]) && b.lignes[1].includes("-"), brut = texte.slice(b.debut, b.debut + b.lignes.join("\n").length);
    if (n >= 2 && (!sep || b.lignes.some((l) => nbCases(l) < n))) {
      const l = brut.split("\n"), refait = [l[0], ...(sep ? [] : [`|${"---|".repeat(n)}`]), ...l.slice(1)].map((x, i) => { const k = nbCases(x); return k >= n ? x : `${x.trim().replace(/\s*\|?$/, " |")}${(i === 1 ? "---|" : " — |").repeat(n - k)}`; }).join("\n");
      out.push({ type: "table_incomplete", severity: "medium", original_value: brut, verified_value: refait, evidence: { kind: "rule", detail: "toutes les lignes ont le même nombre de cases" }, at: [b.debut, b.debut + brut.length], phrase: [b.debut, b.debut + brut.length], sure: true }); continue;
    }
    if (!sep || b.lignes.length < 4) continue;
    for (const t of lireTables(brut)) for (const a of anomalies(t)) {
      const temps = /durées donne (.+)$/.exec(a.raison)?.[1], juste = temps ?? /donne ([\d ,]+)$/.exec(a.raison)?.[1].trim(), col = t.colonnes.indexOf(a.colonne); if (!juste || !a.ligne || col < 0 || !/^(?:Calcul|Total) faux$/.test(a.type)) continue;
      const lignes = brut.split("\n"), l = lignes[a.ligne], debut = b.debut + lignes.slice(0, a.ligne).join("\n").length + 1, cases = l?.split("|") ?? [], dec = /^\s*\|/.test(l ?? "") ? 1 : 0; if (!cases[col + dec]) continue;
      const v = (temps ? /\d[\d\p{L} \u00a0\u202f]*[\p{L}\d]/u : new RegExp(N)).exec(cases[col + dec]); if (!v) continue;
      const at = debut + cases.slice(0, col + dec).join("|").length + (col + dec ? 1 : 0) + v.index;
      dire({ type: "table_error", severity: "high", original_value: v[0], verified_value: temps ?? commeAvant(juste, v[0]), evidence: { kind: "calculator", detail: a.raison }, at: [at, at + v[0].length], sure: true });
    }
  }
  // Unité : le même nombre porte partout une autre unité dans la demande ou les sources.
  const unites = new Map<number, Set<string>>(); for (const m of `${c.dit}\n${c.extraits ?? ""}`.matchAll(VALEUR)) for (const n of lectures(m[1])) unites.set(n, (unites.get(n) ?? new Set()).add(memeU(m[2])));
  const dites = new Set([...`${c.dit}\n${c.extraits ?? ""}`.matchAll(VALEUR)].map((m) => memeU(m[2])));
  for (const m of net.matchAll(VALEUR)) {
    const u = memeU(m[2]), n = lectures(m[1])[0], s = unites.get(n), fam = Object.values(FAMILLES).find((f) => f.includes(u)); if (n < 10 || !s || s.size !== 1 || s.has(u) || !fam || dites.has(u)) continue;
    const vraie = [...s][0]; if (!fam.includes(vraie)) continue;
    const at = m.index + m[0].lastIndexOf(m[2]); dire({ type: "unit_error", severity: "high", original_value: m[2], verified_value: vraie === "f" ? "F" : vraie, evidence: { kind: "user", detail: `${m[1]} ${vraie === "f" ? "F" : vraie} dans la demande ou les sources` }, at: [at, at + m[2].length], sure: true });
  }
  if (c.faits && c.extraits) {
    for (const x of (unfaithfulParts(texte, c.extraits, c.dit) as string[]).filter((x) => x !== "aucune source citée").slice(0, 12)) { const p = net.indexOf(x); if (p >= 0) dire({ type: "unsupported_fact", severity: /\d{3}|\d ?%/.test(x) ? "high" : "medium", original_value: x, verified_value: null, evidence: null, at: [p, p + x.length], sure: false }); }
    for (const [dit, source, nom] of SENS) { const m = dit.exec(net); if (!m || source.test(ref)) continue; const [a, z] = bornes(texte, m.index); if (/\[\d{1,2}\]/.test(texte.slice(a, z + 6))) dire({ type: "meaning_shift", severity: "high", original_value: m[0], verified_value: null, evidence: { kind: "source", detail: `« ${nom} » n'est écrit dans aucune source` }, at: [m.index, m.index + m[0].length], sure: false }); }
  }
  // Contradiction : le même sujet reçoit deux valeurs, sans rien qui les distingue.
  const sujets = new Map<string, { v: number; u: string; at: [number, number]; ecrit: string }>();
  for (const m of net.matchAll(MONTANT)) {
    const s = plat(m[1]).trim(), at0 = m.index + m[0].lastIndexOf(m[2]), [a, z] = bornes(texte, m.index); if (GENERAL.test(s) || DOUTE.test(plat(texte.slice(a, z)))) continue;
    const v = lectures(m[2])[0], u = memeU(m[3]), autre = sujets.get(s), ici = { v, u, at: [at0, at0 + m[2].length] as [number, number], ecrit: m[2] };
    if (!autre) { sujets.set(s, ici); continue; }
    if (autre.u !== u || autre.v === v || /\n\s*(?:#|\*\*|[-*•]\s|\d+[.)]\s|\|)/.test(texte.slice(autre.at[1], m.index + 1))) continue;
    const su = (x: typeof ici) => nombresDe(ref).includes(x.v), [bon, faux] = su(ici) && !su(autre) ? [ici, autre] : su(autre) && !su(ici) ? [autre, ici] : [null, ici];
    dire({ type: "contradiction", severity: "high", original_value: faux.ecrit, verified_value: bon?.ecrit ?? null, evidence: bon ? { kind: "source", detail: `« ${m[1].trim()} » : ${bon.ecrit} dans la demande ou les sources` } : null, at: faux.at, sure: Boolean(bon) });
  }
  const paras = new Set<string>(); let pos = 0, dernier = "";
  for (const p of texte.split("\n")) { const k = plat(p).trim(); if (k.length >= 60 && !/^[|>#`]/.test(k) && !net.slice(pos, pos + p.length).includes("\u0001")) { if (paras.has(k) && (k.length >= 120 || dernier === k)) out.push({ type: "repetition", severity: "medium", original_value: p, verified_value: "", evidence: { kind: "rule", detail: "paragraphe déjà écrit plus haut" }, at: [pos, pos + p.length], phrase: [pos, pos + p.length], sure: true }); paras.add(k); } if (k) dernier = k; pos += p.length + 1; }
  for (const [r, juste] of FAUTES) for (const m of net.matchAll(r)) { if (/[«"“][^»"”\n]*$/.test(net.slice(Math.max(0, m.index - 120), m.index))) continue; dire({ type: "grammar", severity: "low", original_value: m[0], verified_value: juste(m as unknown as RegExpExecArray), evidence: { kind: "rule", detail: "faute certaine" }, at: [m.index, m.index + m[0].length], sure: true }); }
  for (const l of net.matchAll(/^(?![ \t]*[|>#`]).{360,}$/gm)) { let p = l.index; while (p < l.index + l[0].length) { const [a, z] = bornes(texte, p + 1); const ph = texte.slice(a, z); if (ph.split(/\s+/).length > 60 && !net.slice(a, z).includes("\u0001")) out.push({ type: "unclear", severity: "low", original_value: ph, verified_value: null, evidence: { kind: "rule", detail: "phrase de plus de 60 mots" }, at: [a, z], phrase: [a, z], sure: false }); p = Math.max(z + 1, p + 1); } }
  return out.sort((a, b) => a.at[0] - b.at[0]).filter((x, i, t) => !t.slice(0, i).some((y) => y.at[0] < x.at[1] && x.at[0] < y.at[1] && y.type !== "unclear" && y.type !== "table_incomplete"));
}
const cleDe = (i: Issue) => `${i.type}|${plat(i.original_value).replace(/\s+/g, " ")}`;
/** Second passage : le texte réécrit est accepté seulement s'il a moins de défauts et aucun nouveau. */
export function valider(avant: string, apres: string, c: Contexte): { status: "accepted" | "refused"; restants: Issue[] } {
  const a = constater(avant, c), b = constater(apres, c), vus = new Map<string, number>(); for (const x of a) vus.set(cleDe(x), (vus.get(cleDe(x)) ?? 0) + 1);
  const nouveau = b.some((x) => { const k = cleDe(x), n = vus.get(k) ?? 0; vus.set(k, n - 1); return n <= 0; });
  return { status: b.length < a.length && !nouveau ? "accepted" : "refused", restants: b };
}
