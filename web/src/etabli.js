// L'Établi : le dernier travail (document, tableau, application, image, vidéo) reste en vue pendant qu'on en parle.
// Le travail ne quitte jamais sa réponse : il est seulement affiché ailleurs. Ses boutons, son état et sa copie restent donc les mêmes.
// Une fonction future s'affiche ici en ajoutant une ligne à TRAVAUX.
import { esc } from './markdown.js';

const TRAVAUX = [
  ['.application:has(iframe)', (e) => e.querySelector('.app-barre strong')?.textContent || 'Application'],
  ['.fichier', (e) => e.querySelector('.fichier-tete strong')?.textContent || 'Document'],
  ['.film', () => 'Vidéo'],
  ['.gen-img', () => 'Image'],
  ['figure.code.creation', (e) => e.querySelector('figcaption span')?.textContent || 'Création'],
  ['.table-wrap', () => 'Tableau'],
];
const QUOI = TRAVAUX.map(([s]) => s).join(','), nom = (e) => TRAVAUX.find(([s]) => e.matches(s))[1](e).trim().slice(0, 80);
const $ = (s) => document.querySelector(s), app = () => $('#app'), actif = () => document.documentElement.dataset.apparence?.startsWith('etabli');
const MIN = 22, MAX = 68, borner = (v) => Math.min(MAX, Math.max(MIN, Math.round(v)));
let choisi = null, range = false, connus = new Set(), prevu = 0, panneau;

/** Travaux des réponses terminées, dans l'ordre. Un tableau à l'intérieur d'un document n'est pas un travail à part. */
const travaux = () => [...document.querySelectorAll('#messages .msg.assistant')].filter((li) => li.querySelector('.msg-actions:not([hidden])'))
  .flatMap((li) => [...li.querySelectorAll('.body')].flatMap((b) => [...b.querySelectorAll(QUOI)].filter((e) => !e.parentElement.closest(QUOI))));

function placer() {
  const zone = $('#etabliZone'), r = zone?.getBoundingClientRect(), s = document.documentElement.style;
  if (!r) return;
  for (const [k, v] of [['x', r.left], ['y', r.top], ['l', r.width], ['h', r.height]]) s.setProperty(`--etabli-${k}`, `${v}px`);
  app().classList.toggle('etabli-cache', !r.height);   // clavier ouvert sur un petit écran : la place va à l'écriture
}
function maj() {
  prevu = 0;
  const liste = actif() ? travaux() : [], neufs = liste.filter((e) => !connus.has(e));
  if (neufs.length) { choisi = neufs.at(-1); range = false; }
  connus = new Set(liste); if (!connus.has(choisi)) choisi = liste.at(-1) ?? null;
  const montre = choisi && !range, i = liste.indexOf(choisi);
  for (const e of document.querySelectorAll('.sur-etabli')) if (e !== choisi || !montre) e.classList.remove('sur-etabli');
  if (montre) choisi.classList.add('sur-etabli');
  app().classList.toggle('avec-etabli', Boolean(montre)); panneau.hidden = !montre;
  if (montre) {
    $('#etabliNom').textContent = nom(choisi); $('#etabliRang').textContent = liste.length > 1 ? `${i + 1} sur ${liste.length}` : '';
    $('#etabliAvant').hidden = $('#etabliApres').hidden = liste.length < 2; $('#etabliAvant').disabled = i <= 0; $('#etabliApres').disabled = i >= liste.length - 1;
  }
  // Sous chaque réponse, un bouton dit où est son travail et permet de le remettre en haut.
  for (const li of document.querySelectorAll('#messages .msg.assistant')) {
    const miens = liste.filter((e) => li.contains(e)), html = miens.map((e) => `<button type="button" data-etabli="${liste.indexOf(e)}" aria-pressed="${montre && e === choisi}">${esc(nom(e))}<span>${montre && e === choisi ? 'affiché à part' : 'afficher à part'}</span></button>`).join('');
    let z = li.querySelector('.etabli-liens');
    if (!html) z?.remove(); else { if (!z) { z = document.createElement('div'); z.className = 'etabli-liens'; li.querySelector('.body').after(z); } if (z._html !== html) z.innerHTML = z._html = html; }
  }
  placer();
}
const demander = () => { if (!prevu) prevu = requestAnimationFrame(maj); };
const aller = (e) => { choisi = e; range = false; maj(); if (choisi) choisi.scrollTop = 0; };

export function preparerEtabli() {
  const lire = () => { try { return Number(localStorage.getItem('aura-etabli')) || 0; } catch { return 0; } };
  $('.topbar').insertAdjacentHTML('afterend', `<section id="etabli" class="etabli" aria-label="Travail en cours" hidden><div class="etabli-tete"><strong id="etabliNom"></strong><span id="etabliRang"></span>
    <button type="button" class="icon-btn" id="etabliAvant" aria-label="Travail précédent"><svg viewBox="0 0 24 24"><path d="m14 6-6 6 6 6"/></svg></button><button type="button" class="icon-btn" id="etabliApres" aria-label="Travail suivant"><svg viewBox="0 0 24 24"><path d="m10 6 6 6-6 6"/></svg></button>
    <button type="button" class="icon-btn" id="etabliRanger" aria-label="Remettre le travail dans la discussion"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div id="etabliZone"></div><div id="etabliPoignee" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Hauteur du travail" aria-valuemin="${MIN}" aria-valuemax="${MAX}"></div></section>`);
  panneau = $('#etabli'); const poignee = $('#etabliPoignee');
  const part = (v) => { const n = borner(v); document.documentElement.style.setProperty('--etabli-part', `${n}dvh`); poignee.setAttribute('aria-valuenow', n); return n; };
  let taille = part(lire() || 44);
  const garder = () => { try { localStorage.setItem('aura-etabli', taille); } catch { /* stockage fermé */ } };
  poignee.onpointerdown = (e) => { poignee.setPointerCapture(e.pointerId); const y = e.clientY, depart = taille; poignee.onpointermove = (m) => { taille = part(depart + (m.clientY - y) / innerHeight * 100); }; };
  poignee.onpointerup = poignee.onpointercancel = () => { poignee.onpointermove = null; garder(); };
  poignee.onkeydown = (e) => { const d = { ArrowUp: -4, ArrowDown: 4 }[e.key]; if (!d) return; e.preventDefault(); taille = part(taille + d); garder(); };
  $('#etabliRanger').onclick = () => { range = true; maj(); };
  for (const [b, d] of [['#etabliAvant', -1], ['#etabliApres', 1]]) $(b).onclick = () => { const l = travaux(), e = l[l.indexOf(choisi) + d]; if (e) aller(e); };
  $('#messages').addEventListener('click', (e) => { const b = e.target.closest('[data-etabli]'); if (!b) return; e.stopPropagation(); const t = travaux()[b.dataset.etabli]; if (b.getAttribute('aria-pressed') === 'true') { range = true; maj(); t.scrollIntoView({ block: 'nearest' }); } else if (t) aller(t); });
  new ResizeObserver(placer).observe($('#etabliZone')); addEventListener('resize', placer);
  new MutationObserver(demander).observe($('#messages'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(demander).observe(document.documentElement, { attributes: true, attributeFilter: ['data-apparence'] });
  maj();
}
