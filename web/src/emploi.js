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

export function renderEmploi(body, { backend, toast, onLetter }) {
  const st = { alertes: [], offres: [], profil: '', filtre: 'toutes' };

  const load = async () => {
    [st.alertes, st.offres, st.profil] = await Promise.all([backend.alertes(), backend.offres(), backend.jobProfile()]);
  };
  const draw = () => {
    const nouvelles = st.offres.filter((o) => o.is_new).length;
    const list = st.offres.filter((o) => st.filtre === 'toutes' || (st.filtre === 'gardees' ? o.saved : o.is_new));
    body.innerHTML = `
      <p class="small muted">Aura cherche pour vous <strong>chaque matin</strong> les nouvelles offres qui correspondent à vos alertes, et prépare votre lettre de motivation en un geste.</p>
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
          <button type="button" class="btn small primary" data-lettre="${o.id}">✍️ Préparer ma lettre</button>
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
      if (t.dataset.lettre) { const x = o(t.dataset.lettre); if (x.is_new) backend.markOffers([x.id]).catch(() => {}); return onLetter(letterPrompt(x, st.profil)); }
    } catch (err) { toast(err.message, true); }
  };
  body.innerHTML = '<p class="muted">Chargement…</p>';
  refresh().catch((e) => { body.innerHTML = `<p class="notice error">${esc(e.message)}</p>`; });
}
