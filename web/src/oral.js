// Conversation orale avec Aura, mains libres :
//  - Aura écoute en continu et détecte toute seule quand on parle et quand on a fini (aucun bouton à toucher) ;
//  - la langue est reconnue automatiquement à chaque phrase, et Aura répond dans cette langue, avec la voix de cette langue ;
//  - si personne ne parle au début, Aura salue la première ;
//  - la voix passe par le moteur audio du navigateur, débloqué au moment où l'on ouvre la conversation (iPhone compris).
import { esc } from './markdown.js';
import { speak } from './voix.js';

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
/** Langue de départ : celle du téléphone (avant la première phrase). */
export function deviceLang(nav = typeof navigator !== 'undefined' ? navigator.language : 'fr') {
  const two = String(nav || 'fr').slice(0, 2).toLowerCase();
  return Object.entries(LANGS).find(([, l]) => l.code.startsWith(two))?.[0] ?? 'french';
}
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
const sentences = (t) => t.match(/[^.!?…。！？]+[.!?…。！？]*\s*/g)?.map((p) => p.trim()).filter(Boolean) ?? [t];

/**
 * Ouvre la conversation (à appeler pendant un toucher : c'est ce qui autorise le son et le micro).
 * ask(text, opts) → promesse du texte de la réponse ; transcribe(file) → { text, language }.
 */
