/**
 * Étape 7 d'Aura Core : la fiche de mission. Produire une réponse n'est pas accomplir une mission : l'état est calculé à partir de ce qui a
 * réellement eu lieu (étapes, contrôles, enregistrement), jamais d'après ce qu'un modèle affirme.
 */
import { type Cause, RAISON, type Reprise } from "./reprise.ts";

export type EtatMission = "fait" | "partie" | "impossible";
export type Reste = { quoi: string; pourquoi?: string };
export type Fiche = { objectif: string; etat: EtatMission; faites: string[]; restent: Reste[]; /** Ce qui a été constaté, pas supposé. */ preuve: string | null; suite: string | null };

/** « Fait » exige une preuve et rien en attente. Sans preuve, le travail est « en partie » fait ; sans rien de fait, il est impossible. */
export function ficheDe(objectif: string, d: { faites: string[]; restent?: Reste[]; preuve?: string | null; suite?: string | null }): Fiche {
  const restent = d.restent ?? [], preuve = d.preuve?.trim() || null;
  const etat: EtatMission = !d.faites.length ? "impossible" : restent.length || !preuve ? "partie" : "fait";
  return { objectif, etat, faites: d.faites, restent, preuve, suite: d.suite ?? null };
}
const fin = (t: string) => /[.!?…]$/.test(t) ? t : `${t}.`;
/** Une ligne simple sous la réponse, sans encadré. */
export function direFiche(f: Fiche, francais = true): string {
  const reste = f.restent.map((r) => r.pourquoi ? `${r.quoi} (${r.pourquoi})` : r.quoi).join(" ; ");
  if (!francais) return f.etat === "fait" ? "" : f.etat === "partie" ? "**Partly done:** please check the result before using it." : "**Not done:** I could not complete this. Please try again in a moment.";
  if (f.etat === "fait") return `**C'est fait :** ${fin(f.preuve!)}`;
  const suite = f.suite ? ` ${fin(f.suite)}` : "";
  if (f.etat === "partie") return `**Fait en partie.** ${f.preuve ? `Fait : ${fin(f.preuve)} ` : ""}${reste ? `Reste : ${fin(reste)}` : "Je n'ai pas pu vérifier le résultat."}${suite}`;
  return `**Je n'ai pas pu le faire :** ${fin(reste || "l'opération a échoué")}${suite}`;
}

