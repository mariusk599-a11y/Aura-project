// Modèles proposés aux utilisateurs dans le sélecteur du site. La liste vit dans app_settings (clé « modeles_ligne »),
// modifiée dans la console ; tant que rien n'y est enregistré, la liste ci-dessous sert. Aucune clé n'apparaît ici.
import { nomVrai } from "./nom_modele.ts";
import { z } from "npm:zod@4.6.7";
import { fournisseurPret, listeModeles, PROVIDERS } from "./heberge.ts";

export const CLE_MODELES = "modeles_ligne";
const Essai = z.object({ ok: z.boolean(), le: z.string().max(40), ms: z.number().int().min(0).max(600_000).optional(), detail: z.string().max(200).optional() });
export const ModeleLigne = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,59}$/),
  nom: z.string().trim().min(2).max(60),
  description: z.string().trim().max(120),
  fournisseur: z.string().refine((f) => PROVIDERS.some((p) => p.id === f), "Service inconnu"),
  modele: z.string().regex(/^[@A-Za-z0-9][\w@./:-]{1,119}$/, "Nom de modèle invalide"),
  /** Conseil montré à la personne avant de choisir (confidentialité). */
  note: z.string().trim().max(200).default(""),
  reflexion: z.boolean().default(false),
  payant: z.boolean().default(false),
  actif: z.boolean(),
  essai: Essai.nullish(),
});
export type ModeleLigne = z.infer<typeof ModeleLigne>;
export const ListeModeles = z.array(ModeleLigne).max(20).refine((l) => new Set(l.map((m) => m.id)).size === l.length, "Deux modèles ont le même identifiant");

const NVIDIA = "N’écrivez rien de personnel : NVIDIA enregistre les questions posées à ce modèle gratuit.";
const GOOGLE = "N’écrivez rien de personnel : Google peut réutiliser les questions posées à son offre gratuite.";
export const MODELES_DEPART: ModeleLigne[] = [
  { id: "nemotron-3-ultra", nom: "Nemotron 3 Ultra", description: "Raisonnement, questions complexes", fournisseur: "openrouter", modele: "nvidia/nemotron-3-ultra-550b-a55b:free", note: NVIDIA, reflexion: true, payant: false, actif: true },
  { id: "ernie-5.5-flash", nom: "ERNIE 5.5 Flash", description: "Réponses rapides", fournisseur: "openrouter", modele: "baidu/ernie-5.5-flash-preview", note: "", reflexion: false, payant: true, actif: false },
  { id: "nemotron-3.5-lightning", nom: "Nemotron 3.5 Lightning", description: "Réponses rapides", fournisseur: "openrouter", modele: "nvidia/nemotron-3.5-lightning:free", note: NVIDIA, reflexion: false, payant: false, actif: true },
  { id: "nemotron-3.5-super-vl", nom: "Nemotron 3.5 Super VL", description: "Usage général", fournisseur: "openrouter", modele: "nvidia/nemotron-3.5-super-vl:free", note: NVIDIA, reflexion: false, payant: false, actif: true },
  { id: "gpt-oss-120b", nom: "GPT-OSS 120B", description: "Raisonnement, questions complexes", fournisseur: "groq", modele: "openai/gpt-oss-120b", note: "", reflexion: true, payant: false, actif: true },
  { id: "qwen-3.8", nom: "Qwen 3.8", description: "Usage général", fournisseur: "groq", modele: "qwen/qwen3.8-27b", note: "", reflexion: false, payant: false, actif: true },
  { id: "gpt-oss-20b", nom: "GPT-OSS 20B", description: "Réponses rapides, questions simples", fournisseur: "groq", modele: "openai/gpt-oss-20b", note: "", reflexion: false, payant: false, actif: true },
  { id: "gemini-flash", nom: "Gemini 3.5 Flash-Lite", description: "Réponses rapides, rédaction", fournisseur: "gemini", modele: "gemini-3.5-flash-lite", note: GOOGLE, reflexion: false, payant: false, actif: true },
  { id: "gemma-4-31b", nom: "Gemma 4 31B", description: "Usage général, rédaction", fournisseur: "gemini", modele: "gemma-4-31b-it", note: GOOGLE, reflexion: false, payant: false, actif: true },
  { id: "gemma-4-26b", nom: "Gemma 4 26B", description: "Réponses rapides", fournisseur: "gemini", modele: "gemma-4-26b-a4b-it", note: GOOGLE, reflexion: false, payant: false, actif: true },
  // Le quota gratuit de Cloudflare sert aussi aux images et à l'écoute : ce modèle le viderait en quelques dizaines de réponses.
];

