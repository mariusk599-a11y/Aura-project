/**
 * La fiche commune à tous les fournisseurs de modèles. Aura Router choisit, ces services exécutent.
 * Changer, retirer ou ajouter un fournisseur : une fiche ici, rien d'autre dans Aura.
 */
import type { ChatMessage } from "./ollama.ts";

export type Provider = {
  id: string; label: string; keyEnv: string; host: string;
  chat: (env: (k: string) => string) => string;
  models: (env: (k: string) => string) => string | null;
  /** Seuls les modèles gratuits (ex. « :free » chez OpenRouter). */
  freeOnly?: RegExp;
  /** Modèles proposés si la liste du service est illisible. */
  fallback: string[];
  /** Modèles hébergés ici aussi, appelés seulement quand la personne les a choisis et que leur service habituel est plein. */
  aussi?: string[];
  /** Regarder une image : modèle et réglages propres à ce service. */
  vision?: { modele: string; plus: Record<string, unknown> };
  /** Adresse réglée par l'administrateur (serveur propre à Aura) : remplace `host`. */
  hote?: (env: (k: string) => string) => string;
  extraEnv?: string;
  /** Autres secrets nécessaires (le service n'est utilisé que s'ils sont tous présents). */
  needEnv?: string[];
  /** Corps de requête propre au service (sinon : format « chat completions »). */
  body?: (env: (k: string) => string, model: string, messages: ChatMessage[], o: { temperature: number; maxTokens: number }) => Record<string, unknown>;
};

// Ordre : modèles ouverts sans réutilisation des conversations d'abord ; Mistral et Gemini (offres gratuites qui peuvent
// réutiliser les conversations) en dernier recours.
export const SERVEUR = "aura_serveur";
/** HTTPS seulement : une adresse illisible ou non chiffrée laisse le serveur éteint. */
const adresse = (env: (k: string) => string): URL | null => { try { const u = new URL(env("AURA_SERVEUR_URL")); return u.protocol === "https:" ? u : null; } catch { return null; } };
export const metiersDuServeur = (env: (k: string) => string): string[] => env("AURA_SERVEUR_METIERS").split(",").map((m) => m.trim()).filter(Boolean);

export const PROVIDERS: Provider[] = [
  { id: "groq", label: "Groq", keyEnv: "GROQ_API_KEY", host: "api.groq.com", chat: () => "https://api.groq.com/openai/v1/chat/completions", models: () => "https://api.groq.com/openai/v1/models", fallback: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
    vision: { modele: "qwen/qwen3.8-27b", plus: { reasoning_effort: "none", max_completion_tokens: 1500 } } },
  { id: "cerebras", label: "Cerebras", keyEnv: "CEREBRAS_API_KEY", host: "api.cerebras.ai", chat: () => "https://api.cerebras.ai/v1/chat/completions", models: () => "https://api.cerebras.ai/v1/models", fallback: ["gpt-oss-120b", "llama-3.3-70b"] },
  { id: "sambanova", label: "SambaNova", keyEnv: "SAMBANOVA_API_KEY", host: "api.sambanova.ai", chat: () => "https://api.sambanova.ai/v1/chat/completions", models: () => "https://api.sambanova.ai/v1/models", fallback: ["gpt-oss-120b", "Meta-Llama-3.3-70B-Instruct"] },
  { id: "nvidia", label: "NVIDIA", keyEnv: "NVIDIA_API_KEY", host: "integrate.api.nvidia.com", chat: () => "https://integrate.api.nvidia.com/v1/chat/completions", models: () => "https://integrate.api.nvidia.com/v1/models", fallback: ["openai/gpt-oss-120b", "meta/llama-3.3-70b-instruct"] },
  { id: "openrouter", label: "OpenRouter", keyEnv: "OPENROUTER_API_KEY", host: "openrouter.ai", chat: () => "https://openrouter.ai/api/v1/chat/completions", models: () => "https://openrouter.ai/api/v1/models", freeOnly: /:free$/,
    // Aucun modèle par défaut : ces modèles gratuits enregistrent les questions. Ils ne servent que si la personne les choisit.
    fallback: [] },
  { id: "huggingface", label: "Hugging Face", keyEnv: "HF_API_KEY", host: "router.huggingface.co", chat: () => "https://router.huggingface.co/v1/chat/completions", models: () => "https://router.huggingface.co/v1/models", fallback: ["openai/gpt-oss-120b", "meta-llama/Llama-3.3-70B-Instruct"] },
  { id: "cloudflare", label: "Cloudflare", keyEnv: "CLOUDFLARE_API_TOKEN", extraEnv: "CLOUDFLARE_ACCOUNT_ID", host: "api.cloudflare.com",
    chat: (env) => `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env("CLOUDFLARE_ACCOUNT_ID"))}/ai/v1/chat/completions`, models: () => null,
    fallback: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"], aussi: ["@cf/openai/gpt-oss-20b", "@cf/qwen/qwen3.8-27b"],
    vision: { modele: "@cf/qwen/qwen3.8-27b", plus: { reasoning_effort: "low", max_tokens: 2500 } } },
  { id: "mistral", label: "Mistral", keyEnv: "MISTRAL_API_KEY", host: "api.mistral.ai", chat: () => "https://api.mistral.ai/v1/chat/completions", models: () => "https://api.mistral.ai/v1/models", fallback: ["mistral-small-latest"] },
  { id: "gemini", label: "Gemini", keyEnv: "GEMINI_API_KEY", host: "generativelanguage.googleapis.com", chat: () => "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", models: () => "https://generativelanguage.googleapis.com/v1beta/openai/models", fallback: ["gemini-flash-latest"] },
  // Serveur propre à Aura : tout service au format « chat completions », branché par des secrets, sans toucher au code.
  // Dernier par défaut ; AURA_SERVEUR_METIERS (« rapide,redaction ») le fait passer en premier pour ces métiers seulement.
  { id: SERVEUR, label: "Serveur Aura", keyEnv: "AURA_SERVEUR_KEY", needEnv: ["AURA_SERVEUR_URL", "AURA_SERVEUR_MODELS"], host: "", hote: (env) => adresse(env)?.hostname ?? "",
    chat: (env) => `${adresse(env)?.href.replace(/\/+$/, "") ?? ""}/chat/completions`, models: () => null, fallback: [] },
];

export const envReel = (k: string) => (Deno.env.get(k) ?? "").trim();
/** Clé et réglages présents : le service peut être appelé. */
export const configure = (p: Provider, env: (k: string) => string = envReel) =>
  env(p.keyEnv).length > 10 && (!p.extraEnv || env(p.extraEnv).length > 3) && (p.needEnv ?? []).every((k) => env(k).length > 3) && (!p.hote || p.hote(env) !== "");
export const hoteDe = (p: Provider, env: (k: string) => string = envReel) => p.hote?.(env) ?? p.host;
