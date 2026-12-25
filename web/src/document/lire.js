// Lecture d'un document sur l'appareil → Markdown. Word, Excel, PowerPoint, OpenDocument, EPUB, HTML, RTF, CSV, texte ; PDF et photos par le worker.
import { lireCsv, separateur } from '../creer/fichiers.js';
import { controler, nomsZip } from '../securite.js';
import { lireCourriel } from './courriel.js';

const dec = (o) => new TextDecoder().decode(o), MAX_DEPLIE = 60 * 1024 * 1024;
export const ext = (nom) => /\.([a-z0-9]{1,8})$/i.exec(nom ?? '')?.[1].toLowerCase() ?? '';
export const IMAGES = /^(png|jpe?g|webp|gif|bmp|avif)$/;
export const LUS = '.pdf,.docx,.xlsx,.pptx,.docm,.xlsm,.pptm,.eml,.zip,.odt,.ods,.odp,.epub,.html,.htm,.rtf,.csv,.tsv,.txt,.md,.json,.xml,.srt,.vtt,image/*';

/** Fichiers d'une archive ZIP choisis par leur nom ; taille dépliée limitée. */
export async function deplier(octets, garder) {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.length); let f = octets.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw new Error('Ce fichier est abîmé ou incomplet.');
  const out = new Map(); let p = v.getUint32(f + 16, true), total = 0;
  for (let n = v.getUint16(f + 10, true); n > 0 && v.getUint32(p, true) === 0x02014b50; n--) {
    const mode = v.getUint16(p + 10, true), pris = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), nom = dec(octets.subarray(p + 46, p + 46 + ln)), d = v.getUint32(p + 42, true);
    if (garder(nom)) {
      const q = d + 30 + v.getUint16(d + 26, true) + v.getUint16(d + 28, true), brut = octets.subarray(q, q + pris), parts = [];
      if (mode === 0) parts.push(brut);
      else { const r = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); for (let s; !(s = await r.read()).done;) { total += s.value.length; if (total > MAX_DEPLIE) { r.cancel(); throw new Error('Ce document est trop volumineux une fois ouvert.'); } parts.push(s.value); } }
      out.set(nom, new Uint8Array(await new Blob(parts).arrayBuffer()));
    }
    p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
const xml = (o) => { const d = new DOMParser().parseFromString(typeof o === 'string' ? o : dec(o), 'application/xml'); if (d.querySelector('parsererror')) throw new Error('Ce fichier est abîmé.'); return d; };
const nomL = (e) => e.localName, tous = (e, n) => [...e.getElementsByTagNameNS('*', n)], att = (e, n) => { for (const a of e?.attributes ?? []) if (a.localName === n) return a.value; return null; };
const fils = (e, n) => [...e.children].filter((c) => nomL(c) === n);
const numero = (s) => Number(/(\d+)\.\w+$/.exec(s)?.[1] ?? 0);
export const tableau = (l) => { if (!l.length) return ''; const n = Math.max(...l.map((r) => r.length)), r = (c) => `| ${Array.from({ length: n }, (_, k) => String(c[k] ?? '').replace(/\|/g, '¦').replace(/\s*\n\s*/g, ' ').trim()).join(' | ')} |`; return [r(l[0]), `|${'---|'.repeat(n)}`, ...l.slice(1).map(r)].join('\n'); };
const gras = (t, g, i) => { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); return !m[2] || (!g && !i) || /[*\n]/.test(m[2]) ? t : `${m[1]}${g ? '**' : '*'}${m[2]}${g ? '**' : '*'}${m[3]}`; };
const joindre = (l) => l.filter((s) => s.trim()).join('\n\n').replace(/^((?:\s*[-*]|\s*\d+\.) .+)\n\n(?=(?:\s*[-*]|\s*\d+\.) )/gm, '$1\n').replace(/\*\*\*\*/g, '');

