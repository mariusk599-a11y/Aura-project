// Sélecteur de modèle dans la zone de texte, et feuille de choix. La liste vient de la console d'administration.
import { esc } from './markdown.js';

const AUTO = { id: '', nom: 'Auto', description: 'Aura choisit le meilleur modèle pour chaque question', note: '' };
const CLE = 'aura-modele', CLE_SEUL = 'aura-modele-seul';
/** Aura Core pilote toujours la réponse ; on choisit ici le modèle qui rédige. Les versions viennent du serveur, qui ne les envoie qu'à l'administrateur. */
const versions = (l) => l.map((v) => ({ id: v.id, nom: v.nom, etat: v.etat, description: 'Votre modèle rédige, Aura Core dirige et contrôle', note: 'Essai réservé à votre compte. Si ce modèle ne répond pas, aucun autre ne le remplace.', aura: true }));
const EXPLIQUE = 'Aura Core est le cerveau : il comprend la demande, cherche et contrôle la réponse. Il travaille avec tous les choix ci-dessous. Ici, vous choisissez seulement le modèle qui rédige.';
let liste = [AUTO], choisi = '', seul = false;
const actuel = () => liste.find((m) => m.id === choisi) ?? AUTO;
const lire = (cle = CLE) => { try { return localStorage.getItem(cle) ?? ''; } catch { return ''; } };
const garder = (v, cle = CLE) => { try { v ? localStorage.setItem(cle, v) : localStorage.removeItem(cle); } catch { /* stockage fermé */ } };
/** « Ce modèle uniquement » : réservé à l'administrateur (le serveur le vérifie aussi), pour un modèle choisi dans la liste de la console. */
const exclusif = () => { const m = actuel(); return seul && Boolean(m.id) && !m.serveur && !m.aura; };

/** Partie de la question envoyée au serveur. `serveur` : modèle installé par l'administrateur sur son propre serveur. */
export const choixModele = () => { const m = actuel(); return !m.id ? {} : m.serveur ? { model_id: m.id } : { modele: m.id, ...(exclusif() ? { modele_seul: true } : {}) }; };

/** Feuille qui s'ouvre du bas de l'écran. `<dialog>` gère le clavier, Échap et le retour du focus. */
export function feuille(titre, remplir) {
  const d = document.createElement('dialog'); d.className = 'feuille'; d.setAttribute('aria-labelledby', 'feuilleTitre');
  d.innerHTML = `<h2 id="feuilleTitre">${esc(titre)}</h2><div class="feuille-corps"></div><button type="button" class="btn primary" data-fin>Terminé</button>`;
  d.querySelector('[data-fin]').onclick = () => d.close();
  d.onclick = (e) => { if (e.target === d) d.close(); };
  d.onclose = () => d.remove();
  document.body.append(d); remplir(d.querySelector('.feuille-corps')); d.showModal();
  d.querySelector('input:checked')?.scrollIntoView({ block: 'nearest' });
  return d;
}
/** Carte à choix unique : nom, courte explication, étiquette. */
export const carteChoix = (groupe, valeur, coche, nom, detail, etiquette = '') => `<label class="choix"><input type="radio" name="${groupe}" value="${esc(valeur)}" ${coche ? 'checked' : ''}><span class="choix-t"><strong>${esc(nom)}</strong><small>${esc(detail)}</small></span>${etiquette ? `<span class="choix-e">${esc(etiquette)}</span>` : ''}</label>`;

function peindreBouton() { const b = document.querySelector('#modelBtn'); b.querySelector('b').textContent = actuel().nom + (exclusif() ? ' · seul' : ''); b.setAttribute('aria-label', `Modèle d’IA : ${b.textContent.trim()}. Changer de modèle`); b.hidden = liste.length < 2; dispatchEvent(new Event('resize')); }

/** Le vrai nom du modèle qui a écrit la dernière réponse : montré seulement dans le menu, jamais dans la discussion. */
let dernier = '';
export const noterModele = (nom) => { dernier = nom || ''; };

const COCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.500 4.500L19 7.500"/></svg>';
/** Une ligne du menu : nom complet, une phrase, puis la coche du modèle choisi. */
const ligneModele = (m) => {
  const detail = m.id ? m.description : dernier ? `${m.description}. Dernière réponse : ${dernier}` : m.description, etat = m.etat ?? (m.payant ? 'Payant' : '');
  return `<label class="mod"><input type="radio" name="modele" value="${esc(m.id)}" ${m.id === actuel().id ? 'checked' : ''}><span class="mod-t"><strong>${esc(m.nom)}</strong>${etat ? `<em>${esc(etat)}</em>` : ''}<small>${esc(detail)}</small>${m.note ? `<small class="mod-note">${esc(m.note)}</small>` : ''}</span>${COCHE}</label>`;
};

/** Petit menu au-dessus du bouton, comme chez les autres assistants : un appui choisit et referme. */
export function ouvrirModeles(admin = false) {
  const d = feuille('Modèle', (zone) => {
    zone.innerHTML = `<div role="radiogroup" aria-labelledby="feuilleTitre">${liste.map(ligneModele).join('')}</div>${admin ? `<label class="switch" data-seul><span><strong>Ce modèle uniquement</strong><br><span class="s">Aucun autre modèle ne prend la suite s’il est saturé ou en panne. Réservé à l’administrateur.</span></span><input type="checkbox" role="switch" ${seul ? 'checked' : ''}></label><p class="mod-pied" data-coeur>${esc(EXPLIQUE)}</p>` : ''}<p class="mod-pied">À l’oral, Aura choisit toujours le modèle le plus rapide.</p>`;
    const regler = () => { const l = zone.querySelector('[data-seul]'); if (l) l.hidden = !actuel().id || Boolean(actuel().serveur || actuel().aura); };
    zone.onchange = (e) => { if (e.target.type === 'checkbox') { seul = e.target.checked; garder(seul ? 'oui' : '', CLE_SEUL); } else { choisi = e.target.value; garder(choisi); } peindreBouton(); regler(); };
    // Un appui du doigt referme ; au clavier, les flèches parcourent la liste sans la fermer.
    zone.onclick = (e) => { if (e.target.name === 'modele' && e.detail > 0 || e.target.closest('.mod') && e.target.name !== 'modele' && e.detail > 0) setTimeout(() => d.close(), 120); };
    regler();
  });
  d.classList.add('menu-modeles');
  const bouton = document.querySelector('#modelBtn'), b = (bouton.offsetWidth ? bouton : document.querySelector('#composer')).getBoundingClientRect(), large = d.offsetWidth;
  d.style.left = `${Math.max(12, Math.min(b.left, innerWidth - large - 12))}px`; d.style.bottom = `${Math.max(12, innerHeight - b.top + 8)}px`; d.style.maxHeight = `${Math.max(220, b.top - 20)}px`;
  return d;
}

export async function chargerModeles(backend, admin = false) {
  const [ligne, serveur] = await Promise.all([backend.modelesLigne?.().catch(() => []) ?? [], backend.models().catch(() => [])]);
  liste = [admin ? { ...AUTO, description: 'Aura Core choisit le meilleur modèle pour chaque question' } : AUTO, ...(admin ? versions(ligne.aura ?? []) : []), ...ligne, ...serveur.map((m) => ({ id: m.id, nom: m.label, description: m.description ?? '', note: '', serveur: true }))];
  choisi = liste.some((m) => m.id === lire()) ? lire() : ''; seul = admin && lire(CLE_SEUL) === 'oui';
  peindreBouton();
}
