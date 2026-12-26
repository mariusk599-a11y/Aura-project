/** Un passage : les tâches dues sont faites au nom de leur propriétaire, sans aucun droit d'administrateur, et leur résultat est déposé dans la conversation. */
import { handleFiches } from "../aura-fiches/fiches.ts";
import { emailAvailable, messageHtml, sendEmail } from "../_shared/courriel.ts";
import { ouvrir } from "../_shared/executeur.ts";
import { hostedChat } from "../_shared/heberge.ts";
import { avancerLongue, type Longue, type SourceLongue } from "../_shared/mission_longue.ts";
import { OUTILS } from "../_shared/outils.ts";
import type { Store } from "../_shared/store.ts";
import { direEtape } from "../_shared/objectif.ts";
import { fuseauSur, prochaineFois, type Tache } from "../_shared/taches.ts";
import type { WebHit } from "../_shared/web.ts";

export type Base = { modifier(id: string, champs: Record<string, unknown>): Promise<void>; /** Encore active : ni supprimée, ni mise en pause depuis. */ encore(id: string): Promise<boolean>; personne(id: string): Promise<{ id: string; is_anonymous: boolean; sansRappel?: boolean; email?: string | null } | null> };
type Depot = { texte: string; sources: Record<string, unknown>[] };
const ESSAIS = 3;

/** Le magasin d'une tâche : la réponse est retenue jusqu'à ce qu'elle soit bonne, rien n'est écrit pour un essai raté. */
export function magasinDeTache(store: Store, user: { id: string; is_anonymous: boolean; sansRappel?: boolean }) {
  const garde: Depot = { texte: "", sources: [] };
  const s = Object.assign(Object.create(store) as Store, {
    userFromJwt: async () => user, isAdmin: async () => false, rateOk: async () => true, guard: async () => ({ ok: true, status: 200, reason: "" }),
    history: async () => [], touchConversation: async () => {}, updateMessage: async () => {},
    insertMessage: async (r: Record<string, unknown>) => { if (r.role === "assistant") garde.texte = String(r.content ?? ""); return crypto.randomUUID(); },
    insertSources: async (_: string, r: Record<string, unknown>[]) => { garde.sources = r; },
  });
  return { store: s, garde };
}
async function programmee(t: Tache, store: Store, user: { id: string; is_anonymous: boolean; sansRappel?: boolean }, signal: AbortSignal): Promise<Depot> {
  const { store: s, garde } = magasinDeTache(store, user);
  const r = await handleFiches(new Request("http://aura/taches", { method: "POST", signal, headers: { Authorization: "Bearer tache", "Content-Type": "application/json" }, body: JSON.stringify({ message: t.consigne, conversation_id: t.conversation_id, tz: t.fuseau, rappel: false }) }), { store: s, allowedOrigin: "*", tache: true });
  const flux = await r.text(); if (!r.ok) throw new Error(`réponse ${r.status}`);
  // « model_unavailable » : tous les modèles ont échoué, le texte donné n'est qu'un remplacement.
  if (/"model_unavailable":true/.test(flux) || !flux.includes("event: done") || !garde.texte.trim()) throw new Error("aucune réponse complète");
  return garde;
}
const enSources = (s: SourceLongue[]) => s.map((x, i) => ({ position: i + 1, url: x.url, title: x.titre.slice(0, 300), publisher: new URL(x.url).hostname.replace(/^www\./, ""), snippet: "", cited: true, file_id: null, knowledge_source_id: null, source_type: "web" }));

