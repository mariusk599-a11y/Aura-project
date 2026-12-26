/**
 * Les outils d'Aura, chacun avec son entrée stricte, son résultat, ses limites et ses droits (contrôlés par `executeur.ts`).
 * Aucun n'accepte de requête SQL libre, de commande système ni d'identifiant de personne. Un programme écrit par un modèle
 * n'est jamais exécuté ici : il s'essaie dans l'espace isolé du navigateur (`web/src/essai.js`).
 */
import { z } from "npm:zod@4.6.7";
import { evaluate } from "./calcul.ts";
import { ErreurOutil, outil, type Outil, valeur } from "./executeur.ts";
import { bloc, defautsFichier, documentsDesBlocs, type Format } from "./fichiers.ts";
import type { Intention } from "./intention.ts";
import { TACHES } from "./intention_traits.ts";
import { lienExiste, lireLien } from "./liens.ts";
import { meteo } from "./meteo.ts";
import { RECONNUS } from "./modeles.ts";
import { menerTableau } from "./planificateur.ts";
import { IMAGE_JOINTE, regarder, visionPrete } from "./vision.ts";
import { dureeWeb, empreinteWeb, type WebHit, webSearch, webSearchAvailable } from "./web.ts";

const motsUtiles = (t: string) => [...new Set(t.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? [])].filter((m) => !/^(?:quel\w*|comment|pourquoi|combien|dans|avec|pour|cette|sont|site|officiel|gouvernement)$/.test(m)).slice(0, 8).join(" or ") || t.slice(0, 200);
const FORMAT = z.enum(["pdf", "docx", "xlsx"]);
const RESULTAT_WEB = z.object({ resultats: z.array(z.looseObject({ title: z.string(), url: z.string(), content: z.string() })) });

