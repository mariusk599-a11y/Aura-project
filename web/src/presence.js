// Conversation orale pendant qu'on utilise une autre application : sans lecture en cours, le téléphone gèle la page au bout de quelques secondes.
// Une piste presque silencieuse, jouée en boucle, la fait compter comme une lecture (avec sa notification), comme une radio ou un appel web.

/** Douze secondes de son inaudible (un seul pas de volume sur 32 768). Pas un silence parfait : certains navigateurs l'ignorent. */
export function pisteDiscrete(secondes = 12, hz = 8000) {
  const n = secondes * hz, v = new DataView(new ArrayBuffer(44 + n * 2)), mot = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  mot(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); mot(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); mot(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, i % 40 < 20 ? 1 : -1, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}

/** À appeler pendant un toucher. `onTerminer` : la personne arrête depuis la notification. */
export function resterPresent({ onTerminer = () => {} } = {}) {
  const url = URL.createObjectURL(pisteDiscrete()), son = new Audio(url), ms = navigator.mediaSession; son.loop = true;
  // iPhone et Mac (Safari) : dire que la page écoute ET parle, sinon l'un peut couper l'autre.
  const session = navigator.audioSession, regler = (t) => { try { if (session) session.type = t; } catch { /* réglage inconnu */ } }; regler('play-and-record');
  const jouer = () => son.play().catch(() => {});
  jouer();
  if (ms) try {
    ms.metadata = new MediaMetadata({ title: 'Conversation avec Aura', artist: 'Aura vous écoute' }); ms.playbackState = 'playing';
    for (const a of ['pause', 'stop']) ms.setActionHandler(a, onTerminer);
    ms.setActionHandler('play', jouer);
  } catch { /* action inconnue de ce navigateur */ }
  // Une page gelée ne compte plus le temps : l'écart entre deux battements dit combien de temps le téléphone l'a arrêtée.
  let dernier = Date.now(), gel = 0;
  const battre = () => { const t = Date.now(); if (t - dernier > 8000) gel += t - dernier; dernier = t; }, iv = setInterval(battre, 1000);
  return {
    get joue() { return !son.paused; },
    /** Au retour sur la page : relance la piste (une vidéo a pu la couper) et rend la durée de l'arrêt, en secondes. */
    revenir() { battre(); if (son.paused) jouer(); const s = Math.round(gel / 1000); gel = 0; return s; },
    fermer() { clearInterval(iv); regler('auto'); son.pause(); son.removeAttribute('src'); URL.revokeObjectURL(url); if (ms) try { ms.metadata = null; ms.playbackState = 'none'; for (const a of ['pause', 'stop', 'play']) ms.setActionHandler(a, null); } catch { /* sans importance */ } },
  };
}