function docx(f) {
  const d = xml(f.get('word/document.xml') ?? ''), styles = new Map(); if (f.has('word/styles.xml')) for (const s of tous(xml(f.get('word/styles.xml')), 'style')) styles.set(att(s, 'styleId'), att(fils(s, 'name')[0], 'val') ?? '');
  const ordre = new Set(); if (f.has('word/numbering.xml')) { const n = xml(f.get('word/numbering.xml')), abs = new Map(tous(n, 'abstractNum').map((a) => [att(a, 'abstractNumId'), att(tous(a, 'numFmt')[0], 'val')])); for (const k of tous(n, 'num')) if (!['bullet', 'none', undefined, null].includes(abs.get(att(fils(k, 'abstractNumId')[0], 'val')))) ordre.add(att(k, 'numId')); }
  const texte = (p) => { const m = []; const aller = (e) => { for (const c of e.children) { const n = nomL(c); if (n === 'r') { const pr = fils(c, 'rPr')[0], on = (k) => { const b = pr && fils(pr, k)[0]; return Boolean(b) && !/^(0|false|none)$/.test(att(b, 'val') ?? ''); }; let t = ''; for (const q of c.children) { const k = nomL(q); if (k === 't') t += q.textContent; else if (k === 'tab') t += ' '; else if (k === 'br' || k === 'cr') t += '\n'; else if (k === 'noBreakHyphen') t += '-'; } if (t) { const g = on('b'), i = on('i'), a = m.at(-1); if (a && a.g === g && a.i === i) a.t += t; else m.push({ t, g, i }); } } else if (['hyperlink', 'ins', 'smartTag', 'sdt', 'sdtContent', 'fldSimple'].includes(n)) aller(c); } }; aller(p); return m; };
  const bloc = (e) => { const out = []; for (const c of e.children) { const n = nomL(c);
    if (n === 'p') { const pr = fils(c, 'pPr')[0], st = styles.get(att(pr && fils(pr, 'pStyle')[0], 'val')) ?? att(pr && fils(pr, 'pStyle')[0], 'val') ?? '', h = /^(?:heading|titre)\s*(\d)/i.exec(st)?.[1] ?? (/^(title|titre)$/i.test(st) ? 1 : null), num = pr && fils(pr, 'numPr')[0], m = texte(c), brut = m.map((k) => k.t).join('').trim(); if (!brut) continue;
      if (h) out.push(`${'#'.repeat(Math.min(6, +h))} ${brut.replace(/\n/g, ' ')}`); else { const t = m.map((k) => gras(k.t, k.g, k.i)).join('').trim(); out.push(num || /list/i.test(st) ? `${ordre.has(att(num && fils(num, 'numId')[0], 'val')) ? '1.' : '-'} ${t.replace(/\n/g, ' ')}` : t); } }
    else if (n === 'tbl') out.push(tableau(fils(c, 'tr').map((r) => fils(r, 'tc').map((k) => tous(k, 'p').map((p) => texte(p).map((q) => q.t).join('')).join(' ')))));
    else if (n === 'sdt' || n === 'sdtContent') out.push(...bloc(c)); } return out; };
  const l = bloc(tous(d, 'body')[0] ?? d.documentElement); let k = 0; return joindre(l.map((s) => (s.startsWith('1. ') ? `${++k}. ${s.slice(3)}` : (k = 0, s))));
}
function xlsx(f) {
  const cs = f.has('xl/sharedStrings.xml') ? tous(xml(f.get('xl/sharedStrings.xml')), 'si').map((s) => tous(s, 't').filter((t) => nomL(t.parentNode) !== 'rPh').map((t) => t.textContent).join('')) : [];
  const dates = new Set(); if (f.has('xl/styles.xml')) { const s = xml(f.get('xl/styles.xml')), perso = new Map(tous(s, 'numFmt').map((n) => [att(n, 'numFmtId'), att(n, 'formatCode')])); fils(tous(s, 'cellXfs')[0] ?? s.documentElement, 'xf').forEach((x, i) => { const id = att(x, 'numFmtId'), c = (perso.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); if ((+id >= 14 && +id <= 22) || /[yjd]/i.test(c)) dates.add(String(i)); }); }
  const w = xml(f.get('xl/workbook.xml') ?? ''), a1904 = /^(1|true)$/.test(att(tous(w, 'workbookPr')[0], 'date1904') ?? ''), liens = new Map(tous(xml(f.get('xl/_rels/workbook.xml.rels') ?? '<a/>'), 'Relationship').map((r) => [att(r, 'Id'), `xl/${att(r, 'Target').replace(/^\/?(xl\/)?/, '')}`]));
  const col = (r) => { let n = 0; for (const c of /^[A-Z]+/.exec(r ?? '')?.[0] ?? '') n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  return tous(w, 'sheet').map((s) => { const d = f.get(liens.get(s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ?? att(s, 'id'))), lignes = []; if (!d) return null;
    for (const r of tous(xml(d), 'row')) { const l = []; fils(r, 'c').forEach((c, i) => { const t = att(c, 't'), v = fils(c, 'v')[0]?.textContent ?? '', k = col(att(c, 'r')); let x = t === 's' ? cs[+v] ?? '' : t === 'inlineStr' ? tous(c, 't').map((q) => q.textContent).join('') : t === 'b' ? (v === '1' ? 'VRAI' : 'FAUX') : v;
      if (v && (!t || t === 'n') && dates.has(att(c, 's')) && +v > 0) { const q = new Date(Math.round((+v + (a1904 ? 1462 : 0) - 25569) * 86400) * 1000); if (!Number.isNaN(+q)) x = q.toISOString().slice(0, +v % 1 ? 16 : 10).replace('T', ' '); } else if (v && (!t || t === 'n') && /\.\d{12,}|e-?\d/i.test(v)) x = String(+(+v).toPrecision(12)); const m = k >= 0 ? k : i; if (m < 500) l[m] = x; }); if (l.length) lignes.push(Array.from(l, (x) => x ?? '')); }
    while (lignes.length && lignes[0].every((x) => x === '')) lignes.shift(); return lignes.length ? { nom: att(s, 'name'), lignes } : null; }).filter(Boolean);
}
const pptx = (f) => joindre([...f.keys()].filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => numero(a) - numero(b)).flatMap((n, i) => { let titre = ''; const corps = []; const d = xml(f.get(n));
  for (const s of tous(d, 'sp')) { const g = att(tous(s, 'ph')[0], 'type'), l = tous(s, 'p').map((p) => tous(p, 't').map((t) => t.textContent).join('').trim()).filter(Boolean); if (['sldNum', 'dt', 'ftr'].includes(g)) continue; if (!titre && /title/i.test(g ?? '')) titre = l.join(' '); else corps.push(...l.map((t) => (l.length > 1 ? `- ${t}` : t))); }
  for (const t of tous(d, 'tbl')) corps.push(tableau(fils(t, 'tr').map((r) => fils(r, 'tc').map((c) => tous(c, 't').map((x) => x.textContent).join(' '))))); return [`## ${titre || `Diapositive ${i + 1}`}`, ...corps]; }));
