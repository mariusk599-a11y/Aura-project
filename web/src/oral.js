// Conversation orale avec Aura, mains libres :
//  - Aura écoute en continu et détecte toute seule quand on parle et quand on a fini (aucun bouton à toucher) ;
//  - Aura suit la langue parlée ; un mot isolé ne suffit pas à la faire changer de langue (décision prise par le serveur) ;
//  - la réponse est lue phrase par phrase, pendant qu'elle s'écrit ;
//  - si personne ne parle au début, Aura salue la première ;
//  - la voix passe par le moteur audio du navigateur, débloqué au moment où l'on ouvre la conversation (iPhone compris).
import { enregistrerPhrase, niveauVisible, ouvrirMicro } from './micro.js';
import { inachevee, langueTexte, phrases, prononcer, recoller, voixTelephone } from './langues.js';
export { recordingName, vadHeardSomething, vadInit, vadStep } from './vad.js';
import { esc } from './markdown.js';
import { speak } from './voix.js';
import { voixAura, voixChoisie } from './voix-choix.js';

/** Langues reconnues par la transcription → nom pour Aura, code de la voix du téléphone, voix naturelles. */
export const LANGS = {
  french: { name: 'français', code: 'fr-FR', voices: ['fr_FR-siwis-medium', 'fr_FR-tom-medium'] },
  english: { name: 'anglais', code: 'en-US', voices: ['en_US-hfc_female-medium', 'en_US-ryan-medium'] },
  spanish: { name: 'espagnol', code: 'es-ES', voices: ['es_ES-davefx-medium', 'es_MX-ald-medium'] },
  portuguese: { name: 'portugais', code: 'pt-BR', voices: ['pt_BR-faber-medium'] },
  german: { name: 'allemand', code: 'de-DE', voices: ['de_DE-thorsten-medium'] },
  italian: { name: 'italien', code: 'it-IT', voices: ['it_IT-riccardo-x_low'] },
  arabic: { name: 'arabe', code: 'ar-SA', voices: ['ar_JO-kareem-medium'] },
  swahili: { name: 'swahili', code: 'sw-KE', voices: ['sw_CD-lanfrica-medium'] },
  russian: { name: 'russe', code: 'ru-RU', voices: ['ru_RU-irina-medium'] },
  turkish: { name: 'turc', code: 'tr-TR', voices: ['tr_TR-dfki-medium'] },
  chinese: { name: 'chinois', code: 'zh-CN', voices: ['zh_CN-huayan-medium'] },
  vietnamese: { name: 'vietnamien', code: 'vi-VN', voices: ['vi_VN-vais1000-medium'] },
  dutch: { name: 'néerlandais', code: 'nl-NL', voices: ['nl_NL-mls-medium'] },
  polish: { name: 'polonais', code: 'pl-PL', voices: ['pl_PL-gosia-medium'] },
};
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

const francais = (texte, langue) => (langueTexte(texte) ?? langue) === 'french';
const COUPEE = Symbol('coupée');

/**
 * Ouvre la conversation (à appeler pendant un toucher : c'est ce qui autorise le son et le micro).
 * ask(text, opts, onPartiel) → promesse du texte de la réponse ; transcribe(file, langue, contexte) → { text, language, code, sure, incertaine }.
 */
