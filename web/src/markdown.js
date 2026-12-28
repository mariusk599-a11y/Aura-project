import { colonnesCv, estCv, STYLES_CV } from './creer/documents.js';
// Rendu Markdown sûr : tout le texte est échappé AVANT la mise en forme ; seuls les liens http(s) sont acceptés.
// Les citations [n] deviennent des pastilles cliquables reliées aux sources de la réponse.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Un lien qui affiche le nom d'un site et mène à un autre montre sa vraie destination. */
function honnete(label, url) {
  const vu = /^(?:https?:\/\/)?(?:www\.)?((?:[\w-]+\.)+[a-z]{2,})(?:[/:?#]|$)/i.exec(label)?.[1]?.toLowerCase(), vrai = /^https?:\/\/(?:[^/?#@]*@)?(?:www\.)?([^/:?#]+)/i.exec(url)?.[1]?.toLowerCase();
  return vu && vrai && vu !== vrai && !vrai.endsWith(`.${vu}`) && !vu.endsWith(`.${vrai}`) ? `${label} (${vrai})` : label;
}

/** « \\uparrow » écrit comme une formule : la flèche elle-même. */
const FLECHES = { up: '↑', down: '↓', left: '←', right: '→', leftright: '↔' }, fleches = (t) => t.replace(/\$?[\\\uFFFD](leftright|up|down|left|right)arrow\b\$?/gi, (_m, k) => FLECHES[k.toLowerCase()]);
function inline(text, sourceCount) {
  let s = esc(fleches(text));
  const codes = [];
  s = s.replace(/`([^`\n]+)`/g, (_m, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  // Image créée par Aura, rangée dans l'espace privé de la personne : chargée ensuite par l'application (jamais d'URL externe).
  s = s.replace(/!\[([^\]\n]{0,200})\]\(aura-file:([\w\-/.]{10,200})\)/g, (_m, alt, path) => /\.\./.test(path) ? '' : `<figure class="gen-img"><img data-aura-file="${path}" alt="${alt}">${alt.startsWith('Photo existante') ? '' : `<figcaption><button type="button" class="btn small" data-dl-image="${path}">Télécharger l’image</button></figcaption>`}</figure>`);
  s = s.replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${honnete(label, url)}</a>`);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g, (m, list) => {
    const nums = list.split(',').map((x) => Number(x.trim())).filter((n) => n >= 1 && n <= sourceCount);
    return nums.length ? nums.map((n) => `<button type="button" class="cite" data-n="${n}" aria-label="Voir la source ${n}">${n}</button>`).join('') : m;
  });
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, i) => `<code>${codes[Number(i)]}</code>`);
  return s;
}

