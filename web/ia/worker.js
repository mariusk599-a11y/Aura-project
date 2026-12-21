// AURA — IA locale : un modèle ouvert (Qwen 2.5) qui tourne dans le navigateur de l'utilisateur.
// Aucune clé, aucun serveur d'IA : le modèle est téléchargé une fois puis gardé dans le cache du navigateur.
// Ce fichier tourne dans un « worker » : l'application reste fluide pendant la rédaction.
import { env, pipeline, TextStreamer } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;
// Les fichiers du moteur ONNX sont servis par le site Aura lui-même (dossier /ia/), pas par un service tiers.
env.backends.onnx.wasm.wasmPaths = new URL('./', self.location.href).href;
// Plusieurs cœurs si la page est isolée (en-têtes COOP/COEP du site), sinon un seul.
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency ?? 2) - 1)) : 1;

export const MODELS = {
  leger: 'onnx-community/Qwen2.5-0.5B-Instruct',
  standard: 'onnx-community/Qwen2.5-1.5B-Instruct',
};
let generator = null;

async function load(model, webgpu, f16) {
  const files = new Map();
  const progress_callback = (p) => {
    if (p.status === 'progress' && p.file) {
      files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
      let loaded = 0, total = 0;
      for (const f of files.values()) { loaded += f.loaded; total += f.total; }
      self.postMessage({ type: 'progress', loaded, total });
    }
  };
  const tries = webgpu ? [{ device: 'webgpu', dtype: f16 ? 'q4f16' : 'q4' }, { device: 'wasm', dtype: 'q4' }] : [{ device: 'wasm', dtype: 'q4' }];
  let lastError;
  for (const t of tries) {
    try {
      generator = await pipeline('text-generation', MODELS[model], { ...t, progress_callback });
      return t.device;
    } catch (e) { lastError = e; }
  }
  throw lastError;
}

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      const device = await load(m.model, m.webgpu, m.f16);
      self.postMessage({ type: 'ready', device });
    } else if (m.type === 'generate') {
      if (!generator) throw new Error('Modèle non chargé.');
      const streamer = new TextStreamer(generator.tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: (text) => self.postMessage({ type: 'token', id: m.id, text }) });
      const out = await generator(m.messages, { max_new_tokens: m.maxTokens ?? 400, do_sample: false, repetition_penalty: 1.1, streamer });
      self.postMessage({ type: 'done', id: m.id, text: out[0].generated_text.at(-1).content });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, message: err instanceof Error ? err.message : String(err) });
  }
};
