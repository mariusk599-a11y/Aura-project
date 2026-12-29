// Écoute continue de la conversation orale : UN micro ouvert du début à la fin, y compris pendant qu'Aura réfléchit ou parle.
//  - la voix est enregistrée directement, sans passer par le moteur audio (mesure du 26/12/2026 sur Android : 93 % des mots compris ainsi, presque rien autrement) ;
//  - un enregistreur tourne toujours d'avance : quand une voix est détectée, son tout début est déjà pris, donc jamais coupé ;
//  - pendant qu'Aura parle (« garde »), seule une voix nettement plus forte que l'écho d'Aura compte : la personne lui coupe la parole en parlant.
import { contientVoix, ouvrirMicro } from './micro.js';
import { filtreVoix, mesurerVoix, recordingName, vadInit, vadStep } from './vad.js';

/** Avance minimale prise avant la voix, et durée au bout de laquelle un enregistreur sans voix est remplacé (plus court quand Aura parle : moins de sa voix dans le fichier). */
export const AVANCE_MS = 700, RELAIS_MS = 3000, RELAIS_AURA_MS = 900, EXTRAIT_MS = 1000, QUEUE_MS = 300;
const TIC = 60, APPRENDRE_MS = 2500;

/**
 * Détection d'une voix par-dessus celle d'Aura. `echo` : niveau habituel d'Aura dans CE micro, appris pendant qu'elle parle.
 * Rend true quand le son dépasse nettement cet écho assez longtemps (un choc ou une syllabe d'Aura ne suffit pas).
 */
export function gardeInit(echo = 0) { return { echo, connu: echo > 0, passe: [], dessus: 0, ms: 0 }; }
export function gardeStep(g, s, seuil, dt = TIC) {
  g.ms += dt; g.passe.push(s); if (g.passe.length > Math.round(4000 / dt)) g.passe.shift();
  const anciens = g.passe.slice(0, -Math.round(360 / dt)).sort((a, b) => a - b), p90 = g.connu && g.ms < 1500 ? 0 : anciens[Math.floor(anciens.length * 0.9)] ?? 0;   // au tout début, ce serait déjà la voix de la personne
  if (!g.dessus || !g.connu && g.ms <= APPRENDRE_MS) g.echo = Math.max(p90, g.echo * 0.997);
  const limite = Math.max(seuil * 1.4, Math.max(g.echo, p90) * 1.7);
  g.dessus = s > limite ? g.dessus + dt : Math.max(0, g.dessus - dt / 2);
  // La toute première fois, Aura apprend d'abord son propre écho : la voix du téléphone met parfois plus d'une seconde à sortir.
  if (!g.connu && g.ms <= APPRENDRE_MS) { g.dessus = 0; return false; }
  return g.dessus >= 240;
}

/** Horloge régulière, même quand la page est en arrière-plan : le téléphone y ralentit les minuteries ordinaires à une par seconde, pas celles d'un « worker ». */
export function horloge(faire, ms) {
  let w = null, iv = null, url = null, dernier = 0;
  // Téléphone occupé : les signaux en retard arrivent en rafale ; un seul compte, sinon un même bruit serait mesuré plusieurs fois.
  const signal = () => { const t = performance.now(); if (t - dernier < ms * 0.6) return; dernier = t; faire(); }; const secours = () => { w?.terminate(); w = null; iv ??= setInterval(signal, ms); };
  try { url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = signal; w.onerror = secours; } catch { secours(); }
  return () => { w?.terminate(); w = null; clearInterval(iv); if (url) URL.revokeObjectURL(url); faire = () => {}; };
}

/**
 * Ouvre le micro. Événements : onNiveau(s, seuil), onDebut() (un son commence), onParole() (c'est une voix), onPhrase(fichier | null) (null : bruit), onExtrait(fichier) (début d'un son pris pendant qu'Aura parle),
 * onMuet() (le micro ne transmet rien, ou a été repris par le téléphone).
 */
