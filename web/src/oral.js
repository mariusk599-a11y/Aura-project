// Conversation orale avec Aura, mains libres :
//  - un seul micro reste ouvert (ecoute.js) : Aura détecte toute seule quand on parle, quand on a fini, et se tait dès qu'on lui coupe la parole ;
//  - ce qui est ajouté pendant qu'elle réfléchit complète la phrase ; « hm », un bruit ou son propre écho ne l'arrêtent pas ;
//  - micro coupé (bouton) : Aura n'écoute plus, on lui écrit et elle répond à voix haute ;
//  - Aura suit la langue parlée ; un mot isolé ne suffit pas à la faire changer de langue (décision prise par le serveur) ;
//  - la réponse est lue phrase par phrase, pendant qu'elle s'écrit ;
//  - si personne ne parle au début, Aura salue la première ;
//  - la voix passe par le moteur audio du navigateur, débloqué au moment où l'on ouvre la conversation (iPhone compris).
import { acquiesce, demandeSilence, estEcho, ouvrirEcoute } from './ecoute.js';
import { niveauVisible } from './micro.js';
import { inachevee, langueTexte, phrases, prononcer, recoller, voixTelephone } from './langues.js';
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

const francais = (texte, langue) => (langueTexte(texte) ?? langue) === 'french';

/**
 * Ouvre la conversation (à appeler pendant un toucher : c'est ce qui autorise le son et le micro).
 * ask(text, opts, onPartiel) → promesse du texte de la réponse ; transcribe(file, langue, contexte) → { text, language, code, sure, incertaine }.
 */
