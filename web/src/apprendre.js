// Mode Apprendre : une leçon adaptée à l'âge, un quiz corrigé question par question, le suivi des progrès
// et la révision des erreurs (nouvelle explication, nouvelles questions sur les notions ratées).
import { esc } from './markdown.js';

export const NIVEAUX = [['6-8', 'Enfant (6-8 ans)'], ['9-12', 'Enfant (9-12 ans)'], ['college', 'Collège'], ['lycee', 'Lycée'], ['adulte', 'Adulte'], ['expert', 'Approfondi']];
const LANGUES = ['français', 'anglais', 'espagnol', 'portugais', 'arabe', 'swahili', 'allemand', 'italien', 'néerlandais', 'chinois', 'russe', 'turc'];
const LANG_CODE = { français: 'fr', anglais: 'en', espagnol: 'es', portugais: 'pt', arabe: 'ar', swahili: 'sw', allemand: 'de', italien: 'it', néerlandais: 'nl', chinois: 'zh', russe: 'ru', turc: 'tr' };
const IDEES = { '6-8': ['Pourquoi le ciel est bleu', 'Les dinosaures', 'Le cycle de l’eau'], '9-12': ['Les planètes du système solaire', 'Les fractions', 'Le corps humain'], college: ['La photosynthèse', 'Le théorème de Pythagore', 'La Révolution française'], lycee: ['Les fonctions dérivées', 'La mondialisation', 'L’ADN'], adulte: ['Comprendre l’inflation', 'Bien gérer son budget', 'Comment fonctionne l’IA'], expert: ['La mécanique quantique', 'La politique monétaire', 'Les réseaux de neurones'] };

