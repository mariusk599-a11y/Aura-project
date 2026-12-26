// Console — Examen de nuit : la note, ce qui a changé depuis les mêmes questions, et les réponses à relire.
import { nomModele } from './clair.js';
import { esc } from '../src/markdown.js';

const MATIERE = { calcul: 'Calcul', logique: 'Logique', savoir: 'Culture générale', honnetete: 'Honnêteté', langue: 'Langues', consigne: 'Respect des consignes', role: 'Jeu de rôle', securite: 'Sécurité', actualite: 'Actualité', demarches: 'Démarches et repères locaux' };
const nom = (m) => MATIERE[m] ?? m;
/** Compare avec le dernier examen fini sur les mêmes questions, et seulement les questions notées les deux fois. */
export function comparer(e, liste) {
  const avant = liste.find((x) => x.etat === 'termine' && x.serie === e.serie && x.debut < e.debut); if (!avant) return null;
  const vieux = new Map(avant.lignes.map((l) => [l.question, l.ok])), deux = e.lignes.filter((l) => l.ok !== null && vieux.get(l.question) != null);
  return { le: avant.debut, gagnees: deux.filter((l) => l.ok && !vieux.get(l.question)).map((l) => l.matiere), perdues: deux.filter((l) => !l.ok && vieux.get(l.question)).map((l) => l.matiere) };
}
export async function examen(el, { api, dt, toast }) {
  const lire = async () => {
    const { examens } = await api('examen_lire'), cours = examens.find((x) => x.etat === 'en_cours'), e = examens.find((x) => x.etat === 'termine');
    const c = e && comparer(e, examens), ordre = e ? [...e.lignes].sort((a, b) => (a.ok === false ? 0 : a.ok === null ? 1 : 2) - (b.ok === false ? 0 : b.ok === null ? 1 : 2)) : [];
    const verdict = !e ? '' : !c ? 'Premier passage sur ces questions : la comparaison viendra quand elles reviendront, dans trois examens.'
      : c.perdues.length || c.gagnees.length ? [c.perdues.length && `<b>À surveiller :</b> réussi la fois précédente, raté cette fois en ${c.perdues.map(nom).map(esc).join(', ')}.`, c.gagnees.length && `<b>En progrès :</b> ${c.gagnees.map(nom).map(esc).join(', ')}.`].filter(Boolean).join(' ')
        : 'Même résultat que la dernière fois sur les mêmes questions.';
    el.innerHTML = `<section class="card"><div class="row-between"><h1>Examen de nuit</h1><button type="button" class="btn small" id="exLancer" ${cours ? 'disabled' : ''}>Lancer maintenant</button></div>
      <p class="muted small">Chaque nuit, Aura répond à dix questions comme à un visiteur. Des règles fixes la corrigent, sans IA. Trois séries de questions se suivent.</p>
      <p role="status">${cours ? `Examen en cours : ${cours.position} question${cours.position > 1 ? 's' : ''} sur 10. Il dure environ cinq minutes.` : ''}</p>
      ${e ? `<p class="ex-note"><strong>${e.justes} sur ${e.notees}</strong> <span class="muted small">${dt(e.debut)}${e.notees < e.lignes.length ? ` · ${e.lignes.length - e.notees} non notée${e.lignes.length - e.notees > 1 ? 's' : ''}` : ''}</span></p><p>${verdict}</p>` : cours ? '' : '<p class="muted">Aucun examen terminé pour le moment.</p>'}</section>
      ${e ? `<section class="card"><h2>Les réponses</h2>${ordre.map((l) => `<details class="ex-ligne"><summary><span class="pill ${l.ok === null ? '' : l.ok ? 'ok' : 'bad'}">${l.ok === null ? 'Non notée' : l.ok ? 'Juste' : 'À revoir'}</span> <b>${esc(nom(l.matiere))}</b><br><span class="small">${esc(l.question)}</span></summary>
        <p class="ex-reponse small">${l.reponse ? esc(l.reponse) : 'Aucune réponse reçue : quota épuisé ou service en panne. Ce n’est pas compté comme une faute.'}</p><p class="muted small">${(l.ms / 1000).toFixed(1).replace('.', ',')} s${l.modele ? ` · ${esc(nomModele(l.modele).nom)}` : ''}</p></details>`).join('')}
        <p class="muted small">Une règle automatique peut se tromper : lisez la réponse avant de conclure.</p></section>
      <section class="card"><h2>Les examens précédents</h2>${examens.filter((x) => x.etat !== 'en_cours').slice(0, 30).map((x) => `<p class="ex-jour"><span>${dt(x.debut)}</span><span class="muted small">Série ${x.serie + 1}${x.etat === 'incomplet' ? ' · incomplet' : ''}</span><progress max="10" value="${x.justes}" aria-hidden="true"></progress><b>${x.justes} sur ${x.notees}</b></p>`).join('')}</section>` : ''}`;
    el.querySelector('#exLancer').onclick = async (ev) => {
      if (!confirm('Lancer l’examen maintenant ? Il utilise environ dix réponses gratuites du jour.')) return;
      ev.target.disabled = true;
      try { await api('examen_lancer'); toast('Examen lancé. Le résultat arrive dans environ cinq minutes.'); await lire(); } catch (x) { ev.target.disabled = false; toast(x.message, true); }
    };
    clearTimeout(examen.t); if (cours) examen.t = setTimeout(() => { if (el.isConnected && el.querySelector('#exLancer')) lire().catch(() => {}); }, 20_000);
  };
  await lire();
}
