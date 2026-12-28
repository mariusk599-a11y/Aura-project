// Console — assistant d'Aura : on lui parle ou on lui écrit. Il se souvient des échanges, propose des corrections, et ne change rien sans un appui de votre part.
import { Dictation } from '../src/voice.js';
import { voixTelephone } from '../src/langues.js';

const IDEES = ['Corrigeons ensemble', 'Fais-moi le point', 'C’est quoi l’examen de nuit ?', 'Cherche passeport'];
export function assistant(el, { api, go, nom, transcrire, depart = '' }) {
  el.innerHTML = `<section class="card assistant"><h1>Assistant</h1><p class="muted">Parlez ou écrivez. Il fait le point, explique la console et vous aide à corriger les réponses d’Aura. Vos échanges sont gardés 90 jours. Évitez d’y écrire un mot de passe.</p>
    <div class="row-gap" data-idees></div><ol class="as-fil" aria-live="polite"></ol>
    <form class="row-gap"><input id="asTexte" class="input grow" maxlength="1500" autocomplete="off" aria-label="Votre demande" placeholder="Votre demande"><button type="button" class="btn" data-micro aria-pressed="false">Parler</button><button type="submit" class="btn primary">Envoyer</button></form><p class="small muted" role="status" data-etat></p><p><button type="button" class="btn small" data-effacer hidden>Effacer l’historique</button></p></section>`;
  const fil = el.querySelector('.as-fil'), champ = el.querySelector('#asTexte'), micro = el.querySelector('[data-micro]'), etat = el.querySelector('[data-etat]'); const effacer = el.querySelector('[data-effacer]'); let occupe = false, cas = null;
  const bouton = (texte, clic, fort) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn small${fort ? ' primary' : ''}`; b.textContent = texte; b.onclick = clic; return b; };
  const ajouter = (texte, moi) => { const li = document.createElement('li'), p = document.createElement('p'); li.className = moi ? 'as-moi' : 'as-elle'; p.textContent = texte; li.append(p); fil.append(li); li.scrollIntoView({ block: 'nearest' }); return li; };
  const taire = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  const lire = (t) => { if (!('speechSynthesis' in window) || !el.isConnected) return; taire(); const u = new SpeechSynthesisUtterance(t), v = voixTelephone('fr-FR'); u.lang = 'fr-FR'; if (v) u.voice = v; speechSynthesis.speak(u); };
  const CHAMPS = { correction: [['question', 'Question concernée', 300, 2], ['formulations', 'Autres façons de la poser (une par ligne)', 1500, 3], ['consigne', 'Ce qu’Aura doit répondre ou respecter', 1500, 4]], programme: [['titre', 'Problème', 200, 2], ['detail', 'Ce qui s’est passé et ce qu’il faudrait', 3000, 4]], rien: [] };
  const TITRE = { correction: 'Correction proposée', programme: 'À réparer dans le programme', rien: 'Rien à corriger' };
  // Rien n'est enregistré sans cet appui ; chaque champ peut être changé avant.
  const carte = (p) => {
    const f = document.createElement('form'), t = document.createElement('h2'), bas = document.createElement('div'); f.className = 'as-carte'; t.textContent = TITRE[p.type]; f.append(t);
    if (p.type === 'programme') { const x = document.createElement('p'); x.className = 'small muted'; x.textContent = 'Une consigne ne suffit pas ici. Le problème sera noté dans la liste des réparations.'; f.append(x); }
    if (p.type === 'rien') { const x = document.createElement('p'); x.textContent = p.pourquoi || 'La réponse était bonne.'; f.append(x); }
    for (const [cle, nomChamp, max, lignes] of CHAMPS[p.type]) { const l = document.createElement('label'), z = document.createElement('textarea'); l.textContent = nomChamp; z.name = cle; z.className = 'textarea'; z.rows = lignes; z.maxLength = max; z.value = p[cle] ?? ''; z.required = cle !== 'formulations'; l.append(z); f.append(l); }
    bas.className = 'row-gap'; const ok = document.createElement('button'); ok.className = 'btn small primary'; ok.textContent = { correction: 'Enregistrer la correction', programme: 'Noter la réparation', rien: 'Classer, rien à faire' }[p.type];
    bas.append(ok, bouton('Ne pas garder', () => f.remove())); f.append(bas);
    f.onsubmit = async (e) => {
      e.preventDefault(); if (occupe) return; occupe = true; ok.disabled = true; const v = Object.fromEntries(new FormData(f));
      try {
        if (p.type === 'correction') await api('correction_enregistrer', { message_id: p.message_id, ...v });
        else { if (p.type === 'programme') await api('reparation_noter', { message_id: p.message_id, ...v }); if (p.message_id) await api('suivi_statut', { message_id: p.message_id, statut: 'ignoree' }); }
        const fait = document.createElement('p'); fait.setAttribute('role', 'status'); fait.textContent = { correction: 'Correction enregistrée. Aura la suit dans une minute environ.', programme: 'Problème noté dans la liste des réparations. Il n’est pas encore réparé.', rien: 'Classé.' }[p.type];
        const suite = bouton('Passer au suivant', () => { suite.remove(); demander('Suivant'); }); f.replaceChildren(fait, suite); etat.textContent = '';
        if (p.message_id === cas) cas = null;
      } catch (err) { etat.textContent = err.message; ok.disabled = false; } finally { occupe = false; }
    };
    return f;
  };
  const montrerCas = (li, c) => { const d = document.createElement('blockquote'), q = document.createElement('p'), r = document.createElement('p'); d.className = 'as-cas small'; q.textContent = `Question : ${c.question}`; r.textContent = `Réponse d’Aura : ${c.reponse}`; d.append(q, r); li.prepend(d); };
  async function demander(message, voix = false, accord = null) {
    if (occupe || !message.trim()) return; occupe = true; taire(); if (!accord) ajouter(message, true); etat.textContent = 'Je regarde…';
    try {
      const r = await api('assistant', { message: message.trim().slice(0, 1500), accord, cas }); if (!el.isConnected) return;
      const li = ajouter(r.texte); effacer.hidden = false;
      if (r.cas) { if (r.cas.id !== cas) montrerCas(li, r.cas); cas = r.cas.id; }
      if (r.lignes?.length) { const ul = document.createElement('ul'); for (const l of r.lignes) { const x = document.createElement('li'), s = document.createElement('span'); s.textContent = l.texte; x.append(s); if (l.ecran) { const b = bouton('Ouvrir', () => go(l.ecran)); b.setAttribute('aria-label', `Ouvrir : ${nom(l.ecran)}`); x.append(b); } ul.append(x); } li.append(ul); }
      if (r.ecran) li.append(bouton(`Ouvrir « ${nom(r.ecran)} »`, () => go(r.ecran)));
      if (r.proposition && CHAMPS[r.proposition.type]) li.append(carte(r.proposition));
      if (r.garde === false) li.append(Object.assign(document.createElement('p'), { className: 'small muted', textContent: 'Cet échange n’a pas pu être gardé dans l’historique.' }));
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
  effacer.onclick = async () => { if (occupe || !confirm('Effacer tous vos échanges avec l’assistant ? Les corrections déjà enregistrées restent.')) return; try { await api('assistant_effacer'); fil.replaceChildren(); effacer.hidden = true; cas = null; } catch (e) { etat.textContent = e.message; } };
  // Retour sur l'écran : la conversation reprend où elle en était. Une proposition non traitée reste proposée si elle est la dernière.
  (async () => {
    occupe = true; etat.textContent = 'Je retrouve nos échanges…';
    try {
      const l = await api('assistant_historique'); if (!el.isConnected || !Array.isArray(l)) return;
      l.forEach((m, i) => { const li = ajouter(m.texte, m.role === 'user'), d = m.detail; if (!d) return; if (d.cas && d.cas.id !== cas) { montrerCas(li, d.cas); cas = d.cas.id; } if (d.lignes?.length) { const ul = document.createElement('ul'); for (const x of d.lignes) { const y = document.createElement('li'); y.textContent = x.texte; ul.append(y); } li.append(ul); } if (i === l.length - 1 && d.proposition && CHAMPS[d.proposition.type]) li.append(carte(d.proposition)); });
      effacer.hidden = !l.length; etat.textContent = '';
    } catch { etat.textContent = 'Vos anciens échanges n’ont pas pu être relus. Vous pouvez quand même continuer.'; } finally { occupe = false; if (depart) demander(depart); }
  })();
  // Écran quitté : le micro est rendu et la lecture s'arrête.
  const veille = new MutationObserver(() => { if (!el.isConnected) { veille.disconnect(); dictee.cancel(); taire(); } }); veille.observe(document.querySelector('#main'), { childList: true });
}
