// Sélecteur de modèle et feuille de choix, au-dessus de la zone de texte. La liste vient de la console d'administration.
import { esc } from './markdown.js';

const AUTO = { id: '', nom: 'Auto', description: 'Aura choisit le meilleur modèle pour chaque question', note: '' };
const CLE = 'aura-modele';
let liste = [AUTO], choisi = '';
const actuel = () => liste.find((m) => m.id === choisi) ?? AUTO;
const lire = () => { try { return localStorage.getItem(CLE) ?? ''; } catch { return ''; } };
const garder = (v) => { try { v ? localStorage.setItem(CLE, v) : localStorage.removeItem(CLE); } catch { /* stockage fermé */ } };

/** Partie de la question envoyée au serveur. `serveur` : modèle installé par l'administrateur sur son propre serveur. */
export const choixModele = () => { const m = actuel(); return !m.id ? {} : m.serveur ? { model_id: m.id } : { modele: m.id }; };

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

function peindreBouton() { const b = document.querySelector('#modelBtn'); b.querySelector('b').textContent = actuel().nom; b.hidden = liste.length < 2; }

export function ouvrirModeles() {
  feuille('Choisir un modèle', (zone) => {
    zone.innerHTML = `<div role="radiogroup" aria-labelledby="feuilleTitre">${liste.map((m) => carteChoix('modele', m.id, m.id === actuel().id, m.nom, m.description, m.id ? (m.payant ? 'Payant' : 'Gratuit') : 'Recommandé')).join('')}</div><p class="choix-note" aria-live="polite"></p>`;
    const note = () => { zone.querySelector('.choix-note').textContent = actuel().note || 'À l’oral, Aura choisit toujours le modèle le plus rapide.'; };
    zone.onchange = (e) => { choisi = e.target.value; garder(choisi); peindreBouton(); note(); };
    note();
  });
}

export async function chargerModeles(backend) {
  const [ligne, serveur] = await Promise.all([backend.modelesLigne?.().catch(() => []) ?? [], backend.models().catch(() => [])]);
  liste = [AUTO, ...ligne, ...serveur.map((m) => ({ id: m.id, nom: m.label, description: m.description ?? '', note: '', serveur: true }))];
  choisi = liste.some((m) => m.id === lire()) ? lire() : '';
  peindreBouton();
}
