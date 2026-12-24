// Un document lu ou traduit → tous les formats proposés. Tout est fabriqué sur l'appareil.
import { analyser, morceaux, pdfPossible, versDocx, versPdf, versXlsx } from '../creer/documents.js';
import { zip } from '../../admin/zip.js';

const x = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), enc = (s) => new TextEncoder().encode(s), RTL = /[\u0590-\u08ff]/;
const brut = (s) => morceaux(s).map((m) => m.t).join('');
export const FORMATS = [['docx', 'Word'], ['pdf', 'PDF'], ['xlsx', 'Excel'], ['odt', 'OpenDocument'], ['rtf', 'RTF'], ['epub', 'Livre EPUB'], ['html', 'Page web'], ['csv', 'CSV'], ['json', 'JSON'], ['md', 'Markdown'], ['txt', 'Texte']];
export const tableaux = (doc) => (doc.feuilles?.length ? doc.feuilles : analyser(doc.md).filter((b) => b.type === 'table').map((b, i) => ({ nom: `Tableau ${i + 1}`, lignes: b.lignes.map((l) => l.map(brut)) })));

export function corpsHtml(md) {
  const t = (s) => morceaux(s).map((m) => (m.g ? `<strong>${x(m.t)}</strong>` : m.i ? `<em>${x(m.t)}</em>` : m.c ? `<code>${x(m.t)}</code>` : x(m.t))).join(''); let liste = ''; const out = [];
  for (const b of [...analyser(md), { type: 'fin' }]) { const l = b.type === 'liste' ? (b.puce === '•' ? 'ul' : 'ol') : ''; if (l !== liste) { if (liste) out.push(`</${liste}>`); if (l) out.push(l === 'ol' && b.puce !== '1.' ? `<ol start="${parseInt(b.puce, 10)}">` : `<${l}>`); liste = l; }
    if (b.type === 'titre') out.push(`<h${b.niveau}>${t(b.texte)}</h${b.niveau}>`); else if (l) out.push(`<li>${t(b.texte)}</li>`); else if (b.type === 'code') out.push(`<pre>${x(b.texte)}</pre>`); else if (b.type === 'trait') out.push('<hr/>'); else if (b.type === 'table') out.push(`<table>${b.lignes.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${t(c)}</td>` : `<th>${t(c)}</th>`)).join('')}</tr>`).join('\n')}</table>`); else if (b.type === 'p') out.push(`<p>${b.lignes.map(t).join('<br/>')}</p>`); }
  return out.join('\n');
}
const CSS = 'body{font:16px/1.6 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse}td,th{border:1px solid #999;padding:.3rem .6rem;text-align:start}pre{white-space:pre-wrap;background:#f2f4f8;padding:1rem}';
const paire = (o) => zip(o.map(([nom, t]) => ({ nom, octets: enc(t) })));

