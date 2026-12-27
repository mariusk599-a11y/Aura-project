// Console — assistant d'Aura : on lui parle ou on lui écrit. Il lit la console, jamais un compte administrateur ni une conversation.
import { Dictation } from '../src/voice.js';
import { voixTelephone } from '../src/langues.js';

const IDEES = ['Fais-moi le point', 'C’est quoi l’examen de nuit ?', 'Cherche passeport', 'Ouvre les réglages'];
export function assistant(el, { api, go, nom, transcrire }) {
  el.innerHTML = `<section class="card assistant"><h1>Assistant</h1><p class="muted">Parlez ou écrivez. Il fait le point, explique la console et trouve ce que vous cherchez.</p>
    <div class="row-gap" data-idees></div><ol class="as-fil" aria-live="polite"></ol>
    <form class="row-gap"><input id="asTexte" class="input grow" maxlength="300" autocomplete="off" aria-label="Votre demande" placeholder="Votre demande"><button type="button" class="btn" data-micro aria-pressed="false">Parler</button><button type="submit" class="btn primary">Envoyer</button></form><p class="small muted" role="status" data-etat></p></section>`;
  const fil = el.querySelector('.as-fil'), champ = el.querySelector('#asTexte'), micro = el.querySelector('[data-micro]'), etat = el.querySelector('[data-etat]'); let occupe = false;
  const bouton = (texte, clic, fort) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn small${fort ? ' primary' : ''}`; b.textContent = texte; b.onclick = clic; return b; };
  const ajouter = (texte, moi) => { const li = document.createElement('li'), p = document.createElement('p'); li.className = moi ? 'as-moi' : 'as-elle'; p.textContent = texte; li.append(p); fil.append(li); li.scrollIntoView({ block: 'nearest' }); return li; };
  const taire = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  const lire = (t) => { if (!('speechSynthesis' in window) || !el.isConnected) return; taire(); const u = new SpeechSynthesisUtterance(t), v = voixTelephone('fr-FR'); u.lang = 'fr-FR'; if (v) u.voice = v; speechSynthesis.speak(u); };
  async function demander(message, voix = false, accord = null) {
    if (occupe || !message.trim()) return; occupe = true; taire(); if (!accord) ajouter(message, true); etat.textContent = 'Je regarde…';
    try {
      const r = await api('assistant', { message: message.trim().slice(0, 300), accord }); if (!el.isConnected) return;
      const li = ajouter(r.texte);
      if (r.lignes?.length) { const ul = document.createElement('ul'); for (const l of r.lignes) { const x = document.createElement('li'), s = document.createElement('span'); s.textContent = l.texte; x.append(s); if (l.ecran) { const b = bouton('Ouvrir', () => go(l.ecran)); b.setAttribute('aria-label', `Ouvrir : ${nom(l.ecran)}`); x.append(b); } ul.append(x); } li.append(ul); }
      if (r.ecran) li.append(bouton(`Ouvrir « ${nom(r.ecran)} »`, () => go(r.ecran)));
      // L'accord se donne au doigt, jamais sur un mot entendu.
      if (r.confirmer) { const d = document.createElement('div'); d.className = 'row-gap'; d.append(bouton('Ouvrir ce compte', () => { if (occupe) return; d.remove(); demander(message, voix, r.confirmer); }, true), bouton('Annuler', () => { d.remove(); ajouter('D’accord, je ne l’ouvre pas.'); })); li.append(d); }
      li.scrollIntoView({ block: 'nearest' }); if (voix) lire([r.texte, ...(r.lignes ?? []).map((l) => l.texte)].join(' '));
      etat.textContent = '';
    } catch (e) { etat.textContent = e.message; } finally { occupe = false; }
  }
  const dictee = new Dictation({ peutTranscrire: () => true, transcribe: transcrire, onLevel: () => {}, onTemps: () => {},
    onText: (t, fini) => { if (fini && el.isConnected) demander(t, true); },
    onState: (s, m) => { const on = s === 'listening' || s === 'opening'; micro.textContent = on ? 'Terminer' : 'Parler'; micro.setAttribute('aria-pressed', String(on)); etat.textContent = m || (on ? 'Je vous écoute…' : s === 'transcribing' ? 'Je transcris…' : ''); } });
  micro.onclick = async () => { if (dictee.active) return dictee.stop(); if (occupe) return; taire(); try { await dictee.start({ silenceMs: 1500, courtMs: 2200, attenteMs: 15000, maxMs: 30000 }); } catch (e) { etat.textContent = e.message; } };
  el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const t = champ.value; champ.value = ''; demander(t); };
  for (const i of IDEES) el.querySelector('[data-idees]').append(bouton(i, () => demander(i)));
  // Écran quitté : le micro est rendu et la lecture s'arrête.
  const veille = new MutationObserver(() => { if (!el.isConnected) { veille.disconnect(); dictee.cancel(); taire(); } }); veille.observe(document.querySelector('#main'), { childList: true });
}
