/**
 * Actions d'Aura pour l'administrateur : envoyer un e-mail, créer un rappel, programmer une tâche.
 * Aura propose, l'administrateur confirme, l'exécuteur agit. Un modèle peut écrire le texte d'un e-mail ; il ne peut ni l'envoyer, ni choisir le destinataire.
 */
import { z } from "npm:zod@4.6.7";
import { emailAvailable, messageHtml, sendEmail } from "./courriel.ts";
import { ErreurOutil, outil, type Outil, ouvrir } from "./executeur.ts";
import type { ChatMessage } from "./ollama.ts";
import { rediger } from "./methode_courriel.ts";
import { prenomValable } from "./soi.ts";
import type { Store } from "./store.ts";
import { type Cadence, cadenceDite, dateHeure, direLongue, direProgramme, direRappel, jourLocal, lireLongue, lireRappel, lireTache, prochaineFois, REFUS, titreDe } from "./taches.ts";

export type Action = { id: string; user_id: string; conversation_id: string | null; genre: "courriel" | "rappel" | "tache"; contenu: Record<string, unknown>; etat: "proposee" | "en_cours" | "faite" | "echec" | "annulee"; preuve: string | null; created_at: string };
export const COURRIELS_JOUR = 20;
const ADRESSE = /[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi;
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'");

/** « Envoie un e-mail à paul@exemple.org pour lui dire que… ». Écrire un e-mail sans demander l'envoi reste une rédaction ordinaire. */
const lireAdresses = (m: string) => [...new Set((m.match(ADRESSE) ?? []).map((x) => x.toLowerCase()))];
export function lireCourriel(message: string): { a: string[]; demande: string } | null {
  const p = plat(message.trim());
  if (!/^(?:(?:bonjour|bonsoir|salut|aura|stp|s'il te plait|ok)[ ,!.]*)*(?:(?:tu peux|peux-tu|pourrais-tu|je veux que tu|je voudrais que tu) )?(?:m')?(?:envoie[srz]?|envoyer|envoyez|expedie[rz]?)(?![a-z])/.test(p)) return null;
  if (!/(?<![a-z])(?:e-?mails?|mails?|courriels?)(?![a-z])/.test(p.replace(ADRESSE, " ")) && !new RegExp(ADRESSE.source, "i").test(message)) return null;
  if (/(?:^|[ ,.])envoie[srz]?[- ]moi(?![a-z])/.test(p)) return null;
  return { a: lireAdresses(message), demande: message.trim().slice(0, 4000) };
}

export const Courriel = z.strictObject({ a: z.email().max(200), objet: z.string().trim().min(1).max(150).refine((x) => !/[\r\n]/.test(x)), texte: z.string().trim().min(2).max(8000), repondre_a: z.email().max(200).nullable() });
const Programme = z.strictObject({ genre: z.literal("programmee"), conversation_id: z.uuid().nullable(), titre: z.string().min(1).max(160), consigne: z.string().min(3).max(4000), cadence: z.enum(["une_fois", "jour", "semaine"]), minutes: z.number().int().min(0).max(1439), jour_semaine: z.number().int().min(0).max(6).nullable(), fuseau: z.string().max(64), prochaine: z.string().max(40), donnees: z.record(z.string(), z.unknown()) });
/** Seules actions qui modifient quelque chose. L'exécuteur les refuse sans administrateur ET confirmation, et toujours à un modèle. */
export const OUTILS_ADMIN: Record<string, Outil> = {
  envoyer_courriel: outil({ titre: "Envoyer un e-mail", effet: "modifie", delai: 22_000, max: 1, entree: Courriel, sortie: z.object({ preuve: z.string() }),
    faire: async (e) => { if (!emailAvailable()) throw new ErreurOutil("refuse", "L'envoi d'e-mails n'est pas configuré."); return { preuve: await sendEmail(e.a, e.objet, messageHtml(e.texte), null, e.repondre_a) }; } }),
  programmer: outil({ titre: "Programmer un rappel ou une tâche", effet: "modifie", delai: 8_000, max: 1, entree: Programme, sortie: z.object({ id: z.string().optional(), refus: z.string().optional() }),
    faire: async (e, c) => { if (!c.store.creerTache) throw new ErreurOutil("refuse", "Indisponible."); return await c.store.creerTache(c.user.id, e); } }),
};
/** Réponse à une proposition en attente. Un « oui » suivi d'autre chose n'est pas une confirmation. */
export function lireAccord(message: string): "oui" | "non" | "reponses" | null {
  const p = plat(message).replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ").trim();
  return /^(?:oui )?avec (?:les )?reponses$/.test(p) ? "reponses" : /^(?:oui(?: (?:je confirme|vas y|confirme|c'est bon|envoie(?: le)?))?|je confirme|confirme|d'accord|ok|vas y|c'est bon|envoie(?: le)?)$/.test(p) ? "oui" : /^(?:non(?: (?:merci|annule))?|annule[rz]?|laisse tomber|stop)$/.test(p) ? "non" : null;
}
/** « Plus court », « change l'objet », « ajoute que… » : l'e-mail proposé est repris, pas envoyé. */
const REPRISE = /^(?:non[ ,]+)?(?:(?:peux-tu|tu peux|il faut) )?(?:plus (?:court|long|poli|simple|direct|chaleureux|formel)|moins |change|modifie|remplace|corrige|ajoute|enleve|retire|supprime la|raccourci|rallonge|mets|met |dis |ecris |signe|traduis|refais|l'objet|l'adresse)/;
const LETTRE = "**Voici l'e-mail. Il n'est pas encore envoyé.**";
export const direCourriel = (c: { a: string; objet: string; texte: string }, reserves: string[] = []) => `${LETTRE}\n\n**À :** ${c.a}\n**Objet :** ${c.objet}\n\n${c.texte.split("\n").map((l) => `> ${l}`).join("\n")}\n\n${reserves.length ? `**À vérifier avant d'envoyer :**\n${reserves.map((x) => `- ${x}`).join("\n")}\n\n` : ""}Je l'envoie ?`;

/** Présente dans chaque proposition : un « oui » ne vaut que s'il répond juste après elle. */
const ACCORD = "Rien n'est encore programmé. Vous confirmez ?";
const ECRIT_SEULEMENT = "Un e-mail se relit avant de partir. Demandez-le-moi par écrit dans la discussion : je vous le montrerai, puis vous confirmerez. Rien n'est envoyé.";
type Moyens = { store: Store; user: { id: string; is_anonymous: boolean }; conversation: string; zone: string; ici: Date; dernier: string | null; prenom: string | null; ecrire: (m: ChatMessage[]) => Promise<string>; /** Demande dite à voix haute : « douteux » quand elle a été mal entendue. */ oral?: "net" | "douteux" };
const quandDe = (l: Record<string, unknown>) => ({ cadence: l.cadence as Cadence, minutes: Number(l.minutes ?? 0), jour: (l.jour_semaine ?? null) as number | null });
const dire = (l: Record<string, unknown>, premiere: Date) => (l.donnees as { rappel?: boolean })?.rappel ? direRappel(String(l.consigne), quandDe(l), premiere, String(l.fuseau), Boolean((l.donnees as { courriel?: boolean }).courriel)) : direProgramme({ ...quandDe(l), consigne: String(l.consigne), defaut: false, decalage: 0 }, String(l.fuseau), premiere);

/** Le serveur, jamais un modèle, reconnaît la demande et vérifie le droit : e-mail (administrateur), rappel et tâche (Premium ou administrateur), mission longue (tous). `null` : rien à programmer ici. */
export async function actionsDemandees(message: string, o: Moyens): Promise<string | null> {
  const { store, user, zone, ici } = o; if (!store.creerTache) return null;
  const estAdmin = () => user.is_anonymous ? Promise.resolve(false) : Promise.resolve(store.isAdmin?.(user.id) ?? false).catch(() => false);
  const preparer = async (a: string, demande: string, remplace?: string) => {
    try {
      const prenom = o.prenom ?? prenomValable((await Promise.resolve(store.profile?.(user.id) ?? null).catch(() => null))?.display_name), { lettre, reserves } = await rediger(demande, prenom, o.ecrire);
      const contenu = { a, objet: lettre.objet, texte: lettre.texte }; console.log("aura-courriel", JSON.stringify({ reserves: reserves.length }));
      if (remplace) await store.finirAction!(remplace, "annulee", "remplacé");
      await store.proposerAction!(user.id, o.conversation, "courriel", contenu); return direCourriel(contenu, reserves);
    } catch (e) { console.error("aura-courriel", String((e as Error)?.message ?? e).slice(0, 160)); return "Je n'ai pas pu préparer cet e-mail : mes services sont indisponibles. Rien n'est envoyé. Réessayez dans un moment."; }
  };
  const rate = (e: unknown) => { console.error("aura-tache-creation", String((e as Error)?.message ?? e).slice(0, 160)); return { refus: "panne" } as { id?: string; refus?: string }; };
  const accord = o.dernier?.includes(ACCORD) || o.dernier?.includes(LETTRE) ? lireAccord(message) : null, reprise = !accord && Boolean(o.dernier?.includes(LETTRE)) && message.length < 1500 && REPRISE.test(plat(message.trim()));
  // À voix haute, un e-mail ne part pas : il doit être relu. Et rien n'est programmé sur une phrase mal entendue.
  if (o.oral && (o.dernier?.includes(LETTRE) && (accord || reprise) || lireCourriel(message)) && await estAdmin()) return ECRIT_SEULEMENT;
  if (o.oral === "douteux" && accord) return "Je vous ai mal entendu. Rien n'est programmé pour l'instant. Vous confirmez, oui ou non ?";
  if ((accord || reprise) && store.actionEnAttente && store.prendreAction && store.finirAction && await estAdmin()) {
    const a = await store.actionEnAttente(user.id, o.conversation); if (!a) return "Cette demande n'attend plus de réponse. Redites-la-moi et je la prépare à nouveau.";
    if (reprise) { const v = a.contenu as { a: string; objet: string; texte: string }; return await preparer(lireAdresses(message)[0] ?? v.a, `Voici l'e-mail déjà écrit.\nOBJET : ${v.objet}\n\n${v.texte}\n\nChangement demandé : ${message.trim()}\nRends l'e-mail entier, en ne changeant que cela.`, a.id); }
    if (accord === "non") { await store.finirAction(a.id, "annulee", null); return a.genre === "courriel" ? "C'est annulé : l'e-mail n'est pas envoyé." : "C'est annulé : rien n'a été programmé."; }
    if (a.genre === "courriel") return await envoyerCourriel(store, user, a, accord === "reponses" ? await store.adresse?.(user.id) ?? null : null);
    const l = { ...a.contenu }; let premiere = new Date(String(l.prochaine));
    if (premiere <= ici) { if (l.cadence === "une_fois") { await store.finirAction(a.id, "annulee", "heure passée"); return "L'heure prévue est déjà passée : rien n'a été programmé. Donnez-moi une nouvelle heure."; } premiere = prochaineFois({ ...quandDe(l), fuseau: zone }, ici); l.prochaine = premiere.toISOString(); }
    const prise = await store.prendreAction(a.id, user.id); if (!prise) return "Cette demande a déjà été traitée : je ne la fais pas deux fois.";
    const r = await ouvrir(OUTILS_ADMIN, { user, store, admin: true, fichiers: false, confirme: true })("programmer", l), fait = r.ok ? r.donnees as { id?: string; refus?: string } : rate(new Error(r.erreur.message));
    await store.finirAction(a.id, fait.id ? "faite" : "echec", fait.id ?? fait.refus ?? null).catch(rate);
    return fait.id ? `C'est confirmé et enregistré. ${dire(l, premiere)}` : REFUS[fait.refus ?? "panne"] ?? REFUS.panne;
  }
  const c = lireCourriel(message);
  if (c && store.proposerAction && await estAdmin()) {
    if (!c.a.length) return "À quelle adresse dois-je l'envoyer ? Redonnez-moi la demande avec l'adresse e-mail du destinataire. Rien n'est envoyé pour l'instant.";
    if (c.a.length > 1) return "Je prépare un e-mail pour une seule personne à la fois. Dites-moi par quelle adresse commencer. Rien n'est envoyé pour l'instant.";
    return await preparer(c.a[0], c.demande);
  }
  const jour = jourLocal(ici, zone), rappel = lireRappel(message, ici, jour), h = rappel ? null : lireTache(message, jour), longue = rappel || h ? null : lireLongue(message);
  if (o.oral === "douteux" && (longue || rappel || h)) return "Je vous ai mal entendu, alors je n'ai rien programmé. Pouvez-vous redire votre demande ?";
  if (longue) {
    const cree = await store.creerTache(user.id, { genre: "longue", conversation_id: o.conversation, titre: titreDe(message), consigne: message.slice(0, 4000), fuseau: zone, donnees: longue }).catch(rate);
    return cree.refus ? REFUS[cree.refus] ?? REFUS.panne : direLongue(longue);
  }
  if (!rappel && !h) return null;
  if (user.is_anonymous) return REFUS.premium;
  const admin = await estAdmin();
  if (!admin && !(await Promise.resolve(store.premiumUntil?.(user.id) ?? null).catch(() => null))) return REFUS.premium;
  if (rappel && !rappel.quand) return `Quand dois-je vous rappeler « ${rappel.quoi} » ? Redites-le-moi avec le moment, par exemple : « Rappelle-moi demain à 9 h de… ». Rien n'est programmé pour l'instant.`;
  const q = rappel ? rappel.quand! : h!, quoi = rappel ? rappel.quoi : h!.consigne, premiere = rappel?.quand?.exact ?? prochaineFois({ ...q, fuseau: zone }, ici);
  const l = { genre: "programmee", conversation_id: o.conversation, titre: titreDe(quoi), consigne: rappel && quoi.length < 3 ? `${quoi}…` : quoi, cadence: q.cadence, minutes: q.minutes, jour_semaine: q.jour, fuseau: zone, prochaine: premiere.toISOString(), donnees: { offre: admin ? "admin" : "premium", ...(rappel ? { rappel: true, ...(admin && emailAvailable() ? { courriel: true } : {}) } : {}) } };
  if (admin && store.proposerAction) {
    try { await store.proposerAction(user.id, o.conversation, rappel ? "rappel" : "tache", l); } catch (e) { rate(e); return REFUS.panne; }
    return `${rappel ? "**Rappel à confirmer**" : "**Tâche à confirmer**"}\n\n${rappel ? dire(l, premiere) : `« ${l.titre} », ${cadenceDite(q)}. Première fois : ${dateHeure(premiere, zone)}.`}\n\n${ACCORD}`;
  }
  const cree = await store.creerTache(user.id, l).catch(rate);
  return cree.refus ? REFUS[cree.refus] ?? REFUS.panne : rappel ? `C'est noté. ${dire(l, premiere)}` : direProgramme(h!, zone, premiere);
}

/** L'administrateur vient de répondre « oui » : exactement l'e-mail affiché part, une seule fois. La réponse dit le vrai résultat. */
async function envoyerCourriel(store: Store, user: { id: string; is_anonymous: boolean }, a: Action, repondreA: string | null): Promise<string> {
  const c = a.contenu as { a: string; objet: string; texte: string }, e = Courriel.safeParse({ a: c.a, objet: c.objet, texte: c.texte, repondre_a: repondreA });
  if (!e.success) return "Cet e-mail a un problème d'adresse, d'objet ou de texte : il n'est pas envoyé. Redites-moi la demande.";
  if (!emailAvailable()) return "L'envoi d'e-mails n'est pas configuré : rien n'a été envoyé.";
  if (await store.courrielsDuJour!(user.id) >= COURRIELS_JOUR) return `La limite de ${COURRIELS_JOUR} e-mails par jour est atteinte : rien n'a été envoyé.`;
  if (!(await store.prendreAction!(a.id, user.id))) return "Cette demande a déjà été traitée : je ne l'envoie pas deux fois.";
  const r = await ouvrir(OUTILS_ADMIN, { user, store, admin: true, fichiers: false, confirme: true })("envoyer_courriel", e.data);
  // Refus clair du service, ou absence de réponse : dans le second cas, l'e-mail est peut-être parti.
  const refus = !r.ok && Boolean(r.erreur.statut || r.erreur.code === "refuse");
  await store.finirAction!(a.id, r.ok ? "faite" : "echec", r.ok ? (r.donnees as { preuve: string }).preuve : refus ? "refusé par le service" : "résultat inconnu").catch((x) => console.error("aura-courriel-journal", String((x as Error).message).slice(0, 160)));
  return r.ok ? `**L'e-mail est parti** vers ${c.a} : le service d'envoi l'a accepté. Je ne peux pas savoir s'il a été lu.` : refus ? "**L'e-mail n'est pas parti** : le service d'envoi l'a refusé. Redites-moi la demande pour réessayer." : "**Je ne sais pas si l'e-mail est parti** : le service n'a pas répondu. Vérifiez avec le destinataire avant de recommencer.";
}
