/**
 * Aura Planner : transforme une intention en étapes, les exécute, les vérifie, et adapte la suite quand l'une échoue.
 * Le moteur ne connaît pas les métiers : une mission lui donne ses étapes, chacune avec ce dont elle dépend et sa solution de repli.
 */
import { anomalies, type Anomalie, type Colonne, decrire, lireTables, type Table } from "./donnees.ts";
import { bloc, defautsFichier, documentsDesBlocs } from "./fichiers.ts";
import type { Intention } from "./intention.ts";

export type Etat = "faite" | "adaptee" | "echouee" | "sautee";
export type Etape<C> = { id: string; titre: string; depend?: string[]; faire: (c: C) => void | Promise<void>; /** Autre façon de faire, essayée une fois. */ repli?: (c: C, erreur: string) => void | Promise<void>; /** Sans elle, la mission n'a plus de sens. */ indispensable?: boolean };
export type Trace = { id: string; titre: string; etat: Etat; note?: string };
const dire = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 160);
export async function executer<C>(etapes: Etape<C>[], c: C): Promise<{ trace: Trace[]; reussie: boolean }> {
  const trace: Trace[] = [], ratees = new Set<string>(); let arret = false;
  for (const e of etapes) {
    const manque = e.depend?.find((d) => ratees.has(d));
    if (arret || manque) { ratees.add(e.id); trace.push({ id: e.id, titre: e.titre, etat: "sautee" }); continue; }
    try { await e.faire(c); trace.push({ id: e.id, titre: e.titre, etat: "faite" }); }
    catch (x) {
      const note = dire(x);
      try { if (!e.repli) throw x; await e.repli(c, note); trace.push({ id: e.id, titre: e.titre, etat: "adaptee", note }); }
      catch (y) { ratees.add(e.id); if (e.indispensable) arret = true; trace.push({ id: e.id, titre: e.titre, etat: "echouee", note: dire(y) }); }
    }
  }
  return { trace, reussie: !arret };
}

/** Mission « tableau » : analyser, chercher les anomalies, remettre un fichier. */
type Resultat = { t: Table; colonnes: Colonne[]; anomalies: Anomalie[] };
/** L'Executor fournit l'outil ; sans lui (tests), le fichier est écrit directement. */
export type Fabriquer = (f: "pdf" | "docx" | "xlsx", contenu: string) => string | Promise<string>;
export type Contexte = { nom: string; texte: string; coupe: boolean; format: "pdf" | "docx" | "xlsx" | null; aujourdhui?: number; tables: Table[]; res: Resultat[]; rapport: string; sortie: string; fichier: string; fabriquer: Fabriquer };
const fr = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n).replace(/[\u202f\u00a0]/g, " ");
const c = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").slice(0, 60);
const pluriel = (n: number, m: string) => `${fr(n)} ${m}${n > 1 ? "s" : ""}`;
const MAX = 40;
/** Une mission de tableau est retenue si la personne veut des anomalies, ou une analyse remise en fichier. */
export const missionTableau = (i: Intention) => { const t = new Set(i.operations.map((o) => o.tache)); return t.has("anomalies") && (t.has("donnees") || t.has("document") || i.operations.length === 1) || t.has("donnees") && t.has("document"); };

const total = (x: Contexte) => x.res.reduce((n, r) => n + r.anomalies.length, 0);
function synthese(x: Contexte): string {
  const n = total(x), l = x.res.reduce((s, r) => s + r.t.lignes.length, 0), types = new Map<string, number>(); for (const r of x.res) for (const a of r.anomalies) types.set(a.type, (types.get(a.type) ?? 0) + 1);
  return `J'ai contrôlé ${pluriel(l, "ligne")} : ${n ? `**${pluriel(n, "anomalie")}** à vérifier (${[...types].map(([t, k]) => `${t.toLowerCase()} : ${k}`).join(", ")}).` : "**aucune anomalie** trouvée avec mes contrôles."}`;
}
const tableAnomalies = (a: Anomalie[], max: number) => `| Ligne | Colonne | Valeur | Problème | Explication |\n|---|---|---|---|---|\n${a.slice(0, max).map((q) => `| ${q.ligne ?? ""} | ${c(q.colonne)} | ${c(q.valeur)} | ${q.type} | ${c(q.raison)} |`).join("\n")}`;
const tableColonnes = (k: Colonne[]) => { const n = k.filter((q) => q.genre === "nombre"); return n.length ? `| Colonne | Total | Moyenne | Plus petit | Plus grand |\n|---|---|---|---|---|\n${n.map((q) => `| ${c(q.nom)} | ${fr(q.somme!)} | ${fr(q.moyenne!)} | ${fr(q.min!)} | ${fr(q.max!)} |`).join("\n")}` : "Aucune colonne de nombres dans ce tableau."; };