const NOMS: Record<string, string> = { chercher_web: "la recherche sur internet", meteo: "le relevé météo", chercher_bibliotheque: "ta bibliothèque", lire_fichier: "la lecture de son fichier", analyser_tableau: "le contrôle automatique de son tableau" };
/** Ce qui a échoué malgré les reprises, dit au modèle qui rédige : il ne doit pas faire comme si tout avait marché. Un lien a déjà sa propre consigne. */
export function consigneEchecs(reprises: Reprise[]): string {
  const vus = new Map<string, Cause>(); for (const r of reprises) if (r.issue === "arretee" && r.cause !== "limite" && r.cause !== "interdit" && NOMS[r.outil] && r.outil !== "meteo") vus.set(r.outil, r.cause);
  if (!vus.size) return "";
  return `[À savoir : ${[...vus].map(([o, c]) => `${NOMS[o]} n'a pas abouti (${RAISON[c]})`).join(" ; ")}. Si la réponse en dépend, dis-le en une phrase simple et propose de réessayer dans un instant. Sinon, réponds normalement sans en parler. N'affirme jamais avoir fait cette opération.]`;
}

const PERSONNEL = /^(?:(?:votre |vos |mon |ma )?(?:nom|pr[ée]nom|adresse|num[ée]ro|t[ée]l|e-?mail|courriel|ville|lieu|date|signature|code postal|fonction|poste|service|entreprise)|(?:your )?(?:full )?(?:name|address|phone|city|date))/i;
const FICHIER: Record<string, string> = { docx: "Word", pdf: "PDF", xlsx: "Excel" }, champs = (doc: string) => (doc.match(/\[[^\]\n]{2,60}\](?!\()/g) ?? []).length;
/** Un fichier remis : `defauts` sont ceux que le contrôle voit encore après la reprise. Seuls ceux qui touchent au fond sont dits. */
export function ficheDocument(format: string, docs: string[], defauts: string[], o: { modele?: boolean; coupe?: boolean; retirees?: string[] } = {}): Fiche {
  const n = champs(docs.join("\n")), restent: Reste[] = defauts.flatMap((d): Reste[] => {
    const x = /^(?:calcul faux|ligne \d+)/i.test(d) ? { quoi: `un calcul à revoir, ${d.replace(/^calcul faux : /, "")}` }
      : /^il manque des informations du document d'origine/.test(d) ? { quoi: `des éléments de votre document d'origine n'ont pas été repris : ${d.split(" : ").slice(1).join(" : ")}` }
      : /^des années ne sont pas/.test(d) ? { quoi: `des années à vérifier, absentes de votre document : ${d.split(" : ").slice(1).join(" : ")}` } : null;
    return x ? [x] : [];
  });
  if (o.retirees?.length) restent.push({ quoi: `${o.retirees.map((t) => `« ${t.slice(0, 50)} »`).join(", ")}, retiré du document`, pourquoi: "je n'avais rien à y mettre" });
  if (o.coupe) restent.push({ quoi: "la fin du document", pourquoi: "il était trop long pour une seule réponse" });
  // Son nom ou son adresse, elle seule les connaît : le document est fait, il lui reste à les écrire.
  const noms = [...new Set((docs.join("\n").match(/\[[^\]\n]{2,60}\](?!\()/g) ?? []).map((x) => x.slice(1, -1)))], personnels = noms.every((x) => PERSONNEL.test(x)), liste = noms.slice(0, 6).map((x) => x.toLowerCase()).join(", ") + (noms.length > 6 ? "…" : "");
  if (n && !o.modele && !personnels) restent.push({ quoi: `${n} passage${n > 1 ? "s" : ""} entre crochets à compléter`, pourquoi: "à remplir par vous" });
  const nom = `${o.modele ? "modèle" : "fichier"} ${FICHIER[format] ?? ""}`.trim();
  return ficheDe("Rédiger un document", { faites: ["fichier"], restent, preuve: `${nom} créé et contrôlé${o.modele && n ? `, ${n} champs entre crochets à remplir` : n && personnels ? `. À remplir par vous : ${liste}` : ", aucune partie vide"}` });
}

/** Un plan de démarche : fait seulement s'il est relu dans la base et tiré d'au moins une source. */
export function ficheDemarche(plan: { etapes: unknown[]; documents: unknown[]; sources: unknown[] }, enregistre: boolean): Fiche {
  const restent: Reste[] = [], flous = (JSON.stringify(plan).match(/à vérifier auprès/gi) ?? []).length;
  if (!enregistre) restent.push({ quoi: "l'enregistrement dans « Mes démarches »", pourquoi: "la base n'a pas répondu, gardez cette page ouverte ou copiez le plan" });
  if (!plan.sources.length) restent.push({ quoi: "la confirmation par une source officielle", pourquoi: "je n'en ai pas trouvé cette fois" });
  if (flous) restent.push({ quoi: `${flous} information${flous > 1 ? "s" : ""} à demander à l'administration`, pourquoi: `mes sources ne ${flous > 1 ? "les" : "la"} donnent pas` });
  const n = plan.etapes.length, k = plan.sources.length;
  return ficheDe("Préparer une démarche", { faites: ["plan"], restent, preuve: `plan de ${n} étape${n > 1 ? "s" : ""} préparé${k ? ` à partir de ${k} source${k > 1 ? "s" : ""}` : ""}${enregistre ? " et enregistré" : ""}` });
}
/** Écriture sans doublon : le numéro est choisi avant l'envoi. Après une panne, on relit d'abord ; on n'écrit à nouveau que si rien n'est arrivé. */
export async function enregistrer<T>(o: { ecrire: () => Promise<{ data: T | null; error: { message: string } | null }>; relire: () => Promise<{ data: T | null }>; pause?: (ms: number) => Promise<void> }): Promise<{ data: T | null; erreur: string | null }> {
  let erreur = "";
  for (let essai = 0; essai < 2; essai++) {
    const r = await o.ecrire().catch((e) => ({ data: null, error: { message: String((e as Error)?.message ?? e) } }));
    if (!r.error && r.data) return { data: r.data, erreur: null };
    erreur = r.error?.message ?? "réponse vide";
    const deja = await o.relire().catch(() => ({ data: null })); if (deja.data) return { data: deja.data, erreur: null };
    if (!essai) await (o.pause ?? ((ms) => new Promise((f) => setTimeout(f, ms))))(300);
  }
  return { data: null, erreur };
}