export function openOral({ ask, transcribe, toast, name = '' }) {
  const saved = JSON.parse(localStorage.getItem('aura-oral') || '{}');
  // Le site est en français : on commence en français, puis Aura suit la langue réellement parlée, pas celle du téléphone.
  const st = { lang: 'french', tone: saved.tone ?? 'amical', phase: 'idle', gen: 0, closed: false, natural: new Set(), prise: null, brut: false, voice: null, stopVoice: null };
  const save = () => localStorage.setItem('aura-oral', JSON.stringify({ tone: st.tone, lent: saved.lent }));

  // Moteur audio débloqué tout de suite (geste de l'utilisateur) : la voix d'Aura pourra jouer ensuite, même sur iPhone.
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC(); ac.resume().catch(() => {});
  const out = ac.createAnalyser(); out.fftSize = 256; out.connect(ac.destination);
  if ('speechSynthesis' in window) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* sans voix du téléphone */ } }

  const el = document.createElement('div');
  el.className = 'oral'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Conversation orale avec Aura');
  el.innerHTML = `
    <div class="oral-top">
      <select class="select oral-sel" data-o="tone" aria-label="Ton">${ORAL_TONES.map(([v, l]) => `<option value="${v}" ${v === st.tone ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button type="button" class="btn small oral-pause" data-o="pause"></button>
      <button type="button" class="icon-btn oral-close" data-o="close" aria-label="Terminer la conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <button type="button" class="oral-orb" data-o="orb" aria-label="Mettre en pause"><span class="oral-core"></span><span class="oral-ring"></span><span class="oral-ring r2"></span></button>
    <p class="oral-state" aria-live="polite"></p>
    <p class="oral-you"></p>
    <p class="oral-aura"></p>
    <div class="oral-meter" aria-hidden="true"><span></span></div>
    <p class="oral-hint small"></p>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const TXT = { opening: '', listening: 'Je vous écoute', hearing: 'Je vous écoute', thinking: '', speaking: 'Touchez pour m’interrompre', paused: 'En pause', error: '' };
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg> Pause', REPRENDRE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg> Reprendre';
  const phase = (p, msg) => { $('.oral-pause').innerHTML = p === 'paused' || p === 'error' ? REPRENDRE : PAUSE; st.phase = p; el.dataset.phase = p; $('.oral-state').textContent = msg ?? TXT[p] ?? ''; $('[data-o="orb"]').setAttribute('aria-label', p === 'speaking' ? 'Couper la parole à Aura' : p === 'paused' ? 'Reprendre la conversation' : p === 'thinking' ? 'Aura prépare sa réponse' : 'Mettre en pause'); };
  const level = (v) => el.style.setProperty('--lvl', String(Math.min(1, v * 6).toFixed(3)));
  const meter = (x) => { const b = el.querySelector('.oral-meter span'); if (b) b.style.width = `${Math.round(Math.min(1, Math.max(0, x)) * 100)}%`; };

  // ---------------------------------------------------------------- voix
  const warm = (id) => {
    if (!id || saved.lent || st.natural.has(id)) return;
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
      node.onended = () => { cancelAnimationFrame(raf); level(0); st.stopVoice = null; done(); };
      st.stopVoice = () => { try { node.stop(); } catch { /* déjà arrêtée */ } };
      node.start(); tick();
    }).catch(() => done());
  });
  const phoneVoice = (text, lang) => new Promise((done) => {
    if (!('speechSynthesis' in window)) return done();
    const L = LANGS[lang], v = voixTelephone(L.code);
    const parts = [text]; let left = parts.length;
    // Garde-fou : certains téléphones ne signalent jamais la fin de la lecture.
    const guard = setTimeout(() => { st.stopVoice = null; level(0); done(); }, 2500 + text.split(/\s+/).length * 450);
    st.stopVoice = () => { clearTimeout(guard); speechSynthesis.cancel(); done(); };
    parts.forEach((p) => { const u = new SpeechSynthesisUtterance(p.slice(0, 280)); u.lang = v?.lang ?? L.code; if (v) u.voice = v; u.onboundary = () => level(0.12); u.onend = u.onerror = () => { if (--left <= 0) { clearTimeout(guard); st.stopVoice = null; level(0); done(); } }; speechSynthesis.speak(u); });
  });
  /**
   * Lit une réponse phrase par phrase, même si elle n'est pas finie : `ajouter(texte)` reçoit tout le texte connu,
   * `finir(texte)` le texte définitif. Chaque phrase est lue avec la voix de SA langue (utile pour une traduction).
   */
  const lecteur = (gen, lang) => {
    const file = [], sons = new Map(), naturelle = st.natural.has(voiceId(lang)) && !saved.lent; let vues = 0, clos = false, reveil = null;
    const vivant = () => gen === st.gen && !st.closed && !coupe; let coupe = false;
    const bouger = () => { reveil?.(); reveil = null; };
    const ajouter = (texte, fin = false) => {
      if (!vivant()) return;
      const p = phrases(toSpeech(texte)), pretes = fin ? p.length : p.length - 1;   // la dernière phrase peut encore s'allonger
      while (vues < pretes) file.push(p[vues++]);
      $('.oral-aura').textContent = toSpeech(texte); bouger();
    };
    const preparer = (ph) => { if (!ph || sons.has(ph)) return; const l = langueTexte(ph) ?? lang, id = voiceId(l in LANGS ? l : lang); if (naturelle && st.natural.has(id)) { const t = performance.now(), premiere = !sons.size, s = speak(francais(ph, l) ? prononcer(ph) : ph, id).then((w) => { if (premiere && performance.now() - t > 1800) { saved.lent = true; save(); } return w; }).catch(() => null); sons.set(ph, s); } };
    const lire = (async () => {
      for (;;) {
        if (!vivant()) return;
        const ph = file.shift();
        if (!ph) { if (clos) return; await new Promise((ok) => { reveil = ok; }); continue; }
        if (st.phase !== 'speaking') phase('speaking');
        preparer(ph); preparer(file[0]);
        const l = langueTexte(ph), wav = await sons.get(ph);
        if (!vivant()) return;
        if (wav) await playWav(wav); else await phoneVoice(francais(ph, l ?? lang) ? prononcer(ph) : ph, l && LANGS[l] ? l : lang);
      }
    })();
    let annoncer; const coupee = new Promise((ok) => { annoncer = ok; });
    const couper = st.couper = () => { coupe = true; bouger(); annoncer(COUPEE); };
    return { coupee, ajouter, finir: (texte) => { ajouter(texte, true); clos = true; bouger(); return lire; }, couper };
  };
  const say = (text, gen) => lecteur(gen, st.lang).finir(text);
  const stopSpeaking = () => { st.couper?.(); st.couper = null; st.stopVoice?.(); st.stopVoice = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); };

  // ---------------------------------------------------------------- écoute mains libres
  /** Écoute une phrase avec un micro neuf, rendu dès qu'elle est finie : Android ne garde pas bien un micro ouvert pendant qu'Aura parle. */
  const listenOnce = async (waitMs, gen) => {
    if (typeof MediaRecorder === 'undefined') throw new Error('La conversation orale n’est pas disponible sur ce navigateur. Essayez Chrome.');
    for (let essai = 0; ; essai++) {
      const stream = await ouvrirMicro(st.brut);
      if (gen !== st.gen || st.closed) { stream.getTracks().forEach((t) => t.stop()); return null; }
      const prise = st.prise = enregistrerPhrase(stream, {
        silenceMs: 800, courtMs: 1200, attenteMs: waitMs, maxMs: 60000, muetMs: essai ? 0 : 2000,
        onLevel: (v, thr) => { const n = niveauVisible(v, thr || 0.005); level(n / 6); meter(n); },
        onParole: () => { if (gen === st.gen && st.phase === 'listening') { $('.oral-hint').textContent = ''; phase('hearing'); } },
      });
      phase('listening');   // affiché seulement quand le micro enregistre vraiment
      const son = await prise.fini; if (st.prise === prise) st.prise = null;
      if (gen !== st.gen || st.closed) return null;
      const d = prise.diag;
      st.muets = d.niveau < 0.0008 ? (st.muets ?? 0) + 1 : 0;
      if (st.muets) st.brut = !st.brut;   // micro muet : l'autre réglage du micro sera essayé
      $('.oral-hint').textContent = son || st.muets < 3 ? '' : `Votre micro ne transmet aucun son. Fermez les autres applications qui l’utilisent.`;
      if (!son && d.niveau < 0.0008) console.info('aura-micro', d.niveau.toFixed(4), d.moteur, d.octets);
      if (d.muet && !son && !essai) continue;
      return son;
    }
  };

  // ---------------------------------------------------------------- boucle de conversation
  const loop = async () => {
    const gen = ++st.gen; const alive = () => !st.closed && gen === st.gen;
    let greeted = st.greeted, quiet = 0;
    try {
      while (alive()) {
        phase('opening'); $('.oral-you').textContent = '';
        const blob = await listenOnce(greeted ? 9000 : 3500, gen);
        if (!alive()) return;
        if (!blob) {
          if (!greeted) { greeted = st.greeted = true; await say(greeting(st.lang, name), gen); continue; }
          if (++quiet >= 4) { phase('paused'); return; }
          continue;
        }
        greeted = st.greeted = true; quiet = 0;
        phase('thinking');
        const code = LANGS[st.lang].code.slice(0, 2);
        const lire = (son, avant = '') => { const c = `${st.dit ?? ''} ${avant}`.trim().slice(-400); return transcribe(son, code, c).catch(async () => { await new Promise((ok) => setTimeout(ok, 2500)); return alive() ? transcribe(son, code, c) : null; }); };   // coupure passagère : un second essai
        const r = await lire(blob);
        if (!alive()) return;
        let heard = (r?.text ?? '').trim(), incertaine = Boolean(r?.incertaine);
        // La personne cherche ses mots (« je voudrais aller à… ») : on lui laisse le temps de finir au lieu de répondre à une demi-phrase.
        for (let k = 0; k < 2 && inachevee(heard); k++) {
          $('.oral-you').textContent = `${heard.replace(/[\s.…,]+$/, '')}…`;
          const son = await listenOnce(3000, gen); if (!alive()) return;
          if (!son) break;
          phase('thinking'); const suite = await lire(son, heard); if (!alive()) return;
          if (!suite?.text?.trim()) break;
          heard = recoller(heard, suite.text.trim()); incertaine ||= Boolean(suite.incertaine);
        }
        if (!heard) { $('.oral-hint').textContent = 'Je n’ai pas bien compris. Vous pouvez répéter ?'; continue; }
        let lang = st.lang;
        if (r.language && (LANGS[r.language] || r.code)) { LANGS[r.language] ??= { code: r.code, voices: [] }; lang = r.language; }
        if (r.sure !== false && lang !== st.lang) { st.lang = lang; warm(voiceId()); }
        $('.oral-you').textContent = heard; $('.oral-aura').textContent = ''; phase('thinking');
        const voix = lecteur(gen, lang);
        try {
          const demande = ask(heard, { voice: true, ...(incertaine ? { mal_entendu: true } : {}), tone: st.tone, ...(LANGS[lang].name ? { lang: LANGS[lang].name } : {}) }, (t, fin) => { if (alive()) voix.ajouter(t, fin); });
          demande.catch(() => {});
          const reponse = await Promise.race([demande, voix.coupee]);   // interrompue : on écoute sans attendre la fin de la réponse
          if (!alive()) return;
          st.dit = `${heard} ${reponse === COUPEE ? '' : toSpeech(reponse)}`.slice(-400);
          if (reponse !== COUPEE) await voix.finir(reponse);
        } finally { voix.couper(); }
      }
    } catch (e) { if (alive()) { phase('error', e.message); toast?.(e.message, true); } }
  };

  const close = () => {
    st.closed = true; st.gen++; stopSpeaking();
    st.prise?.annuler(); ac.close().catch(() => {});
    el.remove(); document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-o]'); if (!b) return;
    if (b.dataset.o === 'close') return close();
    if (b.dataset.o === 'pause') { if (st.phase === 'paused') return loop(); st.gen++; stopSpeaking(); st.prise?.annuler(); return phase('paused'); }
    if (b.dataset.o !== 'orb') return;
    ac.resume().catch(() => {});
    if (st.phase === 'speaking') { st.phase = 'interrupted'; stopSpeaking(); return; }                       // on coupe la parole : Aura écoute aussitôt
    if (st.phase === 'paused' || st.phase === 'error' || st.phase === 'idle') return loop();
    if (st.phase === 'listening' || st.phase === 'hearing') { st.prise?.finir(); return; }   // « j'ai fini » : envoi immédiat
  });
  el.addEventListener('change', (e) => { if (e.target.dataset.o === 'tone') { st.tone = e.target.value; save(); } });
  loop();
  return { close };
}
