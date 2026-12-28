/**
 * Le vrai nom d'un modèle d'IA, avec sa série et sa taille : « qwen/qwen3.8-27b » → « Qwen 3.8 27B ».
 * Une seule règle pour le site, la console et le serveur. Rien n'est inventé : tout vient de l'identifiant réellement appelé.
 */
const MARQUES: Record<string, string> = { gpt: "GPT", oss: "OSS", glm: "GLM", ernie: "ERNIE", intellect: "INTELLECT", vl: "VL", deepseek: "DeepSeek", qwen: "Qwen", eurollm: "EuroLLM", mimo: "MiMo", moe: "MoE" };
/** Réglages de livraison, sans intérêt pour savoir quel modèle répond. */
const MUETS = /^(?:it|instruct|chat|versatile|instant|lora|free|latest|fp8|fast|preview|a\d+b)$/;

/** Lit aussi ce qui est enregistré avec un message : « Aura (groq · openai/gpt-oss-120b) ». Rien si aucun modèle n'a répondu. */
export function nomVrai(brut: string | null | undefined): string | null {
  const t = String(brut ?? "").trim(), dans = /^Aura \([^·()]* · ([^()]+)\)$/.exec(t)?.[1] ?? t, id = dans.replace(/:[a-z]+$/i, "").split("/").at(-1)!.toLowerCase();
  if (!/^[a-z][a-z0-9.-]*$/.test(id) || !/\d/.test(id)) return null;   // « aucun », « Aura (images) » : pas un modèle
  if (/lora/.test(id) && /mistral-7b/.test(id)) return "Modèle Aura (base Mistral 7B)";
  const mots = id.replace(/^([a-z]{3,})(\d)/, "$1-$2").split("-").filter((m) => m && !MUETS.test(m))
    .map((m) => MARQUES[m] ?? (/^e?\d+(?:\.\d+)?[bm]$/.test(m) ? m.toUpperCase() : m[0].toUpperCase() + m.slice(1)));
  return mots.join(" ").replace("GPT OSS", "GPT-OSS").replace("Flash Lite", "Flash-Lite") || null;
}
