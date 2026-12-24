// Musique : Aura écrit les notes (bloc « partition »), ce module les joue avec des sons fabriqués sur l'appareil, puis donne un WAV et un MIDI.
// Notes : « C4:1 » (note:durée en temps), « [C4 E4 G4]:2 » (accord), « -:1 » (silence), do ré mi acceptés. Batterie : K grosse caisse, S caisse claire, H charleston.
const DEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
const TAUX = 44100, MAX_S = 180, MAX_NOTES = 6000;
// [harmoniques], attaque, extinction (0 : son tenu), programme MIDI
const INSTRUMENTS = {
  piano: [[1, 0.5, 0.25, 0.12, 0.06], 0.004, 1.6, 0], guitare: [[1, 0.6, 0.4, 0.2, 0.1, 0.05], 0.003, 1.1, 24], basse: [[1, 0.5, 0.15], 0.006, 1.2, 33], balafon: [[1, 0, 0, 0.35, 0, 0, 0, 0, 0, 0.1], 0.002, 0.35, 12], cloche: [[1, 0, 0.6, 0, 0.25, 0, 0.2], 0.002, 2.2, 14],
  flute: [[1, 0.12, 0.05], 0.05, 0, 73], orgue: [[1, 0.8, 0.5, 0.35, 0.2, 0.2], 0.02, 0, 19], cordes: [[1, 0.5, 0.33, 0.25, 0.2, 0.16], 0.12, 0, 48], voix: [[1, 0.35, 0.12, 0.05], 0.08, 0, 52], synthe: [[1, 0, 0.33, 0, 0.2, 0, 0.14], 0.01, 0, 80],
};
const SYNONYMES = { guitar: 'guitare', bass: 'basse', flute: 'flute', organ: 'orgue', strings: 'cordes', violon: 'cordes', violoncelle: 'cordes', synth: 'synthe', synthetiseur: 'synthe', choeur: 'voix', marimba: 'balafon', xylophone: 'balafon', kora: 'guitare', bell: 'cloche', drums: 'batterie', percussion: 'batterie', percussions: 'batterie', djembe: 'batterie' };
const plat = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export function hauteur(n) {
  const m = /^(do|re|mi|fa|sol|la|si|[a-g])(#|b|♯|♭)?(-?\d)$/.exec(plat(n)); if (!m) throw new Error(`note inconnue « ${String(n).slice(0, 20)} »`);
  const h = 12 * (Number(m[3]) + 1) + DEMI[m[1]] + (m[2] ? (/[#♯]/.test(m[2]) ? 1 : -1) : 0); if (h < 12 || h > 119) throw new Error(`note hors limites « ${n} »`); return h;
}
function lireNotes(texte, batterie) {
  const out = []; let t = 0; const propre = (Array.isArray(texte) ? texte.join(' ') : String(texte ?? '')).replace(/\|/g, ' ').trim();
  for (const m of propre.matchAll(/\[([^\]]*)\](?::(\S+))?|(\S+)/g)) {
    const [corps, d] = m[1] !== undefined ? [m[1].trim().split(/[\s,]+/), m[2]] : (() => { const [a, b] = m[3].split(':'); return [[a], b]; })();
    const duree = d === undefined ? 1 : /^\d+\/\d+$/.test(d) ? Number(d.split('/')[0]) / Number(d.split('/')[1]) : Number(d);
    if (!(duree > 0 && duree <= 64)) throw new Error(`durée fausse dans « ${m[0].slice(0, 30)} »`);
    if (!/^(-|r|_|silence)$/i.test(corps[0])) for (const n of corps) { if (batterie) { const k = { k: 36, s: 38, h: 42 }[plat(n)]; if (!k) throw new Error(`batterie : « ${n.slice(0, 10)} » au lieu de K, S ou H`); out.push([t, duree, k]); } else out.push([t, duree, hauteur(n)]); }
    t += duree;
  }
  return [out, t];
}
export function lire(texte) {
  let d; try { d = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (e) { throw new Error(`partition illisible (${e.message})`); }
  const tempo = Number(d?.tempo ?? 100); if (!(tempo >= 30 && tempo <= 260)) throw new Error('le tempo doit être entre 30 et 260');
  if (!Array.isArray(d?.pistes) || !d.pistes.length || d.pistes.length > 12) throw new Error('il faut entre 1 et 12 pistes');
  let n = 0;
  const pistes = d.pistes.map((p, i) => {
    try {
      const nom = plat(p.instrument ?? 'piano'), ins = SYNONYMES[nom] ?? nom, batterie = ins === 'batterie';
      if (!batterie && !Object.hasOwn(INSTRUMENTS, ins)) throw new Error(`instrument inconnu « ${nom.slice(0, 30)} »`);
      const [notes, longueur] = lireNotes(p.notes, batterie), rep = Math.round(Number(p.repeter ?? 1)); if (!(rep >= 1 && rep <= 64)) throw new Error('« repeter » doit être entre 1 et 64');
      if (!notes.length) throw new Error('aucune note'); if ((n += notes.length * rep) > MAX_NOTES) throw new Error('trop de notes');
      return { instrument: ins, volume: Math.min(1, Math.max(0, Number(p.volume ?? 0.7)) || 0), temps: longueur * rep, notes: Array.from({ length: rep }, (_, k) => notes.map(([t, l, h]) => [t + k * longueur, l, h])).flat() };
    } catch (e) { throw new Error(`piste ${i + 1} : ${e.message}`); }
  });
  const duree = Math.max(...pistes.map((p) => p.temps)) * 60 / tempo; if (duree > MAX_S) throw new Error(`morceau trop long (${MAX_S / 60} minutes au plus)`);
  return { titre: String(d.titre ?? 'Musique').slice(0, 80), tempo, pistes, duree };
}
/** Son fabriqué note par note, volume ramené à un niveau sûr. Même partition, même fichier. */
export function versWav(m) {
  const n = Math.ceil((m.duree + 1.2) * TAUX), x = new Float32Array(n), sec = 60 / m.tempo; let graine = 1;
  const bruit = () => { graine = (graine * 16807) % 2147483647; return graine / 1073741823.5 - 1; };
  for (const p of m.pistes) for (const [t, l, h] of p.notes) {
    const d = Math.round(t * sec * TAUX);
    if (p.instrument === 'batterie') {
      const L = Math.round(TAUX * (h === 42 ? 0.06 : 0.22)); let avant = 0;
      for (let i = 0; i < L && d + i < n; i++) { const s = i / TAUX, b = bruit(); let v; if (h === 36) v = Math.sin(2 * Math.PI * (45 * s + 5 * (1 - Math.exp(-s * 30)))) * Math.exp(-s * 16) * 1.3; else if (h === 38) v = (b * 0.7 + Math.sin(2 * Math.PI * 190 * s) * 0.4) * Math.exp(-s * 22); else { v = (b - avant) * 0.35 * Math.exp(-s * 70); avant = b; } x[d + i] += v * p.volume; }
      continue;
    }
    const [harm, att, ext] = INSTRUMENTS[p.instrument], f = 440 * 2 ** ((h - 69) / 12), fin = l * sec, rel = ext ? 0.12 : 0.08, L = Math.round((fin + rel) * TAUX), somme = harm.reduce((a, b) => a + b, 0), g = p.volume / somme;
    harm.forEach((a, k) => {
      const w = 2 * Math.PI * f * (k + 1) / TAUX; if (!a || w > Math.PI * 0.9) return;
      const c = 2 * Math.cos(w); let y1 = 0, y0 = Math.sin(w);   // oscillateur par récurrence : rapide sur un téléphone
      for (let i = 0; i < L && d + i < n; i++) { const s = i / TAUX, env = Math.min(1, s / att) * (ext ? Math.exp(-s * (1 + k * 0.6) * 1.8 / ext) : 1) * (s > fin ? Math.max(0, 1 - (s - fin) / rel) : 1); x[d + i] += y1 * a * g * env; const y = c * y0 - y1; y1 = y0; y0 = y; }
    });
  }
  let max = 0; for (const v of x) max = Math.max(max, Math.abs(v)); const k = max > 0 ? 0.85 / max : 0;
  const b = new ArrayBuffer(44 + n * 2), v = new DataView(b), txt = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, TAUX, true); v.setUint32(28, TAUX * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(x[i] * k * 32767), true);
  return new Uint8Array(b);
}
/** MIDI (format 1) : modifiable dans un logiciel de musique, avec de meilleurs instruments. */
export function versMidi(m) {
  const T = 480, var_ = (n) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; }, u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const piste = (o) => [0x4d, 0x54, 0x72, 0x6b, ...u32(o.length + 4), ...o, 0, 0xff, 0x2f, 0], us = Math.round(6e7 / m.tempo), canaux = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12];
  const out = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, m.pistes.length + 1, T >> 8, T & 255, ...piste([0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255])];
  m.pistes.forEach((p, i) => {
    const bat = p.instrument === 'batterie', c = bat ? 9 : canaux[i], v = Math.max(1, Math.round(40 + p.volume * 80)), ev = p.notes.flatMap(([t, l, h]) => [[Math.round(t * T), 1, h], [Math.round((t + l) * T), 0, h]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const o = bat ? [] : [0, 0xc0 | c, INSTRUMENTS[p.instrument][3]]; let avant = 0; for (const [t, on, h] of ev) { o.push(...var_(t - avant), (on ? 0x90 : 0x80) | c, h, on ? v : 0); avant = t; } for (const q of piste(o)) out.push(q);
  });
  return Uint8Array.from(out);
}
