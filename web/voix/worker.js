// AURA — voix de synthèse dans le navigateur (Piper, modèles ouverts).
// Aucun serveur, aucune clé : la voix est téléchargée une fois depuis Hugging Face puis gardée sur l'appareil.
// Les moteurs (ONNX, phonémiseur) sont servis par le site Aura lui-même. Ce fichier tourne dans un « worker ».
import { PATH_MAP, TtsSession } from '@mintplex-labs/piper-tts-web';
import * as moduleOrt from 'onnxruntime-web/wasm';

const base = new URL('./', self.location.href).href;
const WASM = { onnxWasm: new URL('../ia/', base).href, piperData: `${base}piper_phonemize.data`, piperWasm: `${base}piper_phonemize.wasm` };

// Catalogue officiel de Piper, à une version fixe. La copie prévue par la bibliothèque date de 2024 et n'a pas toutes ces voix.
const ANCIEN = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/', CATALOGUE = 'https://huggingface.co/rhasspy/piper-voices/resolve/97f2183611472245675bc257b5849a85ad0e853e/';
const chercher = self.fetch.bind(self);
self.fetch = async (url, options) => {
  if (typeof url !== 'string' || !url.startsWith(ANCIEN)) return chercher(url, options);
  const r = await chercher(encodeURI(CATALOGUE + url.slice(ANCIEN.length)), options);
  if (!r.ok) throw new Error(`Voix introuvable (${r.status}).`);   // sinon la page d'erreur serait gardée comme une voix
  return r;
};

// La bibliothèque redemande le phonémiseur (18 Mo) à chaque phrase, et le site finit par refuser : il est chargé une seule fois, puis lu en mémoire.
const enMemoire = async (url, type) => {
  for (let essai = 0; ; essai++) {
    const r = await chercher(url).catch(() => null);
    if (r?.ok) return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type }));
    if (essai === 2) throw new Error('Le moteur de voix n’a pas pu être chargé.');
    await new Promise((ok) => setTimeout(ok, 800 * (essai + 1)));
  }
};
let phonemiseur = null;
const preparer = () => (phonemiseur ??= Promise.all([enMemoire(WASM.piperData, 'application/octet-stream'), enMemoire(WASM.piperWasm, 'application/wasm')])
  .then(([data, wasm]) => { WASM.piperData = data; WASM.piperWasm = wasm; }).catch((e) => { phonemiseur = null; throw e; }));

// Réglages de la phrase en cours : vitesse (sans changer le timbre) et personne qui parle, pour les voix qui en ont plusieurs.
const ort = moduleOrt.default || moduleOrt, creer = ort.InferenceSession.create.bind(ort.InferenceSession);
let phrase = null;
ort.InferenceSession.create = async (...a) => {
  const s = await creer(...a);
  return { run(f) {
    phrase.fiche.moteur = s;
    f.scales.data[1] /= phrase.vitesse; if (f.sid) f.sid.data[0] = BigInt(phrase.personne);
    return s.run(f);
  } };
};

const GARDEES = 2, voix = new Map();   // une voix occupe environ 70 Mo en mémoire : on n'en garde que deux
async function ouvrir(voiceId) {
  let v = voix.get(voiceId);
  if (!v) {
    PATH_MAP[voiceId] ??= (([langue, nom, qualite]) => `${langue.slice(0, 2)}/${langue}/${nom}/${qualite}/${voiceId}.onnx`)(voiceId.split('-'));
    TtsSession._instance = null;   // sinon la bibliothèque rend la première voix ouverte, quelle que soit la voix demandée
    v = { usages: 0 };
    v.session = TtsSession.create({ voiceId, wasmPaths: WASM, progress: (p) => self.postMessage({ type: 'progress', voiceId, loaded: p.loaded, total: p.total }) });
  }
  voix.delete(voiceId); voix.set(voiceId, v); v.usages++;
  for (const [id, x] of voix) if (voix.size > GARDEES && !x.usages) { voix.delete(id); x.moteur?.release().catch(() => {}); }
  return v;
}

let tour = Promise.resolve();   // une phrase à la fois ; un téléchargement ne bloque pas la voix déjà prête
self.onmessage = async (e) => {
  const { id, text, voiceId, vitesse } = e.data ?? {}, [modele, personne] = voiceId.split('#');
  let fiche;
  try {
    await preparer(); fiche = await ouvrir(modele); const s = await fiche.session;
    const wav = await (tour = tour.catch(() => {}).then(() => { phrase = { fiche, vitesse: Math.min(1.5, Math.max(0.7, Number(vitesse) || 1)), personne: Number(personne) || 0 }; return s.predict(String(text).slice(0, 3000)); }));
    self.postMessage({ type: 'audio', id, wav });
  } catch (err) {
    if (voix.get(modele) === fiche) voix.delete(modele);
    self.postMessage({ type: 'error', id, message: err instanceof Error ? err.message : String(err) });
  } finally { if (fiche) fiche.usages--; }
};
