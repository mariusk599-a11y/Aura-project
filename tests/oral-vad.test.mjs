// Tests unitaires de la détection de la voix (niveaux sonores réalistes de micros de téléphone).
// Lancer : node tests/oral-vad.test.mjs
import { vadInit, vadStep, vadHeardSomething, recordingName, toSpeech, greeting } from '../web/src/oral.js';
import { languesUsuelles, phrases, prononcer } from '../web/src/langues.js';
import { filtreVoix, voixPresente } from '../web/src/vad.js';
import { inachevee, recoller } from '../web/src/langues.js';

let passed = 0, failed = 0;
const t = (name, fn) => { try { fn(); passed++; console.log('  ✓', name); } catch (e) { failed++; console.log('  ✗', name, '—', e.message); } };
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion'); };
/** Joue une suite de [niveau, millisecondes] (avec un léger bruit) et renvoie l'état final et l'instant de fin de phrase. */
function play(parts, seed = 1) {
  const v = vadInit(); let ms = 0, doneAt = null, startAt = null;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [lvl, dur, voix] of parts) for (let x = 0; x < dur; x += 60) {
    // Voix réaliste : syllabes (~240 ms) séparées de courts creux (~120 ms) où le niveau retombe vers le fond.
    const creux = voix && (x % 360) >= 240;
    vadStep(v, (creux ? Math.max(0.0015, lvl * 0.15) : lvl) * (0.75 + rnd() * 0.5)); ms += 60;
    if (v.speaking && startAt === null) startAt = ms;
    if (v.done && doneAt === null) doneAt = ms;
  }
  return { v, doneAt, startAt };
}

console.log('Détection de la voix');
t('voix faible de téléphone qui commence tout de suite (sans silence avant)', () => {
  const { doneAt, startAt } = play([[0.012, 1500, true], [0.0015, 1500]]);
  assert(startAt !== null && startAt <= 300, `voix non détectée assez vite (début ${startAt} ms)`);
  assert(doneAt && doneAt >= 1500 && doneAt <= 2700, `fin de phrase mal placée (${doneAt} ms)`);
});
t('voix normale après un silence', () => { const { doneAt } = play([[0.002, 2000], [0.05, 2000, true], [0.002, 1500]]); assert(doneAt, 'non détectée'); });
t('voix très faible (micro lointain) au-dessus d’un fond calme', () => { const { doneAt } = play([[0.001, 1000], [0.007, 1500, true], [0.001, 1500]]); assert(doneAt, 'voix très faible ignorée'); });
t('pièce bruyante : la voix se distingue du bruit de fond', () => { const { doneAt } = play([[0.012, 3000], [0.06, 1800, true], [0.012, 1500]]); assert(doneAt && doneAt > 3000, `fin de phrase non détectée dans le bruit (${doneAt})`); });
t('bruit fort et constant dès le départ : jamais pris pour une phrase sans fin', () => { const { v } = play([[0.02, 8000]]); assert(!v.speaking, 'bruit constant pris pour de la voix'); });
t('longue phrase fluide de 6 s : pas coupée ni prise pour du bruit', () => { const { doneAt } = play([[0.002, 500], [0.025, 6000, true], [0.002, 1500]]); assert(doneAt && doneAt >= 6400, `phrase interrompue (${doneAt} ms)`); });
t('bruit de fond régulier seul : aucune fausse détection', () => { const { v } = play([[0.004, 9000]]); assert(!v.speaking, 'bruit pris pour de la voix'); });
t('pause courte au milieu d’une phrase : la phrase n’est pas coupée', () => { const { doneAt } = play([[0.03, 1000, true], [0.002, 600], [0.03, 1000, true], [0.002, 1500]]); assert(doneAt > 2500, `phrase coupée trop tôt (${doneAt} ms)`); });
t('silence total : rien à envoyer', () => { const { v } = play([[0.0005, 9000]]); assert(!v.speaking && !vadHeardSomething(v), 'envoi inutile'); });
t('son audible mais jamais net : envoi de secours', () => { const v = vadInit(); for (let i = 0; i < 20; i++) vadStep(v, 0.0015); for (let i = 0; i < 2; i++) vadStep(v, 0.02); for (let i = 0; i < 100; i++) vadStep(v, 0.0015); assert(vadHeardSomething(v), 'son bref perdu'); });

t('bruit de rue fort et irrégulier : la fin de la phrase est quand même trouvée', () => { const { doneAt } = play([[0.02, 1500], [0.06, 3000, true], [0.02, 2200]].map(([l, d, x]) => [l, d, x])); assert(doneAt && doneAt >= 4900 && doneAt <= 6300, `fin mal placée (${doneAt})`); });
t('gens qui parlent autour, moins fort : la fin de la phrase est trouvée', () => {
  let g = 9; const r = () => (g = (g * 16807) % 2147483647) / 2147483647, v = vadInit(); let fin = null;
  for (let ms = 0; ms < 8000; ms += 60) { const autour = 0.012 * (0.5 + r()), voix = ms > 1000 && ms < 4000 && ms % 360 < 240 ? 0.06 * (0.75 + r() * 0.5) : 0; vadStep(v, Math.hypot(autour, voix)); if (v.done && fin === null) fin = ms; }
  assert(fin && fin > 4600 && fin < 6500, `fin mal placée (${fin})`);
});

