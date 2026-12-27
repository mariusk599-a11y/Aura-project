// Console — Mesures des modèles : réussite, vitesse et coût réels, par métier. Des totaux seulement, rien des conversations.
import { esc } from '../src/markdown.js';
import { manque, nomModele } from './clair.js';

const METIER = { rapide: 'Réponses rapides', redaction: 'Rédaction', raisonnement: 'Raisonnement', code: 'Code', oral: 'Conversation orale', autre: 'Autres travaux (documents, démarches, leçons…)' };
export const ASSEZ = 20;
const nombre = (n, d = 0) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d }), secondes = (ms) => `${nombre(ms / 1000, 1)} s`;
const court = (m) => m.split('/').at(-1).replace(/:free$/, '').toLowerCase();
/** Une ligne lisible : les appels refusés pour quota plein ne comptent pas comme des échecs. */
export function lireLigne(l, notes) {
  const bons = l.ok + l.coupe, n = bons + l.panne + l.lent + l.vide, q = notes.find((x) => court(x.modele) === court(l.modele));
  return { ...l, n, reussite: n ? Math.round((bons / n) * 100) : null, premier: bons ? l.premier_ms / bons : null, total: bons ? l.total_ms / bons : null, qualite: q?.notees ? Math.round((q.justes / q.notees) * 100) : null, notees: q?.notees ?? 0 };
}
const cout = (l) => (l.payant ? `${nombre(l.cout_usd, 3)} $` : 'Gratuit');
export async function mesures(el, { api }) {
  let jours = 7;
  const lire = async () => {
    const r = await api('mesures_lire', { jours }), l = r.lignes.map((x) => lireLigne({ ...x, payant: r.places.some((p) => p.id === x.fournisseur) }, r.notes)), metiers = [...new Set(l.map((x) => x.metier))].sort((a, b) => Object.keys(METIER).indexOf(a) - Object.keys(METIER).indexOf(b));
    const total = l.reduce((t, x) => t + x.n, 0), bons = l.reduce((t, x) => t + x.ok + x.coupe, 0), quota = l.reduce((t, x) => t + x.quota, 0), somme = (k) => l.reduce((t, x) => t + Number(x[k] ?? 0), 0), entree = somme('entree'), sortie = somme('sortie'), cache = somme('en_cache');
    const ligne = (x) => `<li class="mes-ligne"><div class="row-between"><b>${esc(nomModele(x.modele).nom)}</b><span class="muted small">chez ${esc(r.services[x.fournisseur] ?? x.fournisseur)}</span></div>${nomModele(x.modele).role ? `<p class="muted small">${esc(nomModele(x.modele).role)}</p>` : ''}
      <dl class="mes-chiffres"><div><dt>Réussite</dt><dd>${x.reussite === null ? '–' : `${x.reussite} %`}</dd></div><div><dt>Premier mot</dt><dd>${x.premier === null ? '–' : secondes(x.premier)}</dd></div><div><dt>Réponse entière</dt><dd>${x.total === null ? '–' : secondes(x.total)}</dd></div><div><dt>Coût</dt><dd>${cout(x)}</dd></div><div><dt>Examens</dt><dd>${x.qualite === null ? '–' : `${x.qualite} %`}</dd></div></dl>
      <p class="muted small">${nombre(x.n)} utilisation${x.n > 1 ? 's' : ''}${x.n < ASSEZ ? ' : trop peu pour changer l’ordre' : ''}${[[x.quota, 'quota plein'], [x.lent, 'trop lent'], [x.panne, 'en panne'], [x.vide, 'réponse vide'], [x.coupe, 'réponse coupée']].filter(([n]) => n).map(([n, t]) => ` · ${nombre(n)} ${t}`).join('')}${x.qualite !== null && x.notees < ASSEZ ? ` · ${x.notees} question${x.notees > 1 ? 's' : ''} d’examen seulement` : ''}</p></li>`;
    el.innerHTML = `<section class="card"><div class="row-between"><h1>Mesures des modèles</h1><select class="select mes-jours" aria-label="Période">${[[1, 'Aujourd’hui'], [7, '7 jours'], [30, '30 jours'], [90, '90 jours']].map(([n, t]) => `<option value="${n}"${n === jours ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      ${!r.pret ? '<p>Les mesures ne sont pas encore en service : leur table reste à créer dans la base.</p>' : !total && !quota ? '<p>Aucun appel mesuré sur cette période.</p>' : `<p class="ex-note"><strong>${total ? Math.round((bons / total) * 100) : 0} %</strong> <span class="muted small">de réussite sur ${nombre(total)} appel${total > 1 ? 's' : ''}</span></p>
      <p class="muted small">Un appel raté n’est pas une réponse ratée : le modèle suivant prend le relais. Quand un modèle fait nettement mieux que son voisin sur au moins ${ASSEZ} appels, Aura le place devant. Sinon l’ordre habituel est gardé.</p><p class="small mes-texte">Texte lu : <b>${nombre(entree)}</b> jetons, dont <b>${entree ? Math.round((cache / entree) * 100) : 0} %</b> déjà en mémoire chez le service. Texte écrit : <b>${nombre(sortie)}</b> jetons.</p>`}</section>
      ${metiers.map((m) => `<section class="card"><h2>${esc(METIER[m] ?? m)}</h2><ul class="mes-liste">${l.filter((x) => x.metier === m).sort((a, b) => b.n - a.n).map(ligne).join('')}</ul></section>`).join('')}
      <section class="card"><h2>Services payants</h2><p class="muted small">Prêts mais éteints. Ils ne servent qu’avec une clé, un modèle, un prix, un budget du jour et un budget du mois. Une fois un budget atteint, Aura revient aux modèles gratuits.</p>
      ${r.places.map((p) => `<p class="ex-jour"><span><b>${esc(p.nom)}</b></span><span class="pill ${p.pret ? 'ok' : ''}">${p.pret ? 'Allumé' : 'Éteint'}</span></p>${p.pret ? '' : `<p class="muted small">Il manque : ${[...new Set(p.manque.map(manque))].map(esc).join(', ')}</p>`}`).join('')}
      <p class="small">Dépense aujourd’hui : <b>${nombre(r.depense_jour, 3)} $</b>${r.budget ? ` sur ${nombre(r.budget, 2)} $` : ''} · ce mois-ci : <b>${nombre(r.depense_mois ?? 0, 3)} $</b>${r.budget_mois ? ` sur ${nombre(r.budget_mois, 2)} $` : ''}</p></section>`;
    el.querySelector('.mes-jours').onchange = (e) => { jours = Number(e.target.value); lire().catch((x) => { el.innerHTML = `<section class="card"><p>${esc(x.message)}</p></section>`; }); };
  };
  await lire();
}