export async function ouvrirEcoute({ brut = false, onNiveau = () => {}, onDebut = () => {}, onParole = () => {}, onPhrase = () => {}, onExtrait = () => {}, onMuet = () => {}, silenceMs = 800, courtMs = 1200, maxMs = 60000, muetMs = 2000, echo = 0 } = {}) {
  const stream = await ouvrirMicro({ echo: !brut });
  // Moteur audio créé APRÈS l'ouverture du micro : sur Android, un moteur plus ancien peut rester bloqué à zéro.
  const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {});
  const source = ac.createMediaStreamSource(stream), an = ac.createAnalyser(), long = ac.createAnalyser();
  an.fftSize = 1024; long.fftSize = 32768;
  let fil = source;
  for (const [type, f] of [['highpass', 120], ['highpass', 120], ['lowpass', 3400]]) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; fil = fil.connect(b); }
  fil.connect(an); source.connect(long);

  const buf = new Float32Array(an.fftSize), grand = new Float32Array(long.fftSize);
  const neuf = (floor) => { const v = vadInit(); if (floor) v.floor = floor; v.finMs = silenceMs; v.courtMs = courtMs; return v; };
  let v = neuf(), g = null, prise = null, enCours = 0, confirme = false, ferme = false, tic = 0, pic = 0, sourdJusqua = 0, depuis = performance.now(), signale = false, dernierEcho = echo, dernierHaut = 0;

  // Enregistreurs d'avance : le plus ancien sert dès qu'une voix commence ; le suivant part avant que l'ancien soit jeté, il n'y a donc jamais de trou.
  let avance = [];
  const jeter = (a) => { a.mr.ondataavailable = null; if (a.mr.state !== 'inactive') a.mr.stop(); };
  const preparer = () => { const mr = new MediaRecorder(stream, { audioBitsPerSecond: 64000 }), a = { mr, morceaux: [], t0: performance.now() }; mr.ondataavailable = (e) => { if (e.data.size) a.morceaux.push(e.data); }; mr.start(250); avance.push(a); return a; };
  const relayer = () => {
    const t = performance.now(), dernier = avance.at(-1); if (!dernier || t - dernier.t0 > (g ? RELAIS_AURA_MS : RELAIS_MS)) preparer();
    while (avance.length > 1 && t - avance[1].t0 >= AVANCE_MS) jeter(avance.shift());
  };
  preparer();
  const commencer = (force = false) => {
    const { mr, morceaux } = avance.shift() ?? preparer(), p = prise = { mr, morceaux, t0: performance.now(), force, annulee: false, demande: false, voiceMs: 0, aura: Boolean(g) };
    avance = avance.filter((a) => a.mr !== mr); avance.forEach(jeter); avance = [];
    enCours++; confirme = false;
    mr.onstop = async () => {
      const type = mr.mimeType || 'audio/webm', son = new Blob(morceaux, { type });
      // Un bruit envoyé à la transcription devient « Merci. » : on exige une voix (ou un chuchotement assez long si la personne a touché « fini »).
      const voix = !p.annulee && son.size ? await contientVoix(ac, son) : false;
      enCours--; if (ferme) return;
      const garder = (voix ?? true) || p.demande && p.voiceMs >= 600;
      onPhrase(!p.annulee && garder ? Object.assign(new File([son], recordingName(type), { type }), { pendantAura: p.aura }) : null);
    };
    onDebut();
  };
  /** `reste` : temps à enregistrer encore (la personne a touché « fini » en parlant). */
  const terminer = (annulee = false, reste = 0) => {
    const p = prise; if (!p) return; prise = null; p.annulee = annulee; p.voiceMs = v.voiceMs; dernierHaut = v.haut; confirme = false; v = neuf(v.floor); depuis = performance.now(); pic = 0;
    setTimeout(() => { if (p.mr.state !== 'inactive') p.mr.stop(); }, reste); if (!ferme) preparer();
  };
  const estVoix = () => { long.getFloatTimeDomainData(grand); return mesurerVoix(filtreVoix(grand, ac.sampleRate), ac.sampleRate).voix >= 160; };

  const arreter = horloge(() => {
    if (ferme) return;
    if (++tic % 20 === 0 && ac.state !== 'running') ac.resume().catch(() => {});   // appel, autre application : l'écoute repart d'elle-même
    if (!prise) relayer();
    if (performance.now() < sourdJusqua) return;   // les derniers sons d'Aura résonnent encore
    an.getFloatTimeDomainData(buf); let e = 0; for (const x of buf) e += x * x; const r = Math.sqrt(e / buf.length);
    if (g && !prise) {   // Aura parle
      v.s = v.s * 0.5 + r * 0.5; const seuil = Math.max(0.003, v.floor * 2.2); onNiveau(0, 1);
      if (gardeStep(g, v.s, seuil) && estVoix()) { const s = v.s; dernierEcho = g.echo; v = neuf(v.floor); Object.assign(v, { s, haut: s, speaking: true, voiceMs: 240 }); commencer(); confirme = true; onParole(); }
      return;
    }
    vadStep(v, r); pic = Math.max(pic, v.s); onNiveau(v.s, v.thr);
    const t = performance.now();
    if (!prise) {
      if (v.speaking) commencer();
      else if (!signale && muetMs && t - depuis > muetMs && pic < 0.0002) { signale = true; onMuet(); }
      return;
    }
    if (!confirme && tic % 2 === 0 && estVoix()) { confirme = true; onParole(); }
    // Aura parle toujours : un court extrait dit si c'est vraiment la personne. L'enregistrement continue, sa phrase ne sera pas coupée.
    if (g && prise.aura && !prise.extrait && t - prise.t0 >= EXTRAIT_MS) {
      const { mr, morceaux } = prise, type = mr.mimeType || 'audio/webm'; prise.extrait = true;
      onExtrait(Object.assign(new File([new Blob(morceaux, { type })], recordingName(type), { type }), { pendantAura: true }));
    }
    if (v.done) terminer();
    else if (!v.speaking && !prise.force) terminer(true);   // bruit constant (moteur, ventilateur) : on se recale dessus
    else if (t - prise.t0 > (prise.force && v.voiceMs < 200 ? 10000 : maxMs)) terminer();
  }, TIC);
  stream.getAudioTracks()[0]?.addEventListener('ended', () => { if (!ferme) onMuet(true); });

  return {
    /** Une prise de parole est en cours (ou en train d'être vérifiée). */
    get parle() { return enCours > 0; },
    /** Une phrase vient de finir et son enregistrement est en cours de contrôle : elle arrive dans un instant. */
    get controle() { return enCours > (prise ? 1 : 0); },
    /** … et c'est bien une voix. */
    get confirme() { return confirme; },
    get niveau() { return pic; }, get moteur() { return ac.state; }, get echo() { return dernierEcho; },
    /** `aura` : Aura est en train de parler, son écho ne doit pas compter. */
    garde(aura) {
      if (aura && !g) g = gardeInit(dernierEcho);
      else if (!aura && g) { dernierEcho = g.echo; g = null; if (!prise) { v = neuf(v.floor); depuis = performance.now(); pic = 0; sourdJusqua = performance.now() + QUEUE_MS; avance.forEach(jeter); avance = []; setTimeout(() => { if (!ferme && !prise && !avance.length) preparer(); }, QUEUE_MS / 2); } }
    },
    /** Ce qui vient d'être entendu était la voix d'Aura : il faudra désormais parler plus fort que cela. */
    apprendre() { dernierEcho = Math.max(dernierEcho, dernierHaut * 0.8); if (g) { g.echo = dernierEcho; g.connu = true; } },
    /** Toucher du bouton : « j'ai fini », ou « je parle tout bas » si rien n'était détecté. */
    toucher() { if (prise) { prise.demande = true; terminer(false, 200); } else if (!g) commencer(true); },
    /** Oublie le son en cours. */
    oublier() { if (prise) terminer(true); },
    fermer() { if (ferme) return; ferme = true; arreter(); onNiveau(0, 1); avance.forEach(jeter); avance = []; terminer(true); stream.getTracks().forEach((t) => t.stop()); setTimeout(() => ac.close().catch(() => {}), 50); },
  };
}

