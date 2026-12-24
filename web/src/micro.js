// Micro partagé par la dictée et la conversation orale : ouverture, messages d'erreur clairs, enregistrement d'une phrase.
import { recordingName, vadHeardSomething, vadInit, vadStep } from './vad.js';

/** Ouvre le micro. `brut` : sans réduction de bruit, car certains téléphones rendent alors un micro muet. */
export async function ouvrirMicro(brut = false) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Cette fenêtre ne donne pas accès au micro. Ouvrez Aura dans Chrome (menu ⋮, puis « Ouvrir dans Chrome »).');
  const on = !brut;
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: on, noiseSuppression: on, autoGainControl: true } }); }
  catch (e) {
    if (e?.name === 'NotFoundError') throw new Error('Aucun micro trouvé sur cet appareil.');
    if (e?.name === 'NotReadableError' || e?.name === 'AbortError') throw new Error('Le micro est déjà utilisé par une autre application (appel, enregistreur…). Fermez-la, puis réessayez.');
    throw new Error('Micro refusé : autorisez le micro pour ce site dans les réglages du navigateur.');
  }
}

/**
 * Enregistre un message vocal, sans jamais s'arrêter sur un silence : la personne prend son temps et touche le micro quand elle a fini.
 * S'arrête seul seulement après `maxMs`, ou si rien n'a été entendu pendant `attenteMs`. Renvoie { fini, finir, annuler }.
 */
export function enregistrerPhrase(stream, { onLevel = () => {}, onTemps = () => {}, attenteMs = 30000, maxMs = 180000 } = {}) {
  const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {});
  const an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
  const mr = new MediaRecorder(stream, { audioBitsPerSecond: 32000 }), chunks = [], v = vadInit(), buf = new Float32Array(an.fftSize), t0 = performance.now();
  let demande = false, annule = false, entendu = false, secondes = -1;
  const arreter = () => { if (mr.state !== 'inactive') mr.stop(); };
  const fini = new Promise((ok) => {
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const iv = setInterval(() => {
      an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x;
      vadStep(v, Math.sqrt(s / buf.length)); onLevel(v.s); entendu ||= v.speaking;
      const t = performance.now() - t0;
      if (Math.floor(t / 1000) !== secondes) onTemps(secondes = Math.floor(t / 1000));
      if (t > maxMs || (!entendu && ac.state === 'running' && t > attenteMs)) arreter();
    }, 60);
    mr.onstop = () => {
      clearInterval(iv); onLevel(0);
      const garder = !annule && chunks.length && (demande || entendu || vadHeardSomething(v) || ac.state !== 'running');   // compteur en veille : on envoie quand même
      stream.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {});
      ok(garder ? new File(chunks, recordingName(mr.mimeType), { type: mr.mimeType || 'audio/webm' }) : null);
    };
  });
  mr.start(250);
  return { fini, finir: () => { demande = true; arreter(); }, annuler: () => { annule = true; arreter(); } };
}