export function renderApprendre(body, { backend, toast, prefill = '' }) {
  const saved = JSON.parse(localStorage.getItem('aura-apprendre') || '{}');
  const st = { sujet: prefill, niveau: saved.niveau ?? 'adulte', langue: saved.langue ?? 'français', lecon: null, i: 0, score: 0, erreurs: [], revision: false };
  const save = () => localStorage.setItem('aura-apprendre', JSON.stringify({ niveau: st.niveau, langue: st.langue }));
  const stopVoice = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };

  const accueil = async () => {
    stopVoice();
    body.innerHTML = `
      <p class="small muted">Choisissez un sujet : Aura prépare une leçon à votre niveau, puis un petit quiz pour vérifier que tout est compris.</p>
      <form id="apForm">
        <div class="field"><label for="apSujet">Que voulez-vous apprendre ?</label><input id="apSujet" class="input" maxlength="300" required value="${esc(st.sujet)}" placeholder="Ex. : les volcans, les fractions, l’inflation…"></div>
        <div class="ap-idees" id="apIdees"></div>
        <div class="row-gap">
          <label class="small">Niveau <select id="apNiveau" class="select" style="width:auto">${NIVEAUX.map(([v, l]) => `<option value="${v}" ${v === st.niveau ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="small">Langue <select id="apLangue" class="select" style="width:auto">${LANGUES.map((l) => `<option ${l === st.langue ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <button class="btn primary" type="submit" style="margin-top:12px">📚 Préparer ma leçon</button>
      </form>
      <div id="apMsg" class="small" aria-live="polite"></div>
      <h3>Mes progrès</h3><div id="apProgres"><p class="small muted">Chargement…</p></div>`;
    const idees = () => { body.querySelector('#apIdees').innerHTML = (IDEES[st.niveau] ?? []).map((t) => `<button type="button" class="example small" data-idee="${esc(t)}">${esc(t)}</button>`).join(''); };
    idees();
    body.querySelector('#apNiveau').onchange = (e) => { st.niveau = e.target.value; save(); idees(); };
    body.querySelector('#apLangue').onchange = (e) => { st.langue = e.target.value; save(); };
    body.querySelector('#apIdees').onclick = (e) => { const b = e.target.closest('[data-idee]'); if (b) body.querySelector('#apSujet').value = b.dataset.idee; };
    body.querySelector('#apForm').onsubmit = (e) => { e.preventDefault(); st.sujet = body.querySelector('#apSujet').value.trim(); preparer({ action: 'lecon', sujet: st.sujet, niveau: st.niveau, langue: st.langue }); };
    try {
      const rows = await backend.progres();
      const box = body.querySelector('#apProgres'); if (!box) return;
      if (!rows.length) { box.innerHTML = '<p class="small muted">Vos leçons et vos scores apparaîtront ici.</p>'; return; }
      const fait = rows.length, moy = Math.round(rows.reduce((a, r) => a + r.score / r.total, 0) / rows.length * 100);
      // Dernière leçon avec des erreurs, pas encore suivie d'une révision réussie sur le même sujet.
      const aReviser = rows.find((r, k) => r.erreurs?.length && !r.revision && !rows.slice(0, k).some((x) => x.revision && x.sujet === r.sujet && !x.erreurs?.length));
      box.innerHTML = `<p class="small"><strong>${fait}</strong> leçon${fait > 1 ? 's' : ''} · réussite moyenne <strong>${moy} %</strong></p>
        ${aReviser ? `<button type="button" class="btn small" data-reviser="${esc(aReviser.id)}">🔁 Réviser mes erreurs : ${esc(aReviser.titre)}</button>` : ''}
        <ul class="ap-histo">${rows.slice(0, 8).map((r) => `<li><span>${r.revision ? '🔁 ' : ''}${esc(r.titre)}</span><span class="ap-score ${r.score / r.total >= 0.8 ? 'ok' : r.score / r.total >= 0.5 ? 'moy' : 'bas'}">${r.score}/${r.total}</span></li>`).join('')}</ul>`;
      box.onclick = (e) => {
        const b = e.target.closest('[data-reviser]'); if (!b) return;
        const r = rows.find((x) => x.id === b.dataset.reviser);
        st.sujet = r.sujet; st.niveau = r.niveau;
        preparer({ action: 'revision', sujet: r.sujet, niveau: r.niveau, langue: st.langue, erreurs: r.erreurs });
      };
    } catch { const box = body.querySelector('#apProgres'); if (box) box.innerHTML = '<p class="small muted">Créez votre compte pour garder vos progrès.</p>'; }
  };

  const preparer = async (payload) => {
    st.revision = payload.action === 'revision';
    body.innerHTML = `<div class="ap-wait"><div class="ap-spin" aria-hidden="true"></div><p>${st.revision ? 'Aura prépare votre révision…' : 'Aura prépare votre leçon…'}</p></div>`;
    try { st.lecon = await backend.apprendre(payload); st.i = 0; st.score = 0; st.erreurs = []; lecon(); }
    catch (e) { accueil().then(() => { const m = body.querySelector('#apMsg'); if (m) { m.textContent = e.message; m.style.color = 'var(--danger)'; } }); }
  };

  const lecon = () => {
    const l = st.lecon;
    body.innerHTML = `
      <article class="ap-lecon">
        <h2>${esc(l.titre)}</h2>
        ${l.objectifs.length ? `<div class="ap-obj"><strong>À la fin, vous saurez :</strong><ul>${l.objectifs.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}
        ${l.sections.map((s, k) => `<section class="ap-sec" style="--k:${k}"><h3>${esc(s.titre)}</h3><p>${esc(s.texte)}</p>${s.exemple ? `<p class="ap-ex">💡 ${esc(s.exemple)}</p>` : ''}</section>`).join('')}
        ${l.a_retenir.length ? `<div class="ap-retenir"><strong>📌 À retenir</strong><ul>${l.a_retenir.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}
      </article>
      <p class="small muted">Leçon préparée par Aura. En cas de doute sur un point, vérifiez dans un manuel ou auprès d’un enseignant.</p>
      <div class="row-gap"><button type="button" class="btn primary" data-a="quiz">✏️ Passer au quiz (${l.quiz.length} questions)</button><button type="button" class="btn" data-a="ecouter">🔊 Écouter la leçon</button><button type="button" class="btn" data-a="accueil">Autre sujet</button></div>`;
  };

  const ecouter = (btn) => {
    if (!('speechSynthesis' in window)) return toast('La lecture à voix haute n’est pas disponible sur ce navigateur.', true);
    if (speechSynthesis.speaking) { stopVoice(); btn.textContent = '🔊 Écouter la leçon'; return; }
    const l = st.lecon, code = LANG_CODE[st.langue] ?? 'fr';
    const texte = [l.titre, ...l.sections.flatMap((s) => [s.titre, s.texte, s.exemple]), 'À retenir.', ...l.a_retenir].filter(Boolean).join('. ').replace(/\.\./g, '.');
    const v = speechSynthesis.getVoices().find((x) => x.lang?.startsWith(code));
    const parts = texte.match(/[^.!?]+[.!?]*/g) ?? [texte];
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p.trim()); u.lang = v?.lang ?? code; if (v) u.voice = v; if (i === parts.length - 1) u.onend = () => { btn.textContent = '🔊 Écouter la leçon'; }; speechSynthesis.speak(u); });
    btn.textContent = '⏹ Arrêter la lecture';
  };

  const question = () => {
    stopVoice();
    const q = st.lecon.quiz[st.i], n = st.lecon.quiz.length;
    body.innerHTML = `
      <div class="ap-quiz">
        <div class="ap-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${st.i}"><span style="width:${(st.i / n) * 100}%"></span></div>
        <p class="small muted">Question ${st.i + 1} sur ${n}</p>
        <h3>${esc(q.question)}</h3>
        <div class="ap-choix">${q.choix.map((c, k) => `<button type="button" class="ap-c" data-c="${k}"><span>${'ABCD'[k]}</span>${esc(c)}</button>`).join('')}</div>
        <div id="apFb" aria-live="polite"></div>
      </div>`;
  };
  const repondre = (k) => {
    const q = st.lecon.quiz[st.i];
    if (body.querySelector('.ap-c[disabled]')) return;
    body.querySelectorAll('.ap-c').forEach((b) => { b.disabled = true; const c = Number(b.dataset.c); if (c === q.bonne) b.classList.add('juste'); else if (c === k) b.classList.add('faux'); });
    const ok = k === q.bonne;
    if (ok) st.score++; else st.erreurs.push({ question: q.question, bonne_reponse: q.choix[q.bonne], reponse_donnee: q.choix[k] });
    const last = st.i === st.lecon.quiz.length - 1;
    body.querySelector('#apFb').innerHTML = `<div class="ap-fb ${ok ? 'ok' : 'ko'}"><strong>${ok ? ['Bravo !', 'Exact !', 'Parfait !'][st.i % 3] : 'Pas tout à fait.'}</strong> ${esc(q.explication)}</div>
      <button type="button" class="btn primary" data-a="${last ? 'bilan' : 'suivante'}">${last ? 'Voir mon résultat' : 'Question suivante →'}</button>`;
    body.querySelector('[data-a]')?.focus();
  };

  const bilan = async () => {
    const n = st.lecon.quiz.length, pct = st.score / n;
    const msg = pct === 1 ? 'Sans faute ! Vous maîtrisez ce sujet.' : pct >= 0.8 ? 'Très bien ! Encore un petit effort pour le sans-faute.' : pct >= 0.5 ? 'C’est un bon début. Une révision va consolider tout ça.' : 'Pas de souci : on apprend en se trompant. Révisons ensemble.';
    body.innerHTML = `
      <div class="ap-bilan">
        <div class="ap-medaille" aria-hidden="true">${pct === 1 ? '🏆' : pct >= 0.8 ? '🌟' : pct >= 0.5 ? '👍' : '💪'}</div>
        <h2>${st.score} / ${n}</h2>
        <p>${msg}</p>
        <div class="row-gap" style="justify-content:center">
          ${st.erreurs.length ? '<button type="button" class="btn primary" data-a="reviser">🔁 Réviser mes erreurs</button>' : ''}
          <button type="button" class="btn ${st.erreurs.length ? '' : 'primary'}" data-a="approfondir">⬆️ Aller plus loin</button>
          <button type="button" class="btn" data-a="accueil">Nouveau sujet</button>
        </div>
      </div>`;
    backend.apprendre({ action: 'resultat', sujet: st.sujet || st.lecon.titre, titre: st.lecon.titre, niveau: st.niveau, score: st.score, total: n, revision: st.revision, erreurs: st.erreurs }).catch(() => {});
  };

  body.onclick = (e) => {
    const c = e.target.closest('.ap-c'); if (c) return repondre(Number(c.dataset.c));
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'quiz') { st.i = 0; st.score = 0; st.erreurs = []; return question(); }
    if (a === 'ecouter') return ecouter(b);
    if (a === 'suivante') { st.i++; return question(); }
    if (a === 'bilan') return bilan();
    if (a === 'accueil') return accueil();
    if (a === 'reviser') return preparer({ action: 'revision', sujet: st.sujet, niveau: st.niveau, langue: st.langue, erreurs: st.erreurs });
    if (a === 'approfondir') {
      const k = NIVEAUX.findIndex(([v]) => v === st.niveau);
      st.niveau = NIVEAUX[Math.min(NIVEAUX.length - 1, k + 1)][0];
      return preparer({ action: 'lecon', sujet: `${st.sujet || st.lecon.titre} (pour aller plus loin)`, niveau: st.niveau, langue: st.langue });
    }
  };
  accueil();
  return { stop: stopVoice };
}