// ------------------------------------------------------------------ que veut dire ce qui a été entendu pendant qu'Aura répond ?
const plat = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const ACQUIESCE = /^(h+u*m+|mm+|mh+|ah+|oh+|euh|ok|okay|oui|ouais|d accord|c est ca|je vois|tres bien|bien sur|voila|yes|yeah|right|si|vale|sim)( (h+u*m+|mm+|ok|oui|ouais|d accord|je vois|voila|yes|yeah))*$/;
const STOP = /^(non |ok |aura |s il te plait )*(stop|arrete( toi| de parler)?|attends?|attendez|une (seconde|minute)|tais toi|taisez vous|silence|chut|ca suffit|wait|shut up|espera|para)( (stop|aura|un peu|une (seconde|minute)|s il te plait|merci|attends?))*$/;
/** « Hm », « d'accord » : la personne suit, elle ne demande pas la parole. */
export const acquiesce = (t) => ACQUIESCE.test(plat(t).join(' '));
/** « Stop », « attends » : Aura se tait et écoute, sans rien répondre. */
export const demandeSilence = (t) => STOP.test(plat(t).join(' '));
/**
 * Paroles de la personne dans un son pris pendant qu'Aura parlait : les suites de mots qu'Aura est en train de dire sont retirées (« Emmanuel Mac » compris).
 * `suite` : nombre de mots d'affilée à partir duquel c'est sa voix. Rend { mots, texte } : `texte` garde l'écriture d'origine.
 */
