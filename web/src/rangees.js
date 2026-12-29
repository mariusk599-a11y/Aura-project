// Rangées de cartes : plusieurs choix côte à côte. La carte regardée grandit et prend la couleur, les autres reculent.
// C'est toujours le geste de la personne (doigt, souris, clavier, flèches, points) qui anime la rangée : rien ne bouge seul.
// Aura n'a rien de spécial à produire : trois titres « Option 1 », « Idée 2 »… qui se suivent suffisent. Le texte d'origine reste celui qu'on copie, écoute et partage.
import { esc } from './markdown.js';

const TITRE = /^((?:option|choix|idée|idee|offre|solution|piste|proposition|modèle|modele|produit|formule|variante|possibilité|activité|recette|destination|lieu|cadeau|idea|choice|product|offer)\s*(?:n°\s*)?(?:\d{1,2}|[A-H])\b)\s*[:.–—-]*\s*(.*)$/i;
const FIN = 'h2, h3, h4, h5, hr', LOURD = 'figure, section, .table-wrap, .plan-ok', MAX = 900;
const commandes = () => `<div class="rg-bas" hidden>${fleche(-1)}${fleche(1)}</div>`;
const fleche = (sens) => `<button type="button" class="rg-fleche ${sens < 0 ? 'avant' : 'apres'}" data-rg="${sens}" aria-label="${sens < 0 ? 'Voir avant' : 'Voir la suite'}" disabled><svg viewBox="0 0 24 24"><path d="${sens < 0 ? 'm14 6-6 6 6 6' : 'm10 6 6 6-6 6'}"/></svg></button>`;

/** Titre de carte : un titre, ou une ligne entièrement en gras. */
function titre(e) {
  if (!e?.matches?.('h2, h3, h4, h5') && !(e?.matches?.('p') && e.childNodes.length === 1 && e.firstElementChild?.matches('strong'))) return null;
  const m = TITRE.exec(e.textContent.trim()); return m ? { rang: m[1], nom: m[2] || m[1], balise: e.tagName } : null;
}
/** Les flèches n'apparaissent que si tout ne tient pas à l'écran ; chacune s'éteint au bout de la rangée. */
function brancher(boite, piste) {
  const maj = () => { const reste = piste.scrollWidth - piste.clientWidth - piste.scrollLeft; boite.querySelector('.rg-bas').hidden = piste.scrollWidth - piste.clientWidth < 8; boite.querySelector('.avant').disabled = piste.scrollLeft < 8; boite.querySelector('.apres').disabled = reste < 8; };
  boite.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rg]'); if (!b) return; const pas = (piste.firstElementChild?.offsetWidth ?? 200) + 12;
    piste.scrollBy({ left: Number(b.dataset.rg) * Math.max(pas, Math.floor(piste.clientWidth / pas) * pas), behavior: calme() ? 'instant' : 'smooth' });
  });
  piste.addEventListener('scroll', maj, { passive: true }); new ResizeObserver(maj).observe(piste); new MutationObserver(maj).observe(piste, { childList: true, attributes: true, attributeFilter: ['hidden'] }); maj();
}
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Cartes de choix : la carte la plus proche du centre passe devant ; la première et la dernière aussi, au bout de la rangée. */
function animer(boite, piste) {
  const cartes = [...piste.children], points = [...boite.querySelectorAll('.rg-point')], compte = boite.querySelector('.rg-compte'); let devant = -1, voulue = null, prevu = 0, geste = null, glisse = false;
  const max = () => Math.max(1, piste.scrollWidth - piste.clientWidth), milieu = (c) => c.offsetLeft + c.offsetWidth / 2;
  const cible = (i) => Math.max(0, Math.min(max(), milieu(cartes[i]) - piste.clientWidth / 2));
  const aller = (i) => { const k = Math.max(0, Math.min(cartes.length - 1, i)); voulue = k; peindre(); if (!tient()) piste.scrollTo({ left: k === 0 ? 0 : k === cartes.length - 1 ? max() : cible(k), behavior: calme() ? 'instant' : 'smooth' }); };
  const tient = () => piste.scrollWidth - piste.clientWidth < 8;
  const peindre = () => {
    prevu = 0; if (!piste.clientWidth) return; const s = piste.scrollLeft; let i = voulue ?? Math.max(0, devant);
    if (voulue === null && !tient()) i = s < 4 ? 0 : s > max() - 4 ? cartes.length - 1 : cartes.reduce((m, _c, k) => Math.abs(cible(k) - s) < Math.abs(cible(m) - s) ? k : m, 0);
    if (i === devant) return; devant = i;
    cartes.forEach((c, k) => { c.classList.toggle('devant', k === i); }); points.forEach((p, k) => p.setAttribute('aria-current', String(k === i)));
    compte.textContent = `${i + 1} sur ${cartes.length}`; boite.querySelector('.avant').disabled = i === 0; boite.querySelector('.apres').disabled = i === cartes.length - 1;
  };
  const demander = () => { prevu ||= requestAnimationFrame(() => peindre()); };
  piste.addEventListener('scroll', demander, { passive: true }); new ResizeObserver(demander).observe(piste);
  for (const g of ['pointerdown', 'wheel', 'touchstart']) piste.addEventListener(g, () => { voulue = null; }, { passive: true });   // la personne reprend la main
  piste.addEventListener('scrollend', () => { if (!geste && !tient() && devant > 0 && devant < cartes.length - 1 && Math.abs(cible(devant) - piste.scrollLeft) > 4) aller(devant); });
  piste.addEventListener('keydown', (e) => { const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (pas) { e.preventDefault(); aller(devant + pas); } });
  // À la souris, on attrape la rangée et on la tire ; au doigt, le téléphone le fait déjà.
  piste.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('button, a')) geste = { x: e.clientX, de: piste.scrollLeft }; glisse = false; });
  addEventListener('pointermove', (e) => { if (!piste.isConnected || !geste) return; if (Math.abs(e.clientX - geste.x) > 6) { glisse = true; piste.classList.add('tiree'); } if (glisse) piste.scrollLeft = geste.de - (e.clientX - geste.x); });
  addEventListener('pointerup', () => { if (!geste) return; geste = null; piste.classList.remove('tiree'); if (glisse) aller(devant); });
  boite.addEventListener('click', (e) => {
    const f = e.target.closest('[data-rg]'), p = e.target.closest('.rg-point'), c = e.target.closest('.rg-carte');
    if (f) aller(devant + Number(f.dataset.rg)); else if (p) aller(points.indexOf(p)); else if (c && !glisse && !e.target.closest('button, a') && getSelection().isCollapsed) aller(cartes.indexOf(c));
  });
  peindre();
}
/** Sources d'une réponse : la rangée existait, elle reçoit ses flèches. */
export function fleches(piste) {
  if (piste.parentElement.matches('.rangee')) return;
  const boite = document.createElement('div'); boite.className = 'rangee rg-sources'; piste.replaceWith(boite); boite.append(piste); boite.insertAdjacentHTML('beforeend', commandes()); brancher(boite, piste);
}
/** Place où la personne en était dans chaque rangée : la réponse se redessine pendant qu'elle s'écrit. */
export const placesRangees = (corps) => [...corps.querySelectorAll('.rg-piste')].map((p) => p.scrollLeft);