function odt(md) {
  const t = (s) => morceaux(s).map((m) => (m.g || m.i ? `<text:span text:style-name="${m.g ? 'G' : 'I'}">${x(m.t)}</text:span>` : x(m.t))).join('').replace(/ {2,}/g, (e) => ` <text:s text:c="${e.length - 1}"/>`); const p = (s, st = '') => `<text:p${st && ` text:style-name="${st}"`}>${s}</text:p>`; let n = 0;
  const c = analyser(md).map((b) => (b.type === 'titre' ? `<text:h text:style-name="H${b.niveau}" text:outline-level="${b.niveau}">${t(b.texte)}</text:h>` : b.type === 'liste' ? p(`${b.puce} ${t(b.texte)}`, 'L') : b.type === 'code' ? b.texte.split('\n').map((s) => p(t(s), 'C')).join('') : b.type === 'trait' ? p('') : b.type === 'table' ? `<table:table table:name="Tableau${++n}"><table:table-column table:number-columns-repeated="${b.lignes[0].length}"/>${b.lignes.map((r) => `<table:table-row>${r.map((k) => `<table:table-cell table:style-name="K" office:value-type="string">${p(t(k))}</table:table-cell>`).join('')}</table:table-row>`).join('')}</table:table>` : p(b.lignes.map(t).join('<text:line-break/>'), RTL.test(b.lignes[0]) ? 'R' : ''))).join('');
  const N = ['office', 'text', 'table', 'style'].map((k) => `xmlns:${k}="urn:oasis:names:tc:opendocument:xmlns:${k}:1.0"`).join(' ') + ' xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"', st = (nom, fam, pr) => `<style:style style:name="${nom}" style:family="${fam}">${pr}</style:style>`, tp = (a) => `<style:text-properties ${a}/>`;
  const styles = [1, 2, 3].map((k) => st(`H${k}`, 'paragraph', `<style:paragraph-properties fo:margin-top="0.4cm" fo:margin-bottom="0.15cm" fo:keep-with-next="always"/>${tp(`fo:font-weight="bold" fo:font-size="${[20, 16, 13][k - 1]}pt"`)}`)).join('') + st('L', 'paragraph', '<style:paragraph-properties fo:margin-left="0.8cm" fo:text-indent="-0.4cm"/>') + st('C', 'paragraph', '<style:paragraph-properties fo:background-color="#f2f4f8"/>') + st('R', 'paragraph', '<style:paragraph-properties style:writing-mode="rl-tb" fo:text-align="start"/>') + st('G', 'text', tp('fo:font-weight="bold"')) + st('I', 'text', tp('fo:font-style="italic"')) + st('K', 'table-cell', '<style:table-cell-properties fo:border="0.5pt solid #999999" fo:padding="0.1cm"/>');
  const E = '<?xml version="1.0" encoding="UTF-8"?>', M = 'application/vnd.oasis.opendocument.text';
  return paire([['mimetype', M], ['META-INF/manifest.xml', `${E}<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${M}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>`], ['content.xml', `${E}<office:document-content ${N} office:version="1.2"><office:automatic-styles>${styles}</office:automatic-styles><office:body><office:text>${c}</office:text></office:body></office:document-content>`]]);
}
function rtf(md) {
  const e = (s) => [...String(s)].map((c) => (/[\\{}]/.test(c) ? `\\${c}` : c === '\n' ? '\\line ' : c.charCodeAt(0) < 128 && c.length === 1 ? c : [...Array(c.length)].map((_, i) => { const n = c.charCodeAt(i); return `\\u${n > 32767 ? n - 65536 : n}?`; }).join(''))).join(''), t = (s) => morceaux(s).map((m) => (m.g ? `{\\b ${e(m.t)}}` : m.i ? `{\\i ${e(m.t)}}` : e(m.t))).join('');
  return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0 Calibri;}{\\f1 Courier New;}}\\fs22\n${analyser(md).map((b) => (b.type === 'titre' ? `{\\pard\\sb240\\sa80\\keepn\\b\\fs${[36, 28, 24][b.niveau - 1]} ${t(b.texte)}\\par}` : b.type === 'liste' ? `{\\pard\\li400\\fi-300 ${e(b.puce)} ${t(b.texte)}\\par}` : b.type === 'code' ? `{\\pard\\f1\\fs18 ${e(b.texte)}\\par}` : b.type === 'trait' ? '{\\pard\\par}' : b.type === 'table' ? b.lignes.map((r) => `{\\trowd${r.map((_, i) => `\\clbrdrt\\brdrs\\clbrdrl\\brdrs\\clbrdrb\\brdrs\\clbrdrr\\brdrs\\cellx${Math.round(9000 / r.length * (i + 1))}`).join('')}${r.map((c) => `\\pard\\intbl ${t(c)}\\cell`).join('')}\\row}`).join('\n') : `{\\pard${RTL.test(b.lignes[0]) ? '\\rtlpar' : ''}\\sa160 ${b.lignes.map(t).join('\\line ')}\\par}`)).join('\n')}}`;
}
function epub(md, titre, langue) {
  const E = '<?xml version="1.0" encoding="UTF-8"?>', page = (c, ns = '') => `${E}<html xmlns="http://www.w3.org/1999/xhtml"${ns} xml:lang="${langue}" lang="${langue}"${RTL.test(md.slice(0, 400)) ? ' dir="rtl"' : ''}><head><title>${x(titre)}</title></head><body>${c}</body></html>`, ch = []; for (const l of md.split('\n')) { if (!ch.length || /^# /.test(l) && ch.at(-1).some((s) => s.trim())) ch.push([]); ch.at(-1).push(l); }
  const c = ch.map((l, i) => ({ id: `c${i + 1}`, t: brut(/^#+\s+(.+)$/m.exec(l.join('\n'))?.[1] ?? (ch.length > 1 ? `Partie ${i + 1}` : titre)), h: corpsHtml(l.join('\n')) || '<p></p>' }));
  return paire([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', `${E}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="livre.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`],
    ['livre.opf', `${E}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${x(titre)}</dc:title><dc:language>${langue}</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${c.map((k) => `<item id="${k.id}" href="${k.id}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${c.map((k) => `<itemref idref="${k.id}"/>`).join('')}</spine></package>`],
    ['nav.xhtml', page(`<nav epub:type="toc"><ol>${c.map((k) => `<li><a href="${k.id}.xhtml">${x(k.t)}</a></li>`).join('')}</ol></nav>`, ' xmlns:epub="http://www.idpf.org/2007/ops"')], ...c.map((k) => [`${k.id}.xhtml`, page(k.h)])]);
}
const csv = (l) => `\ufeff${l.map((r) => r.map((c) => { const s = String(c); const v = /^[=+@]|^-(?![\d., ]*$)/.test(s) ? `'${s}` : s; return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(';')).join('\r\n')}`;
function json(doc, titre) {
  const f = tableaux(doc).map((s) => ({ nom: s.nom, lignes: s.lignes.slice(1).map((r) => Object.fromEntries(s.lignes[0].map((k, i) => [k || `colonne_${i + 1}`, r[i] ?? '']))) }));
  if (doc.feuilles?.length) return JSON.stringify(f.length === 1 ? f[0].lignes : Object.fromEntries(f.map((s) => [s.nom, s.lignes])), null, 2);
  return JSON.stringify({ titre, blocs: analyser(doc.md).filter((b) => b.type !== 'trait').map((b) => (b.type === 'table' ? { type: 'tableau', lignes: b.lignes.map((l) => l.map(brut)) } : b.type === 'p' ? { type: 'paragraphe', texte: b.lignes.map(brut).join('\n') } : { type: b.type, ...(b.niveau ? { niveau: b.niveau } : {}), texte: b.type === 'code' ? b.texte : brut(b.texte) })) }, null, 2);
}
const texte = (md) => analyser(md).map((b) => (b.type === 'table' ? b.lignes.map((l) => l.map(brut).join('\t')).join('\n') : b.type === 'p' ? b.lignes.map(brut).join('\n') : b.type === 'liste' ? `${b.puce} ${brut(b.texte)}` : b.type === 'trait' ? '' : b.type === 'code' ? b.texte : brut(b.texte))).join('\n\n').replace(/^((?:•|\d+\.) .+)\n\n(?=(?:•|\d+\.) )/gm, '$1\n');