export function sansAura(entendu, dit, suite = 2) {
  const brut = String(entendu ?? ''), a = [...brut.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ m: plat(m[0]).join(''), d: m.index, f: m.index + m[0].length })), b = plat(dit), mots = []; let texte = '', pos = 0;
  const pareil = (x, y) => x === y || x.length > 2 && y.length > 2 && (y.startsWith(x) || x.startsWith(y));
  for (let i = 0; i < a.length;) {
    let n = 0; for (let j = 0; j < b.length; j++) { let k = 0; while (i + k < a.length && j + k < b.length && pareil(a[i + k].m, b[j + k])) k++; if (k > n) n = k; }
    if (n > suite && /[.?!]/.test(brut.slice(a[i + n - 2].f, a[i + n - 1].d))) n--;   // « … tu dis. Et le prix ? » : ce « Et » ouvre la phrase de la personne
    if (n >= suite || n > 0 && n === a.length) { texte += brut.slice(pos, a[i].d); i += n; pos = a[i - 1].f; } else mots.push(a[i++].m);
  }
  return { mots, texte: (texte + brut.slice(pos)).replace(/\s+/g, ' ').replace(/^[\s,.;:!?…'’-]+/, '').trim() };
}
/**
 * Faut-il qu'Aura se taise ? Seulement si une autre voix que la sienne est comprise : « stop », « attends », ou au moins deux mots nets qui ne sont pas les siens.
 * Avant, tout son un peu fort la coupait : elle s'interrompait elle-même.
 */
export function vraieInterruption(entendu, dit, net = true) {
  const { mots } = sansAura(entendu, dit); if (!mots.length) return false;
  if (demandeSilence(mots.join(' '))) return true;
  return net && mots.length >= 2 && mots.length >= plat(entendu).length * 0.4 && !acquiesce(mots.join(' '));
}
/** Aura s'est-elle entendue elle-même ? Il faut au moins trois mots qui se suivent comme dans ce qu'elle vient de dire. */
export function estEcho(entendu, dit) {
  const a = plat(entendu), b = plat(dit); if (a.length < 3) return false;
  const paires = new Set(b.slice(1).map((m, i) => `${b[i]} ${m}`));
  return a.slice(1).filter((m, i) => paires.has(`${a[i]} ${m}`)).length / (a.length - 1) >= 0.6;
}
