// Visage d'Aura : applique l'apparence choisie dans la console. Les fonctions ne changent pas, seulement leur place à l'écran.
import { peindreAccueil, SOUS_TITRES } from './accueils.js';
import { apparence, choisie, estLaNuit, nomApparence, personnel } from './apparences.js';
import { enCadre } from './cadre.js';
import { cielTemps, Decor, estNuit, estTemps, heureDe } from './decor.js';
import { PAGES, variables } from './formats.js';
import { esc } from './markdown.js';
import { feuille } from './modeles.js';

const $ = (s, r = document) => r.querySelector(s);
const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const garder = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* stockage fermé */ } };
const racine = document.documentElement;
let impose = null, cleActuelle = '', actuel = apparence(), valeur = 'actuelle', decor = null, minuterie, options = {}, releve = null;

/** Essai lancé depuis la console : il ne se voit que dans ce navigateur, pendant 30 minutes. */
function apercu() {
  try { const a = enCadre ? null : JSON.parse(lire('aura-apercu')); return a && a.fin > Date.now() && (typeof a.id === 'string' || personnel(a.id)) ? a : null; } catch { return null; }
}
const temps = () => (actuel.scene === 'meteo' ? releve?.temps ?? null : null);
export const themeLibre = () => actuel.theme === 'choix';
export const apparenceSimple = () => actuel.id !== 'actuelle';

function theme() {
  if (actuel.theme === 'heure') return cielTemps(heureDe(actuel.scene), temps()).clair ? 'light' : 'dark';
  if (actuel.theme !== 'choix') return actuel.theme;
  if (impose) return impose;
  const v = lire('aura-theme'); return v === 'light' || v === 'dark' ? v : actuel.defaut;
}
/** Format de l'Atelier : ses couleurs et ses réglages deviennent des variables et des attributs, lus par style.css. */
let posees = [];
function teinter(sombre) {
  const r = actuel.reglages, v = r ? variables(r, sombre) : {};
  for (const k of posees) if (!(k in v)) racine.style.removeProperty(k);
  for (const [k, x] of Object.entries(v)) racine.style.setProperty(k, x);
  posees = Object.keys(v); if (!enCadre && !apercu()) garder('aura-apparence-style', r ? Object.entries(v).map(([k, x]) => `${k}:${x}`).join(';') : null);
}
function disposer() {
  const r = actuel.reglages, d = racine.dataset, poser = (k, v) => { v ? d[k] = v : delete d[k]; };
  poser('format', r && actuel.id); for (const k of ['police', 'taille', 'trait', 'coins', 'espace', 'animation', 'menu']) poser(`f${k[0].toUpperCase()}${k.slice(1)}`, r?.[k]);
  poser('accueil', r?.pages.accueil); poser('discussion', r?.pages.discussion);
  poser('travail', actuel.id.startsWith('etabli') || r?.pages.creation === 'part' ? 'part' : null);
  peindreAccueil(r?.pages.accueil ?? null); dispatchEvent(new Event('aura-disposition'));
}
/** Présentation d'une page du menu : « cote » laisse la discussion visible. */
export const presentation = (panneau) => { const g = PAGES.find((x) => x.panneaux?.includes(panneau)); return (g && actuel.reglages?.pages[g.id]) || 'pleine'; };
/** Aperçu dans la console : un format et une lumière, sans rien enregistrer. */
export function montrer(v, t) { impose = t === 'dark' ? 'dark' : 'light'; appliquer(v); }

