// Conversation orale avec Aura : on parle, Aura répond à voix haute, puis écoute de nouveau, en boucle.
// Écoute : reconnaissance vocale du navigateur dans la langue choisie ; à défaut, enregistrement + transcription par le serveur.
// Voix : voix naturelle téléchargée une fois (Piper) ; en attendant, la voix du téléphone prend le relais.
import { esc } from './markdown.js';
import { speak } from './voix.js';

export const ORAL_LANGS = [
  { code: 'fr-FR', label: 'Français', name: 'français', voices: [['fr_FR-siwis-medium', 'Voix féminine'], ['fr_FR-tom-medium', 'Voix masculine']] },
  { code: 'en-US', label: 'English', name: 'anglais', voices: [['en_US-hfc_female-medium', 'Female voice'], ['en_US-ryan-medium', 'Male voice']] },
  { code: 'es-ES', label: 'Español', name: 'espagnol', voices: [['es_ES-davefx-medium', 'Voz masculina'], ['es_MX-ald-medium', 'Voz (México)']] },
  { code: 'pt-BR', label: 'Português', name: 'portugais', voices: [['pt_BR-faber-medium', 'Voz']] },
  { code: 'de-DE', label: 'Deutsch', name: 'allemand', voices: [['de_DE-thorsten-medium', 'Stimme']] },
  { code: 'it-IT', label: 'Italiano', name: 'italien', voices: [['it_IT-riccardo-x_low', 'Voce']] },
  { code: 'ar-SA', label: 'العربية', name: 'arabe', voices: [['ar_JO-kareem-medium', 'صوت']] },
  { code: 'sw-KE', label: 'Kiswahili', name: 'swahili', voices: [['sw_CD-lanfrica-medium', 'Sauti']] },
  { code: 'ru-RU', label: 'Русский', name: 'russe', voices: [['ru_RU-irina-medium', 'Голос']] },
  { code: 'tr-TR', label: 'Türkçe', name: 'turc', voices: [['tr_TR-dfki-medium', 'Ses']] },
  { code: 'zh-CN', label: '中文', name: 'chinois', voices: [['zh_CN-huayan-medium', '声音']] },
  { code: 'vi-VN', label: 'Tiếng Việt', name: 'vietnamien', voices: [['vi_VN-vais1000-medium', 'Giọng']] },
  { code: 'nl-NL', label: 'Nederlands', name: 'néerlandais', voices: [['nl_NL-mls-medium', 'Stem']] },
  { code: 'pl-PL', label: 'Polski', name: 'polonais', voices: [['pl_PL-gosia-medium', 'Głos']] },
];
export const ORAL_TONES = [['amical', 'Amical'], ['professionnel', 'Professionnel'], ['enfant', 'Pour un enfant'], ['motivant', 'Motivant'], ['apaisant', 'Apaisant'], ['drole', 'Drôle']];

const Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition;

