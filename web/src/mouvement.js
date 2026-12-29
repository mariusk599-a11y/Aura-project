// Le mouvement des styles « Claire », « La feuille » et « Bleu vif et feuille ». Chaque effet répond à un geste : envoyer, écrire, lire plus bas, ouvrir le menu.
// Rien ne tourne en boucle ni ne démarre seul, et tout s'arrête si le téléphone demande moins d'animations (style.css).
const $ = (s) => document.querySelector(s);

/** La question posée quitte la zone d'écriture et prend sa place de titre ; la réponse monte dessous. */
export function envoler(...elements) {
  for (const li of elements) { if (!li) continue; li.classList.add('envoi'); setTimeout(() => li.classList.remove('envoi'), 700); }
}
/** Titre passé sous la réponse : sa vraie place, et non celle où il reste accroché. Les positions de mise en page ignorent les animations en cours. */
export function hautNaturel(li, fil) {
  const s = li.nextElementSibling; if (s && getComputedStyle(li).position === 'sticky') return s.offsetTop - li.offsetHeight - fil.scrollTop;
  return li.getBoundingClientRect().top - fil.getBoundingClientRect().top;
}
/** Plus bas dans une longue réponse, sa question reste lisible en haut de l'écran ; la toucher y ramène. */
export function preparerQuestion(remonter) {
  const b = document.createElement('button'); b.type = 'button'; b.id = 'questionHaut'; b.hidden = true; $('.topbar .spacer').before(b);
  b.addEventListener('click', () => b._li?.isConnected && remonter(b._li));
  $('#input').addEventListener('input', () => document.body.classList.toggle('redige', Boolean($('#input').value.trim())));
}
export function montrerQuestion(li) {
  const b = $('#questionHaut'); if (!b) return; b.hidden = !li; if (!li || b._li === li) return;
  b._li = li; const t = li.querySelector('.bubble')?.textContent.trim() ?? ''; b.textContent = t; b.setAttribute('aria-label', `Revenir à la question : ${t.slice(0, 120)}`);
}
