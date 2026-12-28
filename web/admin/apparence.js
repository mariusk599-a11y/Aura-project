// Console : choisir le visage d'Aura (à tout moment) et relire ce que chaque mise à jour a apporté.
import { APPARENCES as TOUTES, existe, MISES_A_JOUR, nomApparence, personnel } from '../src/apparences.js';
import { esc } from '../src/markdown.js';

const jour = (d) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

const APPARENCES = TOUTES.filter((a) => a.famille !== 'Atelier' && a.id !== 'actuelle');   // les modèles de l'Atelier ont leur propre page ; l'ancien accueil chargé n'est plus proposé

export async function vueApparence(el, { api, toast }) {
  let { actuelle, precedentes } = await api('apparence_lire');
  precedentes = precedentes.filter((p) => existe(p.id));   // on ne propose pas de revenir à un modèle retiré
  let duo = String(actuelle).includes('+') && existe(actuelle) ? actuelle.split('+') : ['meteo', 'boule'];
  const liste = (nom, i) => `<label>${nom}<select class="select" data-duo="${i}">${TOUTES.filter((a) => a.id !== 'actuelle' && (i || a.famille !== 'Nuit')).map((a) => `<option value="${a.id}" ${duo[i] === a.id ? 'selected' : ''}>${esc(a.nom)}</option>`).join('')}</select></label>`;
  const vus = new Set(precedentes.flatMap((p) => (personnel(p.id) ? [p.id.id] : p.id.split('+')))), derniers = new Set(MISES_A_JOUR.find((m) => m.modeles.length)?.modeles ?? []);
  const carte = (a) => `<article class="app-carte" data-id="${a.id}" ${a.id === actuelle ? 'data-active' : ''}>
      <img src="/assets/apparences/${a.id}.webp" alt="Aperçu du modèle ${esc(a.nom)}" width="240" height="480" loading="lazy">
      <h3>${esc(a.nom)} ${a.id === actuelle ? '<span class="tag local">En ligne</span>' : derniers.has(a.id) && !vus.has(a.id) ? '<span class="tag">Nouveau</span>' : ''}</h3><p class="small muted">${esc(a.detail)}</p>
      <div class="app-actions"><a class="btn" href="/" target="_blank" rel="noopener" data-essai>Essayer</a><button type="button" class="btn primary" data-appliquer ${a.id === actuelle ? 'disabled' : ''}>${a.id === actuelle ? 'En ligne' : 'Appliquer'}</button></div></article>`;
  const peindre = () => {
    const avant = precedentes[0]?.id;
    el.innerHTML = `<section class="card"><h2>Apparence d’Aura</h2><p>En ligne pour tout le monde : <strong id="appActuelle">${esc(nomApparence(actuelle))}</strong>.</p>
        <p class="muted small">Vous décidez quand changer. Une mise à jour peut ajouter un modèle, mais elle ne change jamais celui que vous avez choisi. Tous les modèles ont le même accueil, le même menu et les mêmes fonctions : seul le style change.</p>
        <p>Pour changer les couleurs, l’écriture ou les formes de la page simple, ouvrez l’<button type="button" class="link-btn" data-atelier>Atelier des formats</button>.</p>
        ${avant && nomApparence(avant) !== nomApparence(actuelle) ? `<button type="button" class="btn" id="appRetour">Revenir à « ${esc(nomApparence(avant))} »</button>` : ''}
        <div class="app-duo" data-id="duo"><h3>Jour et nuit automatique</h3><p class="small muted">Un modèle de 6 h à 19 h, un autre de 19 h à 6 h, selon l’heure de l’appareil de chaque personne.</p><div class="app-duo-choix">${liste('Le jour', 0)}${liste('La nuit', 1)}</div><div class="row-gap"><a class="btn" href="/" target="_blank" rel="noopener" data-essai>Essayer</a><button type="button" class="btn primary" data-appliquer>Appliquer</button></div></div>
        <h3 class="app-famille">Ou un seul modèle, jour et nuit</h3>
        ${[...new Set(APPARENCES.map((a) => a.famille))].map((f) => `<h3 class="app-famille">${f}</h3><div class="app-liste">${APPARENCES.filter((a) => a.famille === f).map(carte).join('')}</div>`).join('')}</section>
      <section class="card"><h2>Mises à jour</h2>${MISES_A_JOUR.map((m) => `<details class="app-maj" ${m === MISES_A_JOUR[0] ? 'open' : ''}><summary><strong>${esc(m.titre)}</strong> <span class="tag ${m.modeles.length ? 'local' : ''}">${m.modeles.length ? `${m.modeles.length} nouveau${m.modeles.length > 1 ? 'x' : ''} modèle${m.modeles.length > 1 ? 's' : ''}` : 'Sans nouveau modèle'}</span><br><span class="small muted">${jour(m.date)}</span></summary>
        <ul>${m.fonctions.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>${m.modeles.length ? `<p class="small muted">Modèles : ${m.modeles.map((i) => esc(nomApparence(i))).join(', ')}.</p>` : ''}</details>`).join('')}</section>`;
  };
  const appliquer = async (id, bouton) => {
    if (!confirm(`Appliquer « ${nomApparence(id)} » pour tous les utilisateurs d’Aura ?`)) return;
    bouton.disabled = true;
    try { ({ actuelle, precedentes } = await api('apparence_appliquer', { id })); precedentes = precedentes.filter((p) => existe(p.id)); for (const p of precedentes) if (!personnel(p.id)) for (const i of p.id.split('+')) vus.add(i); peindre(); toast(`« ${nomApparence(id)} » est en ligne. Chaque personne le voit à sa prochaine ouverture d’Aura.`); }
    catch (e) { bouton.disabled = false; toast(e.message, true); }
  };
  peindre();
  el.onchange = (e) => { const i = e.target.dataset.duo; if (i) duo[i] = e.target.value; };
  el.onclick = (e) => {
    const cle = e.target.closest('[data-id]')?.dataset.id, id = cle === 'duo' ? duo.join('+') : cle;
    if (e.target.closest('[data-essai]')) localStorage.setItem('aura-apercu', JSON.stringify({ id, fin: Date.now() + 30 * 60_000 }));   // le lien ouvre ensuite Aura avec ce modèle, dans ce navigateur seulement
    else if (e.target.closest('[data-appliquer]')) appliquer(id, e.target);
    else if (e.target.dataset.atelier !== undefined) document.querySelector('#nav [data-tab="atelier"]').click();
    else if (e.target.id === 'appRetour') appliquer(precedentes[0].id, e.target);
  };
}
