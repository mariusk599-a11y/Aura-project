// Conversation orale avec Aura, mains libres :
//  - un seul micro reste ouvert (ecoute.js) : Aura détecte toute seule quand on parle, quand on a fini, et se tait dès qu'on lui coupe la parole ;
//  - ce qui est ajouté pendant qu'elle réfléchit complète la phrase ; « hm », un bruit ou son propre écho ne l'arrêtent pas ;
//  - aucun bouton pour la faire taire : parler suffit ; un début de phrase, un « hm » ou « attends » n'appelle pas de réponse ;
//  - Aura suit la langue parlée ; un mot isolé ne suffit pas à la faire changer de langue (décision prise par le serveur) ;
//  - la réponse est lue phrase par phrase, pendant qu'elle s'écrit ;
//  - si personne ne parle au début, Aura salue la première ;
//  - la voix passe par le moteur audio du navigateur, débloqué au moment où l'on ouvre la conversation (iPhone compris).
import { resterPresent } from './presence.js';
import { acquiesce, demandeSilence, estEcho, ouvrirEcoute, sansAura, vraieInterruption } from './ecoute.js';
import { niveauVisible } from './micro.js';
import { Decor } from './decor.js';
import { amorce, inachevee, langueTexte, phrases, prononcer, recoller, voixTelephone } from './langues.js';
export { recordingName, vadHeardSomething, vadInit, vadStep } from './vad.js';
import { esc } from './markdown.js';
import { LANGUES, speak } from './voix.js';
import { vitesse, voixAura, voixChoisie } from './voix-choix.js';

/** Langues reconnues par la transcription → nom pour Aura, code de la voix du téléphone, voix naturelles. */
export const LANGS = LANGUES;
const GREET = {
  french: (n) => `Salut${n ? ` ${n}` : ''} ! Ça va ? Je t'écoute, dis-moi tout.`,
  english: (n) => `Hi${n ? ` ${n}` : ''}! How are you? I'm listening.`,
  spanish: (n) => `¡Hola${n ? ` ${n}` : ''}! ¿Qué tal? Te escucho.`,
  portuguese: (n) => `Olá${n ? ` ${n}` : ''}! Tudo bem? Estou ouvindo.`,
  german: (n) => `Hallo${n ? ` ${n}` : ''}! Wie geht's? Ich höre dir zu.`,
  italian: (n) => `Ciao${n ? ` ${n}` : ''}! Come stai? Ti ascolto.`,
  arabic: (n) => `مرحبا${n ? ` ${n}` : ''}! كيف حالك؟ أنا أسمعك.`,
  swahili: (n) => `Habari${n ? ` ${n}` : ''}! Uko salama? Nakusikiliza.`,
};
export const greeting = (lang, name) => (GREET[lang] ?? GREET.french)(name ? String(name).split(/\s+/)[0] : '');
export const ORAL_TONES = [['amical', 'Amical'], ['professionnel', 'Professionnel'], ['enfant', 'Pour un enfant'], ['motivant', 'Motivant'], ['apaisant', 'Apaisant'], ['drole', 'Drôle']];

