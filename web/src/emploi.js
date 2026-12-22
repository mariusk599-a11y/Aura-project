// Veille emploi : alertes (métier, lieu, télétravail), offres trouvées chaque matin, lettre de motivation préparée par Aura.
import { esc } from './markdown.js';

const ago = (iso) => {
  if (!iso) return '';
  const d = Math.round((Date.now() - Date.parse(iso)) / 86400e3);
  return d <= 0 ? 'aujourd’hui' : d === 1 ? 'hier' : `il y a ${d} jours`;
};

/** Texte envoyé à Aura pour rédiger la lettre de motivation d'une offre. */
export function letterPrompt(o, profil) {
  return `Rédige une lettre de motivation pour cette offre d'emploi.
Offre : ${o.title}${o.company ? ` — ${o.company}` : ''}${o.location ? ` (${o.location})` : ''}
Description : ${o.snippet ?? 'non précisée'}
Lien : ${o.url}
${profil ? `Mon profil : ${profil}` : 'Je n’ai pas encore décrit mon profil : laisse des [crochets] là où je dois compléter.'}
Lettre sincère, précise et adaptée à l'offre, une page au maximum. Ne devine pas mon genre : utilise des tournures neutres (par exemple « avec trois années d'expérience » plutôt que « fort » ou « forte »). Ajoute ensuite 3 conseils pour réussir l'entretien.`;
}