/** Transforme du Markdown en HTML sûr. Renvoie aussi les blocs de code pour les actions (copier, atelier, aperçu). */
export function renderMarkdown(md, sourceCount = 0) {
  const blocks = [];
  const lines = String(md ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let list = null; // 'ul' | 'ol'
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^```\s*([\w+#.-]*)\s*$/.exec(line);
    if (fence) {
      closeList();
      const lang = fence[1].toLowerCase();
      const body = [];
      i++;
      // Un prompt peut contenir ses propres « ``` » : il reste dans un seul cadre jusqu'à sa vraie fin.
      let dedans = false;
      while (i < lines.length && !(/^```\s*$/.test(lines[i]) && !dedans)) { if (lang === 'prompt' && /^```/.test(lines[i])) dedans = !dedans; body.push(lines[i++]); }
      i++;
      const code = lang === 'prompt' ? fleches(body.join('\n')) : body.join('\n');
      let a = i - body.length - 3; while (a >= 0 && !lines[a]?.trim()) a--;   // ligne juste avant le bloc : Aura y donne le nom du fichier
      blocks.push({ lang, code, avant: a >= 0 && !/^```/.test(lines[a]) ? lines[a] : '' });
      const idx = blocks.length - 1;
      if (lang === 'film' || lang === 'montage') {   // vidéo : fabriquée ou montée ici, dans la réponse
        out.push(`<section class="film" data-block="${idx}"><div data-creation="${lang}"><p>Préparation de la vidéo…</p></div></section>`);
        continue;
      }
      if (lang === 'plan-application') {   // plan proposé : une touche suffit pour l'accepter
        out.push(`<p class="plan-ok" data-block="${idx}"><button type="button" class="btn primary" data-act="app-construire">Construire l’application</button></p>`);
        continue;
      }
      if (lang === 'application') {   // application de gestion : fabriquée ici et prête à essayer
        out.push(`<section class="application" data-block="${idx}"><div data-creation="application"><p>Préparation de l’application…</p></div></section>`);
        continue;
      }
      if (lang === 'fichier') {   // document à télécharger : montré ici, fabriqué sur l'appareil à la demande
        const f = lireFichier(code), boutons = [f.format, ...['docx', 'pdf'].filter((x) => x !== f.format)].filter((x) => x !== 'xlsx' || /^\s*\|.+\|\s*$/m.test(f.texte)), cv = f.format !== 'xlsx' && estCv(f.texte);
        out.push(`<section class="fichier" data-block="${idx}"${cv ? ' data-style="moderne"' : ''}><div class="fichier-tete"><strong>${esc(f.titre)}</strong><span class="fichier-actions">${boutons.map((x, k) => `<button type="button" class="btn small${k ? '' : ' primary'}" data-act="fichier" data-format="${x}">${k ? '' : 'Télécharger '}${{ docx: 'Word', pdf: 'PDF', xlsx: 'Excel' }[x]}</button>`).join('')}</span></div>${cv ? `<div class="fichier-styles" role="group" aria-label="Modèle de CV"><span>Modèle</span>${Object.entries(STYLES_CV).map(([k, n]) => `<button type="button" class="btn small" data-act="fichier-style" data-style="${k}" aria-pressed="${k === 'moderne'}">${n}</button>`).join('')}</div>` : ''}${/\[[^\]\n]{2,60}\](?!\()/.test(f.texte) ? '<p class="fichier-aide">Les passages en jaune sont à modifier.</p>' : ''}<div class="fichier-texte">${apercuFichier(f.texte, cv ? 'moderne' : '')}</div></section>`);
        continue;
      }
      if (lang === 'scene3d' || lang === 'partition') {   // objet 3D ou musique : fabriqué par l'application une fois la réponse finie
        out.push(`<figure class="code creation" data-block="${idx}"><figcaption><span>${lang === 'scene3d' ? 'Objet 3D' : 'Musique'}</span><span class="code-actions"><button type="button" data-act="to-workshop">Atelier</button></span></figcaption><div class="creation-zone" data-creation="${lang}"><p>Préparation…</p></div><details><summary>Voir la description</summary><pre><code>${esc(code)}</code></pre></details></figure>`);
        continue;
      }
      // Prompt, message ou texte à recopier : lignes entières et un seul bouton utile.
      if (['prompt', 'texte', 'text', 'txt', 'plaintext'].includes(lang) || !lang && !/^\s*(<!doctype html|<html)/i.test(code) && code.split('\n').some((l) => l.length > 70 && / \S+ \S+ \S+ /.test(l))) {
        out.push(`<figure class="code texte" data-block="${idx}"><figcaption><span>${lang === 'prompt' ? 'Prompt' : 'Texte'}</span><span class="code-actions"><button type="button" data-act="copy-code">Copier</button></span></figcaption><pre><code>${esc(code)}</code></pre></figure>`);
        continue;
      }
      const testable = ['python', 'py', 'python3', 'javascript', 'js', 'node', 'html', 'htm', 'typescript', 'ts', 'sql', 'sqlite'].includes(lang) || /^\s*(<!doctype html|<html)/i.test(code);
      const canPreview = ['html', 'htm', 'svg'].includes(lang) || /^\s*<!doctype html|^\s*<html/i.test(code);
      out.push(`<figure class="code${code.split('\n').length > 12 ? ' long' : ''}" data-block="${idx}"><figcaption><span>${esc(lang || 'texte')}</span><span class="code-actions">${canPreview ? '<button type="button" class="apercu" data-act="preview">Aperçu</button>' : ''}<button type="button" data-act="copy-code">Copier</button><button type="button" data-act="telecharger">Télécharger</button><button type="button" data-act="to-workshop">Atelier</button>${lang === 'svg' ? '<button type="button" data-act="png">PNG</button>' : ''}${testable ? '<button type="button" data-act="essayer">Tester</button>' : ''}</span></figcaption><pre><code>${esc(code)}</code></pre>${code.split('\n').length > 12 ? `<div class="code-actions code-bas"><button type="button" data-act="deplier-code" aria-expanded="false" data-lignes="${code.split('\n').length}">Afficher le code (${code.split('\n').length} lignes)</button><button type="button" data-act="copy-code" aria-label="Copier le code">Copier le code</button></div>` : ''}<div class="essai" data-essai="${idx}" role="status" hidden></div></figure>`);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      closeList();
      const row = (l) => l.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      // Dans une case, « <br> » est un retour à la ligne : écrit tel quel, il se lisait dans le tableau.
      const cell = (c) => inline(c, sourceCount).replace(/\s*&lt;br\s*\/?&gt;\s*/gi, '<br>');
      const head = row(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${cell(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_h, k) => `<td>${cell(r[k] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="table-actions"><button type="button" data-act="excel">Télécharger en Excel</button></p>`);
      continue;
    }
    const h = /^(#{1,4})\s+(.+)$/.exec(line);
    if (h) { closeList(); const lvl = Math.min(4, h[1].length + 1); out.push(`<h${lvl}>${inline(h[2], sourceCount)}</h${lvl}>`); i++; continue; }
    const ul = /^\s*[-*•]\s+(.+)$/.exec(line), ol = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol';
      if (list !== type) { closeList(); out.push(`<${type}>`); list = type; }
      out.push(`<li>${inline((ul || ol)[1], sourceCount)}</li>`);
      i++; continue;
    }
    if (/^\s*>\s?/.test(line)) { closeList(); out.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ''), sourceCount)}</blockquote>`); i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { closeList(); out.push('<hr>'); i++; continue; }
    if (!line.trim()) { closeList(); i++; continue; }
    closeList();
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|\s*[-*•]\s|\s*\d+[.)]\s|\s*>|\s*\|)/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${para.map((p) => inline(p, sourceCount)).join('<br>')}</p>`);
  }
  closeList();
  return { html: out.join(''), blocks };
}

const enJaune = (h) => h.replace(/>([^<]*)</g, (_, t) => `>${t.replace(/\[[^\]\n]{2,60}\]/g, '<mark>$&</mark>')}<`);
/** Le document tel qu'il sortira : une feuille blanche, dans la mise en page choisie. */
export function apercuFichier(texte, style = '') {
  const md = (t) => enJaune(renderMarkdown(t.replace(/^```.*$/gm, '').replace(/^(\*\*[^*|\n]+\*\*[^|\n]*?)[ \t]+\|[ \t]+([^|\n]{3,40})$/gm, '$1  \n*$2*')).html);
  if (style !== 'moderne') return `<div class="docu ${style === 'elegant' ? 'elegant' : 'sobre'}">${md(texte)}</div>`;
  const c = colonnesCv(texte); return `<div class="docu moderne"><div class="docu-cote">${md(c.cote)}</div><div class="docu-corps">${md(`# ${c.nom}\n${c.metier}\n\n${c.corps}`)}</div></div>`;
}
/** Bloc « fichier » : première ligne « format | titre », puis le document. */
export function lireFichier(code) {
  const [tete = '', ...reste] = String(code ?? '').split('\n'), m = /^\s*(docx|pdf|xlsx)\s*\|\s*(.+)$/i.exec(tete);
  return m ? { format: m[1].toLowerCase(), titre: m[2].trim().slice(0, 70), texte: reste.join('\n').trim() } : { format: 'docx', titre: 'Document', texte: String(code ?? '').trim() };
}
/** Le document d'un bloc « fichier » redevient du texte ordinaire : copie, partage, lecture à voix haute. */
export const deballer = (md) => String(md ?? '').replace(/```fichier\n([\s\S]*?)(?:\n```(?=\s|$)|$)/g, (_, c) => lireFichier(c).texte);

/** Texte brut pour la lecture à voix haute (sans code, sans balises, sans numéros de source). */
export function speakable(md) {
  return deballer(md).replace(/```(?:film|montage|application|plan-application)\n[\s\S]*?```/g, '').replace(/```[\s\S]*?```/g, ' (bloc de code) ').replace(/`([^`]+)`/g, '$1').replace(/\[(\d{1,2}(,\s*\d{1,2})*)\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#>*_|]/g, ' ').replace(/\s+/g, ' ').trim();
}