/** Texte à lire : sans balises, liens, avertissements ni numéros de sources. */
export function toSpeech(md) {
  return String(md ?? '').split('\n').filter((l) => !/^\s*>/.test(l) && !/Source officielle/i.test(l)).join('\n').replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[\d{1,2}(,\s*\d{1,2})*\]/g, '').replace(/[#>*_|`~]/g, ' ').replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim();
}

/** Silence laissé à la personne à l'ouverture avant qu'Aura la salue. */
const SALUT_MS = 1800;
/**
 * Temps laissé pour finir une phrase restée en suspens. Court : si la personne reprend quand même, sa suite est ajoutée et Aura répond au tout.
 * Le 29/12/2026, une phrase déjà comprise attendait encore 7 secondes sa réponse.
 */
const attenteSuite = (t) => {
  if (amorce(t) || t && inachevee(t.replace(/[\s.…,]+$/, ''))) return 3500;   // finie par « à », « pour », « avec » : il manque vraiment un mot
  return t.split(/\s+/).length >= 9 ? 900 : 1800;
};
const francais = (texte, langue) => (langueTexte(texte) ?? langue) === 'french';

/**
 * Ouvre la conversation (à appeler pendant un toucher : c'est ce qui autorise le son et le micro).
 * ask(text, opts, onPartiel) → promesse du texte de la réponse ; transcribe(file, langue, contexte) → { text, language, code, sure, incertaine }.
 */
export function openOral({ ask, transcribe, toast, name = '', dock = null, reduit = false, onClose, onRetour, onVoix }) {
  const saved = JSON.parse(localStorage.getItem('aura-oral') || '{}');
  // `brut` : micro pris tel quel sur tous les appareils, comme la dictée. L'anti-écho abîme les mots et peut envoyer la voix d'Aura dans l'écouteur ; Aura apprend plutôt le niveau de sa propre voix.
  // Le site est en français : on commence en français, puis Aura suit la langue réellement parlée, pas celle du téléphone.
  const st = { lang: 'french', tone: saved.tone ?? 'amical', phase: 'idle', gen: 0, closed: false, natural: new Set(), brut: true, sobre: false, echos: 0, muets: 0, voice: null, stopVoice: null, nonLues: [], relire: '', tout: '', compte: { lues: 0, muettes: 0, echos: 0, coupures: 0 } };
  const save = () => localStorage.setItem('aura-oral', JSON.stringify({ tone: st.tone, lent: saved.lent, reduit: saved.reduit }));

  // Moteur audio débloqué tout de suite (geste de l'utilisateur) : la voix d'Aura pourra jouer ensuite, même sur iPhone.
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC(); ac.resume().catch(() => {});
  ac.onstatechange = () => { if (!st.closed && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); };   // appel reçu, autre son : la voix d'Aura revient ensuite
  const out = ac.createAnalyser(); out.fftSize = 256; out.connect(ac.destination);
  if ('speechSynthesis' in window) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* sans voix du téléphone */ } }

  const presence = resterPresent({ onTerminer: () => close() });
  const el = document.createElement('div');
  el.className = 'oral'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Conversation orale avec Aura');
  el.innerHTML = `
    <div class="oral-top">
      <select class="select oral-sel" data-o="tone" aria-label="Ton">${ORAL_TONES.map(([v, l]) => `<option value="${v}" ${v === st.tone ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${dock ? '<button type="button" class="icon-btn oral-vue" data-o="vue"></button>' : ''}
      <button type="button" class="icon-btn oral-close" data-o="close" aria-label="Terminer la conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <button type="button" class="oral-orb" data-o="orb" disabled aria-label="Reprendre la conversation"><span class="oral-core"></span><span class="oral-ring"></span><span class="oral-ring r2"></span></button>
    <p class="oral-state" aria-live="polite"></p>
    <p class="oral-you"></p>
    <p class="oral-aura"></p>
    <div class="oral-meter" aria-hidden="true"><span></span></div>
    <p class="oral-hint small"></p>`;
  document.body.appendChild(el);
  // Sphère violette de l'assistant vocal ; sans carte graphique, un cercle simple la remplace.
  let sphere = null; const toile = Object.assign(document.createElement('canvas'), { className: 'oral-sphere' }); toile.setAttribute('aria-hidden', 'true'); el.prepend(toile);
  try { sphere = new Decor(toile, { scene: 'vocal', cible: el.querySelector('.oral-orb'), fixe: matchMedia('(prefers-reduced-motion: reduce)').matches }); if (!sphere.pret) { sphere = null; toile.remove(); } } catch { toile.remove(); }
  const ECLAT = { listening: [1, .9], hearing: [1.1, 1.3], thinking: [.95, 2.4], speaking: [1.15, 1.6], opening: [.75, .8] };   // éclat, allure
  const $ = (s) => el.querySelector(s);
  // Deux tailles : plein écran, ou une barre au-dessus de la zone d'écriture (on lit, on écrit et on parle dans la même conversation).
  const placer = (petit) => {
    if (!dock) return; el.classList.toggle('reduit', petit); el.classList.toggle('flottant', Boolean(petit && st.flotte)); petit && !st.flotte ? dock.before(el) : document.body.appendChild(el);
    el.setAttribute('role', petit ? 'region' : 'dialog'); petit ? el.removeAttribute('aria-modal') : el.setAttribute('aria-modal', 'true');
    const b = $('.oral-vue'), nom = petit ? 'Agrandir la sphère' : 'Continuer dans la conversation écrite'; b.setAttribute('aria-label', nom); b.title = nom;
    b.innerHTML = petit ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/></svg>';
    if (sphere?.fixe) sphere.dessiner();
  };
  const TXT = { opening: '', listening: 'Je vous écoute', hearing: 'Je vous écoute', thinking: '', speaking: '', paused: 'Touchez le cercle pour reprendre', error: '' };
  let ecoute = null;
  const phase = (p, msg) => { st.phase = p; el.dataset.phase = p; if (sphere) { [sphere.eclat, sphere.allure] = ECLAT[p] ?? [.45, .35]; if (sphere.fixe) sphere.dessiner(); } ecoute?.garde(p === 'speaking'); $('.oral-state').textContent = msg ?? TXT[p] ?? ''; $('[data-o="orb"]').disabled = !['paused', 'error', 'idle'].includes(p); };
  const level = (v) => { const n = Math.min(1, v * 6); if (sphere) sphere.niveau = n; else el.style.setProperty('--lvl', n.toFixed(3)); };
  const meter = (x) => { const b = el.querySelector('.oral-meter span'); if (b) b.style.width = `${Math.round(Math.min(1, Math.max(0, x)) * 100)}%`; };

  // ---------------------------------------------------------------- voix
  const warm = (id, force = false) => {
    if (!id || saved.lent && !force || st.natural.has(id)) return;
    speak('.', id)   // téléchargée en silence : la voix du téléphone sert en attendant
      .then(() => { st.natural.add(id); }).catch(() => {});
  };
  const voiceId = (l = st.lang) => voixAura(LANGS[l].code) ?? (voixChoisie(LANGS[l].code) ? null : LANGS[l].voices[0]);   // voix du téléphone choisie : pas de voix naturelle
  if (!saved.lent) warm(voiceId());

  const playWav = (blob) => new Promise((done) => {
    blob.arrayBuffer().then((b) => ac.decodeAudioData(b)).then((buf) => {
      const node = ac.createBufferSource(); node.buffer = buf; node.connect(out);
      const data = new Uint8Array(out.frequencyBinCount); let raf = 0;
      const tick = () => { out.getByteTimeDomainData(data); let s = 0; for (const x of data) s += ((x - 128) / 128) ** 2; level(Math.sqrt(s / data.length) * 1.5); raf = requestAnimationFrame(tick); };
      const finir = (lue) => { clearTimeout(garde); node.onended = null; cancelAnimationFrame(raf); level(0); st.stopVoice = null; done(lue); };
      const garde = setTimeout(() => { try { node.stop(); } catch { /* jamais partie */ } finir(false); }, (buf.duration + 4) * 1000);   // moteur audio endormi : la fin n'arrive jamais
      node.onended = () => finir(true); if (ac.state !== 'running') ac.resume().catch(() => {});
      st.stopVoice = () => { try { node.stop(); } catch { /* déjà arrêtée */ } };
      node.start(); tick();
    }).catch(() => done(false));
  });
  /** Une réponse qui n'a pas pu être dite n'est jamais laissée en silence : le texte reste à l'écran, avec de quoi la réécouter. */
  const nonLue = (texte) => {
    st.compte.muettes++; st.telMuet = true; warm(voiceId(), true);   // voix du téléphone en panne : la voix naturelle d'Aura prend le relais dès qu'elle est prête
    if (st.closed) return; st.nonLues.push(texte);
    $('.oral-hint').innerHTML = 'La voix n’est pas partie. Vérifiez le volume du son. <button type="button" class="btn small" data-o="relire">Réécouter</button>';
  };
  const phoneVoice = (text, lang) => new Promise((done) => {
    if (!('speechSynthesis' in window)) { nonLue(text); return done(); }
    const L = LANGS[lang], v = voixTelephone(L.code);
    const parts = [text]; let left = parts.length;
    // Garde-fou : certains téléphones ne signalent jamais la fin de la lecture.
    const finir = () => { clearTimeout(guard); clearTimeout(essai); st.stopVoice = null; level(0); if (!partie) nonLue(text); done(); }, duree = 2500 + text.split(/\s+/).length * 450 / vitesse();
    let partie = false, guard = setTimeout(finir, Math.max(duree, 6000));
    st.stopVoice = () => { st.stopVoice = null; clearTimeout(guard); clearTimeout(essai); speechSynthesis.cancel(); done(); };
    // Voix choisie muette sur ce téléphone : la phrase est redite une fois avec sa voix par défaut, puis on le dit à l'écran.
    const essai = setTimeout(() => { if (partie || st.closed || !st.stopVoice || !v) return; left++; speechSynthesis.cancel(); dire(text.slice(0, 280), null); }, 2500);
    const debut = () => { if (partie) return; partie = true; clearTimeout(essai); clearTimeout(guard); guard = setTimeout(finir, duree); };
    const dire = (p, voix) => { const u = new SpeechSynthesisUtterance(p); u.lang = voix?.lang ?? L.code; if (voix) u.voice = voix; u.rate = vitesse(); u.onstart = debut; u.onboundary = () => { debut(); level(0.12); }; u.onend = () => { partie = true; if (--left <= 0 && st.stopVoice) finir(); }; u.onerror = () => { if (--left <= 0 && st.stopVoice) finir(); }; speechSynthesis.speak(u); };
    parts.forEach((p) => dire(p.slice(0, 280), v));
  });
  /**
   * Lit une réponse phrase par phrase, même si elle n'est pas finie : `ajouter(texte)` reçoit tout le texte connu,
   * `finir(texte)` le texte définitif. Chaque phrase est lue avec la voix de SA langue (utile pour une traduction).
   */
  const lecteur = (gen, lang) => {
    const file = [], sons = new Map(), dites = [], naturelle = st.natural.has(voiceId(lang)) && (!saved.lent || st.telMuet); let vues = 0, clos = false, reveil = null, tenu = false, cours = '', tout = '';
    const vivant = () => gen === st.gen && !st.closed && !coupe; let coupe = false;
    const bouger = () => { reveil?.(); reveil = null; };
    const ajouter = (texte, fin = false) => {
      if (!vivant()) return;
      const p = phrases(toSpeech(texte)), pretes = fin ? p.length : p.length - 1;   // la dernière phrase peut encore s'allonger
      while (vues < pretes) file.push(p[vues++]);
      st.tout = tout = toSpeech(texte); $('.oral-aura').textContent = tout; bouger();
    };
    const preparer = (ph) => { if (!ph || sons.has(ph)) return; const l = langueTexte(ph) ?? lang, id = voiceId(l in LANGS ? l : lang); if (naturelle && st.natural.has(id)) { const t = performance.now(), premiere = !sons.size, s = speak(francais(ph, l) ? prononcer(ph) : ph, id, { vitesse: vitesse() }).then((w) => { if (premiere && performance.now() - t > 1800) { saved.lent = true; save(); } return w; }).catch(() => null); sons.set(ph, s); } };
    const lire = (async () => {
      for (;;) {
        if (!vivant()) return;
        const ph = tenu ? null : file.shift();
        if (!ph) { if (tenu) { await new Promise((ok) => { reveil = ok; }); continue; } if (clos) return; await new Promise((ok) => { reveil = ok; }); continue; }
        preparer(ph); preparer(file[0]);
        const l = langueTexte(ph), wav = await sons.get(ph);
        if (!vivant()) return;
        if (tenu) { file.unshift(ph); continue; }
        cours = ph; if (st.phase !== 'speaking') phase('speaking');
        if (!wav || !(await playWav(wav)) && vivant() && !tenu) await phoneVoice(francais(ph, l ?? lang) ? prononcer(ph) : ph, l && LANGS[l] ? l : lang);
        if (tenu) { file.unshift(ph); continue; }   // coupée par un bruit : la phrase sera redite
        dites.push(ph); st.compte.lues++; cours = '';
      }
    })();
    let annoncer; const coupee = new Promise((ok) => { annoncer = ok; });
    const couper = st.couper = () => { coupe = true; bouger(); annoncer(); };
    const silence = () => { st.stopVoice?.(); st.stopVoice = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); };
    return { coupee, ajouter, suspendre: () => { if (tenu) return; tenu = true; silence(); }, reprendre: () => { tenu = false; bouger(); }, get tenu() { return tenu; },
      /** Tout ce qu'Aura dit ou va dire : sert à reconnaître sa propre voix. */
      get tout() { return tout; },
      /** Ce que la personne a réellement entendu, phrase en cours comprise. */
      get dit() { return [...dites, cours].filter(Boolean).join(' '); }, finir: (texte) => { ajouter(texte, true); clos = true; bouger(); return lire; }, couper };
  };
  const stopSpeaking = () => { st.couper?.(); st.couper = null; st.stopVoice?.(); st.stopVoice = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); };

  // ---------------------------------------------------------------- écoute mains libres
  const recu = []; let reveils = [];   // phrases entendues, pas encore traitées
  const sonner = () => { const r = reveils; reveils = []; r.forEach((f) => f()); };
  const evenement = (ms) => new Promise((ok) => { const t = setTimeout(ok, Math.max(10, ms)); reveils.push(() => { clearTimeout(t); ok(); }); });
  const fermerMicro = () => { st.echo = ecoute?.echo || st.echo; ecoute?.fermer(); ecoute = null; };
  const ouvrir = async (gen, muetMs = 2000) => {
    if (ecoute) return;
    if (typeof MediaRecorder === 'undefined') throw new Error('La conversation orale n’est pas disponible sur ce navigateur. Essayez Chrome.');
    const e = await ouvrirEcoute({ brut: st.brut, echo: st.echo, muetMs,
      onNiveau: (v, thr) => { if (st.phase === 'speaking' || e_fini()) return; const n = niveauVisible(v, thr || 0.005); level(n / 6); meter(n); },
      onDebut: () => { if (st.phase === 'listening') { $('.oral-hint').textContent = ''; phase('hearing'); } sonner(); },
      onParole: sonner,
      onPhrase: (son) => { if (son) { st.muets = 0; recu.push(son); } sonner(); },
      onExtrait: (son) => { if (st.sobre) return; son.extrait = true; recu.push(son); sonner(); },
      onMuet: (coupe) => {
        if (document.hidden && !coupe) return;   // autre application au premier plan : un micro fermé ici pourrait ne plus se rouvrir, on le garde
        // micro muet : l'autre réglage est essayé ; s'il se tait après qu'Aura a parlé, il sera rouvert à chaque fois
        console.info('aura-micro', ecoute?.niveau.toFixed(4), ecoute?.moteur);
        if (st.entendu) st.sobre = true;
        st.muets++; if (st.muets >= 3) st.brut = !st.brut; fermerMicro(); sonner();
      } });
    if (gen !== st.gen || st.closed || ecoute) return e.fermer();
    ecoute = e;
  };
  const e_fini = () => st.closed || !ecoute;
  /** Attend une phrase de la personne ; null si elle ne dit rien pendant `ms`. `suite` : on guette la fin d'une phrase déjà comprise, un son qui commence a 1,5 s pour s'avérer être une voix, un simple bruit ne fait pas attendre plus. */
  const entendre = async (ms, gen, suite = false) => {
    let fin = performance.now() + ms, ouvertures = 0;
    for (;;) {
      if (gen !== st.gen || st.closed) return null;
      while (recu[0]?.extrait) recu.shift();
      if (recu.length) { const s = recu.shift(); st.entendu = true; return s; }
      if (!ecoute) {
        await ouvrir(gen, ouvertures++ ? 0 : 2000); if (gen !== st.gen || st.closed) return null; if (!ecoute) continue;
        if (ouvertures === 1) fin = performance.now() + ms;   // le temps d'ouverture du micro ne compte pas
        $('.oral-hint').textContent = st.muets < 3 ? '' : 'Votre micro ne transmet aucun son. Fermez les autres applications qui l’utilisent.';
      }
      const p = ecoute.parle ? 'hearing' : 'listening'; if (st.phase !== p) phase(p);
      const reste = fin - performance.now(), tient = suite ? ecoute.confirme || ecoute.controle || ecoute.parle && reste > -1500 : ecoute.parle; if (!tient && reste <= 0) return null;
      await evenement(ecoute.parle ? (suite ? 150 : 500) : reste);
    }
  };

  // ---------------------------------------------------------------- boucle de conversation
  /** Son → { text, … }. Une coupure passagère : un second essai. */
  const comprendre = async (son, gen, avant = '') => {
    const code = LANGS[st.lang].code.slice(0, 2), c = `${st.dit ?? ''} ${avant}`.trim().slice(-400);
    const x = await transcribe(son, code, c).catch(async () => { await new Promise((ok) => setTimeout(ok, 2500)); return gen === st.gen && !st.closed ? transcribe(son, code, c) : null; });
    // Les mots d'Aura pris par le micro ne deviennent jamais ceux de la personne.
    const entendu = x?.text ?? ''; if (!x || !entendu || !st.tout || !(son.pendantAura || performance.now() - (st.finVoix ?? -1e9) < 6000)) return x && { ...x, entendu };
    return { ...x, entendu, text: sansAura(entendu, st.tout, son.pendantAura ? 2 : 4).texte };
  };
  /**
   * Aura prépare puis lit une réponse, sans cesser d'écouter. Dès qu'une voix est entendue, elle se tait ; ce qui a été dit décide de la suite :
   * bruit, « hm » ou écho → elle reprend sa phrase ; « attends » → elle écoute ; autre chose → { suite } (à ajouter à la question si rien n'a encore été dit).
   */
  /** Aura s'est entendue : il faudra parler plus fort qu'elle ; au bout de quatre fois, ce téléphone n'écoute plus pendant qu'elle parle. */
  const echo = () => { st.compte.echos++; ecoute?.apprendre(); if (++st.echos >= 4) st.sobre = true; };
  const repondre = async (gen, lang, demander) => {
    const alive = () => gen === st.gen && !st.closed, voix = lecteur(gen, lang); let issue = null; st.nonLues = [];
    const lecture = (async () => { const t = await demander(voix); issue ??= alive() ? null : {}; if (issue) return; await voix.finir(t); issue ??= { fini: true }; })();
    lecture.catch((e) => { issue ??= { erreur: e }; }).finally(sonner);
    voix.coupee.then(() => { issue ??= { coupee: true }; sonner(); });
    if (!st.sobre) ouvrir(gen).catch(() => {});
    try {
      while (alive() && !issue) {
        if (st.sobre) recu.length = 0;   // ce téléphone fait entendre Aura à elle-même : rien n'est retenu pendant qu'elle parle
        if (recu.length) {
          const son = recu.shift(); if (son.extrait && (voix.tenu || st.phase !== 'speaking')) continue;   // simple extrait : la phrase entière suit
          // Pris pendant qu'Aura parlait : elle continue tant qu'on n'a pas compris une autre voix que la sienne.
          if (son.pendantAura && st.phase === 'speaking' && !voix.tenu) {
            const r = await comprendre(son, gen).catch(() => null), entendu = (r?.entendu ?? '').trim(); if (!alive()) break;
            const vraie = vraieInterruption(entendu, voix.tout, !r?.incertaine), t = (r?.text ?? '').trim();
            if (!vraie) { if (entendu && !acquiesce(entendu)) echo(); if (son.extrait) ecoute?.oublier(); continue; }
            st.compte.coupures++; voix.suspendre();
            if (demandeSilence(t)) { ecoute?.oublier(); return { dit: voix.dit, silence: true }; }
            if (son.extrait && (ecoute?.parle || recu.length)) { phase('hearing'); continue; }   // la phrase entière arrive
            return { dit: voix.dit, suite: { r, t } };
          }
          if (!voix.tenu) voix.suspendre();
          const r = await comprendre(son, gen).catch(() => null), t = (r?.text ?? '').trim(); if (!alive()) break;
          const sien = estEcho(t, voix.dit); if (sien) echo();
          if (issue?.erreur) break;
          if (!t || sien || acquiesce(t)) { if (!ecoute?.confirme && !recu.length) { if (!voix.dit) phase('thinking'); voix.reprendre(); } continue; }
          return { dit: voix.dit, ...(demandeSilence(t) ? { silence: true } : { suite: { r, t } }) };
        }
        if (ecoute?.confirme && !voix.tenu && !st.sobre && st.phase !== 'speaking') { voix.suspendre(); phase('hearing'); }
        else if (voix.tenu && !ecoute?.parle) { if (!voix.dit) phase('thinking'); voix.reprendre(); }
        await evenement(400);
      }
      if (issue?.erreur) throw issue.erreur;
      return { ...issue, dit: voix.dit };
    } finally { voix.couper(); if (st.sobre && ecoute) { recu.length = 0; if (document.hidden) ecoute.oublier(); else fermerMicro(); } }   // micro neuf après avoir parlé ; jamais refermé en arrière-plan, le téléphone refuserait de le rouvrir
  };

  const loop = async () => {
    const gen = ++st.gen; const alive = () => !st.closed && gen === st.gen;
    let quiet = 0, enMain = null, debut = '', amorces = '', interrompu = ''; recu.length = 0; st.muets = 0;
    const relire = st.relire; st.relire = '';
    try {
      if (relire) { const s = await repondre(gen, st.lang, async () => relire); if (!alive()) return; enMain = s.suite ?? null; }
      while (alive()) {
        if (!enMain) {
          if (st.phase !== 'hearing') phase('opening'); $('.oral-you').textContent = '';
          const son = await entendre(st.greeted ? 9000 : SALUT_MS, gen);
          if (!alive()) return;
          if (!son) {
            if (!st.greeted) { st.greeted = true; const s = await repondre(gen, st.lang, async () => greeting(st.lang, name)); if (!alive()) return; enMain = s.suite ?? null; continue; }
            if (++quiet >= (document.hidden ? 400 : 20)) {   // trois minutes sans un mot (une heure dans une autre application) : le micro se ferme de lui-même
              st.absent = document.hidden; fermerMicro(); veille?.release?.().catch(() => {}); phase('paused'); return; }
            continue;
          }
          phase('thinking'); const r = await comprendre(son, gen); if (!alive()) return;
          enMain = { r, t: (r?.text ?? '').trim() };
        }
        st.greeted = true; quiet = 0;
        let { r, t: heard } = enMain, incertaine = Boolean(r?.incertaine), autre = r?.autre ?? ''; const remplace = Boolean(debut); enMain = null;
        // Rien à répondre : elle demande d'attendre, ou acquiesce alors qu'aucune question n'est posée.
        if (!debut && heard && (demandeSilence(heard) || acquiesce(heard) && !/\?\s*$/.test(st.dernier ?? '?'))) { phase('listening'); continue; }
        if (amorces) { heard = heard ? recoller(amorces, heard) : ''; autre &&= recoller(amorces, autre); amorces = ''; }
        if (debut) { heard = heard ? recoller(debut, heard) : debut; autre &&= recoller(debut, autre); debut = ''; }
        // Elle parle déjà de nouveau, ou cherche ses mots (« je voudrais aller à… ») : on la laisse finir au lieu de répondre à une demi-phrase.
        for (let k = 0; k < 4 && (recu.length || ecoute?.confirme || heard && inachevee(heard)); k++) {
          if (heard) $('.oral-you').textContent = `${heard.replace(/[\s.…,]+$/, '')}…`;
          const son = await entendre(attenteSuite(heard), gen, true); if (!alive()) return;
          if (!son) break;
          phase('thinking'); const suite = await comprendre(son, gen, heard); if (!alive()) return;
          const t = suite?.text?.trim(); if (!t) break;
          if (autre || suite.autre) autre = recoller(autre || heard, suite.autre || t);
          heard = heard ? recoller(heard, t) : t; r = suite; incertaine ||= Boolean(suite.incertaine);
        }
        if (amorce(heard)) { amorces = heard; phase('listening'); continue; }   // « ah, tu sais… » : on attend la suite
        if (!heard) { $('.oral-hint').textContent = 'Je n’ai pas bien compris. Vous pouvez répéter ?'; continue; }
        $('.oral-hint').textContent = '';
        let lang = st.lang;
        if (r?.language && (LANGS[r.language] || r.code)) { LANGS[r.language] ??= { code: r.code, voices: [] }; if (!incertaine) lang = r.language; }   // mal entendu : ce n'est jamais une raison de changer de langue
        if (r?.sure !== false && lang !== st.lang) { st.lang = lang; warm(voiceId()); }
        $('.oral-you').textContent = heard; $('.oral-aura').textContent = ''; phase('thinking');
        const opts = { voice: true, ...(incertaine ? { mal_entendu: true, ...(autre && autre !== heard ? { autre_ecoute: autre.slice(0, 600) } : {}) } : {}), ...(remplace ? { remplace: true } : {}), ...(interrompu ? { interrompu: interrompu.slice(-500) } : {}), tone: st.tone, ...(LANGS[lang].name ? { lang: LANGS[lang].name } : {}) };
        interrompu = '';
        const s = await repondre(gen, lang, (voix) => ask(heard, opts, (t, fin) => { if (alive()) voix.ajouter(t, fin); }));
        if (!alive()) return;
        // Aide à l'écoute : les mots de la personne seulement. Ceux d'Aura étaient recopiés par la transcription dans la phrase suivante.
        st.dit = heard.slice(-400); st.finVoix = performance.now(); st.dernier = s.dit;
        st.fautes = 0; if (s.fini) continue;
        if (s.dit) interrompu = s.dit; else if (s.suite) debut = heard;   // rien n'avait été dit : c'est la suite de la même phrase
        enMain = s.suite ?? null;
      }
    } catch (e) { if (alive()) {
      // Page à l'arrière-plan : le micro reste ouvert et Aura réessaie toute seule (réseau perdu un instant, service occupé).
      if (document.hidden) {
        st.absent = true; st.fautes = (st.fautes ?? 0) + 1; console.info('aura-oral-reprise', st.fautes);
        if (st.fautes <= 30) { phase('listening'); setTimeout(() => { if (alive() && document.hidden) loop(); }, Math.min(30_000, 1000 * 2 ** st.fautes)); return; }
      }
      fermerMicro(); if (document.hidden) phase('paused'); else { phase('error', e.message); toast?.(e.message, true); } } }
  };
  const close = () => {
    onVoix?.({ ...st.compte, sobre: st.sobre }); st.closed = true; st.gen++; stopSpeaking();
    fermerMicro(); sonner(); presence.fermer(); ac.close().catch(() => {});
    veille?.release?.().catch(() => {}); document.removeEventListener('visibilitychange', revenir); onClose?.();
    sphere?.arreter(); el.remove(); document.removeEventListener('keydown', onKey);
  };
  // Écran gardé allumé pendant la conversation ; au retour d'une autre application, ce que le téléphone a coupé reprend tout seul.
  let veille = null; const eveil = async () => { try { if (!document.hidden && !st.closed) veille = await navigator.wakeLock?.request('screen'); if (st.closed) veille?.release(); } catch { /* refusé : sans importance */ } };
  const revenir = () => { if (st.closed) return; if (document.hidden) { if (!ecoute && !['paused', 'error', 'idle'].includes(st.phase)) ouvrir(st.gen).catch(() => {}); return; } const piste = presence.joue, gel = presence.revenir(); onRetour?.({ gel, micro: ecoute ? (ecoute.niveau < 0.0002 ? 'muet' : 'ouvert') : 'ferme', piste: piste ? 'oui' : 'non' });
    if (gel) $('.oral-hint').textContent = 'Votre téléphone avait mis Aura en pause. L’écoute a repris.';
    st.fautes = 0; ac.resume().catch(() => {}); eveil(); if (ecoute && !ecoute.parle && ecoute.niveau < 0.0002) { fermerMicro(); sonner(); } if (st.absent && ['paused', 'error', 'listening'].includes(st.phase)) loop(); st.absent = false; };
  document.addEventListener('visibilitychange', revenir); eveil();
  const onKey = (e) => { if (e.key === 'Escape' && !el.classList.contains('reduit')) close(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-o]'); if (!b) return;
    if (b.dataset.o === 'close') return close();
    if (b.dataset.o === 'vue') { saved.reduit = !el.classList.contains('reduit'); save(); return placer(saved.reduit); }
    if (b.dataset.o === 'relire') {
      st.relire = st.nonLues.join(' '); $('.oral-hint').textContent = ''; stopSpeaking(); fermerMicro(); ac.resume().catch(() => {});
      if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(' '));   // l'appui autorise le son sur iPhone
      return void loop();
    }
    ac.resume().catch(() => {}); if (['paused', 'error', 'idle'].includes(st.phase)) loop();   // seul usage du cercle : reprendre après une longue absence
  });
  el.addEventListener('change', (e) => { if (e.target.dataset.o === 'tone') { st.tone = e.target.value; save(); } });
  placer(saved.reduit ?? reduit); loop();
  return { close, taire: stopSpeaking, agrandir: () => placer(false),
    /** Un panneau (fichiers, outils, menu) s'ouvre par-dessus la conversation : la barre passe devant lui. */
    flotter: (oui) => { if (st.flotte === oui) return; st.flotte = oui; if (el.classList.contains('reduit')) placer(true); } };
}
