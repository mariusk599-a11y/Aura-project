// Voix d'Aura : dictée (Web Speech API, fr-FR) avec mesure du volume du micro, et lecture à voix haute.
// Aucun son n'est envoyé à un serveur par Aura : la reconnaissance utilise le service du navigateur.
export function voiceSupport() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  return { dictation: Boolean(Rec), speech: 'speechSynthesis' in window, Rec };
}

export class Dictation {
  constructor({ onText, onLevel, onState }) {
    this.onText = onText; this.onLevel = onLevel; this.onState = onState;
    this.rec = null; this.stream = null; this.audio = null; this.raf = 0; this.final = '';
  }
  get active() { return Boolean(this.rec); }

  async start() {
    const { Rec } = voiceSupport();
    if (!Rec) throw new Error('La dictée vocale n’est pas disponible sur ce navigateur. Essayez Chrome sur Android.');
    this.final = '';
    const rec = new Rec();
    rec.lang = 'fr-FR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) this.final += r[0].transcript; else interim += r[0].transcript;
      }
      this.onText((this.final + interim).trim(), false);
    };
    rec.onerror = (ev) => { this.onState('error', ev.error === 'not-allowed' ? 'Micro refusé : autorisez-le dans les réglages du navigateur.' : 'La dictée s’est interrompue.'); };
    rec.onend = () => { const text = this.final.trim(); this.stop(); this.onText(text, true); };
    this.rec = rec;
    rec.start();
    this.onState('listening');
    // Mesure du volume (facultative) pour animer l'aura au rythme de la voix.
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.audio = new Ctx();
      const an = this.audio.createAnalyser();
      an.fftSize = 512;
      this.audio.createMediaStreamSource(this.stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const tick = () => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        this.onLevel(Math.sqrt(sum / buf.length));
        this.raf = requestAnimationFrame(tick);
      };
      tick();
    } catch { /* la dictée fonctionne sans la mesure du volume */ }
  }

  stop() {
    if (this.rec) { const r = this.rec; this.rec = null; try { r.stop(); } catch { /* déjà arrêtée */ } }
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null;
    this.audio?.close().catch(() => {}); this.audio = null;
    this.onLevel(0);
    this.onState('idle');
  }
}

export class Speaker {
  constructor({ onState, onBeat }) { this.onState = onState; this.onBeat = onBeat; this.current = null; }
  get speaking() { return Boolean(this.current); }
  voice() {
    const voices = speechSynthesis.getVoices();
    return voices.find((v) => /^fr[-_](CI|FR)/i.test(v.lang) && /natural|neural|google|premium|enhanced/i.test(v.name))
      || voices.find((v) => /^fr[-_]FR/i.test(v.lang)) || voices.find((v) => /^fr/i.test(v.lang)) || null;
  }
  speak(text, id) {
    this.stop();
    if (!('speechSynthesis' in window) || !text) return;
    // Découpage en phrases : la lecture démarre vite et ne se bloque pas sur les longs textes (bug connu de Chrome).
    const parts = text.match(/[^.!?…]+[.!?…]*\s*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
    this.current = id;
    this.onState('speaking', id);
    const v = this.voice();
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.slice(0, 280));
      u.lang = v?.lang ?? 'fr-FR'; if (v) u.voice = v; u.rate = 1.02;
      u.onboundary = () => this.onBeat();
      u.onstart = () => this.onBeat();
      if (i === parts.length - 1) u.onend = () => { if (this.current === id) { this.current = null; this.onState('idle', id); } };
      u.onerror = () => { if (this.current === id) { this.current = null; this.onState('idle', id); } };
      speechSynthesis.speak(u);
    });
  }
  stop() {
    if (!('speechSynthesis' in window)) return;
    const id = this.current;
    this.current = null;
    speechSynthesis.cancel();
    if (id) this.onState('idle', id);
  }
}