export function etapesTableau(i: Intention): Etape<Contexte>[] {
  const veut = i.operations.some((o) => o.tache === "document") || i.format !== null;
  return [
    { id: "fichier", titre: "Vérifier le fichier", indispensable: true, faire: (x) => { if (x.texte.trim().length < 10) throw new Error("fichier vide"); } },
    { id: "lecture", titre: "Lire les feuilles et les colonnes", indispensable: true, faire: (x) => { x.tables = lireTables(x.texte).slice(0, 8); if (!x.tables.length) throw new Error("aucun tableau lisible"); } },
    { id: "calculs", titre: "Faire les calculs par colonne", depend: ["lecture"], faire: (x) => { x.res = x.tables.map((t) => ({ t, colonnes: decrire(t), anomalies: [] })); }, repli: (x) => { x.res = x.tables.map((t) => ({ t, colonnes: [], anomalies: [] })); } },
    { id: "anomalies", titre: "Chercher les valeurs incohérentes", depend: ["calculs"], faire: (x) => { for (const r of x.res) r.anomalies = anomalies(r.t, x.aujourdhui); } },
    { id: "controle", titre: "Vérifier chaque anomalie dans le tableau d'origine", depend: ["anomalies"], faire: (x) => { for (const r of x.res) r.anomalies = r.anomalies.filter((a) => a.ligne === null || a.valeur === "(vide)" || a.colonne === "Toute la ligne" || (r.t.lignes[a.ligne - 2] ?? []).includes(a.valeur)); } },
    { id: "synthese", titre: "Écrire la synthèse", depend: ["calculs"], indispensable: true, faire: (x) => {
      const plus = (r: Resultat) => r.anomalies.length > MAX ? `\n\n${r.anomalies.length - MAX} autres anomalies ne sont pas affichées ici.` : "";
      x.rapport = `# Rapport d'analyse : ${c(x.nom).replace(/\.[a-z]{3,4}$/i, "")}\n\n## Synthèse\n${synthese(x)}${x.coupe ? "\n\nLe fichier est très long : seul son début a été analysé." : ""}\n\n${x.res.map((r) => `## ${c(r.t.nom)}\n${pluriel(r.t.lignes.length, "ligne")}, ${pluriel(r.t.colonnes.length, "colonne")}.\n\n### Chiffres clés\n${tableColonnes(r.colonnes)}\n\n### Anomalies\n${r.anomalies.length ? tableAnomalies(r.anomalies, MAX) + plus(r) : "Aucune anomalie trouvée."}`).join("\n\n")}\n\n## Comment lire ce rapport\nLa ligne 1 est celle des titres. Une anomalie est une valeur à vérifier : elle peut être juste. Rien n'a été modifié dans votre fichier.`; } },
    ...(veut ? [{ id: "document", titre: "Fabriquer le fichier", depend: ["synthese"], faire: async (x: Contexte) => { x.fichier = await x.fabriquer(x.format ?? "pdf", x.rapport); } },
      { id: "verification", titre: "Vérifier le fichier", depend: ["document"], faire: (x: Contexte) => { const d = documentsDesBlocs(x.fichier)[0] ?? "", f = defautsFichier(d, x.format ?? "pdf").bloquants; if (f.length) throw new Error(f.join(" ; ")); if (x.res.some((r) => r.anomalies.slice(0, MAX).some((a) => !d.includes(c(a.valeur))))) throw new Error("une anomalie manque"); },
        repli: (x: Contexte) => { x.fichier = ""; } }] satisfies Etape<Contexte>[] : []),
  ];
}
export async function menerTableau(i: Intention, d: { nom: string; texte: string; coupe?: boolean; aujourdhui?: number; fabriquer?: Fabriquer }): Promise<{ texte: string; trace: Trace[] } | null> {
  const x: Contexte = { nom: d.nom, texte: d.texte, coupe: Boolean(d.coupe), format: i.format, aujourdhui: d.aujourdhui, tables: [], res: [], rapport: "", sortie: "", fichier: "", fabriquer: d.fabriquer ?? bloc };
  const { trace, reussie } = await executer(etapesTableau(i), x);
  if (!reussie || !x.res.length) return null;
  const pire = x.res.flatMap((r) => r.anomalies.map((a) => ({ ...a, colonne: x.res.length > 1 ? `${r.t.nom}, ${a.colonne}` : a.colonne }))).sort((a, b) => b.gravite - a.gravite), n = x.fichier ? 6 : 25;
  const ratee = trace.filter((e) => e.etat !== "faite");
  return { trace, texte: `${synthese(x)}${x.coupe ? "\n\nVotre fichier est très long : je n'en ai analysé que le début." : ""}${pire.length ? `\n\n${tableAnomalies(pire, n)}${pire.length > n ? `\n\n${x.fichier ? "La suite est dans le rapport." : `Il en reste ${pire.length - n} autres.`}` : ""}` : `\n\n${tableColonnes(x.res[0].colonnes)}`}${x.fichier ? `\n\nVoici votre rapport :\n\n${x.fichier}` : ""}${ratee.length ? `\n\nÀ savoir : ${ratee.map((e) => `« ${e.titre} » n'a pas pu se faire normalement`).join(" ; ")}.` : ""}\n\nUne anomalie est une valeur à vérifier, pas forcément une erreur. Voulez-vous que je vous explique l'une d'elles ?` };
}
/** Faits calculés, donnés au modèle qui rédige quand la question sur le tableau est libre. */
export function faitsTableau(texte: string): string {
  const t = lireTables(texte).slice(0, 4); if (!t.length) return "";
  return `[Calculs exacts d'Aura sur ${t.length > 1 ? "ces tableaux" : "ce tableau"} ; reprends ces nombres, n'en recalcule aucun :\n${t.map((x) => `${c(x.nom)} (${x.lignes.length} lignes) : ${decrire(x).filter((k) => k.genre === "nombre").map((k) => `${c(k.nom)} total ${fr(k.somme!)}, moyenne ${fr(k.moyenne!)}, de ${fr(k.min!)} à ${fr(k.max!)}`).join(" ; ") || "aucune colonne de nombres"}`).join("\n")}]`;
}
