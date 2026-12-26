// Tâches : ce qu'Aura fait seule, à l'heure dite ou en plusieurs parties. Le travail a lieu sur le serveur, pas sur le téléphone.
import { esc } from './markdown.js';

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const EXEMPLES = ['Chaque matin à 7 h, résume-moi l’actualité de mon pays', 'Tous les lundis à 8 h, donne-moi trois idées de publication pour ma boutique', 'Fais une recherche approfondie sur '];
const quand = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const heure = (m) => `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
export function etatTache(t) {
  const plan = t.donnees?.plan ?? [], faites = plan.filter((p) => p.etat !== 'a_faire').length;
  if (t.genre === 'longue') {
    if (t.etat === 'finie') return `Terminée ${quand(t.derniere)} · ${t.resultat ?? ''}`;
    if (t.etat === 'echec') return `Non aboutie · ${t.resultat ?? ''}`;
    const avance = plan.length ? `${faites} partie${faites > 1 ? 's' : ''} sur ${plan.length}` : 'préparation du plan';
    return t.etat === 'pause' ? `En pause · ${avance}` : `En cours · ${avance}`;
  }
  const rythme = t.cadence === 'jour' ? `Chaque jour à ${heure(t.minutes)}` : t.cadence === 'semaine' ? `Chaque ${JOURS[t.jour_semaine]} à ${heure(t.minutes)}` : 'Une seule fois';
  if (t.etat === 'finie') return `Faite ${quand(t.derniere)}`;
  if (t.etat === 'echec') return `Non aboutie · ${t.resultat ?? ''}`;
  return `${rythme} · ${t.etat === 'pause' ? 'en pause' : `prochaine fois : ${quand(t.prochaine)}`}`;
}
export async function renderTaches(body, { backend, toast, ouvrir, ecrire }) {
  const liste = await backend.taches();
  body.innerHTML = `<p class="small muted">Aura travaille même quand votre téléphone est éteint, et dépose le résultat dans votre conversation. Pour ajouter une tâche, demandez-la simplement à Aura.</p>
    ${liste.length ? `<ul class="list">${liste.map((t) => `<li class="item" data-tache="${esc(t.id)}"><div class="grow"><div class="t">${esc(t.titre)}</div><div class="s">${esc(etatTache(t))}</div>
      <div class="row-gap" style="margin-top:8px">${t.conversation_id && t.derniere ? '<button type="button" class="btn small" data-t="ouvrir">Voir le résultat</button>' : ''}${t.etat === 'active' ? '<button type="button" class="btn small" data-t="pause">Mettre en pause</button>' : t.etat === 'pause' ? '<button type="button" class="btn small" data-t="reprendre">Reprendre</button>' : ''}<button type="button" class="btn small" data-t="supprimer">Supprimer</button></div></div></li>`).join('')}</ul>`
    : '<p><strong>Aucune tâche pour le moment.</strong></p>'}
    <p class="small muted" style="margin-top:14px">Exemples à essayer :</p><div class="row-gap">${EXEMPLES.map((x, i) => `<button type="button" class="btn small" data-ex="${i}">${esc(x.trim())}${/ $/.test(x) ? '…' : ''}</button>`).join('')}</div>`;
  body.onclick = async (e) => {
    const ex = e.target.closest('[data-ex]'); if (ex) return ecrire(EXEMPLES[Number(ex.dataset.ex)]);
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = liste.find((x) => x.id === b.closest('[data-tache]').dataset.tache), quoi = b.dataset.t;
    if (quoi === 'ouvrir') return ouvrir(t.conversation_id);
    if (quoi === 'supprimer' && b.dataset.sur !== '1') { b.dataset.sur = '1'; b.textContent = 'Confirmer la suppression'; return; }
    b.disabled = true;
    try { if (quoi === 'supprimer') await backend.supprimerTache(t.id); else await backend.pauseTache(t.id, quoi === 'pause'); toast(quoi === 'supprimer' ? 'Tâche supprimée.' : quoi === 'pause' ? 'Tâche en pause.' : 'Tâche reprise.'); await renderTaches(body, { backend, toast, ouvrir, ecrire }); }
    catch (err) { b.disabled = false; toast(err.message, true); }
  };
}
/** Résultats arrivés depuis la dernière visite : annoncés une fois. */
export function nouveaux(liste, vu) { return liste.filter((t) => t.derniere && t.derniere > vu); }
