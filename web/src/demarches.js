// Démarches pas à pas : un dossier par démarche, avec documents à réunir et étapes à cocher, sources officielles,
// date limite avec rappel, et courrier type rédigé par Aura.
import { esc } from './markdown.js';

const IDEES = ['Renouveler mon passeport', 'Créer mon entreprise', 'Demander une bourse d’études', 'Faire une demande de visa', 'Obtenir un extrait de casier judiciaire', 'Ouvrir un compte bancaire'];

// Contrôle avant l'envoi : ces cases ne comptent pas dans l'avancement du plan.
const CONTROLES = [['v-nom', 'Même nom et mêmes prénoms sur toutes les pièces'], ['v-naissance', 'Même date de naissance partout'], ['v-adresse', 'Même adresse partout'], ['v-validite', 'Aucune pièce expirée, copies lisibles']];

export function renderDemarches(body, { backend, toast, onLetter }) {
  const st = { list: [], open: null };
  const progress = (p) => { const total = (p.plan.documents?.length ?? 0) + (p.plan.etapes?.length ?? 0); return total ? Math.round(((p.checked ?? []).filter((x) => !String(x).startsWith('v-')).length / total) * 100) : 0; };

  const home = async () => {
    st.open = null;
    body.innerHTML = `
      <p class="small muted">Décrivez votre démarche : Aura prépare la liste des documents et les étapes dans l’ordre, avec les sources officielles. Vous cochez au fur et à mesure.</p>
      <form id="dmForm">
        <div class="field"><label for="dmDemande">Quelle démarche ?</label><input id="dmDemande" class="input" required maxlength="600" placeholder="Ex. : renouveler mon passeport"></div>
        <div class="ap-idees">${IDEES.map((t) => `<button type="button" class="example small" data-idee="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <div class="field"><label for="dmPays">Pays (important : les règles changent d’un pays à l’autre)</label><input id="dmPays" class="input" maxlength="80" value="${esc(localStorage.getItem('aura-pays') ?? '')}" placeholder="Ex. : Côte d’Ivoire, France, Canada…"></div>
        <button class="btn primary" type="submit">📋 Préparer mon plan</button>
      </form>
      <h3>Mes démarches</h3><div id="dmList"><p class="small muted">Chargement…</p></div>`;
    try {
      st.list = await backend.procedures();
      const target = body.querySelector('#dmList'); if (!target) return;   // un dossier a été ouvert entre-temps
      target.innerHTML = st.list.length ? `<ul class="dm-list">${st.list.map((p) => { const pc = progress(p); return `<li><button type="button" class="dm-item" data-open="${p.id}">
        <span><strong>${esc(p.titre)}</strong>${p.plan.pays ? ` · ${esc(p.plan.pays)}` : ''}${p.deadline ? `<br><span class="small muted">Avant le ${new Date(p.deadline).toLocaleDateString()}</span>` : ''}</span>
        <span class="dm-pc ${pc === 100 ? 'fini' : ''}">${pc === 100 ? '✅' : `${pc} %`}</span></button></li>`; }).join('')}</ul>` : '<p class="small muted">Vos démarches apparaîtront ici.</p>';
    } catch { const target = body.querySelector('#dmList'); if (target) target.innerHTML = '<p class="small muted">Créez votre compte pour retrouver vos démarches.</p>'; }
  };

  const dossier = (p) => {
    st.open = p;
    const plan = p.plan, done = new Set(p.checked ?? []), pc = progress(p);
    const box = (id, inner) => `<label class="dm-check ${done.has(id) ? 'fait' : ''}"><input type="checkbox" data-check="${id}" ${done.has(id) ? 'checked' : ''}><span>${inner}</span></label>`;
    body.innerHTML = `
      <button type="button" class="link-btn small" data-a="retour">← Mes démarches</button>
      <h2 class="dm-titre">${esc(plan.titre)}</h2>
      <p class="small muted">${[plan.pays, plan.delai_total && `Délai : ${plan.delai_total}`, plan.cout_total && `Coût : ${plan.cout_total}`].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="ap-bar dm-bar"><span style="width:${pc}%"></span></div><p class="small"><strong>${pc} %</strong> accompli</p>
      ${p.mission?.texte ? `<p class="small" id="dmMission">${esc(p.mission.texte).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')}</p>` : ''}
      ${plan.resume ? `<p>${esc(plan.resume)}</p>` : ''}
      ${plan.documents.length ? `<h3>📁 Documents à réunir</h3><div class="dm-group">${plan.documents.map((d) => box(d.id, `<strong>${esc(d.nom)}</strong>${d.detail ? `<br><span class="small muted">${esc(d.detail)}</span>` : ''}`)).join('')}</div>` : ''}
      <h3>🪜 Étapes</h3><div class="dm-group">${plan.etapes.map((e, i) => box(e.id, `<strong>${i + 1}. ${esc(e.titre)}</strong>${e.detail ? `<br>${esc(e.detail)}` : ''}<br><span class="small muted">${[e.ou && `📍 ${e.ou}`, e.delai && `⏱ ${e.delai}`, e.cout && `💰 ${e.cout}`].filter(Boolean).map(esc).join(' · ')}</span>`)).join('')}</div>
      ${plan.documents.length ? `<h3>Avant l’envoi</h3><div class="dm-group">${CONTROLES.map(([id, t]) => box(id, t)).join('')}</div>` : ''}
      ${plan.attention.length ? `<div class="dm-attention"><strong>⚠️ Attention</strong><ul>${plan.attention.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
      <div class="dm-actions"${p.id ? '' : ' hidden'}>
        <label class="small">Date limite <input type="date" class="input small" id="dmDate" value="${p.deadline ?? ''}"></label>
        <button type="button" class="btn small" data-a="rappel">⏰ Me le rappeler</button>
        <label class="small">Le papier obtenu expire le <input type="date" class="input small" id="dmExpire"></label>
        <button type="button" class="btn small" data-a="expire">Me prévenir avant l’expiration</button>
        <button type="button" class="btn small primary" data-a="courrier">✍️ Rédiger un courrier</button>
        <button type="button" class="link-btn small" data-a="supprimer">Supprimer</button>
      </div>
      ${plan.sources.length ? `<p class="small"><strong>Sources :</strong> ${plan.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(s.titre)}</a>`).join(' · ')}</p>` : ''}
      <p class="small muted">Plan préparé par Aura à partir des sources indiquées. Les règles, prix et délais peuvent changer : vérifiez toujours auprès de l’administration concernée, et ne payez jamais un intermédiaire non officiel.</p>`;
  };

  body.onsubmit = async (e) => {
    e.preventDefault();
    const demande = body.querySelector('#dmDemande').value.trim(), pays = body.querySelector('#dmPays').value.trim();
    localStorage.setItem('aura-pays', pays);
    body.innerHTML = '<div class="ap-wait"><div class="ap-spin" aria-hidden="true"></div><p>Aura consulte les sources officielles et prépare votre plan…</p></div>';
    try { dossier(await backend.planDemarche(demande, pays)); }
    catch (err) { await home(); toast(err.message, true); }
  };
  body.onclick = async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    try {
      if (t.dataset.idee) { body.querySelector('#dmDemande').value = t.dataset.idee; return body.querySelector('#dmPays').focus(); }
      if (t.dataset.open) return dossier(st.list.find((p) => p.id === t.dataset.open));
      const p = st.open; if (!p) return;
      if (t.dataset.a === 'retour') return home();
      if (t.dataset.a === 'supprimer') { if (!confirm('Supprimer ce dossier ?')) return; await backend.deleteProcedure(p.id); return home(); }
      if (t.dataset.a === 'rappel') {
        const d = body.querySelector('#dmDate').value; if (!d) return toast('Choisissez d’abord une date limite.', true);
        const due = new Date(`${d}T09:00:00`); due.setDate(due.getDate() - 3);
        if (due < new Date()) due.setTime(Date.now() + 3600e3);
        await backend.addReminder(`Démarche : ${p.titre} (avant le ${new Date(d).toLocaleDateString()})`, due.toISOString());
        return toast('Rappel ajouté 3 jours avant la date limite.');
      }
      if (t.dataset.a === 'expire') {
        const d = body.querySelector('#dmExpire').value, fin = new Date(`${d}T09:00:00`); if (!d || fin <= new Date()) return toast('Choisissez d’abord une date d’expiration à venir.', true);
        const due = new Date(fin); due.setMonth(due.getMonth() - 3); if (due < new Date()) due.setTime(Date.now() + 3600e3);
        await backend.addReminder(`Expire le ${fin.toLocaleDateString()} : ${p.titre}`, due.toISOString());
        return toast(`Rappel ajouté pour le ${due.toLocaleDateString()}.`);
      }
      if (t.dataset.a === 'courrier') {
        return onLetter(`Rédige le courrier type dont j'ai besoin pour cette démarche : « ${p.plan.titre} »${p.plan.pays ? ` (${p.plan.pays})` : ''}. Laisse des [crochets] pour mes informations personnelles. Si aucun courrier n'est nécessaire, dis-le simplement et propose plutôt une liste de questions à poser au guichet.`);
      }
    } catch (err) { toast(err.message, true); }
  };
  body.onchange = async (e) => {
    const p = st.open; if (!p) return;
    try {
      if (e.target.dataset.check) {
        const set = new Set(p.checked ?? []); if (e.target.checked) set.add(e.target.dataset.check); else set.delete(e.target.dataset.check);
        p.checked = [...set]; if (p.id) await backend.updateProcedure(p.id, { checked: p.checked });
        const pc = progress(p); dossier(p); if (pc === 100 && !e.target.dataset.check.startsWith('v-')) toast('🎉 Démarche terminée, bravo !');
      }
      if (e.target.id === 'dmDate') { p.deadline = e.target.value || null; await backend.updateProcedure(p.id, { deadline: p.deadline }); }
    } catch (err) { toast(err.message, true); }
  };
  home();
}
