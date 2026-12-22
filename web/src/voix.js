// Voix de synthèse (Piper) côté application : un seul « worker », chargé seulement quand on produit une vidéo.
export const VOICES = [
  { id: 'fr_FR-siwis-medium', label: 'Français — voix féminine', langue: 'français' },
  { id: 'fr_FR-tom-medium', label: 'Français — voix masculine', langue: 'français' },
  { id: 'en_US-hfc_female-medium', label: 'English — female voice', langue: 'anglais' },
  { id: 'en_US-ryan-medium', label: 'English — male voice', langue: 'anglais' },
  { id: 'es_ES-davefx-medium', label: 'Español — voz masculina', langue: 'espagnol' },
  { id: 'es_MX-claude-high', label: 'Español (México)', langue: 'espagnol' },
  { id: 'pt_BR-faber-medium', label: 'Português (Brasil)', langue: 'portugais' },
  { id: 'de_DE-thorsten-medium', label: 'Deutsch', langue: 'allemand' },
  { id: 'it_IT-riccardo-x_low', label: 'Italiano', langue: 'italien' },
  { id: 'ar_JO-kareem-medium', label: 'العربية — Arabe', langue: 'arabe' },
  { id: 'sw_CD-lanfrica-medium', label: 'Kiswahili', langue: 'swahili' },
  { id: 'ru_RU-irina-medium', label: 'Русский — Russe', langue: 'russe' },
  { id: 'tr_TR-dfki-medium', label: 'Türkçe — Turc', langue: 'turc' },
  { id: 'zh_CN-huayan-medium', label: '中文 — Chinois', langue: 'chinois' },
  { id: 'vi_VN-vais1000-medium', label: 'Tiếng Việt — Vietnamien', langue: 'vietnamien' },
  { id: 'nl_NL-mls-medium', label: 'Nederlands', langue: 'néerlandais' },
  { id: 'pl_PL-gosia-medium', label: 'Polski', langue: 'polonais' },
];

let worker = null; let seq = 0; const waiting = new Map(); let onProgress = null;
function ensure() {
  if (worker) return worker;
  worker = new Worker('/voix/worker.js', { type: 'module' });
  worker.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'progress') { onProgress?.(d); return; }
    const w = waiting.get(d.id); if (!w) return; waiting.delete(d.id);
    if (d.type === 'audio') w.ok(d.wav); else w.ko(new Error(d.message || 'Voix indisponible.'));
  };
  worker.onerror = () => { for (const w of waiting.values()) w.ko(new Error('Le moteur de voix n’a pas pu démarrer sur ce navigateur.')); waiting.clear(); worker = null; };
  return worker;
}

/** Lit un texte avec la voix choisie ; renvoie un fichier WAV. Le premier appel télécharge la voix (une seule fois). */
export function speak(text, voiceId, progress) {
  onProgress = progress ?? null;
  const id = ++seq;
  return new Promise((ok, ko) => { waiting.set(id, { ok, ko }); ensure().postMessage({ id, text, voiceId }); });
}