export async function faire(t: Tache, o: { store: Store; base: Base; finA: number; maintenant?: () => number; /** Notification d'appareil, sans contenu. */ prevenir?: (user: string) => Promise<unknown> }): Promise<string> {
  const { store, base } = o, maintenant = o.maintenant ?? Date.now, fuseau = fuseauSur(t.fuseau);
  const suivante = () => t.cadence === "une_fois" ? null : prochaineFois({ cadence: t.cadence, minutes: t.minutes ?? 480, jour: t.jour_semaine, fuseau }, new Date(maintenant()));
  const deposer = async (d: Depot) => {
    // Supprimée ou mise en pause pendant le travail : rien n'est déposé.
    if (!(await base.encore(t.id))) return false;
    const conversation = t.conversation_id ?? await store.createConversation(t.user_id, t.titre.slice(0, 80), null, null);
    const id = await store.insertMessage({ conversation_id: conversation, user_id: t.user_id, role: "assistant", content: d.texte.slice(0, 60_000), status: "complete", mode: null, intent: `tache:${t.genre}`, model: "Aura", cost_usd: 0, credits_charged: 0 });
    if (d.sources.length) await store.insertSources(id, d.sources as unknown as Parameters<Store["insertSources"]>[1]).catch((e) => console.error("aura-taches sources", (e as Error).message));
    await store.touchConversation(conversation).catch(() => {}); t.conversation_id = conversation;
    await o.prevenir?.(t.user_id).catch((e) => console.error("aura-notification", String((e as Error)?.message ?? e).slice(0, 120))); return true;
  };
  const clore = (reussi: boolean, resultat: string) => { const s = suivante(); return base.modifier(t.id, { etat: s ? "active" : reussi ? "finie" : "echec", ...(s ? { prochaine: s.toISOString() } : {}), derniere: new Date(maintenant()).toISOString(), resultat: resultat.slice(0, 400), essais: 0, verrou: null, conversation_id: t.conversation_id }); };
  const entete = `**⏰ ${t.titre}**\n\n`;
  try {
    const user = await base.personne(t.user_id); if (!user) throw new Error("compte introuvable");
    if (t.genre === "longue") {
      const agir = ouvrir(OUTILS, { user, store, admin: false, fichiers: false }), d = t.donnees as unknown as Longue;
      const r = await avancerLongue(t.consigne, d, {
        maintenant, continuer: () => maintenant() < o.finA,
        demander: async (m, x) => { const y = await hostedChat(m, () => {}, { gratuit: true, effort: "low", temperature: 0.4, maxTokens: x.long ? 2200 : 1400, maxChars: 14_000, timeoutMs: 45_000, deadlineMs: 45_000 }); return { texte: y.text, coupe: Boolean(y.coupe) }; },
        chercher: async (q) => { const y = await agir("chercher_web", { demande: q, max: 4 }); return y.ok ? (y.donnees as { resultats: WebHit[] }).resultats : []; },
        garder: async (x) => { await base.modifier(t.id, { donnees: x, essais: 0 }); if (!(await base.encore(t.id))) throw new Arret(); },
      });
      if (!r.fini) { await base.modifier(t.id, { verrou: null, prochaine: new Date(maintenant()).toISOString() }); return "en_cours"; }
      if (!(await deposer({ texte: r.message, sources: enSources(r.sources) }))) throw new Arret();
      await clore(r.reussi, r.resume); return r.reussi ? "faite" : "echec";
    }
    const offre = t.donnees as { offre?: string; rappel?: boolean; courriel?: boolean; objectif?: string; fois?: number }, admin = offre.offre ? Boolean(await store.isAdmin?.(t.user_id)) : false;
    // Tâche prise avec Premium, abonnement fini : mise en pause, jamais supprimée. Celles d'avant Premium continuent.
    if (offre.offre && !admin && !(await store.premiumUntil?.(t.user_id))) { await base.modifier(t.id, { etat: "pause", verrou: null, resultat: "En pause : l'abonnement Premium est terminé." }); return "sans_premium"; }
    if (offre.objectif) {
      const x = await store.objectifParId?.(offre.objectif, t.user_id) ?? null, ici = maintenant();
      if (!x || x.etat !== "actif") { await base.modifier(t.id, { etat: "finie", verrou: null, derniere: null, resultat: "Suivi terminé." }); return "suivi_termine"; }
      const avance = !t.derniere || Date.parse(x.modifie) > Date.parse(t.derniere), fois = avance ? 0 : offre.fois ?? 0, recent = ici - Date.parse(x.modifie) < 86_400_000, apres = (j: number) => prochaineFois({ cadence: "une_fois", minutes: t.minutes ?? 540, jour: null, fuseau, decalage: j }, new Date(ici)).toISOString();
      if (recent && t.derniere) { await base.modifier(t.id, { prochaine: apres(2), essais: 0, verrou: null }); return "suivi_recent"; }
      // Trois relances sans réponse : Aura s'arrête d'elle-même, l'objectif reste.
      const der = fois >= 2; if (!(await deposer({ texte: `**🎯 Je prends des nouvelles : ${x.but}**${der ? "\n\nC'est ma dernière relance, pour ne pas vous déranger. Votre objectif reste enregistré." : ""}\n\n${direEtape(x)}`, sources: [] }))) throw new Arret();
      await base.modifier(t.id, { etat: der ? "finie" : "active", ...(der ? {} : { prochaine: apres(3) }), donnees: { ...t.donnees, fois: fois + 1 }, derniere: new Date(ici).toISOString(), resultat: "Nouvelles prises dans la conversation.", essais: 0, verrou: null, conversation_id: t.conversation_id }); return "suivi";
    }
    if (offre.rappel) {
      if (!(await deposer({ texte: `**⏰ Rappel**\n\n${t.consigne}`, sources: [] }))) throw new Arret();
      // L'heure suivante est écrite avant l'e-mail : une panne après l'envoi ne le fait pas partir deux fois.
      await clore(true, "Rappel déposé dans la conversation."); if (!offre.courriel || !admin) return "rappel";
      const envoye = user.email && emailAvailable() ? await sendEmail(user.email, `Rappel : ${t.titre}`, messageHtml(`${t.consigne}\n\nRappel demandé à Aura.`), null).then(() => true, (e) => { console.error("aura-rappel", String((e as Error).message).slice(0, 160)); return false; }) : false;
      await base.modifier(t.id, { resultat: envoye ? "Rappel déposé dans la conversation et envoyé par e-mail." : "Rappel déposé dans la conversation. L'e-mail n'est pas parti." }); return envoye ? "rappel_courriel" : "rappel_sans_courriel";
    }
    const d = await programmee(t, store, user, AbortSignal.timeout(Math.max(10_000, Math.min(60_000, o.finA - maintenant()))));
    const pose = await deposer({ ...d, texte: entete + d.texte }); if (!pose) throw new Arret();
    await clore(true, "Résultat déposé dans la conversation."); return "faite";
  } catch (e) {
    if (e instanceof Arret) { await base.modifier(t.id, { verrou: null }); return "arretee"; }
    const essais = t.essais + 1, attente = Math.max(5 * 60_000, Math.min(30 * 60_000, (e as { waitMs?: number }).waitMs ?? 0));
    console.error("aura-taches", t.genre, String((e as Error)?.message ?? e).slice(0, 160));
    // Une mission longue garde ses parties : elle peut attendre bien plus longtemps qu'un service se libère.
    if (essais < (t.genre === "longue" ? 8 : ESSAIS)) { await base.modifier(t.id, { essais, verrou: null, prochaine: new Date(maintenant() + attente).toISOString() }); return "reportee"; }
    const pose = await deposer({ texte: `${entete}**Je n'ai pas pu le faire cette fois.** Mes services étaient indisponibles malgré ${essais} essais.${t.cadence === "une_fois" ? " Redemandez-le-moi quand vous voulez." : " Je réessaierai à la prochaine date prévue."}`, sources: [] }).catch(() => true);
    if (!pose) { await base.modifier(t.id, { verrou: null }); return "arretee"; }
    await clore(false, "Services indisponibles malgré plusieurs essais."); return "echec";
  }
}
class Arret extends Error {}
