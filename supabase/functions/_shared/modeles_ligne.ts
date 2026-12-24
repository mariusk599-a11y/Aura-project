// Modèles proposés aux utilisateurs dans le sélecteur du site. La liste vit dans app_settings (clé « modeles_ligne »),
// modifiée dans la console ; tant que rien n'y est enregistré, la liste ci-dessous sert. Aucune clé n'apparaît ici.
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
export const MODELES_DEPART: ModeleLigne[] = [
  { id: "nemotron-3-ultra", nom: "Nemotron 3 Ultra", description: "Raisonnement, questions complexes", fournisseur: "openrouter", modele: "nvidia/nemotron-3-ultra-550b-a55b:free", note: NVIDIA, reflexion: true, payant: false, actif: true },
  { id: "ernie-5.5-flash", nom: "ERNIE 5.5 Flash", description: "Réponses rapides", fournisseur: "openrouter", modele: "baidu/ernie-5.5-flash-preview", note: "", reflexion: false, payant: true, actif: false },
  { id: "nemotron-3.5-lightning", nom: "Nemotron 3.5 Lightning", description: "Réponses rapides", fournisseur: "openrouter", modele: "nvidia/nemotron-3.5-lightning:free", note: NVIDIA, reflexion: false, payant: false, actif: true },
  { id: "nemotron-3.5-super-vl", nom: "Nemotron 3.5 Super VL", description: "Usage général", fournisseur: "openrouter", modele: "nvidia/nemotron-3.5-super-vl:free", note: NVIDIA, reflexion: false, payant: false, actif: true },
  { id: "gpt-oss-120b", nom: "GPT-OSS 120B", description: "Raisonnement, questions complexes", fournisseur: "groq", modele: "openai/gpt-oss-120b", note: "", reflexion: true, payant: false, actif: true },
  { id: "qwen-3.8", nom: "Qwen 3.8", description: "Usage général", fournisseur: "groq", modele: "qwen/qwen3.8-27b", note: "", reflexion: false, payant: false, actif: true },
  { id: "gpt-oss-20b", nom: "GPT-OSS 20B", description: "Réponses rapides, questions simples", fournisseur: "groq", modele: "openai/gpt-oss-20b", note: "", reflexion: false, payant: false, actif: true },
  { id: "gemini-flash", nom: "Gemini 3.5 Flash-Lite", description: "Réponses rapides, rédaction", fournisseur: "gemini", modele: "gemini-3.5-flash-lite", note: "N’écrivez rien de personnel : Google peut réutiliser les questions posées à son offre gratuite.", reflexion: false, payant: false, actif: true },
  // Le quota gratuit de Cloudflare sert aussi aux images et à l'écoute : ce modèle le viderait en quelques dizaines de réponses.
  { id: "nemotron-3-super", nom: "Nemotron 3 Super", description: "Usage général", fournisseur: "cloudflare", modele: "@cf/nvidia/nemotron-3-120b-a12b", note: "", reflexion: false, payant: false, actif: false },
];

type Env = (k: string) => string;
/** Liste enregistrée si elle est valide, sinon la liste de départ. */
export function lireModeles(valeur: unknown): ModeleLigne[] { const r = ListeModeles.safeParse(valeur); return r.success ? r.data : MODELES_DEPART; }
/** Ce que voit le public : modèles activés dont le service a sa clé. */
export const modelesPublics = (l: ModeleLigne[], env?: Env) => l.filter((m) => m.actif && fournisseurPret(m.fournisseur, env)).map(({ id, nom, description, note, payant }) => ({ id, nom, description, note, payant }));
export const trouverModele = (l: ModeleLigne[], id: string, env?: Env) => l.find((m) => m.id === id && m.actif && fournisseurPret(m.fournisseur, env)) ?? null;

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
