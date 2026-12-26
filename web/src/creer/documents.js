// Lettre, rapport, tableau : une réponse devient un vrai fichier Word, PDF ou Excel, fabriqué sur l'appareil.
import { zip } from '../../admin/zip.js';
const x = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = (s) => new TextEncoder().encode(s);

/** Texte d'une ligne en morceaux : [{t, g: gras, i: italique, c: code}]. */
export function morceaux(s) {
  const out = []; let r = String(s).replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, a, u) => (a === u ? a : `${a} (${u})`)), m;
  while ((m = /\*\*([^*\n]+)\*\*|`([^`\n]+)`|(?<![\p{L}\p{N}*])\*([^*\n]+)\*(?![\p{L}\p{N}])/u.exec(r))) { if (m.index) out.push({ t: r.slice(0, m.index) }); out.push(m[1] ? { t: m[1], g: true } : m[2] ? { t: m[2], c: true } : { t: m[3], i: true }); r = r.slice(m.index + m[0].length); }
  if (r) out.push({ t: r }); return out;
}
/** Le Markdown d'Aura en blocs simples, mêmes règles que l'affichage. */
export function analyser(md) {
  const l = String(md ?? '').replace(/\r\n?/g, '\n').split('\n'), out = []; const cases = (s) => s.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (let i = 0; i < l.length; i++) {
    const s = l[i]; let m;
    if (/^```/.test(s)) { const c = []; i++; while (i < l.length && !/^```\s*$/.test(l[i])) c.push(l[i++]); out.push({ type: 'code', texte: c.join('\n') }); }
    else if (/^\s*\|.*\|\s*$/.test(s) && /^\s*\|?\s*:?-{2,}/.test(l[i + 1] ?? '')) { const r = [cases(s)]; i += 2; while (i < l.length && /^\s*\|.*\|\s*$/.test(l[i])) r.push(cases(l[i++])); i--; const n = r[0].length; out.push({ type: 'table', lignes: r.map((c) => Array.from({ length: n }, (_, k) => c[k] ?? '')) }); }
    else if ((m = /^(#{1,6})\s+(.+)$/.exec(s))) out.push({ type: 'titre', niveau: Math.min(3, m[1].length), texte: m[2] });
    else if ((m = /^\s*[-*•]\s+(.+)$/.exec(s))) out.push({ type: 'liste', puce: '•', texte: m[1] });
    else if ((m = /^\s*(\d+)[.)]\s+(.+)$/.exec(s))) out.push({ type: 'liste', puce: `${m[1]}.`, texte: m[2] });
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(s)) out.push({ type: 'trait' });
    else if (s.trim()) { const p = [s.replace(/^\s*>\s?/, '')]; while (i + 1 < l.length && l[i + 1].trim() && !/^(```|#{1,6}\s|\s*[-*•]\s|\s*\d+[.)]\s|\s*\||\s*(-{3,}|\*{3,})\s*$)/.test(l[i + 1])) p.push(l[++i].replace(/^\s*>\s?/, '')); out.push({ type: 'p', lignes: p }); }
  }
  return out;
}
const RACINE = (cible) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="${cible}"/></Relationships>`;
const fichiers = (o) => zip(Object.entries(o).map(([nom, t]) => ({ nom, octets: enc(t) })));
const TYPES = (l) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${l.map(([p, t]) => `<Override PartName="${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}</Types>`;

