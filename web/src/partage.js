// Copier et partager : une réponse, une question avec sa réponse, des passages choisis ou toute la conversation. Tout se fait sur l'appareil.
import { deballer, esc, renderMarkdown } from './markdown.js';
import { donner, nomSur } from './creer/fichiers.js';
import { pdfPossible, versDocx, versPdf } from './creer/documents.js';
import { feuille } from './modeles.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
/** Vidéos et images : un repère lisible à la place de leur description technique. */
export const sansTechnique = (md) => deballer(md).replace(/```(?:film|montage)\n([\s\S]*?)(?:```|$)/g, (_, c) => `[Vidéo : ${/"titre"\s*:\s*"([^"]{1,90})"/.exec(c)?.[1] ?? 'créée dans Aura'}]`)
  .replace(/\n*```plan-application\n[\s\S]*?(?:```|$)/g, '').replace(/```application\n[\s\S]*?(?:```|$)/g, '[Application créée dans Aura]').replace(/```scene3d\n[\s\S]*?(?:```|$)/g, '[Objet 3D créé dans Aura]').replace(/```partition\n[\s\S]*?(?:```|$)/g, '[Musique créée dans Aura]').replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, a) => `[Image${a ? ` : ${a}` : ''}]`);
/**
 * Texte prêt à coller partout : ni dièses, ni étoiles, ni barres de tableau, ni numéros de source. Le code reste tel quel.
 * `gras` : garde *le gras* de WhatsApp.
 */
