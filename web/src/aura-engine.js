// Moteur d'énergie unifié d'Aura (0 → 1) et rendu du halo bleu en bas de l'écran.
// Sources d'énergie : état de l'assistant (écoute, recherche, réflexion, écriture, parole),
// impulsions de l'utilisateur (défilement, frappe, clics) et volume du micro.
const BASE = { idle: 0.12, routing: 0.38, listening: 0.32, searching: 0.5, thinking: 0.62, writing: 0.5, speaking: 0.42, error: 0.28 };
// Teintes (HSL) par état : bleu Aura, cyan pour la recherche, indigo pour la réflexion, ambre pour l'erreur.
const HUES = { idle: [214, 200], routing: [210, 236], listening: [205, 190], searching: [190, 176], thinking: [228, 262], writing: [214, 196], speaking: [206, 186], error: [32, 12] };

export class AuraEngine {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.reduced = reducedMotion;
    this.state = 'idle';
    this.transient = 0;
    this.mic = 0;
    this.speech = 0;
    this.energy = BASE.idle;
    this.hue = [...HUES.idle];
    this.t = 0;
    this.last = performance.now();
    this.running = false;
    this.light = false;
    this._resize = this.resize.bind(this);
    window.addEventListener('resize', this._resize, { passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    this.resize();
  }

  setState(state) {
    if (!(state in BASE)) state = 'idle';
    if (state === this.state) return;
    this.state = state;
    this.impulse(0.15);
    this.canvas.dataset.state = state;
    if (this.reduced) this.draw(0);
  }
  /** Impulsion brève (frappe, clic, défilement, mot prononcé) qui décroît en ~0,4 s. */
  impulse(amount) { this.transient = Math.min(0.45, this.transient + amount); }
  /** Volume du micro, valeur RMS 0 → 1. */
  setMicLevel(level) { this.mic = Math.max(this.mic * 0.6, Math.min(1, level * 3)); }
  /** Battement de parole de la synthèse vocale (un mot prononcé). */
  speechBeat() { this.speech = 0.35; }
  setLight(isLight) { this.light = isLight; if (this.reduced) this.draw(0); }

  get target() {
    const base = BASE[this.state] ?? BASE.idle;
    const mic = this.state === 'listening' ? this.mic * 0.55 : 0;
    const speech = this.state === 'speaking' ? this.speech : 0;
    return Math.max(0, Math.min(1, base + this.transient + mic + speech));
  }

  resize() {
    const scale = 0.5; // rendu à demi-résolution puis flouté : léger pour les téléphones d'entrée de gamme
    const w = Math.max(1, Math.round(window.innerWidth * scale));
    const h = Math.max(1, Math.round(window.innerHeight * 0.5 * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    if (this.reduced) this.draw(0);
  }

  /** Les apparences au décor propre n'utilisent pas le halo : il ne se dessine plus. */
  taire(oui) { this.muet = oui; if (oui) { this.stop(); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); } else if (!document.hidden) this.start(); }
  start() {
    if (this.muet) return;
    if (this.running || this.reduced) { if (this.reduced) this.draw(0); return; }
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.draw(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { this.running = false; if (this.raf) cancelAnimationFrame(this.raf); }

  step(dt) {
    this.transient *= Math.exp(-dt / 0.4);
    this.mic *= Math.exp(-dt / 0.25);
    this.speech *= Math.exp(-dt / 0.3);
    const k = 1 - Math.exp(-dt / 0.18);
    this.energy += (this.target - this.energy) * k;
    const goal = HUES[this.state] ?? HUES.idle;
    this.hue[0] += (goal[0] - this.hue[0]) * k * 0.6;
    this.hue[1] += (goal[1] - this.hue[1]) * k * 0.6;
    this.t += dt * (0.25 + this.energy * 1.4);
    this.canvas.dataset.energy = this.energy.toFixed(3);
  }

  draw() {
    if (this.muet) return;
    const { ctx, canvas } = this;
    const w = canvas.width, h = canvas.height;
    const e = this.reduced ? this.target : this.energy;
    if (this.reduced) { this.hue = [...(HUES[this.state] ?? HUES.idle)]; this.canvas.dataset.energy = e.toFixed(3); }
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = this.light ? 'source-over' : 'lighter';
    const t = this.t;
    const alpha = (this.light ? 0.22 : 0.34) + e * (this.light ? 0.25 : 0.45);
    // Cinq nappes lumineuses qui ondulent ; leur hauteur et leur intensité suivent l'énergie.
    for (let i = 0; i < 5; i++) {
      const phase = i * 1.7;
      const x = w * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * (0.35 + i * 0.07) + phase)));
      const y = h * (1.02 - 0.18 * e - 0.06 * Math.sin(t * 0.8 + phase));
      const r = h * (0.55 + 0.55 * e) * (0.8 + 0.25 * Math.sin(t * 0.6 + i));
      const hue = this.hue[i % 2];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `hsla(${hue}, 95%, ${this.light ? 55 : 58}%, ${alpha})`);
      g.addColorStop(0.45, `hsla(${hue + 8}, 90%, 50%, ${alpha * 0.45})`);
      g.addColorStop(1, `hsla(${hue}, 90%, 45%, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    // Liseré lumineux au ras du bas de l'écran.
    const line = ctx.createLinearGradient(0, h, 0, h * (0.82 - 0.2 * e));
    line.addColorStop(0, `hsla(${this.hue[0]}, 100%, ${this.light ? 50 : 62}%, ${0.25 + e * 0.5})`);
    line.addColorStop(1, `hsla(${this.hue[0]}, 100%, 60%, 0)`);
    ctx.fillStyle = line;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }

  /** Relie le moteur aux gestes de l'utilisateur (défilement, frappe, clics). */
  bindInputs(scrollEl) {
    let lastY = scrollEl.scrollTop, lastT = performance.now();
    scrollEl.addEventListener('scroll', () => {
      const now = performance.now(), dy = Math.abs(scrollEl.scrollTop - lastY), dt = Math.max(16, now - lastT);
      this.impulse(Math.min(0.2, (dy / dt) * 0.12));
      lastY = scrollEl.scrollTop; lastT = now;
    }, { passive: true });
    document.addEventListener('keydown', (e) => { if (!e.repeat) this.impulse(0.04); }, { passive: true });
    document.addEventListener('pointerdown', () => this.impulse(0.1), { passive: true });
  }
}
