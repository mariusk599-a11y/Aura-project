// Détection de la voix, sans dépendance.
/**
 * Détection de la voix, image par image (toutes les 60 ms), sans calibrage au départ :
 * le bruit de fond suit le niveau le plus bas entendu et ne monte que très lentement, si bien qu'une personne qui parle
 * tout de suite n'est jamais prise pour du bruit. Seuil bas, adapté aux micros de téléphone (réduction de bruit active).
 */
export function vadInit() { return { floor: 0.003, s: 0, above: 0, speaking: false, voiceMs: 0, silenceMs: 0, peak: 0, done: false, recent: [] }; }
export function vadStep(v, r, dt = 60) {
  v.s = v.s * 0.5 + r * 0.5;
  if (!v.speaking) v.floor = v.s < v.floor ? v.floor * 0.7 + v.s * 0.3 : v.floor * 0.995 + v.s * 0.005;
  const thr = Math.max(0.005, v.floor * 2.2);
  v.peak = Math.max(v.peak, v.s);
  if (!v.speaking) { v.above = v.s > thr ? v.above + dt : 0; if (v.above >= 120) v.speaking = true; }
  // Une vraie voix a des creux entre les mots ; un son qui ne redescend jamais pendant 1,2 s est un bruit de fond constant :
  // on se recale dessus au lieu de le prendre pour quelqu'un qui parle.
  v.recent.push(v.s); if (v.recent.length > Math.round(1200 / dt)) v.recent.shift();
  if (v.speaking && v.recent.length >= Math.round(1200 / dt)) {
    const low = Math.min(...v.recent);
    const high = Math.max(...v.recent);
    if (low > thr * 0.9 && low > high * 0.55) { v.floor = low; v.speaking = false; v.voiceMs = 0; v.silenceMs = 0; v.above = 0; v.peak = low; v.thr = Math.max(0.005, low * 2.2); return v; }
  }
  if (v.speaking) {
    if (v.s > thr * 0.8) { v.voiceMs += dt; v.silenceMs = 0; } else v.silenceMs += dt;
    if (v.silenceMs >= Math.max(v.finMs ?? 1000, v.voiceMs < 900 ? v.courtMs ?? 0 : 0) && v.voiceMs >= 200) v.done = true;
  }
  v.thr = thr;
  return v;
}
/** En fin d'attente sans voix nette : quelque chose d'audible a-t-il été capté ? (envoi de secours) */
export const vadHeardSomething = (v) => v.peak > Math.max(0.004, v.floor * 1.8);
/** Nom de fichier conforme au format réellement enregistré (iPhone : MP4). */
export const recordingName = (mime) => (/mp4|aac|m4a/i.test(mime) ? 'oral.m4a' : /ogg/i.test(mime) ? 'oral.ogg' : 'oral.webm');
