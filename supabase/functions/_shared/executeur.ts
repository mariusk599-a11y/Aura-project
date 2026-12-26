/**
 * Aura Tool Executor : la seule porte entre Aura et ses outils. C'est ce code qui décide ce qui est permis, jamais un modèle.
 * Chaque appel passe les mêmes contrôles : outil connu, permission, nombre d'appels, entrée stricte, délai, forme du résultat.
 * L'identité de la personne vient du serveur (`ctx`) : elle n'est jamais lue dans l'entrée d'un outil.
 */
import { z } from "npm:zod@4.6.7";
import type { Store } from "./store.ts";

export type CodeErreur = "inconnu" | "refuse" | "limite" | "entree" | "delai" | "panne" | "sortie";
export type Resultat<S = unknown> = { ok: true; outil: string; donnees: S; ms: number } | { ok: false; outil: string; erreur: { code: CodeErreur; message: string; /** Réponse HTTP du service, quand il y en a une. */ statut?: number }; ms: number };
export type Contexte = {
  user: { id: string; is_anonymous: boolean }; store: Store; admin: boolean;
  /** La personne a permis à Aura d'utiliser ses fichiers. */ fichiers: boolean;
  /** L'administrateur vient de confirmer cette action précise. */ confirme?: boolean;
  /** Nouvel essai après une panne : ce que la personne a déjà payé en quota n'est pas compté deux fois. */ reprise?: boolean;
};
export type Outil<E = unknown, S = unknown> = {
  titre: string; entree: z.ZodType<E>; sortie: z.ZodType<S>;
  /** Ce qu'il peut toucher. `modifie` : administrateur seulement, avec confirmation. */ effet: "lecture" | "fabrique" | "modifie";
  /** Un modèle connecté peut le demander. Par défaut : non, seul Aura Core l'appelle. */ modele?: true;
  permis?: (c: Contexte) => boolean;
  /** Temps maximum, en millisecondes, et nombre d'appels pour une même question. */ delai: number; max: number;
  faire: (entree: E, c: Contexte, agir: Agir) => S | Promise<S>;
  /** Pour Aura Recovery (`reprise.ts`). L'outil a répondu, mais n'a pas pu faire son travail. */ echec?: (sortie: S) => CodeErreur | null;
  /** Demande plus légère ou réparée pour un second essai ; `null` : la même. */ adapter?: (entree: E, cause: string) => E | null;
  /** Autre outil quand celui-ci reste en panne. `lire` rend le même genre de résultat, ou `null`. */ secours?: (entree: E) => { outil: string; entree: unknown; lire: (sortie: unknown) => S | null } | null;
};
export type Demande = { origine?: "core" | "modele"; delai?: number; /** Posé par Aura Recovery seulement. */ reprise?: boolean };
export type Agir = {
  (id: string, entree: unknown, d?: Demande): Promise<Resultat>;
  /** Outils qui ont réellement répondu, dans l'ordre : la preuve qu'une action a eu lieu. */ faits: string[];
  /** Outil immédiat (calcul) : même contrôles, sans attente. */ direct(id: string, entree: unknown, d?: Demande): Resultat;
};
/** Refus ou échec prévu par un outil : la personne peut en être informée. */
export class ErreurOutil extends Error { constructor(public code: CodeErreur, message: string) { super(message); } }
export const outil = <E, S>(o: Outil<E, S>): Outil => o as unknown as Outil;
/** La valeur attendue, ou l'erreur : pour un appel qui a déjà son traitement d'échec. */
export function valeur<S>(r: Resultat): S { if (r.ok) return r.donnees as S; throw new ErreurOutil(r.erreur.code, r.erreur.message); }

const statutDe = (e: unknown) => { const s = Number(/\bHTTP (\d{3})\b/.exec(e instanceof Error ? e.message : "")?.[1]); return s ? { statut: s } : {}; };
export function ouvrir(outils: Record<string, Outil>, c: Contexte): Agir {
  const compte = new Map<string, number>();
  const verifier = (id: string, brut: unknown, d: Demande): { o: Outil; entree: unknown } => {
    const o = Object.hasOwn(outils, id) ? outils[id] : undefined;
    if (!o) throw new ErreurOutil("inconnu", "Cet outil n'existe pas.");
    if (d.origine === "modele" && !o.modele) throw new ErreurOutil("refuse", "Un modèle ne peut pas demander cet outil.");
    if (o.effet === "modifie" && !(c.admin && c.confirme && d.origine !== "modele")) throw new ErreurOutil("refuse", "Cette action demande la confirmation de l'administrateur.");
    if (o.permis && !o.permis(c)) throw new ErreurOutil("refuse", "La personne n'a pas donné cette permission.");
    const n = (compte.get(id) ?? 0) + 1; compte.set(id, n);
    if (n > o.max) throw new ErreurOutil("limite", "Cet outil a déjà servi trop de fois pour cette question.");
    const e = o.entree.safeParse(brut);
    if (!e.success) throw new ErreurOutil("entree", `Entrée refusée : ${e.error.issues.slice(0, 2).map((i) => i.path.join(".") || "forme").join(", ")}`);
    return { o, entree: e.data };
  };
  const finir = (id: string, debut: number, x: { o: Outil; s: unknown } | { e: unknown }): Resultat => {
    const ms = Date.now() - debut; let r: Resultat;
    if ("o" in x && x.o.sortie.safeParse(x.s).success) r = { ok: true, outil: id, donnees: x.s, ms };
    else {
      const e = "o" in x ? new ErreurOutil("sortie", "Le résultat de l'outil n'a pas la forme attendue.") : x.e;
      r = { ok: false, outil: id, erreur: e instanceof ErreurOutil ? { code: e.code, message: e.message } : { code: "panne", message: "L'outil n'a pas pu répondre.", ...statutDe(e) }, ms };
      if (!(e instanceof ErreurOutil)) console.log("aura-outil-panne", id.slice(0, 40), e instanceof Error ? e.message.slice(0, 160) : "erreur");
    }
    if (r.ok) agir.faits.push(id);
    // Journal : le nom de l'outil et son état, jamais ce qui a été demandé ni trouvé.
    console.log("aura-outil", JSON.stringify({ outil: id.slice(0, 40), ok: r.ok, ...(r.ok ? {} : { code: r.erreur.code }), ms }));
    return r;
  };
  const agir = (async (id: string, brut: unknown, d: Demande = {}) => {
    const debut = Date.now(); let t: ReturnType<typeof setTimeout> | undefined;
    try {
      const { o, entree } = verifier(id, brut, d), limite = Math.min(d.delai ?? o.delai, o.delai);
      const s = await Promise.race([Promise.resolve().then(() => o.faire(entree, d.reprise ? { ...c, reprise: true } : c, agir)), new Promise((_, non) => { t = setTimeout(() => non(new ErreurOutil("delai", "L'outil a mis trop de temps.")), limite); })]);
      return finir(id, debut, { o, s });
    } catch (e) { return finir(id, debut, { e }); } finally { clearTimeout(t); }
  }) as Agir;
  agir.faits = [];
  agir.direct = (id, brut, d = {}) => {
    const debut = Date.now();
    try {
      const { o, entree } = verifier(id, brut, d), s = o.faire(entree, c, agir);
      if (s instanceof Promise) { s.catch(() => {}); throw new ErreurOutil("refuse", "Cet outil n'est pas immédiat."); }
      return finir(id, debut, { o, s });
    } catch (e) { return finir(id, debut, { e }); }
  };
  return agir;
}
