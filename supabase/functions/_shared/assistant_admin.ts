/**
 * Volet assistant d'Aura Core, pour l'administrateur, à l'écrit comme à la voix : faire le point, expliquer un mot de la console, ouvrir le bon écran, retrouver une ancienne recherche.
 * Lecture seule, sans modèle de langage : aucun chiffre de la console n'est envoyé à un service extérieur. Texte expliqué : docs/ASSISTANT_ADMIN.md.
 */
import { SITE } from "./courriel.ts";
import type { Passe } from "./memoire.ts";
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
/** Niveau du jeton, déjà vérifié par le serveur d'authentification : « aal2 » après le code à 6 chiffres. */
export function codeVerifie(jwt: string): boolean {
  try { const p = (jwt.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/"); return JSON.parse(atob(p.padEnd(Math.ceil(p.length / 4) * 4, "="))).aal === "aal2"; } catch { return false; }
}
export type PointPerso = { taches: { titre: string; prochaine: string | null }[]; rappels: { titre: string; quand: string }[]; objectif: string | null };
export type PointConsole = { negatifs: number; sansReponse: number; inscrits: number; sauvegarde: { fin: string | null; telechargee: string | null } | null; examens: { justes: number; notees: number; fin: string }[]; fluxEnPanne: number };

/** Mots de la console. `ambigu` : le mot a aussi un sens courant ; il faut alors parler d'Aura ou de la console. */
const ECRANS: { cle: string; nom: string; mots: RegExp; ambigu?: boolean; quoi: string }[] = [
  { cle: "feedback", nom: "À améliorer", mots: /a ameliorer|avis negatifs?|mauvaises? reponses?|pouces? (?:en )?bas/, quoi: "Les réponses que des personnes n'ont pas aimées. Vous y écrivez la bonne consigne, et Aura s'en sert la fois suivante." },
  { cle: "examen", nom: "Examen de nuit", mots: /examen de nuit|examen d'aura|(?:mon|dernier) examen/, quoi: "Aura répond à une série de questions dont on connaît la réponse. La note montre si elle progresse ou recule." },
  { cle: "mesures", nom: "Mesures des modèles", mots: /mesures?(?: des modeles)?/, ambigu: true, quoi: "Quel modèle répond, à quelle vitesse, et avec combien d'échecs." },
  { cle: "audit", nom: "Audit", mots: /audit/, ambigu: true, quoi: "Les comptes, les appareils et les connexions, pour repérer un robot ou un accès anormal." },
  { cle: "users", nom: "Utilisateurs", mots: /utilisateurs?|inscrits/, ambigu: true, quoi: "La liste des comptes. Vous pouvez y offrir l'accès Premium." },
  { cle: "kb", nom: "Base de connaissances", mots: /base de connaissances?|fiches? (?:de savoir|verifiees?)/, quoi: "Les fiches vérifiées qu'Aura cite dans ses réponses." },
  { cle: "competences", nom: "Compétences", mots: /competences?/, ambigu: true, quoi: "Les méthodes de travail d'Aura : comment écrire une lettre, préparer un budget…" },
  { cle: "veille", nom: "Actualités", mots: /actualites|veille|fils? d'actualite|flux/, ambigu: true, quoi: "Les médias qu'Aura lit régulièrement, par région et par sujet." },
  { cle: "modeles", nom: "Modèles d'IA", mots: /modeles? (?:d'ia|ia|en ligne)|modele aura/, quoi: "Les moteurs qui écrivent les réponses. Si l'un est plein ou en panne, le suivant prend sa place. Le modèle Aura est le vôtre : il répond en dernier secours." },
  { cle: "apparence", nom: "Apparence et mises à jour", mots: /apparence|style du site/, ambigu: true, quoi: "Le style du site, avec un aperçu avant de l'appliquer." },
  { cle: "settings", nom: "Réglages", mots: /reglages?|quotas?/, ambigu: true, quoi: "Les limites gratuites par jour et les options du site. Un quota est la quantité gratuite autorisée chaque jour." },
  { cle: "plans", nom: "Offres et prix", mots: /offres et prix|prix du premium|offre premium/, quoi: "Le nom, le prix et le contenu des offres." },
  { cle: "payments", nom: "Paiements", mots: /paiements?/, ambigu: true, quoi: "La liste des paiements et leur état." },
  { cle: "safety", nom: "Sécurité", mots: /securite/, ambigu: true, quoi: "Les demandes bloquées et les tentatives de tromper Aura." },
  { cle: "log", nom: "Journal", mots: /journal/, ambigu: true, quoi: "Tout ce qui a été changé dans la console, avec la date." },
  { cle: "dash", nom: "Tableau de bord", mots: /tableau de bord|sauvegardes?/, ambigu: true, quoi: "La vue d'ensemble d'Aura. La sauvegarde s'y lance : c'est une copie de toutes les données, à télécharger et à garder ailleurs." },
];
const ORGANES: [RegExp, string][] = [[/aura core/, "**Aura Core** est le chef d'orchestre. Il comprend la demande, choisit comment y répondre, fait vérifier, puis donne la réponse."], [/aura verifier/, "**Aura Verifier** est le contrôleur. Il relit la réponse et cherche les erreurs avant l'envoi."], [/aura rewriter/, "**Aura Rewriter** est le correcteur. Il refait ce que le contrôleur a refusé, puis le contrôleur relit."], [/aura recovery/, "**Aura Recovery** est la réparation. Si une étape échoue, elle essaie un autre chemin."]];
const lien = (cle: string, nom: string) => `[${nom}](${SITE()}/admin#${cle})`;

export type DemandeAdmin = { genre: "point" } | { genre: "explique" | "ouvre"; texte: string } | { genre: "retrouve"; sujet: string };
export function lireDemandeAdmin(message: string): DemandeAdmin | null {
  if (message.length > 180) return null;
  const p = plat(message).replace(/^(?:(?:bonjour|bonsoir|salut|ok|aura|s'il te plait|stp)[ ,.!]+)+/, "").replace(/[ .!?]+$/, "");
  if (/^(?:(?:tu peux|peux-tu|peux tu) )?(?:me )?(?:fais|fait|faire|donne)(?:[- ]moi)? (?:le|un|mon) point(?: (?:du jour|de la journee|sur (?:la|ma) console|sur aura|admin|complet|aujourd'hui|maintenant))?$|^(?:mon|le) point du jour$|^(?:qu'est[- ]ce que (?:j'ai a|je dois) faire|que dois[- ]je faire|j'ai quoi a faire) (?:aujourd'hui|(?:sur|dans) (?:la|ma) console|pour aura)|^(?:donne[- ]moi |fais[- ]moi )?(?:l'etat|le resume|le bilan|un resume|un bilan) (?:de|d') ?(?:la console|ma console|aura|mon compte admin)$|^comment va aura$|^(?:quelles sont |montre[- ]moi |liste )?mes taches (?:d'admin\w*|admin|de mon compte admin)$/.test(p)) return { genre: "point" };
  const r = /^(?:(?:tu peux|peux-tu|peux tu|aide[- ]moi a) )?(?:me )?(?:retrouve[rz]?|cherche[rz]?|recherche[rz]?)(?:[- ]moi)? (?:(?:dans )?(?:ma|mes|la|les|une|notre|nos|l')? ?(?:ancienne?s? |derniere?s? )?(?:conversation|discussion|recherche|question)s?) (?:ou (?:on|nous|je|j') ?(?:parl\w+|a parle|avons parle|ai parle|disait|disais)? ?(?:de |d'|du |des )?|sur (?:le |la |les |l'|mon |ma |mes )?|a propos (?:de |du |des |d')|concernant (?:le |la |les |l')?|de |du |des |d')(.{3,100})$/.exec(p);
  if (r) return { genre: "retrouve", sujet: r[1] };
  const demandeSens = /(?:c'est quoi|qu'est[- ]ce que?|explique|a quoi (?:sert|servent)|que veut dire|ca veut dire quoi)/.test(p), demandeLieu = /^(?:ou (?:est|sont|se trouve|trouver|voir|je (?:trouve|vois))|ouvre|montre[- ]moi|emmene[- ]moi|comment (?:ouvrir|voir|acceder|aller))/.test(p);
  if (!demandeSens && !demandeLieu) return null;
  if (demandeSens) { const o = ORGANES.find(([m]) => m.test(p)); if (o) return { genre: "explique", texte: o[1] }; }
  const console_ = /(?<![a-z])(?:console|aura|admin\w*)(?![a-z])/.test(p), e = ECRANS.find((x) => new RegExp(`(?<![a-z])(?:${x.mots.source})(?![a-z])`).test(p) && (!x.ambigu || console_)); if (!e) return null;
  return demandeSens ? { genre: "explique", texte: `**${e.nom}** : ${e.quoi.charAt(0).toLowerCase()}${e.quoi.slice(1)}\n\nPour l'ouvrir : ${lien(e.cle, e.nom)}.` } : { genre: "ouvre", texte: `Voici l'écran : ${lien(e.cle, e.nom)}.\n\n${e.quoi}` };
}

export const DEMANDE_CODE = "Pour voir aussi la console, entrez votre code à 6 chiffres.";
const J = 86_400_000, jours = (d: string, ici: Date) => Math.floor((ici.getTime() - Date.parse(d)) / J), s = (n: number, mot: string) => `${n} ${mot.split(" ").map((m) => n < 2 || /[sx]$/.test(m) ? m : /eau$/.test(m) ? `${m}x` : `${m}s`).join(" ")}`;
const net = (t: string, n: number) => { const x = t.replace(/[<>[\]()*_#`|\s]+/g, " ").trim(); return x.length > n ? `${x.slice(0, n).replace(/\s\S*$/, "")}…` : x; };
export function direPoint(perso: PointPerso, c: PointConsole | null, o: { ici: Date; zone: string }): string {
  const quand = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: o.zone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
  const faire: string[] = [], bien: string[] = [];
  if (c) {
    if (c.negatifs) faire.push(`Relire ${s(c.negatifs, "avis négatif")} des 7 derniers jours : ${lien("feedback", "À améliorer")}.`); else bien.push("aucun avis négatif depuis 7 jours");
    if (!c.sauvegarde?.fin) faire.push(`Lancer une première sauvegarde : ${lien("dash", "Tableau de bord")}.`);
    else { const n = jours(c.sauvegarde.fin, o.ici); if (n >= 7) faire.push(`Faire une sauvegarde : la dernière a ${s(n, "jour")}. ${lien("dash", "Tableau de bord")}.`); else { bien.push(n < 1 ? "sauvegarde faite il y a moins d'un jour" : `sauvegarde faite il y a ${s(n, "jour")}`); if (!c.sauvegarde.telechargee) faire.push(`Télécharger la dernière sauvegarde, pour en garder une copie chez vous : ${lien("dash", "Tableau de bord")}.`); } }
    if (c.sansReponse) faire.push(`Regarder ${s(c.sansReponse, "question")} sans bonne réponse depuis 7 jours : ${lien("feedback", "À améliorer")}.`);
    if (c.fluxEnPanne) faire.push(`Vérifier ${s(c.fluxEnPanne, "média")} qu'Aura n'arrive pas à lire : ${lien("veille", "Actualités")}.`);
    const [a, b] = c.examens; if (a) { const recule = b && b.notees && a.justes / Math.max(1, a.notees) < b.justes / b.notees; (recule ? faire : bien).push(recule ? `Regarder l'examen : ${a.justes} sur ${a.notees}, moins bien que le précédent (${b.justes} sur ${b.notees}). ${lien("examen", "Examen de nuit")}.` : `dernier examen : ${a.justes} sur ${a.notees}`); }
    bien.push(c.inscrits ? `${s(c.inscrits, "nouveau compte")} en 7 jours` : "aucun nouveau compte en 7 jours");
  }
  const moi = [...perso.rappels.slice(0, 5).map((r) => `- Rappel : ${net(r.titre, 90)}, ${quand(r.quand)}.`), ...perso.taches.slice(0, 5).map((t) => `- Tâche : ${net(t.titre, 90)}${t.prochaine ? `, prochaine fois ${quand(t.prochaine)}` : ""}.`), ...(perso.objectif ? [`- Objectif en cours : ${net(perso.objectif, 120)}.`] : [])];
  return [`**Votre point du jour**`, moi.length ? `**Pour vous**\n${moi.join("\n")}` : "**Pour vous** : aucun rappel, aucune tâche et aucun objectif en cours.",
    c ? `${faire.length ? `**À faire dans la console**\n${faire.slice(0, 5).map((x, i) => `${i + 1}. ${x}`).join("\n")}` : "**À faire dans la console** : rien d'urgent."}\n\n**Déjà bon** : ${bien.join(" ; ")}.` : DEMANDE_CODE].join("\n\n");
}
/** Ses propres messages seulement, une ligne par conversation. */
export function direRetrouvees(l: Passe[], sujet: string, mots: string[], zone: string): string {
  const vus = new Set<string>(), nu = (t: string) => plat(t), notes = l.filter((m) => m.role === "user").map((m) => ({ m, n: mots.filter((x) => nu(m.content).includes(x.slice(0, Math.max(4, x.length - 2)))).length })).filter((x) => x.n >= Math.max(1, Math.ceil(mots.length / 2)))
    .sort((a, b) => b.n - a.n || b.m.created_at.localeCompare(a.m.created_at)).filter(({ m }) => !vus.has(m.conversation_id) && vus.add(m.conversation_id)).slice(0, 5);
  if (!notes.length) return `Je n'ai rien retrouvé sur « ${net(sujet, 80)} » dans vos conversations. Essayez avec un autre mot, ou dites-moi à peu près quand c'était.`;
  const date = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: zone, day: "numeric", month: "long" }).format(new Date(d));
  return `**${notes.length > 1 ? `J'ai retrouvé ${notes.length} conversations` : "J'ai retrouvé cette conversation"} :**\n\n${notes.map(({ m }, i) => `${i + 1}. [${net(m.content, 90)}](${SITE()}/#c=${m.conversation_id}), le ${date(m.created_at)}`).join("\n")}\n\nTouchez une ligne pour l'ouvrir.`;
}
