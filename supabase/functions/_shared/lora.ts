// Envoi de la couche « modèle Aura » (LoRA entraînée sur Kaggle) à Cloudflare Workers AI, depuis la console d'administration.
// Clés : CLOUDFLARE_API_TOKEN (droit « Workers AI : modifier ») et CLOUDFLARE_ACCOUNT_ID, secrets Supabase, jamais dans le code.
import { mistralPrompt } from "./heberge.ts";
import type { ChatMessage } from "./ollama.ts";

export const LORA_BASE = "@cf/mistral/mistral-7b-instruct-v0.2-lora";
const MAX_OCTETS = 300 * 1024 * 1024;   // limite de Cloudflare

export class LoraErreur extends Error {}

/** Vérifie la configuration de la couche et y ajoute model_type « mistral », exigé par Cloudflare. */
export function preparerConfig(texte: string): string {
  let cfg: Record<string, unknown>;
  try { cfg = JSON.parse(texte); } catch { throw new LoraErreur("adapter_config.json est illisible : choisissez le fichier produit par Kaggle."); }
  const r = Number(cfg.r ?? 0);
  if (!r || r > 32) throw new LoraErreur(`Rang de la couche non accepté par Cloudflare (r = ${cfg.r ?? "absent"}, 32 au plus).`);
  if (cfg.base_model_name_or_path && !/mistral-7b-instruct-v0\.2/i.test(String(cfg.base_model_name_or_path))) {
    throw new LoraErreur(`Cette couche a été entraînée sur ${cfg.base_model_name_or_path}, pas sur Mistral 7B Instruct v0.2.`);
  }
  return JSON.stringify({ ...cfg, model_type: "mistral" }, null, 2);
}

type Opts = { accountId: string; token: string; fetchImpl?: typeof fetch };

async function cf(o: Opts, etape: string, path: string, init: RequestInit): Promise<Record<string, unknown>> {
  const res = await (o.fetchImpl ?? fetch)(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(o.accountId)}${path}`, {
    ...init, headers: { Authorization: `Bearer ${o.token}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json().catch(() => ({})) as { success?: boolean; result?: Record<string, unknown>; errors?: { message?: string }[] };
  if (res.status === 401 || res.status === 403) throw new LoraErreur("La clé Cloudflare enregistrée n'a pas le droit « Workers AI : modifier ». Créez une clé avec ce droit et remplacez CLOUDFLARE_API_TOKEN dans les secrets Supabase.");
  if (!res.ok || body.success === false) throw new LoraErreur(`Cloudflare a refusé (${etape}, ${res.status}) : ${(body.errors ?? []).map((e) => e.message).filter(Boolean).join(" ; ").slice(0, 200) || "erreur inconnue"}`);
  return body.result ?? {};
}

/** Pose une question à une couche déjà envoyée, qu'elle soit active ou non. */
export async function demanderLora(o: Opts, lora: string, messages: ChatMessage[], maxTokens = 900): Promise<string> {
  const run = await cf(o, "essai du modèle", `/ai/run/${LORA_BASE}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: mistralPrompt(messages), raw: true, lora, max_tokens: maxTokens, temperature: 0.3 }),
  });
  return String(run.response ?? "").trim();
}

/** Crée la couche chez Cloudflare, envoie ses deux fichiers, puis pose une question d'essai. */
export async function publierLora(o: Opts & { nom: string; config: string; poids: Blob }): Promise<{ id: string; nom: string; essai: string }> {
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(o.nom)) throw new LoraErreur("Nom de version invalide : lettres minuscules, chiffres et tirets (par exemple aura-v1).");
  if (!o.poids.size) throw new LoraErreur("adapter_model.safetensors est vide.");
  if (o.poids.size > MAX_OCTETS) throw new LoraErreur("adapter_model.safetensors dépasse 300 Mo : Cloudflare le refusera.");
  const config = preparerConfig(o.config);
  // Une couche déjà envoyée ne se modifie pas chez Cloudflare : si le nom est pris, on ajoute un numéro.
  const pris = new Set(([await cf(o, "liste des versions", "/ai/finetunes", { method: "GET" }).catch(() => [])] as unknown[]).flat(3).map((f) => (f as { name?: string } | null)?.name));
  let nom = o.nom;
  for (let i = 2; pris.has(nom); i++) nom = `${o.nom}-${i}`;
  const cree = await cf(o, "création de la version", "/ai/finetunes", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: LORA_BASE, name: nom, description: "Modèle Aura : Mistral 7B + couche entraînée sur la bibliothèque d'Aura" }),
  });
  const id = String(cree.id ?? "");
  if (!id) throw new LoraErreur("Cloudflare n'a pas renvoyé d'identifiant pour la couche.");
  try {
  for (const [fichierNom, fichier] of [["adapter_config.json", new Blob([config], { type: "application/json" })], ["adapter_model.safetensors", o.poids]] as const) {
    const form = new FormData();
    form.append("file_name", fichierNom);
    form.append("file", fichier, fichierNom);
    await cf(o, `envoi de ${fichierNom}`, `/ai/finetunes/${encodeURIComponent(id)}/finetune-assets`, { method: "POST", body: form });
  }
  } catch (e) {
    // Ne laisse pas chez Cloudflare la version incomplète qui vient d'être créée.
    await cf(o, "nettoyage", `/ai/finetunes/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    throw e;
  }
  // Réserve gratuite du jour vide : les fichiers sont déjà chez Cloudflare, la version est gardée et se teste le lendemain.
  const essai = await demanderLora(o, id, [{ role: "user", content: "Bonjour ! Qui es-tu, en une phrase ?" }], 80)
    .catch((e) => { if (e instanceof LoraErreur && /, 429\)/.test(e.message)) return ""; throw e; });
  return { id, nom, essai };
}
