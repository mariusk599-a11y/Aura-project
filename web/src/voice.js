// Voix d'Aura : dictée et lecture à voix haute.
// Le son d'un message vocal part au serveur d'Aura pour être transcrit ; il n'est pas conservé.
import { langueTexte, phrases, prononcer, voixTelephone } from './langues.js';
import { vitesse, voixAura } from './voix-choix.js';
import { LANGUES, speak } from './voix.js';
import { enregistrerPhrase, niveauVisible, ouvrirMicro } from './micro.js';

export function voiceSupport() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  return { dictation: Boolean(Rec), speech: 'speechSynthesis' in window, Rec };
}

/**
 * Message vocal : enregistré jusqu'à ce que la personne touche de nouveau le micro, puis transcrit par le serveur d'Aura.
 * La reconnaissance du navigateur, qui se coupe au premier silence sur Android, ne sert que de secours. Elle doit alors être SEULE
 * à utiliser le micro : l'ouvrir en plus (même pour mesurer le volume) lui fait recevoir du silence.
 */
export class Dictation {
  constructor({ onText, onLevel, onState, onTemps, transcribe, peutTranscrire }) {
    this.onText = onText; this.onLevel = onLevel; this.onState = onState; this.transcribe = transcribe; this.onTemps = onTemps; this.peutTranscrire = peutTranscrire;
    this.rec = null; this.prise = null; this.occupe = false; this.jeton = 0;
  }
  get active() { return Boolean(this.rec || this.prise || this.occupe); }

  /** `reglages` : options de la prise de son (arrêt seul après un silence, pour le test de voix). */
  async start(reglages) {
    const { Rec } = voiceSupport();
    if (this.peutTranscrire() && typeof MediaRecorder !== 'undefined') return this.enregistrer(reglages);
    if (!Rec) throw new Error('Le message vocal n’est pas disponible sur ce navigateur. Essayez Chrome.');
    const rec = new Rec(); let texte = '', erreur = '', entendu = false;
    rec.lang = navigator.language || 'fr-FR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    const garde = setTimeout(() => { if (!entendu) { erreur = 'muet'; try { rec.abort(); } catch { /* déjà arrêtée */ } } }, 12000);
    rec.onsoundstart = rec.onspeechstart = () => this.onLevel(0.3);
    rec.onresult = (ev) => {
      entendu = true; texte = [...ev.results].map((r) => r[0].transcript).join('').trim();
      this.onLevel(0.2 + Math.random() * 0.5); this.onText(texte, false);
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
      this.onState('error', 'Je n’ai rien entendu. Touchez de nouveau le micro et parlez.');
    };
    this.rec = rec;
    rec.start();
    this.onState('listening');
  }

  async enregistrer(reglages) {
    const jeton = ++this.jeton; this.occupe = this.ouverture = true; this.onState('opening');
    try {
      const stream = await ouvrirMicro(); if (jeton === this.jeton) this.ouverture = false;
      if (jeton !== this.jeton) return stream.getTracks().forEach((t) => t.stop());
      this.prise = enregistrerPhrase(stream, { onLevel: (n, seuil) => this.onLevel(niveauVisible(n, seuil)), onTemps: this.onTemps, ...reglages });
      this.onState('listening');
      const son = await this.prise.fini; this.prise = null;
      if (jeton !== this.jeton) return;
      if (!son) return this.onState('error', 'Je n’ai rien entendu. Vérifiez qu’aucune autre application n’utilise le micro.');
      this.onState('transcribing');
      const texte = ((await this.transcribe(son))?.text ?? '').trim();
      if (jeton !== this.jeton) return;
      if (!texte) return this.onState('error', 'Je n’ai pas compris. Réessayez en parlant près du téléphone.');
      this.occupe = false;   // le micro est libre avant l'envoi
      this.onState('idle'); this.onText(texte, true);
    } catch (e) { if (jeton === this.jeton) { this.onState('idle'); throw e; } }
    finally { if (jeton === this.jeton) { this.occupe = this.ouverture = false; this.prise = null; } }
  }