console.log('Phrases coupées par une hésitation');
t('phrase inachevée reconnue, phrase finie laissée tranquille', () => {
  for (const p of ['Je voudrais aller à', 'Je voudrais aller à.', 'Explique-moi comment…', 'Je cherche un travail de', 'I want to go to the', 'Alors, euh…']) assert(inachevee(p), p);
  for (const p of ['Oui.', 'Vas-y.', 'Fais-le.', 'Augmente le son.', 'Quel temps fait-il ?', 'Explique-moi ça', 'Merci', '', 'Où est la gare']) assert(!inachevee(p), p);
});
t('les deux morceaux sont réunis en une phrase', () => { assert(recoller('Je voudrais aller à…', '…Bouaké demain.') === 'Je voudrais aller à Bouaké demain.'); });

console.log('Voix ou bruit');
const FR = 16000, alea = (() => { let g = 7; return () => ((g = (g * 16807) % 2147483647) / 2147483647) * 2 - 1; })();
const son = (ms, f) => Float32Array.from({ length: FR * ms / 1000 }, (_, i) => f(i / FR));
const voix = (hz, force) => (x) => force * [1, 2, 3, 4, 5, 6].reduce((s, h) => s + Math.sin(2 * Math.PI * hz * h * x) / h, 0) + 0.002 * alea();
t('voix grave, aiguë ou faible : reconnue', () => { for (const [hz, f] of [[95, 0.05], [210, 0.05], [300, 0.03], [120, 0.01]]) assert(voixPresente(son(400, voix(hz, f)), FR), `${hz} Hz`); });
t('silence, souffle faible ou fort, chocs : refusés', () => { for (const f of [() => 0, () => 0.003 * alea(), () => 0.08 * alea(), (x) => Math.exp(-60 * (x % 0.5)) * 0.3 * alea()]) assert(!voixPresente(son(3000, f), FR), 'bruit pris pour une voix'); });

t('voix dans un bruit de rue aussi fort qu’elle : gardée ; le même bruit seul : refusé', () => {
  let b = 0; const rue = () => (b = b * 0.985 + 0.02 * alea()) + 0.004 * alea(), v = voix(170, 0.03);
  assert(voixPresente(son(3000, (x) => rue() + (x > 1 && x < 2 ? v(x) : 0)), FR), 'voix rejetée dans le bruit'); b = 0; assert(!voixPresente(son(3000, rue), FR), 'bruit de rue pris pour une voix');
});
t('le filtre garde la voix et retire le grondement', () => { const f = (hz) => { const y = filtreVoix(son(500, (x) => Math.sin(2 * Math.PI * hz * x)), FR).subarray(2000); return Math.sqrt(y.reduce((s, z) => s + z * z, 0) / y.length); }; assert(f(50) < 0.1 && f(500) > 0.6, `${f(50)} ${f(500)}`); });

console.log('Formats et textes');
t('nom de fichier selon le format (iPhone = MP4)', () => { assert(recordingName('audio/mp4') === 'oral.m4a' && recordingName('audio/webm;codecs=opus') === 'oral.webm' && recordingName('audio/ogg') === 'oral.ogg'); });
t('texte lu sans avertissement ni lien', () => { assert(toSpeech('Bonjour **toi** [1].\n> ⚠️ À vérifier') === 'Bonjour toi.'); });
t('lecture : « M. Koné », « ex. mardi » et « 1.5 » ne coupent pas la phrase', () => { const p = phrases('M. Koné paie 1.5 euro, ex. mardi. Le Dr. Traoré arrive ! Bien.'); assert(p.length === 3 && p[0] === 'M. Koné paie 1.5 euro, ex. mardi.' && p[1] === 'Le Dr. Traoré arrive !', JSON.stringify(p)); });
t('lecture : FCFA, €, %, titres et milliers sont dits en toutes lettres', () => {
  const v = { 'M. Koné paie 2 000 FCFA, soit 3,05 € et 10 %.': 'Monsieur Koné paie 2000 francs CFA, soit 3,05 euros et 10 pour cent.', 'Cela coûte 1.500.000 FCFA.': 'Cela coûte 1500000 francs CFA.', 'Le prix en FCFA, etc.': 'Le prix en francs CFA, et cetera', 'La C.I.M. est là, le plan M aussi.': 'La C.I.M. est là, le plan M aussi.', 'En 2026, 15 personnes et 3.14.': 'En 2026, 15 personnes et 3.14.', 'Mme Traoré et le Dr. Yao': 'Madame Traoré et le Docteur Yao' };
  for (const [a, b] of Object.entries(v)) assert(prononcer(a) === b, `${a} → ${prononcer(a)}`);
});
t('téléphone en anglais : le français du site reste attendu', () => { assert(languesUsuelles('fr', { languages: ['en-US', 'en'] }).join() === 'fr,en'); assert(languesUsuelles('en', { languages: ['en-US'] }).join() === 'en,fr'); assert(languesUsuelles('', { languages: ['en', 'es', 'pt', 'de', 'it'] }).includes('fr')); });
t('salut personnalisé avec le prénom seul', () => { assert(greeting('french', 'Marius Kouakou').startsWith('Salut Marius !') && greeting('english', '').startsWith('Hi!')); });

console.log(`\n${passed} réussis, ${failed} en échec.`);
process.exit(failed ? 1 : 0);