export function texteCopie(md, { gras = false } = {}) {
  const fort = gras ? '*$1*' : '$1';
  return sansTechnique(md).split(/(```[\s\S]*?(?:```|$))/).map((p, i) => i % 2 ? p.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '')
    : p.split('\n').filter((l) => !/^\s*\|?\s*:?-{2,}[-:|\s]*$/.test(l)).map((l) => /^\s*\|.*\|\s*$/.test(l) ? `- ${l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).join(' · ')}` : l.replace(/^#{1,6}\s+(.+)$/, (_, t) => gras ? `*${t.replace(/\*\*/g, '')}*` : t).replace(/^(\s*)[*+]\s+/, '$1- ').replace(/^>\s?/, '')).join('\n')
      .replace(/\*\*([^*\n]+)\*\*/g, fort).replace(/(^|[\s(])_([^_\n]+)_(?=[\s.,;:!?)]|$)/gm, '$1$2').replace(/(^|[^*\w])\*([^*\s][^*\n]*[^*\s])\*(?!\*)/g, gras ? '$&' : '$1$2').replace(/`([^`\n]+)`/g, '$1')
      .replace(/ ?\[\d{1,2}\](?!\()/g, '').replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => t === u ? u : `${t} (${u})`)).join('').replace(/\n{3,}/g, '\n\n').trim();
}
/** Copie qui marche aussi quand le navigateur refuse la première méthode ; la mise en forme suit dans Word ou un e-mail. */
export async function copierTexte(texte, html = '') {
  try {
    if (html && window.ClipboardItem && navigator.clipboard?.write) { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([texte], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]); return true; }
  } catch { /* méthode suivante */ }
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(texte); return true; } } catch { /* méthode suivante */ }
  const z = Object.assign(document.createElement('textarea'), { value: texte, readOnly: true }); z.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  (document.querySelector('dialog[open]') ?? document.body).append(z); z.select(); z.setSelectionRange(0, texte.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* refusé */ } z.remove(); return ok;
}
export const htmlCopie = (md) => { const d = document.createElement('div'); d.innerHTML = renderMarkdown(sansTechnique(md).replace(/ ?\[\d{1,2}\](?!\()/g, '')).html; d.querySelectorAll('button, figcaption, svg').forEach((e) => e.remove()); return d.innerHTML; };

export const titreDuFil = (fil) => texteCopie(fil.find((m) => m.role === 'user')?.content ?? 'Conversation').replace(/\s+/g, ' ').slice(0, 60) || 'Conversation';
export const filEnTexte = (fil, o) => fil.map((m) => `${m.role === 'user' ? 'Vous' : 'Aura'} :\n${m.role === 'user' ? m.content.trim() : texteCopie(m.content, o)}`).join('\n\n');
export const filEnDocument = (fil) => `# ${titreDuFil(fil)}\n\n${fil.map((m) => `### ${m.role === 'user' ? 'Vous' : 'Aura'}\n\n${m.role === 'user' ? m.content.trim() : sansTechnique(m.content).replace(/^#{1,3}\s/gm, '#### ')}`).join('\n\n')}`;
/** Paragraphes à cocher. */
export const passages = (t) => t.split(/\n{2,}/).flatMap((p) => p.length > 700 ? p.split('\n') : [p]).map((p) => p.trim()).filter(Boolean).slice(0, 400);

/** Menu de partage du téléphone ; sans lui, WhatsApp, et le texte est copié s'il est long. */
export async function envoyer(texte, toast) {
  if (navigator.share) { try { await navigator.share({ text: texte }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await whatsapp(texte, toast);
}
async function whatsapp(texte, toast) {
  const long = texte.length > 1800, copie = long ? copierTexte(texte) : null;
  window.open(`https://wa.me/${long ? '' : `?text=${encodeURIComponent(texte)}`}`, '_blank', 'noopener');
  if (long) toast(await copie ? 'Texte long : il est copié. Dans WhatsApp, restez appuyé puis « Coller ».' : 'Texte long : choisissez plutôt PDF.', !await copie);
}

/**
 * Volet « Copier ou partager ». `reponse` et `question` : le message touché (facultatif) ; `fil` : toute la conversation.
 */
export function ouvrirPartage({ reponse = '', question = '', fil = [], depart = '', toast, tout = null }) {
  const choix = [reponse && ['reponse', 'Cette réponse'], reponse && question && ['deux', 'Question et réponse'], fil.length > 1 && ['fil', 'Toute la conversation'], ['passages', 'Choisir des passages']].filter(Boolean);
  let vue = choix.some(([k]) => k === depart) ? depart : choix[0][0], source = vue === 'passages' ? 'fil' : vue, coches = new Set();
  const brut = () => source === 'fil' ? filEnDocument(fil) : source === 'deux' ? filEnDocument([{ role: 'user', content: question }, { role: 'assistant', content: reponse }]) : reponse;
  const texte = (gras) => {
    const o = { gras };
    const t = source === 'fil' ? filEnTexte(fil, o) : source === 'deux' ? filEnTexte([{ role: 'user', content: question }, { role: 'assistant', content: reponse }], o) : texteCopie(reponse, o);
    return vue === 'passages' ? passages(t).filter((_, i) => coches.has(i)).join('\n\n') : t;
  };
  const d = feuille('Copier ou partager', (corps) => {
    const peindre = () => {
      const liste = vue === 'passages' ? passages(texte0()) : [];
      corps.innerHTML = `<div class="pt-choix" role="group" aria-label="Que voulez-vous prendre ?">${choix.map(([k, t]) => `<button type="button" class="chip" data-vue="${k}" aria-pressed="${k === vue}">${t}</button>`).join('')}</div>
        ${vue === 'passages' ? `<p class="small muted">Touchez les passages à garder. <button type="button" class="link-btn" data-tout>Tout cocher</button></p><div class="pt-liste">${liste.map((p, i) => `<label class="pt-p"><input type="checkbox" value="${i}" ${coches.has(i) ? 'checked' : ''}><span>${esc(p)}</span></label>`).join('')}</div>` : `<div class="pt-apercu" tabindex="0" aria-label="Aperçu">${esc(texte().slice(0, 6000))}${texte().length > 6000 ? '\n…' : ''}</div>`}
        ${vue === 'fil' && tout ? '<button type="button" class="btn pt-tout" data-pt="tout">Tout télécharger : conversation et fichiers</button>' : ''}<div class="pt-actions"><button type="button" class="btn primary" data-pt="copier">Copier</button><button type="button" class="btn" data-pt="envoyer">Envoyer…</button><button type="button" class="btn" data-pt="whatsapp">WhatsApp</button><button type="button" class="btn" data-pt="pdf">PDF</button><button type="button" class="btn" data-pt="word">Word</button><button type="button" class="btn" data-pt="txt">Texte</button></div>`;
      etat();
    };
    const texte0 = () => { const v = vue; vue = ''; const t = texte(); vue = v; return t; };
    const etat = () => { const vide = vue === 'passages' && !coches.size; corps.querySelectorAll('[data-pt]').forEach((b) => { b.disabled = vide; }); };
    corps.onchange = (e) => { const i = Number(e.target.value); if (e.target.checked) coches.add(i); else coches.delete(i); etat(); };
    corps.onclick = async (e) => {
      const v = e.target.closest('[data-vue]')?.dataset.vue;
      if (v) { if (v === 'passages') source = vue === 'passages' ? source : vue; else source = v; vue = v; coches = new Set(); peindre(); corps.querySelector(`[data-vue="${v}"]`).focus(); return; }
      if (e.target.closest('[data-tout]')) { const c = [...corps.querySelectorAll('.pt-p input')], tous = c.every((x) => x.checked); c.forEach((x, i) => { x.checked = !tous; if (tous) coches.delete(i); else coches.add(i); }); etat(); return; }
      const a = e.target.closest('[data-pt]')?.dataset.pt; if (!a) return;
      if (a === 'tout') { d.close(); await tout(fil); return; }
      const doc = vue === 'passages' ? texte() : brut(), nom = nomSur(source === 'reponse' ? titreDuFil([{ role: 'user', content: question || texteCopie(reponse).split('\n')[0] }]) : titreDuFil(fil.length ? fil : [{ role: 'user', content: question }])).replace(/\//g, '-') || 'Aura';
      if (a === 'copier') { const ok = await copierTexte(texte(), vue === 'passages' ? '' : htmlCopie(doc)); d.close(); toast(ok ? 'Copié. Restez appuyé là où vous voulez, puis « Coller ».' : 'Copie refusée par ce navigateur : choisissez « Texte ».', !ok); return; }
      if (a === 'envoyer') { await envoyer(texte(true), toast); return; }
      if (a === 'whatsapp') { d.close(); await whatsapp(texte(true), toast); return; }
      if (a === 'txt') { donner(texte(), `${nom}.txt`, 'text/plain'); d.close(); toast('Fichier texte téléchargé.'); return; }
      const word = a === 'word' || !pdfPossible(sansTechnique(doc));
      donner(word ? versDocx(sansTechnique(doc)) : versPdf(sansTechnique(doc), nom), `${nom}.${word ? 'docx' : 'pdf'}`, word ? DOCX : 'application/pdf');
      d.close(); toast(a === 'pdf' && word ? 'Cette écriture n’est pas possible en PDF : voici le fichier Word.' : 'Document téléchargé.');
    };
    peindre();
  });
  d.classList.add('partage'); d.querySelector('[data-fin]').textContent = 'Fermer'; d.querySelector('[data-fin]').classList.remove('primary');
  return d;
}
