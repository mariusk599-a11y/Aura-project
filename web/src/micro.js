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

/** Niveau du son entre 0 et 1, à l'échelle de CE micro : une voix faible se voit autant qu'une voix forte. */
export const niveauVisible = (s, seuil = 0.005) => Math.min(1, Math.max(0, (s - seuil * 0.4) / (seuil * 5)));

/** Niveau réel du son enregistré, calculé sur le fichier lui-même : utile quand la mesure en direct est en panne. */
async function contientVoix(ac, blob) {
  try {
    const d = (await ac.decodeAudioData(await blob.arrayBuffer())).getChannelData(0), pas = 2400, niveaux = [];
    for (let i = 0; i + pas <= d.length; i += pas) { let s = 0; for (let k = i; k < i + pas; k++) s += d[k] * d[k]; niveaux.push(Math.sqrt(s / pas)); }
    niveaux.sort((a, b) => a - b);
    return niveaux.length > 0 && niveaux.at(-1) > Math.max(0.006, niveaux[niveaux.length >> 1] * 1.8);
  } catch { return false; }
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
  const an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
  const mr = new MediaRecorder(stream, { audioBitsPerSecond: 32000 }), chunks = [], v = vadInit(), buf = new Float32Array(an.fftSize), t0 = performance.now();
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
      const garder = !annule && son.size > 0 && (demande || entendu || vadHeardSomething(v) || await contientVoix(ac, son));
      ac.close().catch(() => {});
      ok(garder && !annule ? new File([son], recordingName(type), { type }) : null);
    };
  });
  mr.start(250);
  return { fini, diag, finir: () => { demande = true; arreter(); }, annuler: () => { annule = true; arreter(); } };
}