export function openOral({ ask, transcribe, toast, name = '' }) {
  const saved = JSON.parse(localStorage.getItem('aura-oral') || '{}');
  // Le site est en français : on commence en français, puis Aura suit la langue réellement parlée, pas celle du téléphone.
  const st = { lang: 'french', tone: saved.tone ?? 'amical', phase: 'idle', gen: 0, closed: false, natural: new Set(), brut: false, sansMicro: saved.sansMicro === true, sobre: false, echos: 0, muets: 0, voice: null, stopVoice: null };
  const save = () => localStorage.setItem('aura-oral', JSON.stringify({ tone: st.tone, lent: saved.lent, sansMicro: st.sansMicro }));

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
      <button type="button" class="btn small oral-mic" data-o="micro" aria-pressed="false"></button>
      <button type="button" class="icon-btn oral-close" data-o="close" aria-label="Terminer la conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <button type="button" class="oral-orb" data-o="orb" aria-label="Mettre en pause"><span class="oral-core"></span><span class="oral-ring"></span><span class="oral-ring r2"></span></button>
    <p class="oral-state" aria-live="polite"></p>
    <p class="oral-you"></p>
    <p class="oral-aura"></p>
    <div class="oral-meter" aria-hidden="true"><span></span></div>
    <p class="oral-hint small"></p>
    <form class="oral-ecrire" hidden><input class="input" type="text" maxlength="2000" aria-label="Écrire à Aura" placeholder="Votre message" autocomplete="off" enterkeyhint="send"><button type="submit" class="btn primary">Envoyer</button></form>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const TXT = { opening: '', listening: 'Je vous écoute', hearing: 'Je vous écoute', thinking: '', speaking: 'Parlez pour m’interrompre', muet: 'Micro coupé : Aura ne vous écoute pas', paused: 'En pause', error: '' };
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg> Pause', REPRENDRE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg> Reprendre';
  let ecoute = null;
  const phase = (p, msg) => { $('.oral-pause').innerHTML = p === 'paused' || p === 'error' ? REPRENDRE : PAUSE; st.phase = p; el.dataset.phase = p; if (p === 'speaking' && st.sobre) fermerMicro(); ecoute?.garde(p === 'speaking'); $('.oral-state').textContent = msg ?? (p === 'speaking' && (st.sansMicro || !ecoute) ? 'Touchez pour m’interrompre' : TXT[p]) ?? ''; $('[data-o="orb"]').setAttribute('aria-label', p === 'speaking' ? 'Couper la parole à Aura' : p === 'paused' ? 'Reprendre la conversation' : p === 'thinking' ? 'Aura prépare sa réponse' : 'Mettre en pause'); };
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
    const guard = setTimeout(() => { st.stopVoice = null; level(0); done(); }, 2500 + text.split(/\s+/).length * 450 / vitesse());
    st.stopVoice = () => { clearTimeout(guard); speechSynthesis.cancel(); done(); };
    parts.forEach((p) => { const u = new SpeechSynthesisUtterance(p.slice(0, 280)); u.lang = v?.lang ?? L.code; if (v) u.voice = v; u.rate = vitesse(); u.onboundary = () => level(0.12); u.onend = u.onerror = () => { if (--left <= 0) { clearTimeout(guard); st.stopVoice = null; level(0); done(); } }; speechSynthesis.speak(u); });
  });
  /**
   * Lit une réponse phrase par phrase, même si elle n'est pas finie : `ajouter(texte)` reçoit tout le texte connu,
   * `finir(texte)` le texte définitif. Chaque phrase est lue avec la voix de SA langue (utile pour une traduction).
   */
  const lecteur = (gen, lang) => {
    const file = [], sons = new Map(), dites = [], naturelle = st.natural.has(voiceId(lang)) && !saved.lent; let vues = 0, clos = false, reveil = null, tenu = false, cours = '';
    const vivant = () => gen === st.gen && !st.closed && !coupe; let coupe = false;
    const bouger = () => { reveil?.(); reveil = null; };
    const ajouter = (texte, fin = false) => {
      if (!vivant()) return;
      const p = phrases(toSpeech(texte)), pretes = fin ? p.length : p.length - 1;   // la dernière phrase peut encore s'allonger
      while (vues < pretes) file.push(p[vues++]);
      $('.oral-aura').textContent = toSpeech(texte); bouger();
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
        if (wav) await playWav(wav); else await phoneVoice(francais(ph, l ?? lang) ? prononcer(ph) : ph, l && LANGS[l] ? l : lang);
        if (tenu) { file.unshift(ph); continue; }   // coupée par un bruit : la phrase sera redite
        dites.push(ph); cours = '';
      }
    })();
    let annoncer; const coupee = new Promise((ok) => { annoncer = ok; });
    const couper = st.couper = () => { coupe = true; bouger(); annoncer(); };
    const silence = () => { st.stopVoice?.(); st.stopVoice = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); };
    return { coupee, ajouter, suspendre: () => { if (tenu) return; tenu = true; silence(); }, reprendre: () => { tenu = false; bouger(); }, get tenu() { return tenu; },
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
    if (ecoute || st.sansMicro) return;
    if (typeof MediaRecorder === 'undefined') throw new Error('La conversation orale n’est pas disponible sur ce navigateur. Essayez Chrome.');
    const e = await ouvrirEcoute({ brut: st.brut, echo: st.echo, muetMs,
      onNiveau: (v, thr) => { if (st.phase === 'speaking' || e_fini()) return; const n = niveauVisible(v, thr || 0.005); level(n / 6); meter(n); },
      onDebut: () => { if (st.phase === 'listening') { $('.oral-hint').textContent = ''; phase('hearing'); } sonner(); },
      onParole: sonner,
      onPhrase: (son) => { if (son) { st.muets = 0; recu.push(son); } sonner(); },
      onMuet: () => {   // micro muet : l'autre réglage est essayé ; s'il se tait après qu'Aura a parlé, il sera rouvert à chaque fois
        console.info('aura-micro', ecoute?.niveau.toFixed(4), ecoute?.moteur);
        if (st.entendu) st.sobre = true;
        st.muets++; st.brut = !st.brut; fermerMicro(); sonner();
      } });
    if (gen !== st.gen || st.closed || st.sansMicro || ecoute) return e.fermer();
    ecoute = e;
  };
  const e_fini = () => st.closed || !ecoute;
  /** Attend une phrase de la personne (ou un texte écrit) ; null si elle ne dit rien pendant `ms`. */
  const entendre = async (ms, gen) => {
    let fin = performance.now() + ms, muet = false, ouvertures = 0;
    for (;;) {
      if (gen !== st.gen || st.closed) return null;
      if (recu.length) { const s = recu.shift(); st.entendu ||= s instanceof Blob; return s; }
      if (st.sansMicro) { if (!muet) { muet = true; phase('muet'); } await evenement(3600000); continue; }
      if (muet) { muet = false; fin = performance.now() + ms; }
      if (!ecoute) {
        await ouvrir(gen, ouvertures++ ? 0 : 2000); if (gen !== st.gen || st.closed) return null; if (!ecoute) continue;
        if (ouvertures === 1) fin = performance.now() + ms;   // le temps d'ouverture du micro ne compte pas
        $('.oral-hint').textContent = st.muets < 3 ? '' : 'Votre micro ne transmet aucun son. Fermez les autres applications qui l’utilisent.';
      }
      const p = ecoute.parle ? 'hearing' : 'listening'; if (st.phase !== p) phase(p);
      const reste = fin - performance.now(); if (!ecoute.parle && reste <= 0) return null;
      await evenement(ecoute.parle ? 500 : reste);
    }
  };

  // ---------------------------------------------------------------- boucle de conversation
  /** Son ou texte écrit → { text, … }. Une coupure passagère : un second essai. */
  const comprendre = async (son, gen, avant = '') => {
    if (son.ecrit) return { text: son.ecrit, sure: false, ecrit: true };
    const code = LANGS[st.lang].code.slice(0, 2), c = `${st.dit ?? ''} ${avant}`.trim().slice(-400);
    return transcribe(son, code, c).catch(async () => { await new Promise((ok) => setTimeout(ok, 2500)); return gen === st.gen && !st.closed ? transcribe(son, code, c) : null; });
  };
  /**
   * Aura prépare puis lit une réponse, sans cesser d'écouter. Dès qu'une voix est entendue, elle se tait ; ce qui a été dit décide de la suite :
   * bruit, « hm » ou écho → elle reprend sa phrase ; « attends » → elle écoute ; autre chose → { suite } (à ajouter à la question si rien n'a encore été dit).
   */
  const repondre = async (gen, lang, demander) => {
    const alive = () => gen === st.gen && !st.closed, voix = lecteur(gen, lang); let issue = null;
    const lecture = (async () => { const t = await demander(voix); issue ??= alive() ? null : {}; if (issue) return; await voix.finir(t); issue ??= { fini: true }; })();
    lecture.catch((e) => { issue ??= { erreur: e }; }).finally(sonner);
    voix.coupee.then(() => { issue ??= { coupee: true }; sonner(); });
    if (!st.sobre) ouvrir(gen).catch(() => {});
    try {
      while (alive() && !issue) {
        if (recu.length) {
          const son = recu.shift(); if (!son.ecrit && !voix.tenu) voix.suspendre();
          const r = await comprendre(son, gen).catch(() => null), t = (r?.text ?? '').trim(); if (!alive()) break;
          const echo = !son.ecrit && estEcho(t, voix.dit); if (echo) { ecoute?.apprendre(); if (++st.echos >= 3) st.sobre = true; }   // ce téléphone laisse passer la voix d'Aura
          if (issue?.erreur) break;
          if (!t || echo || !son.ecrit && acquiesce(t)) { if (!ecoute?.confirme && !recu.length) { if (!voix.dit) phase('thinking'); voix.reprendre(); } continue; }
          return { dit: voix.dit, ...(demandeSilence(t) ? { silence: true } : { suite: { r, t } }) };
        }
        if (ecoute?.confirme && !voix.tenu) { voix.suspendre(); phase('hearing'); }
        else if (voix.tenu && !ecoute?.parle) { if (!voix.dit) phase('thinking'); voix.reprendre(); }
        await evenement(400);
      }
      if (issue?.erreur) throw issue.erreur;
      return { ...issue, dit: voix.dit };
    } finally { voix.couper(); }
  };

  const loop = async () => {
    const gen = ++st.gen; const alive = () => !st.closed && gen === st.gen;
    let quiet = 0, enMain = null, debut = '', interrompu = ''; recu.length = 0; st.muets = 0;
    try {
      while (alive()) {
        if (!enMain) {
          if (st.phase !== 'hearing') phase(st.sansMicro ? 'muet' : 'opening'); $('.oral-you').textContent = '';
          const son = await entendre(st.greeted ? 9000 : 3500, gen);
          if (!alive()) return;
          if (!son) {
            if (!st.greeted) { st.greeted = true; const s = await repondre(gen, st.lang, async () => greeting(st.lang, name)); if (!alive()) return; enMain = s.suite ?? null; continue; }
            if (++quiet >= 4) { fermerMicro(); phase('paused'); return; }
            continue;
          }
          phase('thinking'); const r = await comprendre(son, gen); if (!alive()) return;
          enMain = { r, t: (r?.text ?? '').trim() };
        }
        st.greeted = true; quiet = 0;
        let { r, t: heard } = enMain, incertaine = Boolean(r?.incertaine); const remplace = Boolean(debut); enMain = null;
        if (debut) { heard = heard ? recoller(debut, heard) : debut; debut = ''; }
        // Elle parle déjà de nouveau, ou cherche ses mots (« je voudrais aller à… ») : on la laisse finir au lieu de répondre à une demi-phrase.
        for (let k = 0; k < 6 && !r?.ecrit && (recu.length || ecoute?.confirme || heard && inachevee(heard)); k++) {
          if (heard) $('.oral-you').textContent = `${heard.replace(/[\s.…,]+$/, '')}…`;
          const son = await entendre(3000, gen); if (!alive()) return;
          if (!son) break;
          phase('thinking'); const suite = await comprendre(son, gen, heard); if (!alive()) return;
          const t = suite?.text?.trim(); if (!t) break;
          heard = heard ? recoller(heard, t) : t; r = suite; incertaine ||= Boolean(suite.incertaine);
        }
        if (!heard) { $('.oral-hint').textContent = 'Je n’ai pas bien compris. Vous pouvez répéter ?'; continue; }
        $('.oral-hint').textContent = '';
        let lang = st.lang;
        if (r?.language && (LANGS[r.language] || r.code)) { LANGS[r.language] ??= { code: r.code, voices: [] }; lang = r.language; }
        if (r?.sure !== false && lang !== st.lang) { st.lang = lang; warm(voiceId()); }
        $('.oral-you').textContent = heard; $('.oral-aura').textContent = ''; phase('thinking');
        const opts = { voice: true, ...(incertaine ? { mal_entendu: true } : {}), ...(remplace ? { remplace: true } : {}), ...(interrompu ? { interrompu: interrompu.slice(-500) } : {}), tone: st.tone, ...(LANGS[lang].name && !r?.ecrit ? { lang: LANGS[lang].name } : {}) };
        interrompu = '';
        const s = await repondre(gen, lang, (voix) => ask(heard, opts, (t, fin) => { if (alive()) voix.ajouter(t, fin); }));
        if (!alive()) return;
        st.dit = `${heard} ${s.dit}`.slice(-400);
        if (s.fini) continue;
        if (s.dit) interrompu = s.dit; else if (s.suite) debut = heard;   // rien n'avait été dit : c'est la suite de la même phrase
        enMain = s.suite ?? null;
      }
    } catch (e) { if (alive()) { fermerMicro(); phase('error', e.message); toast?.(e.message, true); } }
  };
  const peindreMicro = () => {
    const b = $('.oral-mic'); b.setAttribute('aria-pressed', String(st.sansMicro));
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3${st.sansMicro ? 'M4 4l16 16' : ''}"/></svg> ${st.sansMicro ? 'Activer le micro' : 'Couper le micro'}`;
    $('.oral-ecrire').hidden = !st.sansMicro;
  };
  peindreMicro();
  $('.oral-ecrire').addEventListener('submit', (e) => {
    e.preventDefault(); const c = $('.oral-ecrire input'), t = c.value.trim(); if (!t) return;
    c.value = ''; if (st.phase === 'paused' || st.phase === 'error') loop(); recu.push({ ecrit: t }); sonner();
  });

  const close = () => {
    st.closed = true; st.gen++; stopSpeaking();
    fermerMicro(); sonner(); ac.close().catch(() => {});
    el.remove(); document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-o]'); if (!b) return;
    if (b.dataset.o === 'close') return close();
    if (b.dataset.o === 'pause') { if (st.phase === 'paused') return loop(); st.gen++; stopSpeaking(); fermerMicro(); sonner(); return phase('paused'); }
    if (b.dataset.o === 'micro') { st.sansMicro = !st.sansMicro; save(); peindreMicro(); if (st.sansMicro) { fermerMicro(); recu.length = 0; } else if (st.phase === 'paused' || st.phase === 'error') return loop(); else if (!st.sobre && st.phase !== 'muet') ouvrir(st.gen).catch(() => {}); return sonner(); }
    if (b.dataset.o !== 'orb') return;
    ac.resume().catch(() => {});
    if (st.phase === 'speaking') return stopSpeaking();   // on coupe la parole : Aura écoute aussitôt
    if (st.phase === 'paused' || st.phase === 'error' || st.phase === 'idle') return loop();
    if (st.phase === 'listening' || st.phase === 'hearing') return ecoute?.toucher();   // « j'ai fini » : envoi immédiat
  });
  el.addEventListener('change', (e) => { if (e.target.dataset.o === 'tone') { st.tone = e.target.value; save(); } });
  loop();
  return { close };
}
