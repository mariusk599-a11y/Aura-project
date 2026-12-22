// AURA — voix de synthèse dans le navigateur (Piper, modèles ouverts, une centaine de voix dans 30+ langues).
// Aucun serveur, aucune clé : la voix est téléchargée une fois depuis Hugging Face puis gardée sur l'appareil.
// Les moteurs (ONNX, phonémiseur) sont servis par le site Aura lui-même. Ce fichier tourne dans un « worker ».
import { TtsSession } from '@mintplex-labs/piper-tts-web';

const base = new URL('./', self.location.href).href;
const WASM = { onnxWasm: new URL('../ia/', base).href, piperData: `${base}piper_phonemize.data`, piperWasm: `${base}piper_phonemize.wasm` };
const sessions = new Map();

async function session(voiceId) {
  if (!sessions.has(voiceId)) {
    sessions.set(voiceId, TtsSession.create({
      voiceId, wasmPaths: WASM,
      progress: (p) => self.postMessage({ type: 'progress', voiceId, loaded: p.loaded, total: p.total }),
    }));
  }
  return sessions.get(voiceId);
}

self.onmessage = async (e) => {
  const { id, text, voiceId } = e.data ?? {};
  try {
    const s = await session(voiceId);
    const wav = await s.predict(String(text).slice(0, 3000));
    self.postMessage({ type: 'audio', id, wav });
  } catch (err) {
    sessions.delete(voiceId);
    self.postMessage({ type: 'error', id, message: err instanceof Error ? err.message : String(err) });
  }
};