export function renderEmploi(body, { backend, toast, onLetter, account }) {
  const st = { alertes: [], offres: [], profil: '', filtre: 'toutes', tab: 'offres', cands: [], kit: null };

  const load = async () => {
    [st.alertes, st.offres, st.profil, st.cands] = await Promise.all([backend.alertes(), backend.offres(), backend.jobProfile(), backend.applications().catch(() => [])]);
  };
  const STATUTS = [['preparee', 'Préparée'], ['envoyee', 'Envoyée'], ['relancee', 'Relancée'], ['entretien', 'Entretien'], ['offre', 'Offre reçue 🎉'], ['refus', 'Refusée'], ['abandon', 'Abandonnée']];
  const tabs = () => `<div class="em-tabs" role="tablist"><button type="button" role="tab" data-tab="offres" aria-selected="${st.tab === 'offres'}">Offres</button><button type="button" role="tab" data-tab="cands" aria-selected="${st.tab === 'cands'}">Mes candidatures${st.cands.length ? ` (${st.cands.length})` : ''}</button></div>`;
  const drawCands = () => {
    const now = Date.now();
    body.innerHTML = `${tabs()}
      ${st.cands.length ? `<p class="small muted">${st.cands.filter((c) => ['envoyee', 'relancee'].includes(c.status)).length} en attente · ${st.cands.filter((c) => c.status === 'entretien').length} entretien(s) · ${st.cands.filter((c) => c.status === 'offre').length} offre(s)</p>` : ''}
      <ul class="em-offres">${st.cands.map((c) => { const due = c.follow_up_at && Date.parse(c.follow_up_at) <= now && ['envoyee', 'relancee'].includes(c.status); return `<li class="em-offre ${due ? 'neuve' : ''}">
        <div class="em-titre"><strong>${esc(c.title)}</strong></div>
        <div class="small muted">${[c.company, `postulé ${ago(c.applied_at)}`, c.contact_email].filter(Boolean).map(esc).join(' · ')}</div>
        ${due ? '<p class="small"><strong>⏰ À relancer</strong> : pas de réponse depuis une semaine.</p>' : ''}
        <div class="row-gap"><select class="select small" data-statut="${c.id}" aria-label="Statut de la candidature">${STATUTS.map(([v, l]) => `<option value="${v}" ${c.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          ${['envoyee', 'relancee'].includes(c.status) ? `<button type="button" class="btn small" data-relance="${c.id}">✍️ Message de relance</button>` : ''}
          ${['envoyee', 'relancee', 'entretien'].includes(c.status) ? `<button type="button" class="btn small" data-entretien="${c.id}">🎤 Préparer l’entretien</button>` : ''}
          ${c.url ? `<a class="btn small" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer nofollow">Offre ↗</a>` : ''}
          <button type="button" class="link-btn small" data-del-cand="${c.id}">Supprimer</button></div></li>`; }).join('') || '<li class="muted small">Vos candidatures apparaîtront ici : utilisez « 📨 Candidater » sur une offre.</li>'}</ul>`;
  };
  const drawKit = () => {
    const k = st.kit, o = k.offre;
    const mailBody = `${k.message}\n\n${k.lettre}`.slice(0, 1800);
    const mailto = `mailto:${encodeURIComponent(k.contact_email ?? '')}?subject=${encodeURIComponent(k.objet)}&body=${encodeURIComponent(mailBody)}`;
    body.innerHTML = `
      <button type="button" class="link-btn small" data-a="kit-retour">← Offres</button>
      <h3 style="margin:6px 0 2px">📨 Candidature : ${esc(o.title)}</h3>
      <p class="small muted">${[o.company, o.location].filter(Boolean).map(esc).join(' · ')}</p>
      <ol class="em-etapes small"><li>Relisez et complétez les [crochets].</li><li>Envoyez depuis <strong>votre</strong> messagerie (joignez votre CV), ou postulez sur le site de l’offre.</li><li>Cliquez « J’ai postulé » : Aura suit la candidature et vous rappelle de relancer dans 7 jours.</li></ol>
      <div class="field"><label for="kTo">Adresse du recruteur ${k.contact_email ? '(trouvée dans l’offre)' : '(si l’offre en donne une)'}</label><input id="kTo" class="input" type="email" value="${esc(k.contact_email ?? '')}" placeholder="recrutement@entreprise.com"></div>
      <div class="field"><label for="kObjet">Objet</label><input id="kObjet" class="input" maxlength="200" value="${esc(k.objet)}"></div>
      <div class="field"><label for="kMessage">Message d’envoi</label><textarea id="kMessage" class="textarea" rows="5">${esc(k.message)}</textarea></div>
      <div class="field"><label for="kLettre">Lettre de motivation</label><textarea id="kLettre" class="textarea" rows="14">${esc(k.lettre)}</textarea></div>
      ${k.mots_cles.length ? `<p class="small"><strong>À mettre en avant dans votre CV :</strong> ${k.mots_cles.map((m) => `<span class="pill">${esc(m)}</span>`).join(' ')}</p>` : ''}
      <div class="row-gap">
        <a class="btn primary" id="kMail" href="${esc(mailto)}">📧 Ouvrir ma messagerie</a>
        <a class="btn" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer nofollow">Postuler sur le site ↗</a>
        <button type="button" class="btn" data-a="kit-copier">📋 Copier la lettre</button>
        <button type="button" class="btn" data-a="kit-word">⬇️ Lettre (Word)</button>
      </div>
      <button type="button" class="btn primary em-postule" data-a="kit-postule">✅ J’ai postulé</button>`;
    const sync = () => {
      k.contact_email = body.querySelector('#kTo').value.trim() || null; k.objet = body.querySelector('#kObjet').value; k.message = body.querySelector('#kMessage').value; k.lettre = body.querySelector('#kLettre').value;
      body.querySelector('#kMail').href = `mailto:${encodeURIComponent(k.contact_email ?? '')}?subject=${encodeURIComponent(k.objet)}&body=${encodeURIComponent(`${k.message}\n\n${k.lettre}`.slice(0, 1800))}`;
    };
    body.querySelectorAll('#kTo, #kObjet, #kMessage, #kLettre').forEach((el) => el.addEventListener('input', sync));
  };
  const draw = () => {
    if (st.kit) return drawKit();
    if (st.tab === 'cands') return drawCands();
    const nouvelles = st.offres.filter((o) => o.is_new).length;
    const list = st.offres.filter((o) => st.filtre === 'toutes' || (st.filtre === 'gardees' ? o.saved : o.is_new));
    body.innerHTML = `${tabs()}
      <p class="small muted">Aura cherche pour vous <strong>chaque matin</strong> les nouvelles offres qui correspondent à vos alertes, et prépare votre lettre de motivation en un geste.</p>
      ${account?.anonymous === false ? `<label class="switch em-mail"><span><strong>📧 Résumé du matin par e-mail</strong><br><span class="s">Nouvelles offres, rappels de démarches et relances, chaque matin à ${account.email ? esc(account.email) : 'votre adresse'}. Désinscription en un clic.</span></span><input type="checkbox" id="emDigest" ${account.digest ? 'checked' : ''}></label>` : '<p class="small muted">📧 Créez votre compte pour recevoir aussi ces offres par e-mail chaque matin.</p>'}
      <h3>Mes alertes</h3>
      <ul class="em-alertes">${st.alertes.map((a) => `<li><span>🔔 <strong>${esc(a.metier)}</strong>${a.lieu ? ` · ${esc(a.lieu)}` : ''}${a.teletravail ? ' · télétravail' : ''}</span><button type="button" class="link-btn small" data-del-alerte="${a.id}" aria-label="Supprimer l’alerte ${esc(a.metier)}">Supprimer</button></li>`).join('') || '<li class="muted small">Aucune alerte pour l’instant.</li>'}</ul>
      <form id="emForm" class="em-form">
        <input id="emMetier" class="input" required maxlength="120" placeholder="Métier (ex. : comptable, développeur web)" aria-label="Métier recherché">
        <input id="emLieu" class="input" maxlength="120" placeholder="Ville ou pays (ex. : Abidjan, Lyon)" aria-label="Lieu">
        <label class="toggle small"><input type="checkbox" id="emRemote"><span>Accepter le télétravail</span></label>
        <button class="btn primary" type="submit">+ Créer l’alerte</button>
      </form>
      <details class="em-profil" ${st.profil ? '' : 'open'}><summary><strong>Mon profil pour les candidatures</strong> ${st.profil ? '✅' : '(conseillé)'}</summary>
        <p class="small muted">Formation, expériences, compétences, langues : Aura s’en sert pour personnaliser vos lettres. Visible par vous seul.</p>
        <textarea id="emProfil" class="textarea" rows="4" maxlength="3000" placeholder="Ex. : BTS comptabilité, 3 ans de cabinet comptable à Abidjan, maîtrise de Sage et Excel, anglais courant…">${esc(st.profil)}</textarea>
        <button type="button" class="btn small" data-a="profil">Enregistrer mon profil</button>
      </details>
      <div class="row-between em-head"><h3>Mes offres ${nouvelles ? `<span class="em-badge">${nouvelles} nouvelle${nouvelles > 1 ? 's' : ''}</span>` : ''}</h3>
        <button type="button" class="btn small" data-a="chercher" ${st.alertes.length ? '' : 'disabled'}>🔎 Chercher maintenant</button></div>
      <div class="em-filtres" role="group" aria-label="Filtrer les offres">${[['toutes', 'Toutes'], ['nouvelles', 'Nouvelles'], ['gardees', 'Gardées']].map(([v, l]) => `<button type="button" class="pill" data-filtre="${v}" aria-pressed="${st.filtre === v}">${l}</button>`).join('')}</div>
      <ul class="em-offres">${list.map((o) => `<li class="em-offre ${o.is_new ? 'neuve' : ''}">
        <div class="em-titre">${o.is_new ? '<span class="em-dot" aria-label="Nouvelle"></span>' : ''}<strong>${esc(o.title)}</strong></div>
        <div class="small muted">${[o.company, o.location, o.source, ago(o.posted_at ?? o.created_at)].filter(Boolean).map(esc).join(' · ')}</div>
        ${o.snippet ? `<p class="small">${esc(o.snippet.slice(0, 220))}${o.snippet.length > 220 ? '…' : ''}</p>` : ''}
        <div class="row-gap"><a class="btn small" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer nofollow" data-vue="${o.id}">Voir l’offre ↗</a>
          <button type="button" class="btn small primary" data-candidater="${o.id}">📨 Candidater</button>
          <button type="button" class="btn small" data-garder="${o.id}" aria-pressed="${o.saved}">${o.saved ? '★ Gardée' : '☆ Garder'}</button>
          <button type="button" class="link-btn small" data-retirer="${o.id}">Retirer</button></div></li>`).join('') || `<li class="muted small">${st.alertes.length ? 'Pas encore d’offre : Aura cherche chaque matin. Vous pouvez aussi lancer « Chercher maintenant ».' : 'Créez une alerte pour recevoir vos premières offres.'}</li>`}</ul>
      <p class="small muted">Offres en télétravail fournies par Remotive ; autres offres trouvées sur les sites d’emploi. Vérifiez toujours l’offre sur le site d’origine et ne payez jamais pour postuler.</p>`;
  };

  const refresh = async () => { await load(); draw(); };
  body.onsubmit = async (e) => {
    if (e.target.id !== 'emForm') return;
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Recherche des premières offres…';
    try {
      const r = await backend.emploi({ action: 'alerte_creer', metier: body.querySelector('#emMetier').value.trim(), lieu: body.querySelector('#emLieu').value.trim(), teletravail: body.querySelector('#emRemote').checked });
      toast(r.nouvelles ? `Alerte créée : ${r.nouvelles} offre${r.nouvelles > 1 ? 's' : ''} trouvée${r.nouvelles > 1 ? 's' : ''} !` : 'Alerte créée. Aura cherchera chaque matin.');
      await refresh();
    } catch (err) { toast(err.message, true); btn.disabled = false; btn.textContent = '+ Créer l’alerte'; }
  };
  body.onclick = async (e) => {
    const t = e.target.closest('button, a'); if (!t) return;
    const o = (id) => st.offres.find((x) => x.id === id);
    try {
      if (t.dataset.delAlerte) { if (!confirm('Supprimer cette alerte ? Les offres déjà trouvées restent.')) return; await backend.emploi({ action: 'alerte_supprimer', id: t.dataset.delAlerte }); return refresh(); }
      if (t.dataset.a === 'profil') { st.profil = body.querySelector('#emProfil').value.trim(); await backend.saveJobProfile(st.profil); toast('Profil enregistré.'); return; }
      if (t.dataset.a === 'chercher') { t.disabled = true; t.textContent = 'Recherche…'; const r = await backend.emploi({ action: 'chercher' }); toast(r.nouvelles ? `${r.nouvelles} nouvelle${r.nouvelles > 1 ? 's' : ''} offre${r.nouvelles > 1 ? 's' : ''} !` : 'Pas de nouvelle offre pour le moment.'); return refresh(); }
      if (t.dataset.filtre) { st.filtre = t.dataset.filtre; return draw(); }
      if (t.dataset.vue) { const x = o(t.dataset.vue); if (x?.is_new) { x.is_new = false; backend.markOffers([x.id]).catch(() => {}); } return; }
      if (t.dataset.garder) { const x = o(t.dataset.garder); x.saved = !x.saved; await backend.saveOffer(x.id, x.saved); return draw(); }
      if (t.dataset.retirer) { await backend.deleteOffer(t.dataset.retirer); st.offres = st.offres.filter((x) => x.id !== t.dataset.retirer); return draw(); }
      if (t.dataset.tab) { st.tab = t.dataset.tab; st.kit = null; return draw(); }
      if (t.dataset.candidater) {
        const x = o(t.dataset.candidater); if (x?.is_new) { x.is_new = false; backend.markOffers([x.id]).catch(() => {}); }
        t.disabled = true; t.textContent = 'Préparation du dossier…';
        try { st.kit = await backend.candidature(x.id); } catch (err) { t.disabled = false; t.textContent = '📨 Candidater'; throw err; }
        return draw();
      }
      if (t.dataset.a === 'kit-retour') { st.kit = null; return draw(); }
      if (t.dataset.a === 'kit-copier') { await navigator.clipboard.writeText(st.kit.lettre); return toast('Lettre copiée.'); }
      if (t.dataset.a === 'kit-word') {
        const html = `<html><head><meta charset="utf-8"><title>${esc(st.kit.objet)}</title></head><body style="font-family:Calibri,Arial;font-size:11pt;line-height:1.4">${st.kit.lettre.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</body></html>`;
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', html], { type: 'application/msword' }));
        a.download = `Lettre - ${st.kit.offre.title.replace(/[^\p{L}\p{N} _-]+/gu, '').slice(0, 60)}.doc`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return;
      }
      if (t.dataset.a === 'kit-postule') {
        const k = st.kit, follow = new Date(Date.now() + 7 * 86400e3);
        await backend.addApplication({ offer_id: k.offre.id, title: k.offre.title, company: k.offre.company, url: k.offre.url, contact_email: k.contact_email, letter: k.lettre.slice(0, 8000), status: 'envoyee', follow_up_at: follow.toISOString() });
        await backend.addReminder(`Relancer la candidature : ${k.offre.title}${k.offre.company ? ` (${k.offre.company})` : ''}`, new Date(follow.setHours(9, 0, 0, 0)).toISOString()).catch(() => {});
        st.kit = null; st.tab = 'cands'; toast('Candidature enregistrée. Rappel de relance dans 7 jours.'); return refresh();
      }
      const c = (id) => st.cands.find((x) => x.id === id);
      if (t.dataset.relance) { const x = c(t.dataset.relance); return onLetter(`Rédige un court e-mail de relance poli pour ma candidature au poste « ${x.title} »${x.company ? ` chez ${x.company}` : ''}, envoyée ${ago(x.applied_at)}. Tournures neutres, 5 lignes maximum, avec un objet.`); }
      if (t.dataset.entretien) { const x = c(t.dataset.entretien); return onLetter(`Prépare-moi à l'entretien pour le poste « ${x.title} »${x.company ? ` chez ${x.company}` : ''}. Pose-moi les questions une par une comme un recruteur, attends ma réponse, puis donne-moi un retour honnête et un conseil. Commence par te présenter et poser la première question.`); }
      if (t.dataset.delCand) { if (!confirm('Supprimer cette candidature du suivi ?')) return; await backend.deleteApplication(t.dataset.delCand); return refresh(); }
      if (t.dataset.lettre) { const x = o(t.dataset.lettre); if (x.is_new) backend.markOffers([x.id]).catch(() => {}); return onLetter(letterPrompt(x, st.profil)); }
    } catch (err) { toast(err.message, true); }
  };
  body.onchange = async (e) => {
    if (e.target.id === 'emDigest') {
      try { await backend.setEmailDigest(e.target.checked); account.digest = e.target.checked; toast(e.target.checked ? 'Résumé du matin activé.' : 'Résumé du matin désactivé.'); } catch (err) { e.target.checked = !e.target.checked; toast(err.message, true); }
      return;
    }
    const id = e.target.dataset?.statut; if (!id) return;
    try { await backend.updateApplication(id, { status: e.target.value, ...(e.target.value === 'relancee' ? { follow_up_at: new Date(Date.now() + 7 * 86400e3).toISOString() } : {}) }); const x = st.cands.find((c) => c.id === id); x.status = e.target.value; if (x.status === 'offre') toast('🎉 Félicitations !'); drawCands(); }
    catch (err) { toast(err.message, true); }
  };
  body.innerHTML = '<p class="muted">Chargement…</p>';
  refresh().catch((e) => { body.innerHTML = `<p class="notice error">${esc(e.message)}</p>`; });
}
