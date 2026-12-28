// Console — assistant d'Aura : on lui parle ou on lui écrit. Il se souvient des échanges, propose des corrections, et ne change rien sans un appui de votre part.
import { Dictation } from '../src/voice.js';
import { voixTelephone } from '../src/langues.js';

const IDEES = ['Corrigeons ensemble', 'Fais-moi le point', 'C’est quoi l’examen de nuit ?', 'Cherche passeport'];
export function assistant(el, { api, go, nom, transcrire, depart = '' }) {
  el.innerHTML = `<section class="card assistant"><h1>Assistant</h1><p class="muted">Il fait le point, explique la console et vous aide à corriger les réponses d’Aura. Rien ne change sans votre accord.</p>
    <div class="as-idees" data-idees></div><p class="as-avant" hidden></p><ol class="as-fil" aria-live="polite"></ol>
    <form class="as-saisie"><input id="asTexte" class="input grow" maxlength="1500" autocomplete="off" aria-label="Votre demande" placeholder="Votre demande"><button type="button" class="btn" data-micro aria-pressed="false">Parler</button><button type="submit" class="btn primary">Envoyer</button><p class="small muted" role="status" data-etat></p></form><p class="small muted as-pied">Vos échanges sont gardés 90 jours. N’y écrivez jamais un mot de passe. <button type="button" class="link-btn" data-effacer hidden>Effacer l’historique</button></p></section>`;
  const fil = el.querySelector('.as-fil'), champ = el.querySelector('#asTexte'), micro = el.querySelector('[data-micro]'), etat = el.querySelector('[data-etat]'); const effacer = el.querySelector('[data-effacer]'); let occupe = false, cas = null, casQuestion = '';
  const bouton = (texte, clic, fort) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn small${fort ? ' primary' : ''}`; b.textContent = texte; b.onclick = clic; return b; };
  const ajouter = (texte, moi) => { const li = document.createElement('li'), p = document.createElement('p'); li.className = moi ? 'as-moi' : 'as-elle'; p.textContent = texte; li.append(p); fil.append(li); li.scrollIntoView({ block: 'nearest' }); return li; };
  // Texte d'une réponse d'Aura montré sans ses signes de mise en forme.
  const net = (t) => String(t ?? '').replace(/```\w*/g, ' ').replace(/\*\*|__|`/g, '').replace(/(^|\s)#{1,6}\s/g, '$1').replace(/\|[\s|:-]*\|/g, ' · ').replace(/\s*\|\s*/g, ' ').replace(/\s-{3,}\s/g, ' ').replace(/\s+/g, ' ').trim();
  const taire = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  const lire = (t) => { if (!('speechSynthesis' in window) || !el.isConnected) return; taire(); const u = new SpeechSynthesisUtterance(t), v = voixTelephone('fr-FR'); u.lang = 'fr-FR'; if (v) u.voice = v; speechSynthesis.speak(u); };
  const IDEALE = ['ideale', 'La bonne réponse, celle qu’Aura aurait dû donner', 700, 5];
  const CHAMPS = { correction: [IDEALE, ['question', 'Question concernée', 300, 2], ['formulations', 'Autres façons de la poser (une par ligne)', 1500, 3], ['consigne', 'La règle à retenir', 750, 3]], programme: [IDEALE, ['titre', 'Problème', 200, 1], ['detail', 'Ce qui s’est passé et ce qu’il faudrait', 3000, 4]], rien: [] };
  const TITRE = { correction: 'Correction proposée', programme: 'À réparer dans le programme', rien: 'Rien à corriger' };
  // Rien n'est enregistré sans cet appui ; chaque champ peut être changé avant.
  const carte = (p, sources) => {
    const f = document.createElement('form'), t = document.createElement('h2'), bas = document.createElement('div'); f.className = 'as-carte'; t.textContent = TITRE[p.type]; f.append(t);
    if (p.type === 'programme') { const x = document.createElement('p'); x.className = 'small muted'; x.textContent = 'Aura n’apprend rien de cette note : elle sert à réparer le programme.'; f.append(x); }
    if (p.type === 'correction' && !sources?.length) { const x = document.createElement('p'); x.className = 'small muted'; x.textContent = 'Aucune page n’a été consultée : relisez les noms, les dates et les chiffres avant d’enregistrer.'; f.append(x); }
    if (p.type === 'rien') { const x = document.createElement('p'); x.textContent = p.pourquoi || 'La réponse était bonne.'; f.append(x); }
    for (const [cle, nomChamp, max, lignes] of CHAMPS[p.type]) { const l = document.createElement('label'), z = document.createElement('textarea'); l.textContent = nomChamp; z.name = cle; z.className = 'textarea'; z.rows = lignes; z.maxLength = max; z.value = p[cle] ?? ''; z.required = cle !== 'formulations' && !(cle === 'ideale' && p.type === 'programme'); l.append(z); f.append(l); }
    bas.className = 'row-gap'; const ok = document.createElement('button'); ok.className = 'btn small primary'; ok.textContent = { correction: 'Enregistrer la correction', programme: 'Noter la réparation', rien: 'Classer, rien à faire' }[p.type];
    bas.append(ok, bouton('Ne pas garder', () => { ranger(); if (cas) fil.lastElementChild?.append(suite()); })); f.append(bas);
    f.onsubmit = async (e) => {
      e.preventDefault(); if (occupe) return; occupe = true; ok.disabled = true; const { ideale, ...v } = Object.fromEntries(new FormData(f)), cible = p.type === 'correction' ? 'consigne' : 'detail'; if (ideale?.trim()) v[cible] = `${v[cible]}\nRéponse attendue : ${ideale.trim()}`;
      try {
        if (p.type === 'correction') await api('correction_enregistrer', { message_id: p.message_id, ...v });
        else { if (p.type === 'programme') await api('reparation_noter', { message_id: p.message_id, ...v }); if (p.message_id) await api('suivi_statut', { message_id: p.message_id, statut: 'ignoree' }); }
        const fait = document.createElement('p'); fait.setAttribute('role', 'status'); fait.textContent = { correction: 'Correction enregistrée. Aura la suit dans une minute environ.', programme: 'Problème noté dans la liste des réparations. Il n’est pas encore réparé.', rien: 'Classé.' }[p.type];
        f.dataset.fait = ''; f.replaceChildren(fait); ranger(); f.after(suite());
        if (p.type === 'correction') verifier(f, v.question, casQuestion); etat.textContent = '';
        if (p.message_id === cas) cas = null;
      } catch (err) { etat.textContent = err.message; ok.disabled = false; } finally { occupe = false; }
    };
    return f;
  };
  // Une correction ne sert que si elle se déclenche : on l'essaie aussitôt sur la question corrigée et sur la phrase d'origine.
  const verifier = async (zone, question, origine) => {
    const p = document.createElement('p'); p.className = 'small'; p.setAttribute('role', 'status'); p.textContent = 'Je vérifie qu’Aura va la suivre…'; zone.append(p);
    try {
      const essais = await Promise.all([...new Set([question, origine].filter((q) => q?.trim().length >= 3))].map(async (q) => [q, (await api('correction_essai', { question: q })).correction?.question === question])), non = essais.filter(([, ok]) => !ok).map(([q]) => `« ${net(q).slice(0, 120)} »`);
      p.textContent = non.length ? `Attention : la correction ne se déclenche pas pour ${non.join(' ni ')}. Ajoutez cette phrase aux « autres façons de la poser », dans « À améliorer ».` : 'Vérifié : la correction se déclenche bien pour cette question.';
    } catch { p.textContent = 'La correction est enregistrée, mais je n’ai pas pu vérifier qu’elle se déclenche.'; }
  };
  const montrerSources = (li, l) => { const p = document.createElement('p'); p.className = 'small as-sources'; p.append('Pages consultées : '); for (const [i, s] of l.filter((x) => /^https:\/\//.test(x.url)).entries()) { const a = document.createElement('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = s.titre || s.url; if (i) p.append(' · '); p.append(a); } li.append(p); };
  const montrerCas = (li, c) => {
    casQuestion = net(c.question);
    const d = document.createElement('blockquote'), h = document.createElement('p'), e = document.createElement('dl'); d.className = 'as-cas'; h.className = 'as-cas-haut small muted';
    h.textContent = ['Réponse à revoir', c.place && `${c.place} sur ${c.total}`, c.signal].filter(Boolean).join(' · '); d.append(h);
    for (const [nomPart, t] of [['Question', c.question], ['Réponse d’Aura', c.reponse], ['Message suivant', c.apres]]) if (t) {
      const q = document.createElement('dt'), v = document.createElement('dd'), propre = net(t); q.textContent = nomPart; v.textContent = propre; e.append(q, v);
      if (propre.length > 260) { v.className = 'as-coupe'; const plus = bouton('Lire la suite', () => { const ouvert = v.classList.toggle('as-coupe'); plus.textContent = ouvert ? 'Lire la suite' : 'Réduire'; plus.setAttribute('aria-expanded', String(!ouvert)); }); plus.className = 'link-btn'; plus.setAttribute('aria-expanded', 'false'); const z = document.createElement('dd'); z.append(plus); e.append(z); }
    }
    d.append(e); li.prepend(d);
  };
  // Une seule proposition à la fois : celle d'un cas quitté ne peut plus être enregistrée par erreur.
  const ranger = () => fil.querySelectorAll('.as-carte:not([data-fait]), [data-suite]').forEach((x) => x.remove());
  const suite = () => { const b = bouton('Passer au suivant', () => demander('Suivant')); b.dataset.suite = ''; return b; };
  async function demander(message, voix = false, accord = null) {
    if (occupe || !message.trim()) return; occupe = true; taire(); if (!accord) ajouter(message, true); etat.textContent = 'Je regarde…';
    try {
      const r = await api('assistant', { message: message.trim().slice(0, 1500), accord, cas }); if (!el.isConnected) return;
      ranger(); const li = ajouter(r.texte); effacer.hidden = false;
      if (r.cas) { if (r.cas.id !== cas) montrerCas(li, r.cas); cas = r.cas.id; }
      if (r.sources?.length) montrerSources(li, r.sources);
      if (r.lignes?.length) { const ul = document.createElement('ul'); for (const l of r.lignes) { const x = document.createElement('li'), s = document.createElement('span'); s.textContent = l.texte; x.append(s); if (l.ecran) { const b = bouton('Ouvrir', () => go(l.ecran)); b.setAttribute('aria-label', `Ouvrir : ${nom(l.ecran)}`); x.append(b); } ul.append(x); } li.append(ul); }
      if (r.ecran) li.append(bouton(`Ouvrir « ${nom(r.ecran)} »`, () => go(r.ecran)));
      if (r.proposition && CHAMPS[r.proposition.type]) li.append(carte(r.proposition, r.sources)); else if (r.cas) li.append(suite());
      if (r.garde === false) li.append(Object.assign(document.createElement('p'), { className: 'small muted', textContent: 'Cet échange n’a pas pu être gardé dans l’historique.' }));
      // L'accord se donne au doigt, jamais sur un mot entendu.
      if (r.confirmer) { const d = document.createElement('div'); d.className = 'row-gap'; d.append(bouton('Ouvrir ce compte', () => { if (occupe) return; d.remove(); demander(message, voix, r.confirmer); }, true), bouton('Annuler', () => { d.remove(); ajouter('D’accord, je ne l’ouvre pas.'); })); li.append(d); }
      li.scrollIntoView({ block: li.offsetHeight > innerHeight / 2 ? 'start' : 'nearest' }); if (voix) lire([r.texte, ...(r.lignes ?? []).map((l) => l.texte)].join(' '));
      etat.textContent = '';
    } catch (e) { etat.textContent = e.message; } finally { occupe = false; }
  }
  const dictee = new Dictation({ peutTranscrire: () => true, transcribe: transcrire, onLevel: () => {}, onTemps: () => {},
    onText: (t, fini) => { if (fini && el.isConnected) demander(t, true); },
    onState: (s, m) => { const on = s === 'listening' || s === 'opening'; micro.textContent = on ? 'Terminer' : 'Parler'; micro.setAttribute('aria-pressed', String(on)); etat.textContent = m || (on ? 'Je vous écoute…' : s === 'transcribing' ? 'Je transcris…' : ''); } });
  micro.onclick = async () => { if (dictee.active) return dictee.stop(); if (occupe) return; taire(); try { await dictee.start({ silenceMs: 1500, courtMs: 2200, attenteMs: 15000, maxMs: 30000 }); } catch (e) { etat.textContent = e.message; } };
  el.querySelector('form').onsubmit = (e) => { e.preventDefault(); const t = champ.value; champ.value = ''; demander(t); };
  for (const i of IDEES) el.querySelector('[data-idees]').append(bouton(i, () => demander(i)));
  effacer.onclick = async () => { if (occupe || !confirm('Effacer tous vos échanges avec l’assistant ? Les corrections déjà enregistrées restent.')) return; try { await api('assistant_effacer'); fil.replaceChildren(); el.querySelector('.as-avant').hidden = true; effacer.hidden = true; cas = null; } catch (e) { etat.textContent = e.message; } };
  // Retour sur l'écran : la conversation reprend où elle en était. Une proposition non traitée reste proposée si elle est la dernière.
  (async () => {
    occupe = true; etat.textContent = 'Je retrouve nos échanges…';
    try {
      const l = await api('assistant_historique'); if (!el.isConnected || !Array.isArray(l)) return;
      l.forEach((m, i) => { const li = ajouter(m.texte, m.role === 'user'), d = m.detail; if (!d) return; if (d.cas && d.cas.id !== cas) { montrerCas(li, d.cas); cas = d.cas.id; } if (d.sources?.length) montrerSources(li, d.sources); if (d.lignes?.length) { const ul = document.createElement('ul'); for (const x of d.lignes) { const y = document.createElement('li'); y.textContent = x.texte; ul.append(y); } li.append(ul); } if (i === l.length - 1) { if (d.proposition && CHAMPS[d.proposition.type]) li.append(carte(d.proposition, d.sources)); else if (d.cas) li.append(suite()); } });
      // Les anciens échanges restent repliés : on revient sur le dernier.
      const vieux = [...fil.children].slice(0, -4); if (vieux.length) { for (const v of vieux) v.hidden = true; const z = el.querySelector('.as-avant'), b = bouton(`Voir les ${vieux.length} messages précédents`, () => { for (const v of vieux) v.hidden = false; z.hidden = true; }); b.className = 'link-btn'; z.replaceChildren(b); z.hidden = false; }
      effacer.hidden = !l.length; etat.textContent = ''; fil.lastElementChild?.scrollIntoView({ block: 'start' });
    } catch { etat.textContent = 'Vos anciens échanges n’ont pas pu être relus. Vous pouvez quand même continuer.'; } finally { occupe = false; if (depart) demander(depart); }
  })();
  // Écran quitté : le micro est rendu et la lecture s'arrête.
  const veille = new MutationObserver(() => { if (!el.isConnected) { veille.disconnect(); dictee.cancel(); taire(); } }); veille.observe(document.querySelector('#main'), { childList: true });
}
