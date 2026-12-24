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
/**
 * Y a-t-il une voix humaine dans l'enregistrement ? Une voix vibre régulièrement (70 à 400 fois par seconde) ; un souffle, un
 * ventilateur ou un choc, non. Indispensable avant la transcription : sur un simple bruit, elle invente « Merci. ».
 * Seule la partie forte du son est regardée : { voix, fort } en millisecondes.
 */
export function mesurerVoix(son, freq) {
  const pas = Math.max(1, Math.round(freq / 8000)), f = freq / pas, n = Math.floor(son.length / pas), d = new Float32Array(n);
  let bas = 0; const a = Math.exp(-2 * Math.PI * 90 / f);   // retire les grondements sous 90 Hz
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < pas; k++) s += son[i * pas + k]; s /= pas; bas = a * bas + (1 - a) * s; d[i] = s - bas; }
  const T = Math.round(f * 0.04), saut = Math.round(f * 0.02), min = Math.floor(f / 400), max = Math.ceil(f / 70), force = [];
  for (let i = 0; i + T + max < n; i += saut) { let e = 0; for (let k = 0; k < T; k++) e += d[i + k] ** 2; force.push(e); }
  const tri = [...force].sort((x, y) => x - y), seuil = Math.max(T * 0.0008 ** 2, (tri[Math.floor(tri.length * 0.98)] ?? 0) * 0.02);
  let voix = 0, fort = 0, suite = 0;
  const clore = () => { if (suite >= 2) voix += suite * 20; suite = 0; };
  force.forEach((e0, j) => {
    if (e0 < seuil) return clore();
    fort += 20; let creux = 1, pic = 0; const i = j * saut;
    for (let l = min; l <= max; l++) {
      let c = 0, e1 = 0; for (let k = 0; k < T; k++) { const y = d[i + k + l]; c += d[i + k] * y; e1 += y * y; }
      const r = c / Math.sqrt(e0 * e1 || 1);
      if (r < creux) creux = r; else if (creux < 0.5 && r > pic) pic = r;   // le pic compte seulement après un creux
    }
    if (pic > 0.5) suite++; else clore();
  });
  clore(); return { voix, fort };
}
/** Part de voix exigée dans la partie forte du son (réglage : docs/VOIX.md). */
export function voixPresente(son, freq) { const { voix, fort } = mesurerVoix(son.length > freq * 40 ? son.subarray(0, freq * 40) : son, freq); return voix >= 40 && voix >= fort * 0.15; }