export function openOral({ ask, transcribe, toast, name = '' }) {
  const saved = JSON.parse(localStorage.getItem('aura-oral') || '{}');
  const st = { lang: saved.lang && LANGS[saved.lang] ? saved.lang : deviceLang(), tone: saved.tone ?? 'amical', phase: 'idle', gen: 0, closed: false, natural: new Set(), stream: null, src: null, an: null, rec: null, voice: null, stopVoice: null };
  const save = () => localStorage.setItem('aura-oral', JSON.stringify({ lang: st.lang, tone: st.tone }));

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
      <span class="oral-lang small" aria-live="polite"></span>
      <button type="button" class="icon-btn oral-close" data-o="close" aria-label="Terminer la conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <button type="button" class="oral-orb" data-o="orb" aria-label="Mettre en pause"><span class="oral-core"></span><span class="oral-ring"></span><span class="oral-ring r2"></span></button>
    <p class="oral-state" aria-live="polite"></p>
    <p class="oral-you"></p>
    <p class="oral-aura"></p>
    <p class="oral-hint small"></p>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const paintLang = () => { $('.oral-lang').textContent = `🌐 ${LANGS[st.lang].name}`; };
  paintLang();

  const TXT = { listening: 'Je vous écoute…', hearing: 'Je vous entends…', thinking: 'Je réfléchis…', speaking: 'Aura parle — touchez pour lui couper la parole', paused: 'En pause — touchez le cercle pour reprendre', error: '' };
  const phase = (p, msg) => { st.phase = p; el.dataset.phase = p; $('.oral-state').textContent = msg ?? TXT[p] ?? ''; $('[data-o="orb"]').setAttribute('aria-label', p === 'speaking' ? 'Couper la parole à Aura' : p === 'paused' ? 'Reprendre la conversation' : 'Mettre en pause'); };
  const level = (v) => el.style.setProperty('--lvl', String(Math.min(1, v * 6).toFixed(3)));

  // ---------------------------------------------------------------- voix
  const warm = (id) => {
    if (st.natural.has(id)) return;
    speak('.', id, (p) => { if (p.total && !st.closed) $('.oral-hint').textContent = `Préparation de la voix naturelle : ${Math.round((p.loaded / p.total) * 100)} % (une seule fois)`; })
      .then(() => { st.natural.add(id); if (!st.closed) $('.oral-hint').textContent = ''; })
      .catch(() => { if (!st.closed) $('.oral-hint').textContent = ''; });
  };
  const voiceId = () => LANGS[st.lang].voices[0];
  warm(voiceId());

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
  const phoneVoice = (text) => new Promise((done) => {
    if (!('speechSynthesis' in window)) return done();
    const L = LANGS[st.lang], voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang?.replace('_', '-') === L.code && /natural|neural|google|premium|enhanced/i.test(x.name)) || voices.find((x) => x.lang?.replace('_', '-') === L.code) || voices.find((x) => x.lang?.startsWith(L.code.slice(0, 2)));
    const parts = sentences(text); let left = parts.length;
    // Garde-fou : certains téléphones ne signalent jamais la fin de la lecture.
    const guard = setTimeout(() => { st.stopVoice = null; level(0); done(); }, 2500 + text.split(/\s+/).length * 450);
    st.stopVoice = () => { clearTimeout(guard); speechSynthesis.cancel(); done(); };
    parts.forEach((p) => { const u = new SpeechSynthesisUtterance(p.slice(0, 280)); u.lang = v?.lang ?? L.code; if (v) u.voice = v; u.onboundary = () => level(0.12); u.onend = u.onerror = () => { if (--left <= 0) { clearTimeout(guard); st.stopVoice = null; level(0); done(); } }; speechSynthesis.speak(u); });
  });
  const say = async (text, gen) => {
    phase('speaking'); $('.oral-aura').textContent = text;
    const id = voiceId();
    if (st.natural.has(id)) {
      try {
        const parts = sentences(text);
        let next = speak(parts[0], id);
        for (let i = 0; i < parts.length; i++) {
          const wav = await next;
          if (i + 1 < parts.length) next = speak(parts[i + 1], id);
          if (gen !== st.gen || st.phase !== 'speaking') return;
          await playWav(wav);
          if (gen !== st.gen || st.phase !== 'speaking') return;
        }
        return;
      } catch { /* voix naturelle indisponible : voix du téléphone */ }
    }
    await phoneVoice(text);
  };
  const stopSpeaking = () => { st.stopVoice?.(); st.stopVoice = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); };

  // ---------------------------------------------------------------- écoute mains libres
  const openMic = async () => {
    if (st.stream) return;
    try { st.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { throw new Error('Micro refusé : autorisez le micro pour ce site dans les réglages du navigateur.'); }
    st.src = ac.createMediaStreamSource(st.stream); st.an = ac.createAnalyser(); st.an.fftSize = 1024; st.src.connect(st.an);
  };
  const rms = () => { const b = new Float32Array(st.an.fftSize); st.an.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / b.length); };
  /** Enregistre une phrase : démarre seul quand la voix monte, s'arrête après ~1 s de silence. null si personne ne parle. */
  const listenOnce = (waitMs, gen) => new Promise((resolve, reject) => {
    if (typeof MediaRecorder === 'undefined') return reject(new Error('La conversation orale n’est pas disponible sur ce navigateur.'));
    const mr = new MediaRecorder(st.stream); const chunks = []; st.rec = mr;
    let floor = 0.006, n = 0, spoke = false, voiceMs = 0, last = 0; const t0 = performance.now();
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = () => { clearInterval(iv); st.rec = null; level(0); resolve(spoke && voiceMs >= 250 ? new Blob(chunks, { type: mr.mimeType || 'audio/webm' }) : null); };
    const iv = setInterval(() => {
      if (gen !== st.gen || st.closed) { try { mr.stop(); } catch { /* déjà arrêté */ } return; }
      const now = performance.now(), r = rms(); level(r);
      if (now - t0 < 350) { floor = (floor * n + r) / ++n; return; }   // bruit de fond mesuré au départ
      const thr = Math.max(0.018, floor * 3);
      if (r > thr) { if (!spoke) phase('hearing'); spoke = true; voiceMs += 60; last = now; }
      else if (spoke && now - last > 1100) return mr.stop();
      if (!spoke && now - t0 > waitMs) return mr.stop();
      if (now - t0 > 30000) return mr.stop();
    }, 60);
    mr.start(250);
  });

  // ---------------------------------------------------------------- boucle de conversation
  const loop = async () => {
    const gen = ++st.gen; const alive = () => !st.closed && gen === st.gen;
    let greeted = st.greeted, quiet = 0;
    try {
      await openMic();
      while (alive()) {
        phase('listening'); $('.oral-you').textContent = '';
        const blob = await listenOnce(greeted ? 9000 : 3500, gen);
        if (!alive()) return;
        if (!blob) {
          if (!greeted) { greeted = st.greeted = true; await say(greeting(st.lang, name), gen); continue; }
          if (++quiet >= 4) { phase('paused', 'Je suis là quand vous voulez. Touchez le cercle pour reprendre.'); return; }
          continue;
        }
        greeted = st.greeted = true; quiet = 0;
        phase('thinking', 'Je vous ai entendu…');
        const r = await transcribe(new File([blob], 'oral.webm', { type: blob.type }));
        if (!alive()) return;
        const heard = (r?.text ?? '').trim();
        if (!heard) continue;
        if (r.language && LANGS[r.language] && r.language !== st.lang) { st.lang = r.language; save(); paintLang(); warm(voiceId()); }
        $('.oral-you').textContent = heard; $('.oral-aura').textContent = ''; phase('thinking');
        const reply = toSpeech(await ask(heard, { voice: true, tone: st.tone, lang: LANGS[st.lang].name }));
        if (!alive()) return;
        if (reply) await say(reply, gen);
      }
    } catch (e) { if (alive()) { phase('error', e.message); toast?.(e.message, true); } }
  };

  const close = () => {
    st.closed = true; st.gen++; stopSpeaking();
    try { st.rec?.stop(); } catch { /* déjà arrêté */ }
    st.stream?.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {});
    el.remove(); document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-o]'); if (!b) return;
    if (b.dataset.o === 'close') return close();
    if (b.dataset.o !== 'orb') return;
    ac.resume().catch(() => {});
    if (st.phase === 'speaking') { st.phase = 'interrupted'; stopSpeaking(); return; }                       // on coupe la parole : Aura écoute aussitôt
    if (st.phase === 'paused' || st.phase === 'error' || st.phase === 'idle') return loop();
    if (st.phase === 'listening' || st.phase === 'hearing') { st.gen++; try { st.rec?.stop(); } catch { /* déjà arrêté */ } phase('paused'); }
  });
  el.addEventListener('change', (e) => { if (e.target.dataset.o === 'tone') { st.tone = e.target.value; save(); } });
  loop();
  return { close };
}