export function poserRangees(corps, { places = [], fini = false, arrive = false, choisir } = {}) {
  // « **Option 1 : Le bus** » suivi de son texte à la ligne : un seul paragraphe, que l'on sépare en titre et en texte.
  const colles = [...corps.children].filter((p) => p.matches('p') && p.firstChild?.nodeName === 'STRONG' && p.childNodes[1]?.nodeName === 'BR' && TITRE.test(p.firstChild.textContent.trim()));
  if (colles.length >= (fini ? 3 : 1)) for (const p of colles) { const h = document.createElement('p'); h.append(p.firstChild); p.firstChild.remove(); p.before(h); }
  let e = corps.firstElementChild, rang = 0;
  while (e) {
    const t = titre(e); if (!t) { e = e.nextElementSibling; continue; }
    const cartes = []; let x = e, u = t;
    while (u && u.balise === t.balise) {
      const c = { tete: x, ...u, suite: [] }; x = x.nextElementSibling;
      while (x && !x.matches(FIN) && !titre(x)) { c.suite.push(x); x = x.nextElementSibling; }
      cartes.push(c); u = titre(x);
    }
    // Une phrase de conclusion après le dernier choix n'appartient pas à sa carte.
    const der = cartes.at(-1), autres = Math.max(1, ...cartes.slice(0, -1).map((c) => c.suite.length));
    if (cartes.length > 1) while (der.suite.length > autres && der.suite.at(-1).matches('p')) x = der.suite.pop();
    if (cartes.length < (fini ? 3 : 1) || cartes.some((c) => c.suite.some((s) => s.matches(LOURD)) || c.suite.reduce((n, s) => n + s.textContent.length, 0) > MAX)) { e = x; continue; }
    const boite = document.createElement('div'), piste = document.createElement('ul'); boite.className = 'rangee rg-choix'; piste.className = 'rg-piste'; piste.tabIndex = 0; piste.setAttribute('aria-label', `${cartes.length} choix, à faire défiler`);
    e.before(boite); boite.append(piste);
    for (const c of cartes) {
      const li = document.createElement('li'); li.className = 'rg-carte'; li.innerHTML = `${c.nom === c.rang ? '' : `<span class="rg-rang">${esc(c.rang)}</span>`}<strong class="rg-nom">${esc(c.nom)}</strong><div class="rg-texte"></div>`;
      li.querySelector('.rg-texte').append(...c.suite); c.tete.remove();
      if (fini && choisir) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small rg-choisir'; b.textContent = 'Choisir'; b.setAttribute('aria-label', `Choisir ${c.nom}`); b.addEventListener('click', () => { for (const a of piste.querySelectorAll('.rg-choisir')) { a.textContent = a === b ? 'Choisi ✓' : 'Choisir'; a.closest('.rg-carte').classList.toggle('choisie', a === b); } choisir(c.nom === c.rang ? c.rang : `${c.rang} : ${c.nom}`); }); li.append(b); }
      piste.append(li);
    }
    boite.insertAdjacentHTML('beforeend', `<div class="rg-bas"><span class="rg-points">${cartes.map((c, k) => `<button type="button" class="rg-point" aria-label="Aller à la carte ${k + 1}, ${esc(c.nom)}"></button>`).join('')}</span><span class="rg-compte" aria-live="polite"></span>${fleche(-1)}${fleche(1)}</div>`);
    if (places[rang]) piste.scrollLeft = places[rang]; rang++; if (arrive) boite.classList.add('arrive');
    animer(boite, piste); e = x;
  }
}