/** Texte à lire : sans balises, liens ni numéros de sources. */
export function toSpeech(md) {
  return String(md ?? '').split('\n').filter((l) => !/^\s*>/.test(l) && !/Source officielle/i.test(l)).join('\n').replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[\d{1,2}(,\s*\d{1,2})*\]/g, '').replace(/[#>*_|`~]/g, ' ').replace(/\s+/g, ' ').replace(/\s+([.,!?;:])/g, '$1').trim();
}

/**
 * Ouvre le mode conversation. `ask(text, opts)` envoie la phrase et renvoie une promesse de la réponse (texte).
 * `transcribe(file)` sert de secours quand le navigateur n'a pas de reconnaissance vocale.
 */
export function openOral({ ask, transcribe, toast }) {
  const saved = JSON.parse(localStorage.getItem('aura-oral') || '{}');
  const st = {
    lang: ORAL_LANGS.find((l) => l.code === saved.lang) ?? ORAL_LANGS.find((l) => navigator.language?.startsWith(l.code.slice(0, 2))) ?? ORAL_LANGS[0],
    voice: saved.voice ?? null, tone: saved.tone ?? 'amical', phase: 'idle', gen: 0,
    rec: null, audio: null, stream: null, ctx: null, raf: 0, natural: new Set(), closed: false,
  };
  if (!st.lang.voices.some(([id]) => id === st.voice)) st.voice = st.lang.voices[0][0];
  const save = () => localStorage.setItem('aura-oral', JSON.stringify({ lang: st.lang.code, voice: st.voice, tone: st.tone }));

  const el = document.createElement('div');
  el.className = 'oral'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Conversation orale avec Aura');
  el.innerHTML = `
    <div class="oral-top">
      <select class="select oral-sel" data-o="lang" aria-label="Langue">${ORAL_LANGS.map((l) => `<option value="${l.code}" ${l === st.lang ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}</select>
      <select class="select oral-sel" data-o="tone" aria-label="Ton">${ORAL_TONES.map(([v, l]) => `<option value="${v}" ${v === st.tone ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select class="select oral-sel" data-o="voice" aria-label="Voix"></select>
      <button type="button" class="icon-btn oral-close" data-o="close" aria-label="Terminer la conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <button type="button" class="oral-orb" data-o="orb" aria-label="Parler"><span class="oral-core"></span><span class="oral-ring"></span><span class="oral-ring r2"></span></button>
    <p class="oral-state" aria-live="polite"></p>
    <p class="oral-you"></p>
    <p class="oral-aura"></p>
    <p class="oral-hint small"></p>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const paintVoices = () => { $('[data-o="voice"]').innerHTML = st.lang.voices.map(([id, l]) => `<option value="${id}" ${id === st.voice ? 'selected' : ''}>${esc(l)}</option>`).join(''); $('[data-o="voice"]').hidden = st.lang.voices.length < 2; };
  paintVoices();

  const TXT = { idle: 'Touchez le cercle pour parler', listening: 'Je vous écoute…', thinking: 'Je réfléchis…', speaking: 'Aura parle — touchez pour l’interrompre', error: '' };
  const phase = (p, msg) => {
    st.phase = p; el.dataset.phase = p;
    $('.oral-state').textContent = msg ?? TXT[p] ?? '';
    $('[data-o="orb"]').setAttribute('aria-label', p === 'listening' ? 'Arrêter d’écouter' : p === 'speaking' ? 'Interrompre Aura' : 'Parler');
  };
  const level = (v) => el.style.setProperty('--lvl', String(Math.min(1, v * 6).toFixed(3)));

  // ---------------------------------------------------------------- voix naturelle (préchargée en arrière-plan)
  const warm = (id) => {
    if (st.natural.has(id)) return;
    $('.oral-hint').textContent = 'Préparation de la voix naturelle (une seule fois)…';
    speak('Bonjour.', id, (p) => { if (p.total && !st.closed) $('.oral-hint').textContent = `Téléchargement de la voix naturelle : ${Math.round((p.loaded / p.total) * 100)} % (une seule fois)`; })
      .then(() => { st.natural.add(id); if (!st.closed) $('.oral-hint').textContent = ''; })
      .catch(() => { if (!st.closed) $('.oral-hint').textContent = 'Voix du téléphone utilisée.'; });
  };
  warm(st.voice);

  const stopSpeaking = () => {
    if (st.audio) { st.audio.onended = null; st.audio.pause(); URL.revokeObjectURL(st.audio.src); st.audio = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  };
  const phoneVoice = (text) => new Promise((done) => {
    if (!('speechSynthesis' in window)) return done();
    const voices = speechSynthesis.getVoices(); const two = st.lang.code.slice(0, 2);
    const v = voices.find((x) => x.lang?.replace('_', '-') === st.lang.code && /natural|neural|google|premium|enhanced/i.test(x.name)) || voices.find((x) => x.lang?.replace('_', '-') === st.lang.code) || voices.find((x) => x.lang?.startsWith(two));
    const parts = text.match(/[^.!?…。！？]+[.!?…。！？]*\s*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.slice(0, 280)); u.lang = v?.lang ?? st.lang.code; if (v) u.voice = v;
      u.onboundary = () => level(0.12); if (i === parts.length - 1) { u.onend = done; u.onerror = done; }
      speechSynthesis.speak(u);
    });
  });
  const say = async (text) => {
    phase('speaking');
    const id = st.voice;
    if (st.natural.has(id)) {
      try {
        // Phrase par phrase : la première est jouée pendant que la suivante est préparée.
        const parts = text.match(/[^.!?…。！？]+[.!?…。！？]*\s*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
        let next = speak(parts[0], id);
        for (let i = 0; i < parts.length && st.phase === 'speaking'; i++) {
          const wav = await next;
          if (i + 1 < parts.length) next = speak(parts[i + 1], id);
          if (st.phase !== 'speaking') break;
          await new Promise((done) => {
            st.audio = new Audio(URL.createObjectURL(wav));
            st.audio.onended = done; st.audio.onerror = done;
            st.audio.ontimeupdate = () => level(0.08 + Math.random() * 0.1);
            st.audio.play().catch(done);
          });
        }
        return;
      } catch { /* voix naturelle indisponible : voix du téléphone */ }
    }
    await phoneVoice(text);
  };

  // ---------------------------------------------------------------- écoute
  const meter = async () => {
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      st.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = st.ctx.createAnalyser(); an.fftSize = 512; st.ctx.createMediaStreamSource(st.stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const tick = () => { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; st.rms = Math.sqrt(s / buf.length); level(st.rms); st.raf = requestAnimationFrame(tick); };
      tick();
    } catch { throw new Error('Micro refusé : autorisez-le dans les réglages du navigateur.'); }
  };
  const unmeter = () => { cancelAnimationFrame(st.raf); st.stream?.getTracks().forEach((t) => t.stop()); st.stream = null; st.ctx?.close().catch(() => {}); st.ctx = null; level(0); };

  const listenBrowser = () => new Promise((resolve, reject) => {
    const R = Rec(); const rec = new R(); st.rec = rec;
    rec.lang = st.lang.code; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let final = '';
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) final += r[0].transcript; else interim += r[0].transcript; }
      $('.oral-you').textContent = (final + interim).trim();
    };
    rec.onerror = (ev) => { if (ev.error === 'not-allowed') reject(new Error('Micro refusé : autorisez-le dans les réglages du navigateur.')); };
    rec.onend = () => { st.rec = null; resolve(final.trim()); };
    rec.start();
  });
  // Secours : enregistre jusqu'à un silence d'1,2 s (30 s au plus), puis transcription par le serveur (langue détectée).
  const listenRecorder = () => new Promise((resolve, reject) => {
    if (!st.stream || typeof MediaRecorder === 'undefined') return reject(new Error('La conversation orale n’est pas disponible sur ce navigateur.'));
    const mr = new MediaRecorder(st.stream); const chunks = []; st.rec = mr;
    let spoke = false, quietSince = performance.now(); const t0 = performance.now();
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      st.rec = null; clearInterval(iv);
      if (!spoke) return resolve('');
      try { phase('thinking', 'Je transcris…'); const r = await transcribe(new File(chunks, 'oral.webm', { type: mr.mimeType || 'audio/webm' }), st.lang.code.slice(0, 2)); resolve((r.text ?? '').trim()); } catch (e) { reject(e); }
    };
    const iv = setInterval(() => {
      const now = performance.now();
      if ((st.rms ?? 0) > 0.025) { spoke = true; quietSince = now; }
      if ((spoke && now - quietSince > 1200) || now - t0 > 30000 || (!spoke && now - t0 > 8000)) mr.stop();
    }, 100);
    mr.start(250);
  });
  const stopListening = () => { try { st.rec?.stop?.(); } catch { /* déjà arrêtée */ } };

  // ---------------------------------------------------------------- boucle
  // Chaque boucle a son numéro : une interruption en lance une nouvelle et l'ancienne s'arrête d'elle-même.
  const loop = async () => {
    const gen = ++st.gen; const alive = () => !st.closed && gen === st.gen;
    try {
      while (alive()) {
        $('.oral-you').textContent = ''; phase('listening');
        await meter();
        let heard = '';
        try { heard = Rec() ? await listenBrowser() : await listenRecorder(); } finally { unmeter(); }
        if (!alive()) return;
        if (!heard) { phase('idle', 'Je n’ai rien entendu. Touchez le cercle pour parler.'); return; }
        $('.oral-you').textContent = heard; $('.oral-aura').textContent = ''; phase('thinking');
        const reply = toSpeech(await ask(heard, { voice: true, tone: st.tone, lang: st.lang.name }));
        if (!alive()) return;
        $('.oral-aura').textContent = reply;
        if (reply) await say(reply);
      }
    } catch (e) { if (alive()) { phase('error', e.message); toast?.(e.message, true); } }
  };

  const close = () => { st.closed = true; stopListening(); stopSpeaking(); unmeter(); el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-o]'); if (!b) return;
    if (b.dataset.o === 'close') return close();
    if (b.dataset.o !== 'orb') return;
    if (st.phase === 'speaking') { st.gen++; st.phase = 'interrupted'; stopSpeaking(); setTimeout(loop, 150); return; }
    if (st.phase === 'listening') { stopListening(); return; }
    if (st.phase === 'thinking') return;
    loop();
  });
  el.addEventListener('change', (e) => {
    const o = e.target.dataset.o;
    if (o === 'lang') { st.lang = ORAL_LANGS.find((l) => l.code === e.target.value) ?? st.lang; st.voice = st.lang.voices[0][0]; paintVoices(); warm(st.voice); }
    if (o === 'voice') { st.voice = e.target.value; warm(st.voice); }
    if (o === 'tone') st.tone = e.target.value;
    save();
  });
  phase('idle');
  $('[data-o="orb"]').focus();
  return { close };
}