/** Raison pour laquelle ce format ne convient pas à ce document, ou null. */
export function empeche(format, doc) {
  if ((format === 'xlsx' || format === 'csv') && !tableaux(doc).length) return 'Aucun tableau dans ce document : Excel et CSV ne contiennent que des tableaux.';
  if (format === 'pdf' && !pdfPossible(doc.md)) return 'Le PDF fabriqué ici n’accepte que l’alphabet latin. Choisissez Word : il accepte toutes les écritures et peut ensuite enregistrer en PDF.';
  return null;
}
export function exporter(format, doc, titre, langue = 'fr') {
  const non = empeche(format, doc); if (non) throw new Error(non);
  switch (format) {
    case 'docx': return versDocx(doc.md); case 'pdf': return versPdf(doc.md, titre); case 'xlsx': return versXlsx(tableaux(doc)); case 'odt': return odt(doc.md); case 'rtf': return rtf(doc.md); case 'epub': return epub(doc.md, titre, langue);
    case 'html': return `<!doctype html>\n<html lang="${langue}"${RTL.test(doc.md.slice(0, 400)) ? ' dir="rtl"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${x(titre)}</title><style>${CSS}</style></head><body>\n${corpsHtml(doc.md)}\n</body></html>\n`;
    case 'csv': return csv(tableaux(doc)[0].lignes); case 'json': return doc.brut && doc.json ? doc.brut : json(doc, titre); case 'md': return `${doc.md}\n`; default: return texte(doc.md);
  }
}
/** PDF fait d'images JPEG, une par page A4. @param {{octets: Uint8Array, l: number, h: number}[]} images */
export function imagesEnPdf(images) {
  const parts = [], pos = []; let n = 0; const met = (o) => { const b = typeof o === 'string' ? enc(o) : o; parts.push(b); n += b.length; }, objet = (i, d, flux) => { pos[i] = n; met(`${i} 0 obj\n${d}\n`); if (flux) { met('stream\n'); met(flux); met('\nendstream\n'); } met('endobj\n'); };
  met('%PDF-1.4\n'); objet(1, '<</Type/Catalog/Pages 2 0 R>>'); objet(2, `<</Type/Pages/Count ${images.length}/Kids[${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  images.forEach((m, i) => { const [L, H] = m.l > m.h ? [842, 595] : [595, 842], k = Math.min((L - 40) / m.l, (H - 40) / m.h), l = m.l * k, h = m.h * k, c = enc(`q ${l.toFixed(2)} 0 0 ${h.toFixed(2)} ${((L - l) / 2).toFixed(2)} ${((H - h) / 2).toFixed(2)} cm /I Do Q`), b = 3 + i * 3; objet(b, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${L} ${H}]/Resources<</XObject<</I ${b + 2} 0 R>>>>/Contents ${b + 1} 0 R>>`); objet(b + 1, `<</Length ${c.length}>>`, c); objet(b + 2, `<</Type/XObject/Subtype/Image/Width ${m.l}/Height ${m.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${m.octets.length}>>`, m.octets); });
  const x0 = n; met(`xref\n0 ${pos.length}\n0000000000 65535 f \n${pos.slice(1).map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${pos.length}/Root 1 0 R>>\nstartxref\n${x0}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
}
