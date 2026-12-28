import { assertEquals } from "jsr:@std/assert@1";
import { nomVrai } from "../_shared/nom_modele.ts";
import { MODELES_DEPART, modelesPublics } from "../_shared/modeles_ligne.ts";

Deno.test("vrai nom : série et taille, tirées de l'identifiant réellement appelé", () => {
  const cas: [string | null, string | null][] = [["qwen/qwen3.8-27b", "Qwen 3.8 27B"], ["@cf/qwen/qwen3.8-27b", "Qwen 3.8 27B"], ["openai/gpt-oss-120b", "GPT-OSS 120B"], ["Aura (groq · openai/gpt-oss-20b)", "GPT-OSS 20B"], ["Aura (openrouter · nvidia/nemotron-3.5-super-vl:free)", "Nemotron 3.5 Super VL"], ["nvidia/nemotron-3-ultra-550b-a55b:free", "Nemotron 3 Ultra 550B"],
    ["gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite"], ["gemma-4-31b-it", "Gemma 4 31B"], ["@cf/zai-org/glm-4.7-flash", "GLM 4.7 Flash"], ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "Llama 3.3 70B"], ["@cf/mistral/mistral-7b-instruct-v0.2-lora", "Modèle Aura (base Mistral 7B)"],
    ["aucun", null], ["aucun (fiches vérifiées)", null], ["Aura (images)", null], ["Aura (vidéo)", null], ["", null], [null, null], ["<img src=x>", null]];
  for (const [id, nom] of cas) assertEquals(nomVrai(id), nom, String(id));
});
Deno.test("la liste du site montre le vrai nom, même si la console a gardé un nom court", () => {
  const l = modelesPublics([{ ...MODELES_DEPART.find((m) => m.id === "qwen-3.8")!, nom: "Qwen" }], (k: string) => k === "GROQ_API_KEY" ? "cle-test-groq-123456" : "");
  assertEquals(l.map((m) => m.nom), ["Qwen 3.8 27B"]);
});
