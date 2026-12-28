// Atelier des formats : ce que la console peut enregistrer et publier. Seulement des noms connus et des couleurs « #rrggbb » : aucun texte libre n'arrive dans la page publique, sauf le nom du format, échappé à l'affichage.
// Les mêmes listes que web/src/formats.js (vérifié par tests/formats_test.ts).
import { z } from "npm:zod@4.6.7";

export const MODELES = ["workspace", "infinity", "nexus", "flux", "horizon", "orbit", "atelier", "adaptive"] as const;
const hexa = z.string().regex(/^#[0-9a-f]{6}$/i);
const teintes = z.strictObject({ fond: hexa.optional(), conversation: hexa.optional(), bordure: hexa.optional(), carte: hexa.optional(), bouton: hexa.optional(), texte: hexa.optional(), menu: hexa.optional() });
const page = z.enum(["pleine", "cote"]);
export const Reglages = z.strictObject({
  palette: z.enum(["petrole", "creme", "gris", "minimal", "argent", "graphite"]), couleurs: z.strictObject({ clair: teintes, sombre: teintes }),
  mode: z.enum(["choix", "light", "dark"]), police: z.enum(["lecture", "interface"]), taille: z.enum(["normale", "grande"]), trait: z.enum(["fin", "net"]), coins: z.enum(["droits", "doux", "ronds"]),
  espace: z.enum(["serre", "normal", "aere"]), animation: z.enum(["aucune", "douce", "vive"]), menu: z.enum(["visible", "ferme"]),
  pages: z.strictObject({
    accueil: z.enum(["epure", "panneaux", "taches", "espaces", "orbite", "chantier", "perso", "bureau"]), discussion: z.enum(["colonne", "large", "adaptee", "etapes"]), creation: z.enum(["fil", "part"]),
    developpement: page, documents: page, projets: page, formation: page,
  }),
});
const nom = z.string().trim().min(1).max(60);
/** Valeur publiée : le nom d'un modèle (ou « jour+nuit »), ou un format personnalisé complet. */
export const Apparence = z.union([z.string().regex(/^[a-z0-9-]{1,30}(\+[a-z0-9-]{1,30})?$/), z.strictObject({ id: z.enum(MODELES), nom, reglages: Reglages })]);
export const Brouillon = z.strictObject({ cle: z.string().regex(/^[a-z0-9-]{8,40}$/), nom, id: z.enum(MODELES), etat: z.enum(["preparation", "experimentation", "pret"]), reglages: Reglages });
type Contenu = z.infer<typeof Brouillon>;
export type Garde = Contenu & { version: number; modifie_le: string; versions: { version: number; nom: string; reglages: unknown; id?: string; le: string }[] };

export const MAX_FORMATS = 40, MAX_VERSIONS = 15;
export const lireFormats = (v: unknown): Garde[] => (Array.isArray(v) ? v.filter((x) => x && typeof x.cle === "string") : []) as Garde[];
/** Enregistre un brouillon ; l'ancien contenu devient une version que l'on peut reprendre. */
export function garder(liste: Garde[], b: Contenu, now: string): Garde[] {
  const avant = liste.find((x) => x.cle === b.cle);
  if (!avant && liste.length >= MAX_FORMATS) throw new Error(`La bibliothèque contient déjà ${MAX_FORMATS} formats personnels. Supprimez-en un d’abord.`);
  const pareil = avant && JSON.stringify(Reglages.safeParse(avant.reglages).data) === JSON.stringify(b.reglages) && avant.id === b.id;
  const versions = avant && !pareil ? [{ version: avant.version, nom: avant.nom, id: avant.id, reglages: avant.reglages, le: avant.modifie_le }, ...avant.versions].slice(0, MAX_VERSIONS) : avant?.versions ?? [];
  return [{ ...b, version: avant ? avant.version + (pareil ? 0 : 1) : 1, modifie_le: now, versions }, ...liste.filter((x) => x.cle !== b.cle)];
}