const RTL = /[\u0590-\u08ff]/;
// Mise en page soignée des fichiers livrés par Aura : couleur sobre, rubriques soulignées, dates à droite, passages à modifier en jaune.
const CHAMP = /(\[[^\]\n]{2,60}\])/;
const enChamps = (ms) => ms.flatMap((m) => (m.c ? [m] : m.t.split(CHAMP).filter(Boolean).map((t) => ({ ...m, t, champ: CHAMP.test(t) }))));
/** « **Poste, employeur** | 2023 – 2026 » : la date se place à droite. */
const aDroite = (s) => { const m = /^(\*\*[^*|]+\*\*[^|]*?)\s+\|\s+([^|]{3,40})$/.exec(s.trim()); return m ? [m[1], m[2]] : null; };
/** Un CV : nom en titre et rubriques attendues. Il peut alors prendre plusieurs mises en page. */
const nu = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f*_`]/g, '').toLowerCase().trim();
export const estCv = (md) => { const h = (String(md).match(/^##\s+.+$/gm) ?? []).map(nu); return /^#\s/m.test(md) && h.length >= 3 && h.some((x) => /experience|parcours/.test(x)) && h.some((x) => /formation|education|competence|skills|diplome/.test(x)); };
/** Le CV en deux colonnes : coordonnées, compétences, langues à gauche ; le parcours à droite. */
export function colonnesCv(md) {
  const [tete, ...parties] = String(md).split(/^(?=##\s)/m), l = tete.split('\n').map((x) => x.trim()).filter(Boolean), nom = (l.find((x) => /^#\s/.test(x)) ?? '# CV').slice(2), reste = l.filter((x) => !/^#\s/.test(x));
  const deContact = (x) => /[|•@]|\+?\d[\d ]{7,}|t[ée]l[ée]phone|adresse|mail/i.test(x), contact = reste.filter(deContact).flatMap((x) => x.split(/\s*[|•]\s*/)).filter(Boolean), metier = reste.filter((x) => !deContact(x));
  const aCote = (p) => /^##\s+(?:coordonnees|contact|(?:.* )?competences|(?:.* )?skills|langues?|languages?|permis|centres?|loisirs|interests|references?|certifications?|habilitations?|qualites|atouts|outils|logiciels)/.test(nu(p.split('\n')[0])) && !/^\s*\||\s\|\s[^|\n]*\d{4}/m.test(p);
  const cote = parties.filter(aCote), corps = parties.filter((p) => !aCote(p));
  return { nom, metier: metier.join('\n'), cote: `${contact.length ? `## Contact\n${contact.map((c) => `- ${c}`).join('\n')}\n\n` : ''}${cote.join('\n')}`, corps: corps.join('\n') };
}
export const STYLES_CV = { moderne: 'Moderne', sobre: 'Sobre', elegant: 'Élégant' };
export function versDocx(md, soin = false, modele = 'sobre') {
  const deux = soin && modele === 'moderne' && estCv(md) ? colonnesCv(md) : null, chic = soin && modele === 'elegant', ENCRE = chic ? '6B2737' : '1F3A5F'; let clair = false, bord = deux ? 6900 : 9780;
  const run = (m) => `<w:r><w:rPr>${m.c ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>' : ''}${m.g ? '<w:b/><w:bCs/>' : ''}${m.i ? '<w:i/><w:iCs/>' : ''}${m.champ ? '<w:color w:val="111111"/>' : clair ? '<w:color w:val="FFFFFF"/>' : ''}${m.taille ? `<w:sz w:val="${m.taille}"/>` : ''}${m.champ ? '<w:highlight w:val="yellow"/>' : ''}${RTL.test(m.t) ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${x(m.t)}</w:t></w:r>`;
  const para = (ls, ppr = '', plus = {}) => `<w:p><w:pPr>${ppr}${RTL.test(ls.join('')) && !ppr.includes('w:spacing') ? '<w:bidi/>' : ''}</w:pPr>${ls.map((s) => (plus.c ? [{ t: s, ...plus }] : (soin ? enChamps(morceaux(s)) : morceaux(s)).map((m) => ({ ...m, ...plus }))).map(run).join('')).join('<w:r><w:br/></w:r>')}</w:p>`;
  const paraSoigne = (ls, ppr) => { const d = ls.map((s) => (RTL.test(s) ? null : aDroite(s))); return d.some(Boolean) ? para(ls.map((s, i) => (d[i] ? d[i].join('\t') : s)), `${ppr}<w:tabs><w:tab w:val="right" w:pos="${bord}"/></w:tabs>`).replace(/\t/g, '</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t xml:space="preserve">') : para(ls, ppr); };
  const LT = soin ? bord : 9000;
  const rendre = (texte) => analyser(texte).map((b, i, tous) => {
    if (b.type === 'titre') return para([b.texte], `<w:pStyle w:val="${clair ? 'Cote' : `Heading${b.niveau}`}"/>`);
    if (b.type === 'liste') return para([`${b.puce}\t${b.texte}`], `<w:tabs><w:tab w:val="left" w:pos="${soin ? 260 : 426}"/></w:tabs>${soin ? '<w:spacing w:after="50"/>' : ''}<w:ind w:left="${soin ? 260 : 426}" w:hanging="${soin ? 260 : 426}"/>`).replace(/\t/g, '</w:t><w:tab/><w:t xml:space="preserve">');
    if (b.type === 'code') return para(b.texte.split('\n').map((s) => s.replace(/\t/g, '    ')), '<w:shd w:val="clear" w:color="auto" w:fill="F2F4F8"/>', { c: true, taille: 18 });
    if (b.type === 'trait') return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="AAAAAA"/></w:pBdr></w:pPr></w:p>';
    if (b.type === 'table') { const l = Math.floor(LT / b.lignes[0].length); return `<w:tbl><w:tblPr><w:tblW w:w="${LT}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="${soin ? 'C5CEDA' : '999999'}"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${b.lignes[0].map(() => `<w:gridCol w:w="${l}"/>`).join('')}</w:tblGrid>${b.lignes.map((r, i) => `<w:tr>${r.map((c) => `<w:tc><w:tcPr><w:tcW w:w="${l}" w:type="dxa"/>${i ? '' : '<w:shd w:val="clear" w:color="auto" w:fill="E8EDF7"/>'}</w:tcPr>${para([c], '', i ? {} : { g: true })}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`; }
    return soin ? paraSoigne(b.lignes, `${tous[i + 1]?.type === 'liste' ? '<w:keepNext/>' : ''}${i === 1 && tous[0].type === 'titre' && tous[0].niveau === 1 ? '<w:pStyle w:val="Entete"/>' : ''}`.replace(/(<w:keepNext\/>)(<w:pStyle[^>]*>)/, '$2$1')) : para(b.lignes);
  }).join('');
  let corps;
  if (deux) {
    const cellule = (l, fond, t) => `<w:tc><w:tcPr><w:tcW w:w="${l}" w:type="dxa"/>${fond ? `<w:shd w:val="clear" w:color="auto" w:fill="${fond}"/>` : ''}<w:tcMar><w:top w:w="320" w:type="dxa"/><w:left w:w="280" w:type="dxa"/><w:bottom w:w="240" w:type="dxa"/><w:right w:w="240" w:type="dxa"/></w:tcMar></w:tcPr>${t || '<w:p/>'}</w:tc>`;
    clair = true; const gauche = rendre(deux.cote); clair = false;
    const droite = rendre(`# ${deux.nom}\n${deux.metier}\n\n${deux.corps}`);
    corps = `<w:tbl><w:tblPr><w:tblW w:w="10780" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="3360"/><w:gridCol w:w="7420"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="15500" w:hRule="atLeast"/></w:trPr>${cellule(3360, ENCRE, gauche)}${cellule(7420, '', droite)}</w:tr></w:tbl><w:p><w:pPr><w:spacing w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>`;
  } else corps = rendre(md);
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', style = (n, t, plus = '', bord = '') => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/>${bord}<w:spacing w:before="${soin && n === 1 ? 0 : 240}" w:after="${soin && n === 1 ? 40 : 80}"/>${chic && n === 1 ? '<w:jc w:val="center"/>' : ''}<w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/>${plus}<w:sz w:val="${t}"/></w:rPr></w:style>`;
  return fichiers({
    '[Content_Types].xml': TYPES([['/word/document.xml', 'wordprocessingml.document.main'], ['/word/styles.xml', 'wordprocessingml.styles']]), '_rels/.rels': RACINE('word/document.xml'),
    'word/_rels/document.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'word/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr>${chic ? '<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Georgia"/>' : '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>'}<w:sz w:val="${soin ? 21 : 22}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="${soin ? 70 : 120}" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${soin ? `${style(1, 40, `<w:color w:val="${ENCRE}"/>`)}${style(2, 25, `<w:color w:val="${ENCRE}"/>`, `<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="2" w:color="${ENCRE}"/></w:pBdr>`)}${style(3, 22, `<w:color w:val="${ENCRE}"/>`)}<w:style w:type="paragraph" w:styleId="Entete"><w:name w:val="Entete"/><w:basedOn w:val="Normal"/>${chic ? '<w:pPr><w:jc w:val="center"/></w:pPr>' : ''}<w:rPr><w:color w:val="4A5568"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Cote"><w:name w:val="Cote"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="FFFFFF"/></w:pBdr><w:spacing w:before="220" w:after="90"/></w:pPr><w:rPr><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="24"/></w:rPr></w:style>` : `${style(1, 32)}${style(2, 27)}${style(3, 24)}`}</w:styles>`,
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${corps}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar ${['top', 'right', 'bottom', 'left'].map((k) => `w:${k}="${deux ? 560 : soin ? 1060 : 1417}"`).join(' ')} w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  });
}

/** Un nombre reste un nombre (« 1 250,50 »). Un zéro devant (téléphone, code postal) ou un texte reste un texte ; jamais de formule. */
export function valeur(c) { const s = String(c).replace(/\*\*|`/g, '').trim(), n = s.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); return /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(n) && !/^\d{1,3}(,\d{3})+$/.test(s) && !/^\d+ \d{1,2}$/.test(s) && !/^(\d{2} ){3,}\d{2}$/.test(s) ? Number(n) : s; }
export function versXlsx(feuilles) {
  const col = (i) => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26)), noms = new Set();
  const f = feuilles.map((s, i) => { let nom = (String(s.nom ?? '').replace(/[[\]:*?/\\']/g, ' ').trim() || `Feuille ${i + 1}`).slice(0, 28); while (noms.has(nom.toLowerCase())) nom = `${nom.slice(0, 25)} ${i + 1}`; noms.add(nom.toLowerCase()); return { ...s, nom }; });
  const feuille = (l) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${l[0].map((_, k) => `<col min="${k + 1}" max="${k + 1}" width="${Math.min(60, Math.max(9, ...l.map((r) => String(r[k] ?? '').length + 2)))}" customWidth="1"/>`).join('')}</cols><sheetData>${l.map((r, i) => `<row r="${i + 1}">${r.map((c, k) => { const v = i ? valeur(c) : String(c).replace(/\*\*|`/g, ''), ref = `${col(k)}${i + 1}"${i ? '' : ' s="1"'}`; return typeof v === 'number' ? `<c r="${ref}><v>${v}</v></c>` : `<c r="${ref} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', o = {
    '[Content_Types].xml': TYPES([['/xl/workbook.xml', 'spreadsheetml.sheet.main'], ['/xl/styles.xml', 'spreadsheetml.styles'], ...f.map((_, i) => [`/xl/worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet'])]), '_rels/.rels': RACINE('xl/workbook.xml'),
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${f.map((s, i) => `<sheet name="${x(s.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${f.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${f.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>',
  };
  f.forEach((s, i) => { o[`xl/worksheets/sheet${i + 1}.xml`] = feuille(s.lignes); }); return fichiers(o);
}

// ---- PDF : polices standard Helvetica et Courier, alphabet latin d'Europe de l'Ouest.
const L1 = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const L2 = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
const HAUT = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, 'Š': 0x8a, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99, 'š': 0x9a, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
const LARGE = { '€': 556, '…': 1000, 'Œ': 1000, 'œ': 944, '—': 1000, '–': 556, '•': 350, '™': 1000, '’': 222, '‘': 222, '“': 333, '”': 333, '«': 556, '»': 556, '°': 400, 'æ': 889, 'Æ': 1000, 'ß': 611, '·': 278, '©': 737, '®': 737, '×': 584, '÷': 584, '±': 584 };
const adoucir = (s) => String(s).replace(/[\u202f\u2009\u00a0\t]/g, ' ').replace(/\u2212|\u2011/g, '-').replace(/→/g, '->').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[\u200b-\u200d\ufe0f]|\p{Extended_Pictographic}/gu, '').normalize('NFC');
const code = (c) => { const n = c.codePointAt(0); return n >= 32 && n < 127 || n > 160 && n < 256 ? n : HAUT[c] ?? null; };
/** Vrai si le PDF peut écrire ce texte sans rien perdre (sinon : Word, qui accepte toutes les écritures). */
export const pdfPossible = (md) => [...adoucir(md)].every((c) => c === '\n' || c === '\r' || code(c) !== null);
const larg = (s, m, t) => { if (m.c) return s.length * 0.6 * t; const T = m.g ? L2 : L1; let w = 0; for (const c of s) { const b = c.normalize('NFD')[0], n = b.charCodeAt(0); w += LARGE[c] ?? T[n - 32] ?? 600; } return w * t / 1000; };
export function versPdf(md, titre = 'Document', soin = false, modele = 'sobre') {
  if (!pdfPossible(md)) throw new Error('Cette écriture n’est pas possible en PDF ici : choisissez Word.');
  const L = 595, H = 842, M = soin ? 53 : 62, chic = soin && modele === 'elegant', deux = soin && modele === 'moderne' && estCv(md) ? colonnesCv(md) : null, ENC = chic ? '0.42 0.15 0.22' : '0.12 0.23 0.37', pages = [[]]; let y = H - M, pi = 0, G = M, D = L - M, N = '0 g', ROI = `${ENC} rg`, TRAIT = `${ENC} RG`;
  const chaine = (s) => [...s].map((c) => { const n = code(c) ?? 63; return n === 40 || n === 41 || n === 92 ? `\\${c}` : n > 126 ? `\\${n.toString(8).padStart(3, '0')}` : c; }).join('');
  const op = (s) => pages[pi].push(s), page = () => { pi++; if (!pages[pi]) pages.push([]); y = H - M; }, place = (h) => { if (y - h < M) page(); };
  const couper = (ms, t, l) => {   // mots gardés entiers ; un mot trop long est coupé
    const lignes = [[]]; let w = 0;
    for (const m of ms) for (let mot of adoucir(m.t).match(/\s+|\S+/g) ?? []) {
      let k = larg(mot, m, t); if (/^\s/.test(mot) && !w && !m.c) continue;
      if (w + k > l && w) { lignes.push([]); w = 0; if (/^\s/.test(mot)) continue; }
      while (k > l) { let n = mot.length - 1; while (n > 1 && larg(mot.slice(0, n), m, t) > l) n--; lignes.at(-1).push({ ...m, t: mot.slice(0, n) }); lignes.push([]); mot = mot.slice(n); k = larg(mot, m, t); }
      lignes.at(-1).push({ ...m, t: mot }); w += k;
    }
    return lignes;
  };
  const ecrire = (ligne, X, Y, t) => { let px = X; for (const m of ligne) { if (m.champ) op(`1 0.93 0.45 rg ${px.toFixed(2)} ${(Y - t * 0.24).toFixed(2)} ${larg(m.t, m, t).toFixed(2)} ${(t * 1.18).toFixed(2)} re f 0 g`); else if (N !== '0 g') op(N); op(`BT /${m.c ? 'F4' : m.g ? 'F2' : m.i ? 'F3' : 'F1'} ${t} Tf ${px.toFixed(2)} ${Y.toFixed(2)} Td (${chaine(m.t)}) Tj ET`); px += larg(m.t, m, t); } if (N !== '0 g') op(N); };
  const bloc = (brut, t, X = G, l = D - X, inter = 1.38) => { const ms = soin ? enChamps(brut) : brut; for (const li of couper(ms, t, l)) { place(t * inter); y -= t * inter; ecrire(li, X, y, t); } };
  const rendre = (texte) => { for (const [i, b] of analyser(texte).entries()) {
    if (soin && b.type === 'titre') { const t = [21, 13, 11.5][b.niveau - 1]; place(t * 4); y -= b.niveau === 1 ? 0 : 7; op(ROI); const ms = morceaux(b.texte).map((m) => ({ ...m, g: true })), w = ms.reduce((n, m) => n + larg(adoucir(m.t), m, t), 0); bloc(ms, t, chic && b.niveau === 1 && w < D - G ? (L - w) / 2 : G); op(N); if (b.niveau === 2) { y -= 4; op(`${TRAIT} 1 w ${G} ${y} m ${D} ${y} l S 0 G`); } y -= 4; continue; }
    if (soin && b.type === 'p') { for (const s of b.lignes) { const d = aDroite(s); if (d) { const r = enChamps(morceaux(d[1])), w = r.reduce((n, m) => n + larg(adoucir(m.t), m, 10.5), 0), page0 = pages.length; place(15); const Y = y - 10.5 * 1.38; if (pages.length >= page0) ecrire(r.map((m) => ({ ...m, t: adoucir(m.t) })), D - w, Y, 10.5); bloc(morceaux(d[0]), 10.5, G, D - G - w - 12); } else { const ms = morceaux(s), w = ms.reduce((n, m) => n + larg(adoucir(m.t), m, 10.5), 0); bloc(ms, 10.5, chic && i === 1 && w < D - G ? (L - w) / 2 : G); } } y -= 5; continue; }
    if (b.type === 'titre') { const t = [18, 15, 12.5][b.niveau - 1]; place(t * 4); y -= t * 0.5; bloc(morceaux(b.texte).map((m) => ({ ...m, g: true })), t); y -= 4; }
    else if (b.type === 'liste') { place(16); const Y = y - 11 * 1.38; ecrire([{ t: b.puce }], G + (soin ? 1 : 4), Y, soin ? 10.5 : 11); bloc(morceaux(b.texte), soin ? 10.5 : 11, G + (soin ? 13 : 24)); y -= 3; }
    else if (b.type === 'code') { for (const s of b.texte.split('\n')) bloc([{ t: s.replace(/\t/g, '    ') || ' ', c: true }], 9, G + 6); y -= 8; }
    else if (b.type === 'trait') { place(14); y -= 8; op(`0.7 G ${G} ${y} m ${D} ${y} l S 0 G`); y -= 6; }
    else if (b.type === 'table') {
      const n = b.lignes[0].length, l = (D - G) / n;
      b.lignes.forEach((r, i) => {
        const cel = r.map((c) => couper((soin ? enChamps(morceaux(c)) : morceaux(c)).map((m) => ({ ...m, g: m.g || !i })), 9.5, l - 10)), max = Math.floor((H - 2 * M - 10) / 13);
        for (let d = 0, nb = Math.max(...cel.map((c) => c.length)); d < nb; d += max) { const part = cel.map((c) => c.slice(d, d + max)), h = Math.max(...part.map((c) => c.length)) * 13 + 7; place(h); part.forEach((c, k) => { if (!i) op(`0.92 0.94 0.98 rg ${G + k * l} ${y - h} ${l} ${h} re f ${N}`); op(`0.6 G 0.5 w ${G + k * l} ${y - h} ${l} ${h} re S 0 G`); c.forEach((li, j) => ecrire(li, G + k * l + 5, y - 12 - j * 13, 9.5)); }); y -= h; }
      }); y -= 10;
    } else { for (const s of b.lignes) bloc(morceaux(s), 11); y -= 7; }
  } };
  if (deux) {
    const l = 190; G = l + 22; D = L - 36; rendre(`# ${deux.nom}\n${deux.metier}\n\n${deux.corps}`);
    pi = 0; y = H - M; G = 24; D = l - 18; N = '1 g'; ROI = '1 g'; TRAIT = '1 G'; op(N); rendre(deux.cote); op('0 g'); N = '0 g';
    pages.forEach((p) => p.unshift(`${ENC} rg 0 0 ${l} ${H} re f 0 g`));
  } else rendre(md);
  pages.forEach((p, i) => { if (pages.length > 1) { const s = `${i + 1} / ${pages.length}`; p.push(`BT /F1 9 Tf ${L / 2 - 10} 34 Td (${s}) Tj ET`); } });
  const polices = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Courier'], n = pages.length, objets = [
    '<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${8 + 2 * i} 0 R`).join(' ')}] >>`, `<< /Title (${chaine([...adoucir(titre)].filter((c) => code(c) !== null).join(''))}) /Producer (Aura) >>`,
    ...polices.map((p) => `<< /Type /Font /Subtype /Type1 /BaseFont /${p} /Encoding /WinAnsiEncoding >>`),
    ...pages.flatMap((p, i) => { const s = p.join('\n'); return [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents ${9 + 2 * i} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`]; }),
  ];
  let out = '%PDF-1.4\n'; const pos = objets.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), xref = out.length;
  out += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return enc(out);   // tout est en ASCII : une position par caractère
}
