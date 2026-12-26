/**
 * Étape 7 d'Aura Core : tâches programmées et missions longues. Le serveur les fait seul ; la personne retrouve le résultat dans sa conversation.
 * Comprendre l'horaire et découper le temps appartient à ce code, pas à un modèle.
 */
export type Cadence = "une_fois" | "jour" | "semaine";
export type Tache = { id: string; user_id: string; conversation_id: string | null; genre: "programmee" | "longue"; titre: string; consigne: string; cadence: Cadence; minutes: number | null; jour_semaine: number | null; fuseau: string; prochaine: string; etat: string; donnees: Record<string, unknown>; derniere?: string | null; essais: number; created_at: string };
export type Horaire = { cadence: Cadence; minutes: number; jour: number | null; consigne: string; /** Heure choisie par Aura, faute d'indication. */ defaut: boolean; decalage: number };

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/** Même longueur que l'original : les positions trouvées servent à couper le vrai texte. */
const plat = (t: string) => t.replace(/[^\u0000-\u007f]/gu, (c) => { const x = c.normalize("NFD")[0].toLowerCase(); return c === "’" ? "'" : x.length === c.length && /[a-z]/.test(x) ? x : c; }).toLowerCase();
const VERBE = "(?:resume|donne|envoie|fais|prepare|cherche|trouve|ecris|dis|propose|liste|verifie|raconte|pose|explique|recapitule|redige|informe|surveille|compare|traduis|cree|genere|apprends)(?:s|z|r)?";
const DEBUT = new RegExp(`^(?:(?:bonjour|bonsoir|salut|aura|stp|s'il te plait|svp)[ ,!.]*)*(?:(?:est-ce que )?(?:tu peux|peux-tu|pourrais-tu|vous pouvez|pouvez-vous|je veux que tu|je voudrais que tu|j'aimerais que tu) )?(?:me |m'|nous )?${VERBE}(?![a-z])`);
const HEURE = /(?<![a-z0-9])(?:a |vers |des )(?:(\d{1,2}) ?(?:h|heures?|:)(?: ?([0-5]\d))?(?![a-z0-9])|(midi|minuit)(?![a-z]))/;
const REGLES: [RegExp, Cadence][] = [
  [/(?<![a-z])(?:chaque|tous les) (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?(?: (matin|midi|soir|apres-midi))?(?![a-z])/, "semaine"],
  [/(?<![a-z])(?:chaque semaine|toutes les semaines)(?![a-z])/, "semaine"],
  [/(?<![a-z])(?:chaque|tous les|toutes les) (?:jours? )?(jour|matin|midi|soir|nuit)s?(?![a-z])/, "jour"], [/(?<![a-z])tous les jours(?: (matin|midi|soir))?(?![a-z])/, "jour"],
  [/(?<![a-z])(demain|apres-demain|ce soir|aujourd'hui)(?: (matin|midi|soir))?(?![a-z])/, "une_fois"],
];
const NOMBRES: Record<string, number> = Object.fromEntries("un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt".split(" ").map((m, i) => [m, i + 1]));
Object.assign(NOMBRES, { une: 1, trente: 30, quarante: 40, cinquante: 50, soixante: 60, "vingt et un": 21, "vingt et une": 21 }); for (const [d, n] of [["vingt", 20], ["trente", 30], ["quarante", 40], ["cinquante", 50]] as const) for (const [u, i] of Object.entries(NOMBRES)) if (i < 10 && !/ /.test(u)) { NOMBRES[`${d}-${u}`] = n + i; NOMBRES[`${d} ${u}`] ??= n + i; }
const MOT = `(?:${Object.keys(NOMBRES).sort((a, b) => b.length - a.length).join("|")})`, valeur = (x: string) => NOMBRES[x.toLowerCase()] ?? Number(x);
/** L'heure telle qu'on la dit (« neuf heures et demie », « 8 h du soir », « dans une demi-heure ») écrite en chiffres. Le reste de la phrase n'est pas touché. */
export const heureEnChiffres = (t: string) => t
  .replace(/(?<!\p{L})dans (?:une demi[- ]heure|(?:un|trois) quarts? d['’]heure)(?!\p{L})/giu, (x) => `dans ${/demi/i.test(x) ? 30 : /trois/i.test(x) ? 45 : 15} minutes`)
  .replace(new RegExp(`(?<!\\p{L})dans (${MOT}) (minutes?|heures?|jours?)(?!\\p{L})`, "giu"), (_, n, u) => `dans ${valeur(n)} ${u}`)
  .replace(new RegExp(`(?<!\\p{L})(à|a|vers) (?:(\\d{1,2}|${MOT}) ?(?:h|heures?)|(midi|minuit))(?!\\p{L})(?: ?(?:(et demie?)|(et quart)|(moins le quart)|(\\d{1,2}|${MOT})(?![\\p{L}\\d])(?! (?:heures?|minutes?|fois|personnes?))))?(?: (du matin|du soir|de l['’]apr[èe]s-midi))?(?!\\p{L})`, "giu"), (tout, a, h, m, demie, quart, moins, min, moment) => {
    let x = (m ? /midi/i.test(m) ? 12 : 0 : valeur(h)) * 60 + (demie ? 30 : quart ? 15 : moins ? -15 : min ? valeur(min) : 0); if (moment && !/matin/i.test(moment) && x < 720) x += 720; if (x < 0) x += 1440;
    return x > 1439 || min && valeur(min) > 59 ? tout : `${a} ${Math.floor(x / 60)} h${x % 60 ? ` ${String(x % 60).padStart(2, "0")}` : ""}`;
  });
/** « Chaque matin à 7 h, résume-moi l'actualité » → horaire et consigne ; `null` si ce n'est pas une demande de tâche. */
export function lireTache(message: string, jourCourant = 0, rappel = false): Horaire | null {
  const brut = heureEnChiffres(message.replace(/\s+/g, " ").trim()), p = plat(brut); if (brut.length < (rappel ? 6 : 12) || brut.length > 1500 || p.length !== brut.length) return null;
  for (const [r, cadence] of REGLES) {
    const m = r.exec(p); if (!m) continue;
    const h = HEURE.exec(p), avant = p.slice(0, m.index).replace(/^(?:(?:bonjour|bonsoir|salut|aura|stp)[ ,!.]*)+/, "").trim(), entete = avant.length === 0;
    // « Un programme pour chaque matin » ou « que faire tous les jours ? » : on parle d'une habitude, on ne programme rien.
    if (!entete && /(?:pour|de|du|des|d'|qui|que|comme|a faire|a prendre|a manger|et)$/.test(avant)) return null;
    if (!entete && (!h || Math.abs(h.index - (m.index + m[0].length)) > 3 && Math.abs(m.index - (h.index + h[0].length)) > 3)) return null;
    // Placé ailleurs qu'au début, l'horaire doit finir la phrase : « la boutique ouvre tous les jours à 8 h et ferme tard » parle d'autre chose.
    if (!entete && (/[:«"]/.test(avant) || p.slice(Math.max(m.index + m[0].length, h!.index + h![0].length)).replace(/s'il te plait|s'il vous plait|stp|svp|merci|du matin|du soir/g, "").replace(/[\s,.!]+/g, "").length)) return null;
    if (cadence === "une_fois" && !h && !rappel) return null;
    // Horaire retiré du texte, du plus loin au plus près pour garder les positions justes.
    let reste = brut; for (const [d, n] of [[m.index, m[0].length], ...(h ? [[h.index, h[0].length]] : [])].sort((a, b) => b[0] - a[0])) reste = `${reste.slice(0, d)} ${reste.slice(d + n)}`;
    reste = reste.replace(/\s+/g, " ").replace(/^[\s,;:.-]+/, "").replace(/\s+([,.;])/g, "$1").replace(/[\s,;:-]+([.!?]?)$/, "$1").trim();
    if (rappel ? reste.length < 2 : reste.length < 8 || !DEBUT.test(plat(reste))) return null;
    const moment = [m[1], m[2]].find((x) => /^(?:matin|midi|soir|nuit|apres-midi)$/.test(x ?? "")) ?? (/soir/.test(m[0]) ? "soir" : "");
    let minutes = h ? h[3] === "midi" ? 720 : h[3] === "minuit" ? 0 : Number(h[1]) * 60 + Number(h[2] ?? 0) : { nuit: 0, matin: 420, midi: 720, soir: 1140, "apres-midi": 900 }[moment] ?? 480;
    if (h && !h[3] && /soir|apres-midi/.test(moment) && minutes < 720) minutes += 720;
    if (minutes > 1439) return null;
    const j = JOURS.indexOf(m[1] ?? "");
    return { cadence, minutes, jour: cadence === "semaine" ? j >= 0 ? j : jourCourant : null, consigne: reste[0].toUpperCase() + reste.slice(1), defaut: !h, decalage: /^apres-demain/.test(m[0]) ? 2 : /^demain/.test(m[0]) ? 1 : 0 };
  }
  return null;
}

export type Rappel = { quoi: string; quand: (Omit<Horaire, "consigne"> & { exact?: Date }) | null };
/** « Rappelle-moi demain à 9 h d'appeler Paul » ; `quand` est `null` si le moment manque ou n'est pas compris : il est alors demandé. */
export function lireRappel(message: string, maintenant = new Date(), jourCourant = 0): Rappel | null {
  const brut = heureEnChiffres(message.replace(/\s+/g, " ").trim()), m = /^(?:(?:bonjour|bonsoir|salut|aura|stp)[ ,!.]*)*(?:(?:tu peux|peux-tu|pourrais-tu) me rappeler|rappelle[sz]?[- ]moi|(?:fais|cr[ée]e|mets|programme)[- ](?:moi )?un rappel)(?!\p{L})[ ,:]*/iu.exec(brut); if (!m || brut.length > 600) return null;
  const suite = brut.slice(m[0].length).trim(), propre = (t: string) => t.replace(/\s+/g, " ").replace(/^[\s,:;-]+/, "").trim().replace(/^(?:de |d['’]|que |pour |qu['’])/i, "").replace(/[\s,.!?;:-]+$/, "").trim();
  // « Rappelle-moi la capitale du Ghana », « rappelle-moi ce que tu as dit » : une question, pas un rappel.
  const dans = /(?<!\p{L})dans (\d{1,3}|une?) (minutes?|min|heures?|h|jours?)(?!\p{L})/iu.exec(suite);
  if (dans) { const n = /^u/i.test(dans[1]) ? 1 : Number(dans[1]), ms = n * (/^m/i.test(dans[2]) ? 60_000 : /^h/i.test(dans[2]) ? 3_600_000 : 86_400_000), quoi = propre(suite.replace(dans[0], " ")); if (n && quoi) return { quoi: quoi[0].toUpperCase() + quoi.slice(1), quand: { cadence: "une_fois", minutes: 0, jour: null, defaut: false, decalage: 0, exact: new Date(maintenant.getTime() + ms) } }; }
  const h = lireTache(suite, jourCourant, true) ?? (HEURE.test(plat(suite)) ? lireTache(`aujourd'hui ${suite}`, jourCourant, true) : null); if (h) { const { consigne, ...quand } = h, quoi = propre(consigne); return quoi ? { quoi: quoi[0].toUpperCase() + quoi.slice(1), quand } : null; }
  return /^(?:de |d['’]|que (?:je|j['’]))/i.test(suite) || /un rappel/i.test(m[0]) && propre(suite) ? { quoi: propre(suite).replace(/^./u, (c) => c.toUpperCase()), quand: null } : null;
}

const morceaux = (d: Date, fuseau: string) => { const x: Record<string, number> = {}; for (const p of new Intl.DateTimeFormat("en-US", { timeZone: fuseau, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(d)) if (p.type !== "literal") x[p.type] = Number(p.value); return x; };
export const fuseauSur = (f: string | null | undefined) => { try { if (!f) return "UTC"; new Intl.DateTimeFormat("fr", { timeZone: f }); return f; } catch { return "UTC"; } };
/** L'instant exact d'une heure locale, changement d'heure compris. */
function instant(a: number, m: number, j: number, minutes: number, fuseau: string): Date {
  const voulu = Date.UTC(a, m - 1, j, 0, minutes); let t = voulu;
  for (let i = 0; i < 3; i++) { const x = morceaux(new Date(t), fuseau), ecart = voulu - Date.UTC(x.year, x.month - 1, x.day, x.hour, x.minute); if (!ecart) break; t += ecart; }
  return new Date(t);
}
export const jourLocal = (d: Date, fuseau: string) => { const x = morceaux(d, fuseau); return new Date(Date.UTC(x.year, x.month - 1, x.day)).getUTCDay(); };
/** Première fois strictement après `apres`. */
export function prochaineFois(o: { cadence: Cadence; minutes: number; jour: number | null; fuseau: string; decalage?: number }, apres: Date): Date {
  const l = morceaux(apres, o.fuseau);
  for (let k = o.decalage ?? 0; k <= 9; k++) {
    const d = new Date(Date.UTC(l.year, l.month - 1, l.day + k)), t = instant(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), o.minutes, o.fuseau);
    if (t > apres && (o.cadence !== "semaine" || d.getUTCDay() === o.jour)) return t;
  }
  return new Date(apres.getTime() + 86_400_000);
}
const heureDite = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
export const cadenceDite = (h: { cadence: Cadence; minutes: number | null; jour: number | null }) => `${h.cadence === "jour" ? "chaque jour" : h.cadence === "semaine" ? `chaque ${JOURS[h.jour ?? 0]}` : "une seule fois"} à ${heureDite(h.minutes ?? 0)}`;
const dateDite = (d: Date, fuseau: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: fuseau }).format(d);
const ville = (f: string) => f === "UTC" ? "heure universelle" : ((v) => `heure ${/^[AEIOUÉHY]/.test(v) ? "d'" : "de "}${v}`)(f.split("/").at(-1)!.replace(/_/g, " "));
export const titreDe = (consigne: string) => consigne.replace(/\s+/g, " ").replace(/[.!?]+$/, "").slice(0, 80);
export const direProgramme = (h: Horaire, fuseau: string, premiere: Date) => `**C'est programmé**, ${cadenceDite(h)} (${ville(fuseau)}) : « ${h.consigne.slice(0, 300)} »\n\nPremier résultat : ${dateDite(premiere, fuseau)} à ${heureDite(h.minutes)}.${h.defaut ? " J'ai choisi cette heure ; dites-moi si vous en préférez une autre." : ""}\n\nVous pouvez fermer Aura et éteindre votre téléphone : le résultat vous attendra ici. Pour arrêter ou supprimer cette tâche : menu **Tâches**.`;
export const dateHeure = (d: Date, fuseau: string) => { const x = morceaux(d, fuseau); return `${dateDite(d, fuseau)} à ${heureDite(x.hour * 60 + x.minute)}`; };
export const direRappel = (quoi: string, h: { cadence: Cadence; minutes: number; jour: number | null }, premiere: Date, fuseau: string, courriel: boolean) => `« ${quoi} », ${h.cadence === "une_fois" ? dateHeure(premiere, fuseau) : `${cadenceDite(h)}, à partir de ${dateDite(premiere, fuseau)}`} (${ville(fuseau)}). Vous le recevrez ici${courriel ? " et par e-mail" : ""}.`;
export const REFUS: Record<string, string> = {
  premium: "Les rappels et les tâches programmées font partie d'**Aura Premium**. Je peux faire un travail tout de suite : redemandez-le-moi sans l'horaire. Pour un simple rappel, le menu **Rappels** est gratuit : il s'affiche quand Aura est ouverte.",
  compte: "Pour cette recherche en plusieurs parties, il faut un compte gratuit : c'est là que je garde vos résultats. Touchez **Se connecter** dans le menu, puis redemandez-moi.",
  nombre: "Vous avez déjà 5 tâches programmées. Supprimez-en une dans le menu **Tâches**, puis redemandez-moi.",
  jour: "Vous avez déjà lancé 2 missions longues aujourd'hui. La prochaine sera possible demain ; je peux vous donner une réponse plus courte tout de suite si vous préférez.",
  site: "Trop de missions sont déjà en cours en ce moment. Réessayez un peu plus tard.",
  panne: "Je n'ai pas réussi à enregistrer cette tâche : rien n'est programmé. Réessayez dans un instant.",
};

/** Un travail trop grand pour une seule réponse. Volontairement étroit : une demande ordinaire reçoit sa réponse tout de suite. */
export function lireLongue(message: string): { parties: number; recherche: boolean; format: "docx" | "pdf" } | null {
  const t = plat(message.replace(/\s+/g, " ").trim()); if (t.length < 20 || t.length > 3000 || /^(?:comment|pourquoi|qu'est|c'est quoi|quel)/.test(t)) return null;
  const demande = /(?:^|[ ,.'])(?:fais|faites|faire|ecris|ecrire|ecrivez|redige[rz]?|prepare[rz]?|cree[rz]?|realise[rz]?|mene[rz]?|lance[rz]?|produi[st]|veux|voudrais|aimerais|besoin)(?![a-z])/.test(t); if (!demande) return null;
  const n = (r: RegExp) => { const m = r.exec(t); return m ? Number(m[1]) || { quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20 }[m[1]] || 0 : 0; };
  const NB = "(\\d{1,2}|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt)", chap = n(new RegExp(`(?:en|de|avec|contenant) ${NB} (?:grandes? )?(?:chapitres|parties|sections)`)), pages = n(new RegExp(`${NB} pages`));
  const recherche = /(?:recherche|enquete|etude|analyse) (?:tres )?approfondie/.test(t);
  if (!recherche && chap < 4 && pages < 6) return null;
  return { parties: Math.min(10, Math.max(3, chap || (pages ? Math.ceil(pages / 1.5) : 5))), recherche, format: /(?<![a-z])pdf(?![a-z])/.test(t) ? "pdf" : "docx" };
}
export const direLongue = (l: { parties: number; recherche: boolean }) => `**C'est parti.** Ce travail est trop long pour une seule réponse : je le fais en ${l.parties} parties${l.recherche ? ", avec des recherches et leurs sources" : ""}, je contrôle chacune, puis je les réunis dans un fichier.\n\nVous pouvez fermer Aura et éteindre votre téléphone : le résultat vous attendra ici. Pour suivre l'avancement, mettre en pause ou arrêter : menu **Tâches**.`;
