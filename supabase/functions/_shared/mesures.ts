/**
 * Mesures des modèles : réussite, vitesse et coût réels de chaque appel, par métier. Rien de la conversation ni de la personne n'est gardé.
 * Aura Router s'en sert quand il y a assez d'essais (`meilleur`) ; sinon ses règles fixes restent. Table et fonctions : migration 065.
 * Si la table n'existe pas ou ne répond pas, Aura fonctionne comme avant : une mesure ne retarde et ne bloque jamais une réponse.
 */
export type Issue = "ok" | "coupe" | "quota" | "panne" | "lent" | "vide";
export type Mesure = { metier: string; fournisseur: string; modele: string; issue: Issue; premier: number | null; total: number; entree: number; sortie: number; /** Texte lu que le service avait déjà en mémoire. */ cache?: number; cout: number };
export type Bilan = { /** Appels qui ont pu être tentés (hors quota plein). */ n: number; /** Part de réponses complètes, de 0 à 1. */ reussite: number; /** Attente moyenne du premier mot, en ms. */ premier: number | null; qualite: number | null; notees: number };
type Ligne = { metier: string; fournisseur: string; modele: string; ok: number; coupe: number; quota: number; panne: number; lent: number; vide: number; premier_ms: number; total_ms: number };
type Note = { modele: string; notees: number; justes: number };

/** En dessous, une mesure ne veut rien dire : les règles fixes décident. */
export const ASSEZ = 20;
const env = (k: string) => { try { return (Deno.env.get(k) ?? "").trim(); } catch { return ""; } };
const nomCourt = (m: string) => m.split("/").at(-1)!.replace(/:free$/, "").toLowerCase();
/** Environ quatre caractères par jeton : sert quand le service ne donne pas le vrai nombre. */
export const jetons = (texte: string) => Math.ceil(texte.length / 4);
/** Prix en dollars par million de jetons, « entrée/sortie ». Un service gratuit coûte 0. */
export function lirePrix(s: string): { entree: number; sortie: number } | null { const m = /^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/.exec(s); return m && (Number(m[1]) > 0 || Number(m[2]) > 0) ? { entree: Number(m[1]), sortie: Number(m[2]) } : null; }
export const coutDe = (p: { entree: number; sortie: number } | null, entree: number, sortie: number) => p ? (entree * p.entree + sortie * p.sortie) / 1e6 : 0;

let bilans = new Map<string, Bilan>(), depense: { jour: string; usd: number; mois: number } | null = null, lu = 0, lecture: Promise<void> | null = null, silence = 0;
const jour = () => new Date().toISOString().slice(0, 10);
/** Pour les tests, et au redémarrage. */
export function resetMesures(l: Map<string, Bilan> = new Map(), d: number | null = null, mois = d ?? 0) { bilans = l; depense = d === null ? null : { jour: jour(), usd: d, mois }; lu = Date.now(); lecture = null; silence = 0; }

async function appeler(fonction: string, corps: unknown): Promise<unknown> {
  const url = env("SUPABASE_URL"), cle = env("SUPABASE_SERVICE_ROLE_KEY"); if (!url || !cle || Date.now() < silence) return null;
  const r = await fetch(`${url}/rest/v1/rpc/${fonction}`, { method: "POST", headers: { apikey: cle, Authorization: `Bearer ${cle}`, "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(4000) });
  if (!r.ok) { await r.body?.cancel().catch(() => {}); if (r.status === 404) silence = Date.now() + 600_000; throw new Error(`HTTP ${r.status}`); }   // table pas encore créée : silence dix minutes
  return r.status === 204 ? null : await r.json().catch(() => null);
}
type Fond = { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } };
/** Enregistre sans attendre. Hors du serveur (tests), rien n'est envoyé. */
export function noter(m: Mesure): void {
  if (depense?.jour === jour()) { depense.usd += m.cout; depense.mois += m.cout; }
  const fond = (globalThis as Fond).EdgeRuntime; if (!fond?.waitUntil) return;
  fond.waitUntil(appeler("aura_mesurer", { m }).catch((e) => console.log("aura-mesures", e instanceof Error ? e.message.slice(0, 60) : "erreur")));
}

export function bilansDe(lignes: Ligne[], notes: Note[]): Map<string, Bilan> {
  const out = new Map<string, Bilan>(), q = new Map<string, Note>(); for (const n of notes) q.set(nomCourt(n.modele), n);
  for (const l of lignes) {
    const n = l.ok + l.coupe + l.panne + l.lent + l.vide, bons = l.ok + l.coupe, note = q.get(nomCourt(l.modele));
    out.set(`${l.metier}|${l.fournisseur}/${l.modele}`, { n, reussite: n ? bons / n : 0, premier: bons ? l.premier_ms / bons : null, qualite: note?.notees ? note.justes / note.notees : null, notees: note?.notees ?? 0 });
  }
  return out;
}
/** Relit les mesures des 7 derniers jours : toutes les 10 minutes, ou chaque minute si un service payant est branché. */
export function rafraichir(payant = false): Promise<void> {
  if (lecture) return lecture;
  if (Date.now() - lu < (payant ? 60_000 : 600_000) && !(payant && !depense)) return Promise.resolve();
  if (!(globalThis as Fond).EdgeRuntime) return Promise.resolve();
  return lecture = (async () => {
    try { const r = await appeler("aura_mesures", { jours: 7 }) as { lignes: Ligne[]; notes: Note[]; depense_jour: number; depense_mois?: number } | null; if (r) { bilans = bilansDe(r.lignes, r.notes); depense = { jour: jour(), usd: Number(r.depense_jour) || 0, mois: r.depense_mois === undefined ? Infinity : Number(r.depense_mois) || 0 }; } }
    catch (e) { console.log("aura-mesures", e instanceof Error ? e.message.slice(0, 60) : "erreur"); }
    finally { lu = Date.now(); lecture = null; }
  })();
}
export const bilan = (metier: string, cle: string): Bilan | null => bilans.get(`${metier}|${cle}`) ?? null;
/** Budget du jour d'un service payant. Dépense inconnue : on ne paie pas. */
export const budgetLibre = (max: number, mois: number): boolean => max > 0 && mois > 0 && depense?.jour === jour() && depense.usd < max && depense.mois < mois;

/** `b` mérite-t-il de passer devant `a` ? La qualité d'abord, puis la réussite, puis la vitesse. Sans assez d'essais : non. */
export function meilleur(b: Bilan | null, a: Bilan | null): boolean {
  if (!a || !b || a.n < ASSEZ || b.n < ASSEZ) return false;
  const juges = a.qualite !== null && b.qualite !== null && a.notees >= ASSEZ && b.notees >= ASSEZ, q = juges ? b.qualite! - a.qualite! : 0, r = b.reussite - a.reussite;
  if (q <= -0.05 || r <= -0.1) return false;
  if (q >= 0.1 && r > -0.05 || r >= 0.1) return true;
  return r > -0.03 && a.premier !== null && b.premier !== null && b.premier < a.premier * 0.6 && a.premier - b.premier > 400;
}
