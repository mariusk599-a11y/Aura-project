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
  /** Service payant : dernier par défaut, éteint sans prix ni budget du jour. */
  payant?: true;
  /** Modèles spécialisés gratuits, ajoutés pour ce seul métier. */
  specialistes?: Partial<Record<"code", string[]>>;
  /** En-têtes propres au service (sinon : « Authorization: Bearer »). */
  entetes?: (cle: string) => Record<string, string>;
  /** Lecture d'un morceau du flux propre au service. */
  lire?: (j: Record<string, unknown>) => { texte?: string; coupe?: boolean };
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

/** Messages d'Anthropic : la consigne est à part, et deux messages de suite du même auteur sont réunis. */
function corpsAnthropic(model: string, messages: ChatMessage[], maxTokens: number) {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n"), suite: { role: string; content: string }[] = [];
  for (const m of messages) if (m.role !== "system" && m.content) { if (suite.at(-1)?.role === m.role) suite.at(-1)!.content += `\n\n${m.content}`; else suite.push({ role: m.role, content: m.content }); }
  if (suite[0]?.role !== "user") suite.unshift({ role: "user", content: "Bonjour." });
  return { model, max_tokens: maxTokens, stream: true, ...(system ? { system } : {}), messages: suite };
}
/** Le métier confié par l'administrateur à un service (« OPENAI_METIERS=code,raisonnement ») le fait passer en premier. */
export const metiersConfies = (id: string, env: (k: string) => string): string[] => env(id === SERVEUR ? "AURA_SERVEUR_METIERS" : `${id.toUpperCase()}_METIERS`).split(",").map((m) => m.trim()).filter(Boolean);
const montant = (v: string) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
export const budgetJour = (env: (k: string) => string): number => montant(env("PAYANT_BUDGET_JOUR"));
/** Sans budget du mois écrit par l'administrateur, aucun service payant n'est appelé. */
export const budgetMois = (env: (k: string) => string): number => montant(env("PAYANT_BUDGET_MOIS"));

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
    fallback: ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"], aussi: ["@cf/openai/gpt-oss-20b", "@cf/qwen/qwen3.8-27b"], specialistes: { code: ["@cf/qwen/qwen2.5-coder-32b-instruct"] },
    vision: { modele: "@cf/qwen/qwen3.8-27b", plus: { reasoning_effort: "low", max_tokens: 2500 } } },
  { id: "mistral", label: "Mistral", keyEnv: "MISTRAL_API_KEY", host: "api.mistral.ai", chat: () => "https://api.mistral.ai/v1/chat/completions", models: () => "https://api.mistral.ai/v1/models", fallback: ["mistral-small-latest"] },
  { id: "gemini", label: "Gemini", keyEnv: "GEMINI_API_KEY", host: "generativelanguage.googleapis.com", chat: () => "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", models: () => "https://generativelanguage.googleapis.com/v1beta/openai/models", fallback: ["gemini-flash-latest"] },
  // Places prêtes, éteintes : sans clé, sans modèle nommé, sans prix et sans budget du jour, elles ne servent jamais.
  { id: "openai", label: "OpenAI", keyEnv: "OPENAI_API_KEY", needEnv: ["OPENAI_MODELS", "OPENAI_PRIX", "PAYANT_BUDGET_JOUR", "PAYANT_BUDGET_MOIS"], payant: true, host: "api.openai.com", chat: () => "https://api.openai.com/v1/chat/completions", models: () => null, fallback: [],
    body: (_env, model, messages, o) => ({ model, messages, stream: true, stream_options: { include_usage: true }, max_completion_tokens: o.maxTokens }) },
  { id: "anthropic", label: "Anthropic", keyEnv: "ANTHROPIC_API_KEY", needEnv: ["ANTHROPIC_MODELS", "ANTHROPIC_PRIX", "PAYANT_BUDGET_JOUR", "PAYANT_BUDGET_MOIS"], payant: true, host: "api.anthropic.com", chat: () => "https://api.anthropic.com/v1/messages", models: () => null, fallback: [],
    entetes: (cle) => ({ "x-api-key": cle, "anthropic-version": "2023-06-01" }),
    body: (_env, model, messages, o) => corpsAnthropic(model, messages, o.maxTokens),
    lire: (j) => { const d = j.delta as { type?: string; text?: string; stop_reason?: string } | undefined; return j.type === "content_block_delta" && d?.type === "text_delta" ? { texte: d.text } : j.type === "message_delta" ? { coupe: d?.stop_reason === "max_tokens" } : {}; } },
  // Serveur propre à Aura : tout service au format « chat completions », branché par des secrets, sans toucher au code.
  // Dernier par défaut ; AURA_SERVEUR_METIERS (« rapide,redaction ») le fait passer en premier pour ces métiers seulement.
  { id: SERVEUR, label: "Serveur Aura", keyEnv: "AURA_SERVEUR_KEY", needEnv: ["AURA_SERVEUR_URL", "AURA_SERVEUR_MODELS"], host: "", hote: (env) => adresse(env)?.hostname ?? "",
    chat: (env) => `${adresse(env)?.href.replace(/\/+$/, "") ?? ""}/chat/completions`, models: () => null, fallback: [] },
];

export const envReel = (k: string) => (Deno.env.get(k) ?? "").trim();
/** Clé et réglages présents : le service peut être appelé. */
export const configure = (p: Provider, env: (k: string) => string = envReel) =>
  env(p.keyEnv).length > 10 && (!p.extraEnv || env(p.extraEnv).length > 3) && (p.needEnv ?? []).every((k) => env(k).length > (p.payant ? 0 : 3)) && (!p.hote || p.hote(env) !== "");
export const hoteDe = (p: Provider, env: (k: string) => string = envReel) => p.hote?.(env) ?? p.host;
