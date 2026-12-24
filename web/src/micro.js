// Micro partagé par la dictée et la conversation orale : ouverture, messages d'erreur clairs, enregistrement d'une phrase.
import { recordingName, vadHeardSomething, vadInit, vadStep, voixPresente } from './vad.js';

/**
 * Ouvre le micro. Le son part à la transcription tel quel : la réduction de bruit du téléphone abîme les mots (elle est faite pour l'oreille).
 * `echo` : retire la voix d'Aura du micro, utile seulement quand elle peut parler en même temps. « all » (Chrome 141 et plus) retire
 * aussi la voix du téléphone ; un navigateur plus ancien le lit comme « oui ».
 */
export async function ouvrirMicro({ echo = false } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Cette fenêtre ne donne pas accès au micro. Ouvrez Aura dans Chrome (menu ⋮, puis « Ouvrir dans Chrome »).');
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: echo ? 'all' : false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }); }
  catch (e) {
    if (e?.name === 'NotFoundError') throw new Error('Aucun micro trouvé sur cet appareil.');
    if (e?.name === 'NotReadableError' || e?.name === 'AbortError') throw new Error('Le micro est déjà utilisé par une autre application (appel, enregistreur…). Fermez-la, puis réessayez.');
    throw new Error('Micro refusé : autorisez le micro pour ce site dans les réglages du navigateur.');
  }
}

/** Niveau du son entre 0 et 1, à l'échelle de CE micro : une voix faible se voit autant qu'une voix forte. */
export const niveauVisible = (s, seuil = 0.005) => Math.min(1, Math.max(0, (s - seuil * 0.4) / (seuil * 5)));

/** Le fichier enregistré contient-il une voix ? null si ce téléphone ne sait pas le relire. */
export async function contientVoix(ac, blob) {
  try { const d = await ac.decodeAudioData(await blob.arrayBuffer()); return voixPresente(d.getChannelData(0), d.sampleRate); }
  catch { return null; }
}

/**
 * Enregistre une prise de parole et rend le micro aussitôt après. Renvoie { fini, finir, annuler, diag }.
 *  - message vocal : ne s'arrête jamais sur un silence, la personne touche le micro quand elle a fini ;
 *  - conversation orale (`silenceMs`) : s'arrête seul après ce temps de silence (`courtMs` si presque rien n'a encore été dit : la personne cherche ses mots).
 * S'arrête aussi après `maxMs`, si rien n'a été entendu pendant `attenteMs`, ou si le micro est totalement muet (`muetMs`).
 */
export function enregistrerPhrase(stream, { onLevel = () => {}, onTemps = () => {}, onParole = () => {}, attenteMs = 30000, maxMs = 180000, silenceMs = 0, courtMs = 0, muetMs = 0 } = {}) {
  // Moteur audio neuf à chaque prise : sur Android, celui qui existait avant l'ouverture du micro peut rester bloqué à zéro.
  const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {});
  const an = ac.createAnalyser(); an.fftSize = 1024; 
  // Le volume est mesuré sur la bande de la voix seulement : grondement de rue, moteur et ventilateur comptent beaucoup moins. L'enregistrement reste intact.
  let fil = ac.createMediaStreamSource(stream);
  for (const [type, f] of [['highpass', 120], ['highpass', 120], ['lowpass', 3400]]) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; fil = fil.connect(b); }
  fil.connect(an);
  const mr = new MediaRecorder(stream, { audioBitsPerSecond: 64000 }), chunks = [], v = vadInit(), buf = new Float32Array(an.fftSize), t0 = performance.now();
  if (silenceMs) { v.finMs = silenceMs; v.courtMs = courtMs; }
  let demande = false, annule = false, entendu = false, secondes = -1; const diag = { muet: false, niveau: 0, moteur: '', octets: 0 };
  const arreter = () => { if (mr.state !== 'inactive') mr.stop(); };
  const fini = new Promise((ok) => {
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const iv = setInterval(() => {
      an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x;
      vadStep(v, Math.sqrt(s / buf.length)); onLevel(v.s, v.thr);
      if (v.speaking && !entendu) { entendu = true; onParole(); }
      const t = performance.now() - t0;
      if (Math.floor(t / 1000) !== secondes) onTemps(secondes = Math.floor(t / 1000));
      if (muetMs && t > muetMs && v.peak < 0.0002) { diag.muet = true; return arreter(); }
      if (t > maxMs || (silenceMs && v.done) || (!entendu && ac.state === 'running' && t > attenteMs)) arreter();
      else if (silenceMs && !v.speaking && t > attenteMs) arreter();
    }, 60);
    mr.onstop = async () => {
      clearInterval(iv); onLevel(0, 1);
      const type = mr.mimeType || 'audio/webm', son = new Blob(chunks, { type });
      Object.assign(diag, { niveau: v.peak, moteur: ac.state, octets: son.size });
      stream.getTracks().forEach((t) => t.stop());
      // Un bruit envoyé à la transcription devient « Merci. » : on exige une voix (ou, si la personne a touché « fini », un chuchotement assez long).
      const voix = !annule && son.size > 0 ? await contientVoix(ac, son) : false;
      const garder = voix ?? (demande || entendu || vadHeardSomething(v));
      const chuchote = !annule && demande && entendu && v.voiceMs >= 600;
      ac.close().catch(() => {});
      ok((garder || chuchote) && !annule ? new File([son], recordingName(type), { type }) : null);
    };
  });
  mr.start(250);
  return { fini, diag, finir: () => { demande = true; setTimeout(arreter, 200); }, annuler: () => { annule = true; arreter(); } };
}