export const OUTILS: Record<string, Outil> = {
  calculer: outil({
    titre: "Calculatrice exacte", effet: "lecture", modele: true, delai: 500, max: 12,
    entree: z.strictObject({ operation: z.string().min(3).max(200).regex(/^[\d\s.+\-*/()%^]+$/) }), sortie: z.object({ resultat: z.number() }),
    faire: ({ operation }) => { const resultat = evaluate(operation); if (resultat === null) throw new ErreurOutil("entree", "Ce calcul n'est pas lisible."); return { resultat }; },
  }),
  chercher_web: outil({
    titre: "Recherche web", effet: "lecture", delai: 8_000, max: 4,
    entree: z.strictObject({ demande: z.string().min(2).max(8000), actualite: z.boolean().default(false), changeant: z.boolean().default(false), max: z.number().int().min(1).max(10).default(7), reconnus: z.boolean().default(false), memoire: z.boolean().default(true) }),
    sortie: RESULTAT_WEB,
    faire: async (e, c): Promise<{ resultats: WebHit[] }> => {
      if (!webSearchAvailable()) throw new ErreurOutil("refuse", "La recherche web n'est pas disponible.");
      // Déjà cherché récemment par quelqu'un : le résultat est réutilisé, sans consommer le quota du site.
      const cle = e.memoire ? await empreinteWeb(e.demande, e.actualite) : null;
      const gardes = cle ? await c.store.webMemoire?.(cle, dureeWeb(e.actualite, e.changeant)).catch(() => null) ?? null : null;
      if (gardes) return { resultats: gardes };
      if (!c.reprise && !(await c.store.webQuota?.(c.user.id).catch(() => false) ?? true)) throw new ErreurOutil("limite", "La limite de recherches du jour est atteinte.");
      const o = { max: e.max, ...(e.reconnus ? { domaines: RECONNUS } : {}) };
      let resultats = await webSearch(e.demande, { ...o, ...(e.actualite ? { actualite: true } : {}) });
      if (!resultats.length && e.actualite) resultats = await webSearch(e.demande, o);
      if (cle && resultats.length) c.store.retenirWeb?.(cle, resultats).catch(() => {});
      return { resultats };
    },
    // Trop lent : moins de résultats, une seule recherche. Demande illisible : raccourcie.
    adapter: (e, cause) => cause === "lente" ? { ...e, max: Math.min(e.max ?? 7, 4), actualite: false } : cause === "entree" && typeof e?.demande === "string" && e.demande.trim().length > 1 ? { ...e, demande: e.demande.trim().slice(0, 380) } : null,
    // La bibliothèque d'Aura remplace le web pour un sujet stable ; jamais pour une actualité ou ce qui change, où elle serait périmée.
    secours: (e) => e.actualite || e.changeant || e.reconnus ? null : { outil: "chercher_bibliotheque", entree: { mots: motsUtiles(e.demande), sens: null, max: 5 }, lire: (s) => {
      const resultats = (s as { title: string; url?: string | null; content: string }[]).filter((x) => /^https:\/\//.test(x.url ?? "")).map((x) => ({ title: x.title, url: x.url!, content: x.content.slice(0, 700), date: null }));
      return resultats.length ? { resultats } : null; } },
  }),
  lire_lien: outil({
    titre: "Lecture d'une page web", effet: "lecture", delai: 20_000, max: 6,
    entree: z.strictObject({ lien: z.string().min(4).max(2000), max: z.number().int().min(200).max(30_000).default(7000) }), sortie: z.object({ page: z.looseObject({ url: z.string(), title: z.string(), text: z.string() }).nullable(), motif: z.string().nullable() }),
    faire: ({ lien, max }) => lireLien(lien, { maxChars: max }),
    echec: (s) => s.motif === "panne" ? "panne" : null,
  }),
  verifier_lien: outil({
    titre: "Vérifier qu'une adresse existe", effet: "lecture", delai: 4_500, max: 4,
    entree: z.strictObject({ lien: z.string().min(8).max(2000) }), sortie: z.object({ etat: z.enum(["existe", "absent", "inconnu"]) }),
    faire: async ({ lien }) => ({ etat: await lienExiste(lien) }),
  }),
  lire_fichier: outil({
    titre: "Dernier fichier de la personne", effet: "lecture", delai: 1_500, max: 4, permis: (c) => c.fichiers,
    entree: z.strictObject({ max: z.number().int().min(100).max(9000) }), sortie: z.object({ name: z.string(), text: z.string() }).nullable(),
    faire: async ({ max }, c) => await c.store.recentFile?.(c.user.id, max) ?? null,
  }),
  regarder_image: outil({
    titre: "Regarder des images", effet: "lecture", delai: 75_000, max: 1,
    entree: z.strictObject({ images: z.array(z.string().regex(IMAGE_JOINTE)).min(1).max(6), demande: z.string().max(20_000) }), sortie: z.object({ texte: z.string(), personne: z.boolean(), document: z.boolean() }),
    faire: async ({ images, demande }, c) => {
      if (!visionPrete()) throw new ErreurOutil("refuse", "Je ne peux pas regarder les images pour le moment.");
      if (!(await c.store.dailyLimit?.("vision", c.user.id).catch(() => false) ?? true)) throw new ErreurOutil("limite", "Vous avez atteint la limite d'images à regarder pour aujourd'hui. Revenez demain !");
      return await regarder(images, demande);
    },
  }),
  analyser_tableau: outil({
    titre: "Analyse d'un tableau", effet: "lecture", delai: 10_000, max: 1,
    entree: z.strictObject({ nom: z.string().max(300), texte: z.string().min(10).max(200_000), coupe: z.boolean(), taches: z.array(z.enum(TACHES)).max(10), format: FORMAT.nullable() }), sortie: z.object({ texte: z.string(), trace: z.array(z.object({ id: z.string(), etat: z.string() }).loose()) }).nullable(),
    faire: ({ nom, texte, coupe, taches, format }, _c, agir) => menerTableau({ operations: taches.map((tache) => ({ tache, texte: "", sur: 1 })), format } as unknown as Intention, { nom, texte, coupe, fabriquer: async (f, contenu) => valeur<{ fichier: string }>(await agir("fabriquer_fichier", { format: f, contenu })).fichier }),
  }),
  fabriquer_fichier: outil({
    titre: "Fabrication d'un fichier", effet: "fabrique", delai: 5_000, max: 3,
    entree: z.strictObject({ format: FORMAT, contenu: z.string().min(20).max(200_000) }), sortie: z.object({ fichier: z.string().includes("```fichier") }),
    faire: ({ format, contenu }) => {
      const fichier = bloc(format as Format, contenu), defauts = defautsFichier(documentsDesBlocs(fichier)[0] ?? "", format as Format).bloquants;
      if (defauts.length) throw new ErreurOutil("entree", `Fichier refusé : ${defauts.join(" ; ")}`.slice(0, 300));
      return { fichier };
    },
  }),
  chercher_bibliotheque: outil({
    titre: "Bibliothèque d'Aura (base de données, lecture seule)", effet: "lecture", delai: 15_000, max: 4,
    entree: z.strictObject({ mots: z.string().max(20_000), sens: z.string().max(60_000).nullable(), max: z.number().int().min(1).max(12) }), sortie: z.array(z.looseObject({ title: z.string(), content: z.string() })),
    faire: async ({ mots, sens, max }, c) => (await c.store.matchLocal(mots, sens, max, null)) as unknown as { title: string; content: string }[],
    // Trop lente : la recherche par le sens, plus lourde, est laissée de côté.
    adapter: (e, cause) => cause === "lente" && e.sens && e.mots.trim() ? { ...e, sens: null, max: Math.min(e.max, 6) } : null,
  }),
  meteo: outil({
    titre: "Météo en direct (service externe)", effet: "lecture", delai: 6_000, max: 2,
    entree: z.strictObject({ ville: z.string().min(2).max(100) }), sortie: z.object({ lieu: z.string(), texte: z.string() }).nullable(), faire: ({ ville }) => meteo(ville),
  }),
};