export function couleurs() {
  const t = theme(); options.setTheme(t); if (!enCadre) garder('aura-apparence-theme', t); teinter(t === 'dark');
  if (actuel.scene && !estNuit(actuel.scene)) {
    const s = cielTemps(heureDe(actuel.scene), temps()), css = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(' ')})`;
    racine.style.setProperty('--fond', css(s.bas)); racine.style.setProperty('--fond-haut', css(s.haut)); racine.style.setProperty('--fond-milieu', css(s.milieu));
  } else for (const v of ['--fond', '--fond-haut', '--fond-milieu']) racine.style.removeProperty(v);
  const h = new Date().getHours(), soir = h >= 18 || h < 4;
  $('#accueilSub').textContent = actuel.reglages ? SOUS_TITRES[actuel.reglages.pages.accueil] : actuel.id === 'epure' ? 'Comment puis-je vous aider ?' : estNuit(actuel.scene) ? 'Je vous écoute' : 'Que voulez-vous faire ?';
  if (actuel.scene) $('#helloWord').textContent = soir || (estNuit(actuel.scene) && actuel.id !== 'obsidienne') ? 'Bonsoir' : 'Bonjour';
}
function animer() {
  decor?.arreter(); decor = null; $('#decor')?.remove();
  if (!actuel.scene) return;
  const c = Object.assign(document.createElement('canvas'), { id: 'decor', className: 'decor' }); c.setAttribute('aria-hidden', 'true'); document.body.prepend(c);
  try { decor = new Decor(c, { scene: actuel.scene, fixe: matchMedia('(prefers-reduced-motion: reduce)').matches }); } catch { c.remove(); }   // le dégradé de fond reste
}
/** Le décor vit aussi pendant la conversation, plus calmement ; il ne s'arrête que caché par une page, une feuille ou l'assistant vocal en grand. */
const surveiller = () => { if (decor) { decor.calme = $('#welcome').hidden; decor.actif = $('#sheet').hidden && !$('dialog[open]') && !$('.oral:not(.reduit)'); } };

/** Météo réelle : la ville vient du fuseau horaire de l'appareil, ou du choix de la personne. Aucune position GPS n'est demandée. */
const ville = () => lire('aura-ville') || (Intl.DateTimeFormat().resolvedOptions().timeZone ?? '').split('/').slice(1).pop()?.replace(/_/g, ' ') || 'Paris';
const lireMeteo = () => { try { return JSON.parse(lire('aura-meteo')); } catch { return null; } };
export async function actualiserMeteo(force = false) {
  const b = $('#accueilMeteo'); b.hidden = actuel.scene !== 'meteo'; if (b.hidden) return true;
  const v = ville(), g = lireMeteo(), peindre = () => { b.textContent = releve ? `${releve.lieu} · ${releve.degres} °C · ${releve.texte}` : `Choisir ma ville`; if (decor) { decor.temps = temps(); decor.dessiner(); } couleurs(); };
  if (g?.ville === v && estTemps(g.temps) && Date.now() - g.a < 10_800_000) { releve = g; peindre(); if (!force && Date.now() - g.a < 1_500_000) return true; } else { releve = null; peindre(); }
  const r = await options.meteo?.(v).catch(() => null);
  if (!r || !estTemps(r.temps)) return Boolean(releve);   // sans relevé, le ciel suit simplement l'heure
  releve = { ...r, degres: Number(r.degres), ville: v, a: Date.now() }; garder('aura-meteo', JSON.stringify(releve)); peindre(); return true;
}
function choisirVille() {
  const d = feuille('Votre ville', (z) => {
    z.innerHTML = `<form id="villeForm"><label for="villeChamp">Ville pour la météo</label><input id="villeChamp" class="input" required minlength="2" maxlength="60" autocomplete="address-level2" value="${esc(ville())}"><p class="small muted">Aura ne demande pas votre position. Ce choix reste sur cet appareil.</p><p class="small" role="status" id="villeEtat"></p><button class="btn primary">Enregistrer</button></form>`;
    $('#villeForm', z).onsubmit = async (e) => {
      e.preventDefault(); const avant = lire('aura-ville'), n = $('#villeChamp', z).value.trim(), b = $('button', z); b.disabled = true; garder('aura-ville', n);
      if (await actualiserMeteo(true)) d.close(); else { garder('aura-ville', avant); $('#villeEtat', z).textContent = 'Météo introuvable pour cette ville. Vérifiez le nom ou réessayez plus tard.'; b.disabled = false; actualiserMeteo(); }
    };
  });
  $('[data-fin]', d).textContent = 'Fermer';
}

export function appliquer(id) {
  valeur = typeof id === 'string' || personnel(id) ? id : 'actuelle';
  const essai = apercu(), a = choisie(essai?.id ?? valeur, essai?.nuit ?? estLaNuit());
  if (!essai && !enCadre) { garder('aura-apparence', a.id); garder('aura-apparence-valeur', personnel(valeur) ? JSON.stringify(valeur) : valeur); }
  const cle = JSON.stringify([a.id, a.reglages]), change = cle !== cleActuelle || !racine.dataset.apparence; cleActuelle = cle; actuel = a;
  racine.dataset.apparence = a.id; racine.dataset.famille = a.scene ? (estNuit(a.scene) ? 'nuit' : 'ciel') : 'simple'; racine.classList.toggle('neuf', a.id !== 'actuelle');
  couleurs(); if (change) { disposer(); animer(); }
  if (change) actualiserMeteo();
  options.moteur?.taire(a.id !== 'actuelle');
  if (essai && !$('#apercuBarre')) {
    const b = document.createElement('div'); b.id = 'apercuBarre'; b.className = 'apercu-barre'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>Essai : <strong>${esc(nomApparence(essai.id))}</strong>. Vous seul le voyez.</span>${String(essai.id).includes('+') ? `<button type="button" class="btn small" data-moment>${(essai.nuit ?? estLaNuit()) ? 'Voir le jour' : 'Voir la nuit'}</button>` : ''}<button type="button" class="btn small" data-quitter>Quitter l’essai</button>`;
    const m = b.querySelector('[data-moment]'); if (m) m.onclick = () => { garder('aura-apercu', JSON.stringify({ ...essai, nuit: !(essai.nuit ?? estLaNuit()) })); location.reload(); };
    b.querySelector('[data-quitter]').onclick = () => { garder('aura-apercu', null); location.reload(); };
    $('.topbar').after(b);
  }
}
/** Apparence demandée au serveur dès l'ouverture, sans attendre la connexion : pas de changement visible en cours de route. */
export async function demanderApparence(cfg) {
  if (!cfg.supabaseUrl || !cfg.supabaseKey || navigator.onLine === false) return undefined;
  try {
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/app_settings?key=eq.apparence&select=value`, { headers: { apikey: cfg.supabaseKey }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return undefined;
    const l = await r.json(); return Array.isArray(l) ? l[0]?.value ?? 'actuelle' : undefined;
  } catch { return undefined; }
}

/** Bouton « + » : tout ce qui n'est pas à l'écran. Il relaie les vrais boutons d'Aura, donc aucune fonction ne peut manquer. */
function ouvrirPlus() {
  const fermer = (suite) => { d.close(); suite(); };
  const ligne = (k, trait, nom, plus = '') => `<button type="button" class="plus-l" data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trait}"/></svg><span>${nom}</span>${plus}</button>`;
  const bascule = (id, nom) => `<label class="plus-l"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${id === 'webToggle' ? 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18' : 'M3 7h6l2 2h10v11H3z'}"/></svg><span>${nom}</span><input type="checkbox" role="switch" data-pour="${id}" ${$(`#${id}`).checked ? 'checked' : ''}></label>`;
  const choix = (id) => { const b = $(`#${id}`); return b.hidden ? '' : ligne(id, id === 'voixBtn' ? 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' : 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', id === 'voixBtn' ? 'Voix' : 'Modèle', `<em>${esc($('b', b).textContent)}</em>`); };
  const d = feuille('Ajouter ou choisir', (z) => {
    z.innerHTML = `<div class="plus-trio"><button type="button" data-k="photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>Photo</button><button type="button" data-k="fichier"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v4h4"/></svg>Fichier</button><button type="button" data-k="outils"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>Outils</button></div>
      ${ligne('cap:image', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 8.500h.01', 'Créer une image')}${ligne('cap:film', 'M4 6h16v12H4zM10 9.500v5l4-2.500z', 'Faire une vidéo')}${ligne('cap:document', 'M6 3h8l4 4v14H6zM9 12h6M9 16h6', 'Lire ou traduire un document')}${ligne('cap:ecrit', 'M4 20l1-4L16 5l3 3L8 19z', 'Rédiger un texte')}
      ${bascule('webToggle', 'Chercher sur internet')}${bascule('filesToggle', 'Utiliser mes fichiers')}${choix('modelBtn')}${choix('voixBtn')}`;
    z.onchange = (e) => { const c = e.target.closest('[data-pour]'); if (c) { const v = $(`#${c.dataset.pour}`); if (v.checked !== c.checked) v.click(); } };
    z.onclick = (e) => {
      const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
      if (k === 'photo') { const f = $('#fileInput'), tout = f.accept; f.accept = 'image/*'; fermer(() => $('#attachBtn').click()); setTimeout(() => { f.accept = tout; }, 1000); }
      else if (k === 'fichier') fermer(() => $('#attachBtn').click());
      else if (k === 'outils') fermer(ouvrirOutils);
      else if (k.startsWith('cap:')) fermer(() => $(`#welcome [data-cap="${k.slice(4)}"]`).click());
      else fermer(() => $(`#${k}`).click());
    };
  });
  $('[data-fin]', d).textContent = 'Fermer';
}
/** Tous les outils, lus dans le menu et l'accueil d'origine : un outil ajouté plus tard y apparaît tout seul. */
function ouvrirOutils() {
  const d = feuille('Tous les outils', (z) => {
    z.innerHTML = `<div class="plus-grille">${[...document.querySelectorAll('#drawer .drawer-actions [data-panel]')].map((b) => `<button type="button" data-p="${b.dataset.panel}">${$('svg', b).outerHTML}<span>${esc($('span', b).textContent)}</span></button>`).join('')}</div>
      <p class="plus-titre">Écrire avec un modèle</p><div class="plus-modes">${[...document.querySelectorAll('#modes [data-mode]')].map((b) => `<button type="button" data-m="${b.dataset.mode}">${esc($('strong', b).textContent)}</button>`).join('')}</div>`;
    z.onclick = (e) => {
      const p = e.target.closest('[data-p]')?.dataset.p, m = e.target.closest('[data-m]')?.dataset.m;
      if (p) { d.close(); $(`#drawer .drawer-actions [data-panel="${p}"]`).click(); } else if (m) { d.close(); $(`#modes [data-mode="${m}"]`).click(); }
    };
  });
  $('[data-fin]', d).textContent = 'Fermer';
}

