// Voix d'Aura : dictée et lecture à voix haute.
// La reconnaissance utilise le service du navigateur ; si elle échoue, le son part au serveur d'Aura pour être transcrit, sans être conservé.
import { enregistrerPhrase, ouvrirMicro } from './micro.js';

export function voiceSupport() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  return { dictation: Boolean(Rec), speech: 'speechSynthesis' in window, Rec };
}

/**
 * Dictée. D'abord la reconnaissance du navigateur, qui doit être SEULE à utiliser le micro : sur Android, l'ouvrir en plus
 * (même pour mesurer le volume) lui fait recevoir du silence. Si elle échoue : enregistrement, puis transcription par le serveur d'Aura.
 */
export class Dictation {
  constructor({ onText, onLevel, onState, transcribe }) {
    this.onText = onText; this.onLevel = onLevel; this.onState = onState; this.transcribe = transcribe;
    this.rec = null; this.prise = null; this.occupe = false; this.secours = false; this.jeton = 0;
  }
  get active() { return Boolean(this.rec || this.prise || this.occupe); }

  async start() {
    const { Rec } = voiceSupport();
    if (!Rec || this.secours) return this.enregistrer();
    const rec = new Rec(); let texte = '', erreur = '', entendu = false;
    rec.lang = 'fr-FR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    const garde = setTimeout(() => { if (!entendu) { erreur = 'muet'; try { rec.abort(); } catch { /* déjà arrêtée */ } } }, 12000);
    rec.onsoundstart = rec.onspeechstart = () => this.onLevel(0.08);
    rec.onresult = (ev) => {
      entendu = true; texte = [...ev.results].map((r) => r[0].transcript).join('').trim();
      this.onLevel(0.05 + Math.random() * 0.1); this.onText(texte, false);
    };
    rec.onerror = (ev) => { erreur ||= ev.error || 'inconnue'; };
    rec.onend = () => {
      clearTimeout(garde);
      const annulee = this.rec !== rec && !rec.arretDemande;
      if (this.rec === rec) this.rec = null;
      if (annulee) return;
      this.onLevel(0);
      if (texte) { this.onState('idle'); return this.onText(texte, true); }
      if (erreur === 'not-allowed') return this.onState('error', 'Micro refusé : autorisez-le pour ce site dans les réglages du navigateur.');
      if (rec.arretDemande) return this.onState('idle');
      this.secours = true;   // la reconnaissance du téléphone ne marche pas ici : Aura enregistre elle-même
      if (erreur === 'no-speech' || !this.transcribe) return this.onState('error', 'Je n’ai rien entendu. Touchez de nouveau le micro et parlez.');
      this.enregistrer().catch((e) => this.onState('error', e.message));
    };
    this.rec = rec;
    rec.start();
    this.onState('listening');
  }

  async enregistrer() {
    if (!this.transcribe || typeof MediaRecorder === 'undefined') throw new Error('La dictée vocale n’est pas disponible sur ce navigateur. Essayez Chrome.');
    const jeton = ++this.jeton; this.occupe = true;
    try {
      const stream = await ouvrirMicro();
      if (jeton !== this.jeton) return stream.getTracks().forEach((t) => t.stop());
      this.prise = enregistrerPhrase(stream, { onLevel: this.onLevel });
      this.onState('listening', 'Parlez, puis touchez de nouveau le micro quand vous avez fini.');
      const son = await this.prise.fini; this.prise = null;
      if (jeton !== this.jeton) return;
      if (!son) return this.onState('error', 'Je n’ai rien entendu. Vérifiez qu’aucune autre application n’utilise le micro.');
      this.onState('transcribing');
      const texte = ((await this.transcribe(son))?.text ?? '').trim();
      if (jeton !== this.jeton) return;
      if (!texte) return this.onState('error', 'Je n’ai pas compris. Réessayez en parlant près du téléphone.');
      this.onState('idle'); this.onText(texte, true);
    } catch (e) { if (jeton === this.jeton) { this.onState('idle'); throw e; } }
    finally { if (jeton === this.jeton) { this.occupe = false; this.prise = null; } }
  }

  /** La personne a fini de parler : ce qui a été dit est gardé. */
  stop() {
    if (this.rec) { const r = this.rec; r.arretDemande = true; this.rec = null; this.onState('idle'); try { r.stop(); } catch { /* déjà arrêtée */ } }
    this.prise?.finir();
  }
  /** Abandon : rien n'est gardé et le micro est rendu tout de suite. */
  cancel() {
    this.jeton++; this.occupe = false;
    if (this.rec) { const r = this.rec; this.rec = null; try { r.abort(); } catch { /* déjà arrêtée */ } }
    this.prise?.annuler(); this.prise = null;
    this.onLevel(0); this.onState('idle');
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
