// Voir une image ou une vidéo en grand : un appui l'ouvre, deux doigts ou un double appui zooment, un doigt déplace ou passe à la suivante.
import { esc } from './markdown.js';

const trait = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const bouton = (k, nom, d) => `<button type="button" class="icon-btn" data-v="${k}" aria-label="${nom}" title="${nom}">${trait(d)}</button>`;
const IMAGES = '.gen-img img[src], .msg-pieces img, .msg-pieces video, .prod-thumbs img';

/** Tout ce qui peut s'ouvrir dans la conversation, dans l'ordre. */
const lire = (e) => ({ e, video: e.tagName === 'VIDEO', src: e.dataset.grand || e.currentSrc || e.src, nom: e.alt || e.getAttribute('aria-label') || '' });

export function ouvrirEnGrand(element) {
  const liste = [...document.querySelectorAll('#messages :is(' + IMAGES + ')')].map(lire); let i = Math.max(0, liste.findIndex((x) => x.e === element));
  const d = document.createElement('dialog'); d.className = 'visionneuse'; d.setAttribute('aria-label', 'En grand');
  d.innerHTML = `<div class="vis-haut"><span class="vis-rang"></span>${bouton('moins', 'Réduire', 'M5 12h14')}${bouton('plus', 'Agrandir', 'M12 5v14M5 12h14')}${bouton('garder', 'Télécharger', 'M12 4v11M7 11l5 5 5-5M5 20h14')}${bouton('fermer', 'Fermer', 'M6 6l12 12M18 6 6 18')}</div><div class="vis-zone"></div>${bouton('avant', 'Précédente', 'm15 5-7 7 7 7')}${bouton('apres', 'Suivante', 'm9 5 7 7-7 7')}<p class="vis-nom"></p>`;
  const $ = (s) => d.querySelector(s), zone = $('.vis-zone'), doigts = new Map(); let z = 1, x = 0, y = 0, geste = null, dernier = 0, media;
  const poser = () => {
    const mx = Math.max(0, (media.offsetWidth * z - zone.clientWidth) / 2), my = Math.max(0, (media.offsetHeight * z - zone.clientHeight) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)); media.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    $('[data-v="moins"]').disabled = z <= 1; $('[data-v="plus"]').disabled = z >= 6;
  };
  /** Le point touché reste sous le doigt. */
  const zoomer = (n, px = 0, py = 0) => { const k = Math.min(6, Math.max(1, n)), r = k / z; x = px - (px - x) * r; y = py - (py - y) * r; z = k; poser(); };
  const montrer = (n) => {
    i = (n + liste.length) % liste.length; const m = liste[i]; z = 1; x = y = 0; doigts.clear(); geste = null;
    zone.innerHTML = m.video ? '<video controls autoplay playsinline></video>' : '<img alt="" draggable="false">'; media = zone.firstChild; media.src = m.src;
    if (!m.video) { media.alt = m.nom; media.onload = poser; } $('.vis-nom').textContent = m.nom; $('.vis-rang').textContent = liste.length > 1 ? `${i + 1} sur ${liste.length}` : '';
    for (const k of ['moins', 'plus']) $(`[data-v="${k}"]`).hidden = m.video; for (const k of ['avant', 'apres']) $(`[data-v="${k}"]`).hidden = liste.length < 2; poser();
  };
  const garder = () => { const m = liste[i], a = Object.assign(document.createElement('a'), { href: m.src, download: m.e.closest('.msg-pieces') && m.nom ? m.nom.replace(/^Vidéo : /, '') : 'aura-image.jpg' }); document.body.append(a); a.click(); a.remove(); };
  const point = (e) => { const r = zone.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
  const deux = () => { const [a, b] = [...doigts.values()]; return { l: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  zone.onpointerdown = (e) => { if (liste[i].video) return; zone.setPointerCapture(e.pointerId); doigts.set(e.pointerId, point(e)); geste = doigts.size > 1 ? { pince: true } : { debut: point(e), bouge: 0 }; };
  zone.onpointermove = (e) => {
    if (!doigts.has(e.pointerId)) return; const p = point(e), a = doigts.get(e.pointerId);
    if (doigts.size === 2) { const v = deux(); doigts.set(e.pointerId, p); const n = deux(); x += n.x - v.x; y += n.y - v.y; zoomer(z * n.l / v.l, n.x, n.y); return; }
    doigts.set(e.pointerId, p); geste.bouge = Math.max(geste.bouge ?? 0, Math.hypot(p.x - (geste.debut ?? p).x, p.y - (geste.debut ?? p).y)); if (z > 1) { x += p.x - a.x; y += p.y - a.y; poser(); }
  };
  zone.onpointerup = zone.onpointercancel = (e) => {
    if (!doigts.delete(e.pointerId) || doigts.size || !geste || geste.pince || e.type === 'pointercancel') return; const p = point(e), dx = p.x - geste.debut.x;
    if (z === 1 && Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(p.y - geste.debut.y) && liste.length > 1) return montrer(i + (dx < 0 ? 1 : -1));
    if (geste.bouge > 10) return; if (Date.now() - dernier < 320) { dernier = 0; zoomer(z > 1 ? 1 : 2.5, p.x, p.y); } else dernier = Date.now();
  };
  zone.addEventListener('wheel', (e) => { if (liste[i].video) return; e.preventDefault(); const p = point(e); zoomer(z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), p.x, p.y); }, { passive: false });
  d.onclick = (e) => {
    const k = e.target.closest('[data-v]')?.dataset.v;
    if (k === 'fermer') d.close(); else if (k === 'avant') montrer(i - 1); else if (k === 'apres') montrer(i + 1); else if (k === 'plus') zoomer(z * 1.6); else if (k === 'moins') zoomer(z / 1.6);
    else if (k === 'garder') garder();
  };
  d.onkeydown = (e) => { if (liste[i].video && e.target === media) return; if (e.key === 'ArrowLeft') montrer(i - 1); else if (e.key === 'ArrowRight') montrer(i + 1); else if (e.key === '+') zoomer(z * 1.6); else if (e.key === '-') zoomer(z / 1.6); };
  const redessiner = () => poser(); addEventListener('resize', redessiner);
  d.onclose = () => { removeEventListener('resize', redessiner); d.remove(); if (element.isConnected) element.focus({ preventScroll: true }); };
  document.body.append(d); d.showModal(); montrer(i); $('[data-v="fermer"]').focus();
}

/** Rend les images et vidéos de la conversation ouvrables, au doigt, à la souris et au clavier. */
export function preparerVisionneuse(racine) {
  const cible = (e) => { const m = e.target.closest?.(IMAGES); return m && (m.dataset.grand || m.getAttribute('src')) ? m : null; };
  racine.addEventListener('click', (e) => { const m = cible(e); if (m) { e.preventDefault(); ouvrirEnGrand(m); } });
  racine.addEventListener('keydown', (e) => { const m = cible(e); if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ouvrirEnGrand(m); } });
}
/** Les pièces d'un message : photo et vidéo se voient et s'ouvrent, les autres fichiers gardent leur nom. */
export function pieceEnvoyee(p) {
  const f = p.original, type = f?.type ?? '', nom = esc(p.nom);
  if (p.vignette) return `<img src="${p.vignette}"${f && type.startsWith('image/') && type !== 'image/heic' ? ` data-grand="${URL.createObjectURL(f)}"` : ''} alt="${nom}" tabindex="0" role="button">`;
  if (type.startsWith('video/')) return `<video src="${URL.createObjectURL(f)}#t=0.1" data-grand="${URL.createObjectURL(f)}" muted playsinline preload="metadata" aria-label="Vidéo : ${nom}" tabindex="0" role="button"></video>`;
  return `<span class="ctx">${p.son ? '🎧' : '📄'} <span class="piece-nom">${nom}</span></span>`;
}