export function preparerVisage(o) {
  options = o; const v = lire('aura-apparence-valeur') ?? 'actuelle'; let garde = v; if (v.startsWith('{')) try { garde = JSON.parse(v); } catch { garde = 'actuelle'; }
  appliquer(garde);
  $('#plusBtn').onclick = ouvrirPlus;
  const b = $('#outilsBtn'), zone = $('#drawer .drawer-actions');
  b.onclick = () => { const v = zone.classList.toggle('ouvert'); b.setAttribute('aria-expanded', String(v)); };
  // Glisser sur l'accueil fait tourner l'espace ; faire défiler reste possible.
  const w = $('#thread'); let g = null;
  w.addEventListener('pointerdown', (e) => { if (decor && estNuit(actuel.scene) && !$('#welcome').hidden && !e.target.closest('button,a,input')) g = [e.clientX, e.clientY]; });
  addEventListener('pointermove', (e) => { if (!g) return; decor?.tourner(e.clientX - g[0], e.clientY - g[1]); g = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { g = null; });
  $('#accueilMeteo').onclick = choisirVille; setInterval(() => { if (!document.hidden) actualiserMeteo(); }, 600_000);
  setInterval(surveiller, 300);
  clearInterval(minuterie); minuterie = setInterval(() => {
    if (String(valeur).includes('+') && choisie(valeur).id !== actuel.id && !apercu() && !$('#welcome').hidden) appliquer(valeur);   // le jour se lève ou la nuit tombe : jamais au milieu d'une conversation
    else if (actuel.theme === 'heure') couleurs();
  }, 60_000);
}