  /** La personne a fini de parler : ce qui a été dit est gardé. */
  stop() {
    if (this.ouverture) return this.cancel();   // rien n'a encore été dit
    if (this.rec) { const r = this.rec; r.arretDemande = true; this.rec = null; this.onState('idle'); try { r.stop(); } catch { /* déjà arrêtée */ } }
    this.prise?.finir();
  }
  /** Abandon : rien n'est gardé et le micro est rendu tout de suite. */
  cancel() {
    this.jeton++; this.occupe = this.ouverture = false;
    if (this.rec) { const r = this.rec; this.rec = null; try { r.abort(); } catch { /* déjà arrêtée */ } }
    this.prise?.annuler(); this.prise = null;
    this.onLevel(0); this.onState('idle');
  }
}

export class Speaker {
  constructor({ onState, onBeat }) { this.onState = onState; this.onBeat = onBeat; this.current = null; }
  get speaking() { return Boolean(this.current); }
  /** `essai` : voix à faire entendre sans la choisir (« tel:Nom » ou « aura:id ») ; la promesse dit si elle a pu être lue. */
  speak(text, id, langue, essai) {
    this.stop();
    if (!text) return;
    if (essai?.voix.startsWith('aura:')) return this.lireNaturelle(phrases(text), id, essai.voix.slice(5), essai);
    if (essai) return new Promise((ok) => { this.finEssai = ok; this.lireTelephone(text, id, langue, speechSynthesis.getVoices().find((v) => `tel:${v.name}` === essai.voix && v.lang.replace('_', '-') === langue)); });
    const naturelle = voixAura(langue ?? LANGUES[langueTexte(text)]?.code ?? navigator.language ?? 'fr-FR');
    return naturelle ? this.lireNaturelle(phrases(text), id, naturelle) : this.lireTelephone(text, id, langue);
  }
  lireTelephone(text, id, langue, imposee) {
    if (!('speechSynthesis' in window)) { if (this.current === id) { this.current = null; this.onState('idle', id); } return; }
    // Découpage en phrases : la lecture démarre vite et ne se bloque pas sur les longs textes (bug connu de Chrome).
    const parts = phrases(text);
    if (!parts.length) return;
    this.current = id;
    this.onState('speaking', id);
    // La voix suit la langue du texte, pas celle du site.
    const code = langue ?? LANGUES[langueTexte(text)]?.code ?? navigator.language ?? 'fr-FR', v = imposee ?? voixTelephone(code);
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance((code.startsWith('fr') ? prononcer(p) : p).slice(0, 280));
      u.lang = v?.lang ?? code; if (v) u.voice = v; u.rate = 1.02 * vitesse();
      u.onboundary = () => this.onBeat();
      u.onstart = () => this.onBeat();
      if (i === parts.length - 1) u.onend = () => { if (this.current === id) { this.current = null; this.finEssai?.(true); this.finEssai = null; this.onState('idle', id); } };
      u.onerror = () => { if (this.current === id) { this.current = null; this.finEssai?.(false); this.finEssai = null; this.onState('idle', id); } };
      speechSynthesis.speak(u);
    });
  }
  /** Voix naturelle : une phrase se prépare pendant que la précédente est lue. En cas d'échec, la voix du téléphone lit la suite. */
  async lireNaturelle(parts, id, voix, essai) {
    if (!parts.length) return;
    const jeton = this.lecture = {}, vivant = () => this.lecture === jeton;
    this.current = id; this.onState('speaking', id);
    const son = this.son ??= new Audio(), prep = (i) => (i < parts.length ? speak(voix.startsWith('fr') ? prononcer(parts[i]) : parts[i], voix, { vitesse: vitesse(), progress: essai?.progress }) : null)?.catch(() => null);
    let suivant = prep(0);
    for (let i = 0; i < parts.length; i++) {
      const wav = await suivant; if (!vivant()) return;
      suivant = prep(i + 1);
      const url = wav && URL.createObjectURL(wav);
      const lu = url && await new Promise((ok) => { this.finSon = () => ok(true); son.onended = () => ok(true); son.onerror = () => ok(false); son.ontimeupdate = () => this.onBeat(); son.src = url; son.play().catch(() => ok(false)); });
      if (url) URL.revokeObjectURL(url);
      if (!vivant()) return;
      if (!lu && essai) { this.stop(); return false; }
      if (!lu) { this.lecture = null; return this.lireTelephone(parts.slice(i).join(' '), id); }
    }
    this.lecture = null; this.current = null; this.onState('idle', id); return true;
  }
  stop() {
    this.finEssai?.(); this.finEssai = null;
    this.lecture = null; if (this.son) { this.son.pause(); this.finSon?.(); }
    const id = this.current;
    this.current = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (id) this.onState('idle', id);
  }
}