type Env = (k: string) => string;
/** Liste enregistrée si elle est valide, sinon la liste de départ. */
export function lireModeles(valeur: unknown): ModeleLigne[] { const r = ListeModeles.safeParse(valeur); return r.success ? r.data : MODELES_DEPART; }
/** Ce que voit le public : modèles activés dont le service a sa clé. Un modèle Google ajouté sans conseil reçoit celui de confidentialité. */
export const modelesPublics = (l: ModeleLigne[], env?: Env) => l.filter((m) => m.actif && fournisseurPret(m.fournisseur, env)).map(({ id, nom, modele, description, note, payant, fournisseur }) => ({ id, nom: nomVrai(modele) ?? nom, description, note: note || (fournisseur === "gemini" ? GOOGLE : ""), payant }));
export const trouverModele = (l: ModeleLigne[], id: string, env?: Env) => l.find((m) => m.id === id && m.actif && fournisseurPret(m.fournisseur, env)) ?? null;

/** Modèle Aura en essai : il rédige, Aura Core contrôle. Réservé à l'administrateur et à l'examen automatique ; absent de la liste publique. */
const essaiAura = (id: string, nom: string): ModeleLigne => ({ id, nom, description: "", fournisseur: "cloudflare", modele: "mistral-7b-instruct-v0.2-lora", note: "", reflexion: false, payant: false, actif: true });
export const MODELES_AURA: ModeleLigne[] = [essaiAura("modele-aura", "Modèle Aura en service"), essaiAura("modele-aura-essai", "Modèle Aura en essai")];
/** « aura-v2-3 » → « Aura v2 (aura-v2-3) » : le nom vient de la version réellement installée, jamais d'une étiquette écrite d'avance. */
export const nomVersion = (nom: string | null | undefined, defaut: string) => { const v = /^aura-v(\d+)/i.exec(nom ?? ""); return v ? `Aura v${v[1]} (${nom})` : nom ? `Modèle Aura (${nom.slice(0, 40)})` : defaut; };
/** Modèles Aura montrés à l'administrateur : seulement les versions présentes. */
export const versionsAura = (v: { service: string | null; essai: string | null }) => [
  ...(v.service ? [{ id: "modele-aura", nom: nomVersion(v.service, ""), etat: "En service" }] : []), ...(v.essai ? [{ id: "modele-aura-essai", nom: nomVersion(v.essai, ""), etat: "En essai" }] : [])];

/** Raison d'un essai manqué, en clair pour la console. */
export function raisonEssai(m: string): string {
  const r = /429|quota|pause|limite d.utilisation/i.test(m) ? "Le fournisseur refuse la demande : limite d’utilisation atteinte pour ce modèle."
    : /402/.test(m) ? "Le fournisseur demande un paiement pour ce modèle."
    : /410|404/.test(m) ? "Ce modèle n’existe plus chez ce service : retirez-le."
    : /401|403/.test(m) ? "Clé refusée par ce service."
    : /timed? ?out|timeout|à temps|délai/i.test(m) ? "Trop lent : aucune réponse à temps."
    : /400/.test(m) ? "Ce modèle n’accepte pas ce type de demande." : "Pas de réponse.";
  return `${r} (${m.slice(0, 90)})`;
}

export type EntreeCatalogue = { fournisseur: string; modele: string; nom: string; gratuit: boolean | null };
const HORS_CONVERSATION = /guard|embed|whisper|tts|audio|image|rerank|ocr|moderation|orpheus|transcri|veo|imagen|lyria|robotics|live|aqa|computer-use|deep-research/i;
/** Catalogues lus en direct chez les services. OpenRouter publie ses prix ; ailleurs, le prix est inconnu (null). */
export async function catalogueEnDirect(opts: { env?: Env; fetchImpl?: typeof fetch } = {}): Promise<{ modeles: EntreeCatalogue[]; services: { id: string; nom: string; pret: boolean; lu: boolean }[] }> {
  const modeles: EntreeCatalogue[] = [];
  const services = await Promise.all(PROVIDERS.map(async (p) => {
    const pret = fournisseurPret(p.id, opts.env);
    let lu = false;
    if (pret || p.id === "openrouter") {
      const liste = await listeModeles(p, opts).catch(() => null);
      if (liste) {
        lu = true;
        for (const m of liste) {
          const id = String(m.id ?? m.name ?? "").replace(/^models\//, "");
          if (!id || id.startsWith("~") || HORS_CONVERSATION.test(id)) continue;
          const prix = m.pricing as { prompt?: string; completion?: string } | undefined;
          modeles.push({ fournisseur: p.id, modele: id, nom: String(m.name ?? id).slice(0, 80), gratuit: prix ? Number(prix.prompt) === 0 && Number(prix.completion) === 0 : null });
        }
      }
    }
    return { id: p.id, nom: p.label, pret, lu };
  }));
  return { modeles, services };
}