function odf(f) {
  const d = xml(f.get('content.xml') ?? ''), racine = tous(d, 'body')[0], feuilles = [], out = [];
  const t = (e) => [...e.childNodes].map((c) => (c.nodeType === 3 ? c.data.replace(/\s+/g, ' ') : c.localName === 's' ? ' '.repeat(+(att(c, 'c') ?? 1)) : c.localName === 'tab' ? ' ' : c.localName === 'line-break' ? '\n' : ['note', 'annotation'].includes(c.localName) ? '' : t(c))).join('');
  const lire = (e) => { const l = []; for (const r of tous(e, 'table-row')) { const c = []; for (const k of r.children) if (/table-cell$/.test(nomL(k))) { const v = tous(k, 'p').map(t).join(' '), n = +(att(k, 'number-columns-repeated') ?? 1); for (let i = 0; i < (v ? Math.min(n, 100) : n > 50 ? 0 : n); i++) c.push(v); } while (c.length && c.at(-1) === '') c.pop(); if (c.length) l.push(c); } return l; };
  const aller = (e, liste) => { for (const c of e.children) { const n = nomL(c); if (n === 'h') out.push(`${'#'.repeat(Math.min(6, +(att(c, 'outline-level') ?? 1)))} ${t(c)}`); else if (n === 'p') { const s = t(c).trim(); if (s) out.push(liste ? `- ${s}` : s); } else if (n === 'table') { const l = lire(c); if (l.length) { feuilles.push({ nom: att(c, 'name') ?? '', lignes: l }); out.push(tableau(l)); } } else if (n === 'list') aller(c, true); else if (n === 'page') { out.push(`## ${att(c, 'name') ?? 'Diapositive'}`); aller(c); } else if (!['tracked-changes', 'table-of-content', 'forms', 'notes'].includes(n)) aller(c, liste); } };
  if (racine) aller(racine); return { md: joindre(out), feuilles };
}
/** HTML → Markdown, sans rien exécuter (DOMParser n'exécute ni script ni image). */
export function html(source) {
  const d = new DOMParser().parseFromString(source, 'text/html'), out = []; d.querySelectorAll('script,style,noscript,template,svg,iframe,nav,head').forEach((e) => e.remove());
  const BLOC = /^(P|DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|H[1-6]|UL|OL|LI|TABLE|PRE|BLOCKQUOTE|HR|FIGURE|FIGCAPTION|DL|DT|DD|BODY|FORM|FIELDSET|ADDRESS|DETAILS|SUMMARY)$/i, BL = /^(\s*)([\s\S]*?)(\s*)$/;
  const ligne = (e) => [...e.childNodes].map((c) => { if (c.nodeType === 3) return c.data.replace(/\s+/g, ' '); if (c.nodeType !== 1) return ''; const n = c.tagName.toUpperCase(), t = ligne(c); if (n === 'BR') return '\n'; if (n === 'B' || n === 'STRONG') return gras(t, true); if (n === 'I' || n === 'EM') return gras(t, false, true); if (n === 'CODE') return t.trim() ? `\`${t.trim()}\`` : ''; const u = n === 'A' ? c.getAttribute('href') ?? '' : ''; return /^https?:\/\/[^\s)]+$/.test(u) && t.trim() ? t.replace(BL, `$1[$2](${u})$3`) : t; }).join('');
  const aller = (e, niv = 0) => { let l = ''; const vider = () => { const t = l.replace(/ *\n */g, '\n').trim(); if (t) out.push(t); l = ''; };
    for (const c of e.childNodes) { const n = c.tagName?.toUpperCase() ?? ''; if (!BLOC.test(n)) { if (n && [...c.children].some((k) => BLOC.test(k.tagName))) { vider(); aller(c, niv); } else l += ligne({ childNodes: [c] }); continue; } vider();
      if (/^H\d/.test(n)) { const t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(`${'#'.repeat(+n[1])} ${t}`); } else if (n === 'UL' || n === 'OL') { let k = 0; for (const i of c.children) { const p = [], sous = []; for (const q of i.childNodes) (/^(UL|OL)$/i.test(q.tagName ?? '') ? sous : p).push(q); const t = ligne({ childNodes: p }).replace(/\s+/g, ' ').trim(); if (t) out.push(`${'  '.repeat(niv)}${n === 'OL' ? `${++k}.` : '-'} ${t}`); for (const q of sous) aller({ childNodes: [q] }, niv + 1); } }
      else if (n === 'TABLE') out.push(tableau([...c.rows].map((r) => [...r.cells].map((k) => k.textContent.replace(/\s+/g, ' ').trim())).filter((r) => r.some(Boolean)))); else if (n === 'PRE') out.push(`\`\`\`\n${c.textContent.replace(/\n$/, '')}\n\`\`\``); else if (n === 'HR') out.push('---'); else aller(c, niv); } vider(); };
  aller(d.body); return joindre(out);
}
async function epub(o) {
  const f = await deplier(o, (n) => /\.(x?html?|opf|xml)$/i.test(n)), opf = att(tous(xml(f.get('META-INF/container.xml') ?? ''), 'rootfile')[0], 'full-path'), d = xml(f.get(opf) ?? ''), dossier = opf.replace(/[^/]*$/, ''), m = new Map(tous(d, 'item').map((i) => [att(i, 'id'), dossier + decodeURIComponent(att(i, 'href') ?? '')]));
  return tous(d, 'itemref').map((i) => f.get(m.get(att(i, 'idref')))).filter(Boolean).map((x) => html(dec(x))).join('\n\n');
}
function rtf(s) {
  let r = '', saut = 0; const pile = []; let muet = false, uc = 1; const w = new TextDecoder('windows-1252');
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '{') { pile.push([muet, uc]); if (/^\{\\(\*|fonttbl|colortbl|stylesheet|info|pict|header|footer)/.test(s.slice(i, i + 14))) muet = true; } else if (c === '}') [muet, uc] = pile.pop() ?? [false, 1]; else if (c === '\\') { const m = /^\\(?:'([0-9a-f]{2})|([a-z]+)(-?\d+)? ?|([\s\S]))/i.exec(s.slice(i, i + 40)); if (!m) continue; i += m[0].length - 1; let t = ''; if (m[1]) t = w.decode(new Uint8Array([parseInt(m[1], 16)])); else if (m[2] === 'par' || m[2] === 'sect') t = '\n\n'; else if (m[2] === 'line') t = '\n'; else if (m[2] === 'tab' || m[2] === 'cell') t = ' '; else if (m[2] === 'row') t = '\n'; else if (m[2] === 'uc') { uc = +m[3]; continue; } else if (m[2] === 'u') { if (!muet) r += String.fromCharCode((+m[3] + 65536) % 65536); saut = uc; continue; } else if (m[4]) t = { '~': '\u00a0', _: '-', '\\': '\\', '{': '{', '}': '}' }[m[4]] ?? ''; else continue; if (saut && m[1]) { saut--; continue; } if (!muet) r += t; } else if (c !== '\r' && c !== '\n') { if (saut) saut--; else if (!muet) r += c; } }
  return r.replace(/\n{3,}/g, '\n\n').trim();
}

let worker = null, suite = 0; const attente = new Map();
/** Demande au worker (PDF, reconnaissance de texte) ; chargé seulement au premier besoin. */
export function demander(quoi, donnees, dire = () => {}) {
  if (!worker) { worker = new Worker('/document/worker.js', { type: 'module' }); worker.onmessage = ({ data }) => { const a = attente.get(data.id); if (!a) return; if (data.etape) return a.dire(data.etape); attente.delete(data.id); data.erreur ? a.non(new Error(data.erreur)) : a.oui(data.ok); }; worker.onerror = () => { for (const a of attente.values()) a.non(new Error('Le lecteur de documents n’a pas pu démarrer. Vérifiez votre connexion et réessayez.')); attente.clear(); worker = null; }; }
  return new Promise((oui, non) => { const id = ++suite; attente.set(id, { oui, non, dire }); worker.postMessage({ id, quoi, ...donnees }); });
}
/** @returns {Promise<{md: string, feuilles?: object[], pages?: number, scan?: boolean, image?: boolean, alertes?: string[]}>} */
export async function lire(fichier) {
  const o = new Uint8Array(await fichier.arrayBuffer()); if (!o.length) throw new Error('Ce fichier est vide.');
  const alertes = controler(fichier.name, o), d = await lireOctets(fichier, o);   // contrôlé avant toute lecture
  return { ...d, alertes: [...alertes, ...(d.alertes ?? [])] };
}
async function lireOctets(fichier, o) {
  const e = ext(fichier.name).replace(/^(doc|xls|ppt)m$/, '$1x');
  if (e === 'msg') throw new Error('Ce format d’e-mail n’est pas lu. Enregistrez le message en .eml, ou envoyez une capture.');
  if (e === 'eml') return lireCourriel(o, html);
  if (e === 'zip') {
    const z = nomsZip(o); if (!z) throw new Error('Cette archive est abîmée ou incomplète.');
    return { md: `# Contenu de l’archive (rien n’a été ouvert)\n\n${z.noms.slice(0, 200).map((n) => `- ${n}`).join('\n')}`, alertes: z.secret ? ['Cette archive est protégée par un mot de passe : son contenu n’a pas pu être contrôlé. C’est une méthode fréquente pour cacher un virus.'] : [] };
  }
  if (/^(doc|xls|ppt)$/.test(e)) throw new Error(`L’ancien format .${e} n’est pas lu. Ouvrez-le puis enregistrez-le en .${e}x, ou en PDF.`);
  if (IMAGES.test(e) || (!e && fichier.type.startsWith('image/'))) return { md: '', image: true, scan: true, pages: 1 };
  if (e === 'pdf' || dec(o.subarray(0, 5)) === '%PDF-') return demander('pdf', { octets: o });
  if (e === 'epub') return { md: await epub(o) };
  if (/^(docx|xlsx|pptx|od[tsp])$/.test(e)) {
    const f = await deplier(o, (n) => /^(word\/(document|styles|numbering)|xl\/(workbook|sharedStrings|styles|worksheets\/[^/]+|_rels\/workbook\.xml)|ppt\/slides\/slide\d+|content)\.(xml|rels)$/.test(n));
    if (e === 'docx') return { md: docx(f) }; if (e === 'pptx') return { md: pptx(f) }; if (e !== 'xlsx') return odf(f);
    const feuilles = xlsx(f); return { feuilles, md: feuilles.map((s) => `${feuilles.length > 1 ? `## ${s.nom}\n\n` : ''}${tableau(s.lignes)}`).join('\n\n') };
  }
  if (o.subarray(0, 4096).includes(0) && !(o[0] >= 0xfe)) throw new Error('Ce format n’est pas encore lu.');
  let t; if (o[0] === 0xff && o[1] === 0xfe) t = new TextDecoder('utf-16le').decode(o); else try { t = new TextDecoder('utf-8', { fatal: true }).decode(o); } catch { t = new TextDecoder('windows-1252').decode(o); }
  t = t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  if (e === 'rtf') return { md: rtf(t) }; if (/^x?html?$/.test(e)) return { md: html(t) };
  if (e === 'csv' || e === 'tsv') { const l = lireCsv(t, separateur(t)); return { feuilles: [{ nom: 'Tableau', lignes: l }], md: tableau(l) }; }
  if (/^(json|xml|srt|vtt)$/.test(e)) return { md: e === 'srt' || e === 'vtt' ? t : `\`\`\`${e}\n${t.trim()}\n\`\`\``, brut: t };
  return { md: t.trim() };
}
