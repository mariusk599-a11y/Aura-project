// Voix et musique d'un film : chaque personnage reçoit la voix décrite dans la conversation (femme, homme, fille, garçon ; grave, aiguë ; lente, rapide).
import { speak, VOICES } from './voix.js';
import { lire, versWav } from './creer/musique.js';

const simple = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const modele = (id) => id.split('#')[0];
const genre = (v) => (/féminine/.test(v.voix) ? 'f' : /masculine/.test(v.voix) ? 'm' : '');
const voulu = (v) => (v?.type === 'homme' || v?.type === 'garcon' ? 'm' : 'f');
const HAUT = { femme: 1, homme: 1, fille: 1.2, garcon: 1.3 }, TON = { grave: 0.88, normal: 1, aigu: 1.1 }, DEBIT = { lent: 0.85, normal: 1, rapide: 1.18 };

/**
 * Une voix par personne qui parle : { id, hauteur, debit }, rangée par nom simplifié ; '' est le narrateur. Null si aucune voix naturelle n'existe dans cette langue.
 * Chaque modèle de voix se télécharge (environ 60 Mo) : un seul sert à tout le film quand il a les genres voulus, et la hauteur distingue les personnages.
 */
export function distribuer(film) {
  const dispo = VOICES.filter((v) => v.langue === film.langue); if (!dispo.length) return null;
  const persos = (film.personnages ?? []).filter((p) => p?.nom), noms = new Set((film.scenes ?? []).flatMap((s) => s.repliques ?? []).map((r) => simple(r.qui)));
  const parlent = [...persos.filter((p) => noms.has(simple(p.nom))).map((p) => [simple(p.nom), p.voix])];
  const raconte = !noms.size || [...noms].some((n) => !parlent.some(([q]) => q === n)); if (raconte) parlent.unshift(['', film.narrateur]);
  const genres = [...new Set(parlent.map(([, v]) => voulu(v)))], a = (m, g) => dispo.find((v) => modele(v.id) === m && genre(v) === g);
  const commun = [...new Set(dispo.map((v) => modele(v.id)))].find((m) => genres.every((g) => a(m, g)));
  const pris = {}, out = {};
  for (const [nom, v] of parlent) {
    const g = voulu(v), voix = (commun && a(commun, g)) || dispo.find((x) => genre(x) === g) || dispo[0], ecart = genre(voix) && genre(voix) !== g ? (g === 'f' ? 1.22 : 0.82) : 1;
    let h = ecart * (HAUT[v?.type] ?? 1) * (TON[v?.ton] ?? 1);
    // Deux personnages ne parlent jamais avec exactement la même voix.
    for (const pas of [1, 1.09, 0.92, 1.17, 0.85]) if (!pris[`${voix.id} ${(h * pas).toFixed(2)}`]) { h *= pas; break; }
    h = Math.min(1.45, Math.max(0.75, h)); pris[`${voix.id} ${h.toFixed(2)}`] = 1; out[nom] = { id: voix.id, hauteur: h, debit: DEBIT[v?.debit] ?? 1 };
  }
  return out;
}

/** Les répliques d'une scène, dites l'une après l'autre : { son, sous: [{ a, texte }], duree }. */
export async function jouer(scene, voix, { progress } = {}) {
  const repliques = scene.repliques?.length ? scene.repliques : [{ qui: '', texte: scene.narration }], ac = new AudioContext(), morceaux = []; let t = 0;
  try {
    for (const r of repliques) {
      const v = voix[simple(r.qui)] ?? voix[''] ?? Object.values(voix)[0];
      // La hauteur se change en jouant plus ou moins vite ; la voix est dite d'autant plus lentement ou vite, pour garder le bon débit.
      const wav = await speak(r.texte, v.id, { progress, vitesse: v.debit / v.hauteur }), son = await ac.decodeAudioData(await wav.arrayBuffer());
      morceaux.push({ son, a: t, hauteur: v.hauteur, texte: r.texte }); t += son.duration / v.hauteur + 0.25;
    }
  } finally { ac.close().catch(() => {}); }
  const hors = new OfflineAudioContext(1, Math.ceil(t * 44100), 44100);
  for (const m of morceaux) { const s = hors.createBufferSource(); s.buffer = m.son; s.playbackRate.value = m.hauteur; s.connect(hors.destination); s.start(m.a); }
  return { son: await hors.startRendering(), sous: morceaux.map(({ a, texte }) => ({ a, texte })), duree: t };
}

// Accompagnements simples, joués en boucle sous les voix ; sons fabriqués sur l'appareil, donc libres de droits.
const M = {
  joyeuse: [116, ['guitare', '[C4 E4 G4]:1 [C4 E4 G4]:1 [G3 B3 D4]:1 [G3 B3 D4]:1 [A3 C4 E4]:1 [A3 C4 E4]:1 [F3 A3 C4]:1 [F3 A3 C4]:1', 2], ['balafon', 'E5:.5 G5:.5 E5:.5 C5:.5 D5:.5 G4:.5 B4:.5 D5:.5 C5:.5 E5:.5 C5:.5 A4:.5 A4:.5 C5:.5 F5:1 E5:.5 G5:.5 C6:.5 G5:.5 D5:.5 B4:.5 G4:.5 B4:.5 A4:.5 C5:.5 E5:.5 C5:.5 F4:.5 A4:.5 C5:1', 1], ['batterie', 'K:.5 H:.5 S:.5 H:.5', 8]],
  douce: [72, ['cordes', '[C3 G3 E4]:4 [A2 E3 C4]:4 [F2 C3 A3]:4 [G2 D3 B3]:4', 1], ['piano', 'E5:2 G5:1 E5:1 C5:3 -:1 A4:2 C5:1 F5:1 D5:3 -:1', 1]],
  epique: [96, ['cordes', '[D3 A3 F4]:4 [A#2 F3 D4]:4 [F3 C4 A4]:4 [C3 G3 E4]:4', 1], ['basse', 'D2:1 D2:1 D2:1 D2:1 A#1:1 A#1:1 A#1:1 A#1:1 F2:1 F2:1 F2:1 F2:1 C2:1 C2:1 C2:1 C2:1', 1], ['batterie', 'K:1 K:.5 K:.5 S:1 K:1', 4]],
  triste: [60, ['cordes', '[A2 E3 C4]:4 [F2 C3 A3]:4 [D3 A3 F4]:4 [E3 B3 G#4]:4', 1], ['piano', 'E5:2 D5:1 C5:1 A4:4 F4:2 A4:2 G#4:4', 1]],
  mystere: [66, ['voix', '[E3 B3 G4]:4 [C3 G3 E4]:4 [A2 E3 C4]:4 [B2 F#3 D#4]:4', 1], ['cloche', 'B5:1.5 G5:2.5 E5:4 C6:1.5 A5:2.5 F#5:4', 1]],
};
export function musiqueDe(humeur) {
  if (!Object.hasOwn(M, humeur ?? '')) return null;
  const [tempo, ...pistes] = M[humeur];
  return new Blob([versWav(lire({ tempo, pistes: pistes.map(([instrument, notes, repeter]) => ({ instrument, notes, repeter, volume: instrument === 'batterie' ? 0.35 : 0.6 })) }))], { type: 'audio/wav' });
}
