// Présentation : une réponse « ## Diapositive 1 : … » devient un vrai fichier PowerPoint modifiable, fabriqué sur l'appareil.
import { zip } from '../../admin/zip.js';
import { analyser, morceaux } from './documents.js';
const x = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NUMERO = /^(?:\*\*)?\s*(?:diapositive|diapo|slide)\s*(?:n[°o]\s*)?\d+\s*(?:\*\*)?\s*[:.–—-]?\s*/i, RTL = /[\u0590-\u08ff]/;
export const STYLES = { bleu: ['0F2A5F', '2563EB', 'EAF1FE'], vert: ['0B3B2E', '0B7A55', 'E7F7F0'], violet: ['2E1065', '7C3AED', 'F2ECFE'], rouge: ['4C0D16', 'C02636', 'FDECEE'], orange: ['4A2106', 'B45309', 'FEF1E6'], noir: ['16181D', '4B5563', 'F1F2F4'] };
const nu = (s) => morceaux(s).map((m) => m.t).join('');

/** Vrai si la réponse est une présentation : au moins trois titres « Diapositive n ». */
export const estPresentation = (md) => (String(md ?? '').match(/^#{1,4}\s+(?:\*\*)?\s*(?:diapositive|diapo|slide)\s*(?:n[°o]\s*)?\d+/gim) ?? []).length >= 3;

/** { titre, style, diapos: [{ titre, blocs, notes }] }. Le texte placé hors des diapositives (politesse, question finale) n'y entre pas. */
export function lirePresentation(md) {
  const p = { titre: '', style: 'bleu', diapos: [] }; let d = null, dansNotes = false;
  for (const b of analyser(md)) {
    if (b.type === 'titre' && NUMERO.test(b.texte)) { p.diapos.push(d = { titre: nu(b.texte.replace(NUMERO, '')).trim(), blocs: [], notes: [] }); dansNotes = false; continue; }
    if (b.type === 'trait') { if (d && p.diapos.length) d = { blocs: [], notes: [] }; continue; }   // après un trait, seul un nouveau titre rouvre une diapositive
    if (!d) { if (b.type === 'titre' && !p.titre) p.titre = nu(b.texte).trim(); }
    if (b.type === 'p') {
      const reste = [];
      for (const l of b.lignes) {
        const s = /^\W*style\W*:\W*(\p{L}+)/iu.exec(l), n = /^\W*notes?(?: de l['’]orateur| orales?)?\W*:\W*(.+)$/iu.exec(l);
        if (s && STYLES[s[1].toLowerCase()]) p.style = s[1].toLowerCase(); else if (n && d) { d.notes.push(nu(n[1])); dansNotes = true; } else if (dansNotes && d) d.notes.push(nu(l)); else reste.push(l);
      }
      // « **Mot** : explication » écrit sans tiret, ligne après ligne : c'est aussi une liste.
      if (d && reste.length >= 2 && reste.every((l) => /^\s*\*\*[^*]+\*\*\s*:?\s*\S/.test(l))) d.blocs.push(...reste.map((l) => ({ type: 'liste', puce: '•', texte: l.trim() })));
      else if (d && reste.length) d.blocs.push({ type: 'p', lignes: reste });
    } else if (d && b.type !== 'p') { if (dansNotes && b.type === 'liste') d.notes.push(nu(b.texte)); else d.blocs.push(b.type === 'titre' ? { type: 'p', lignes: [`**${nu(b.texte)}**`] } : b); }
  }
  p.titre ||= p.diapos[0]?.titre || 'Présentation'; return p;
}

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', L = 12192000, H = 6858000, M = 720000, REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels = (l) => `${TETE}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([t, c], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${t}" Target="${c}"/>`).join('')}</Relationships>`;
const cadre = (X, Y, l, h) => `<a:xfrm><a:off x="${X | 0}" y="${Y | 0}"/><a:ext cx="${l | 0}" cy="${h | 0}"/></a:xfrm>`, plein = (c) => `<a:solidFill><a:schemeClr val="${c}"/></a:solidFill>`;
const runs = (s, { t = 0, c = '', g = false } = {}) => morceaux(s).map((m) => `<a:r><a:rPr lang="fr-FR"${t ? ` sz="${t * 100}"` : ''}${m.g || g ? ' b="1"' : ''}${m.i ? ' i="1"' : ''} dirty="0">${c ? plein(c) : ''}${`<a:latin typeface="${m.c ? 'Consolas' : '+mn-lt'}"/>`}</a:rPr><a:t>${x(m.t)}</a:t></a:r>`).join('');
const para = (s, o = {}, ppr = '', attr = '') => `<a:p><a:pPr${attr}${RTL.test(s) ? ' algn="r" rtl="1"' : ''}>${ppr}</a:pPr>${runs(s, o)}</a:p>`;
const forme = (id, nom, { ph = '', geo = '', boite = '', corps = '', ancre = '' }) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${x(nom)}"/><p:cNvSpPr>${ph ? '<a:spLocks noGrp="1"/>' : ''}</p:cNvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${geo}${boite}</p:spPr><p:txBody><a:bodyPr${ancre}><a:normAutofit/></a:bodyPr><a:lstStyle/>${corps || '<a:p><a:endParaRPr lang="fr-FR"/></a:p>'}</p:txBody></p:sp>`;
const rect = (c, rond = false) => `<a:prstGeom prst="${rond ? 'roundRect' : 'rect'}"><a:avLst>${rond ? '<a:gd name="adj" fmla="val 6000"/>' : ''}</a:avLst></a:prstGeom>${plein(c)}<a:ln><a:noFill/></a:ln>`;
const arbre = (s) => `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${s}</p:spTree>`;
const CARTE = '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>', CLR = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const theme = ([fonce, vif, pale]) => { const f = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', c = { dk1: '1B2333', lt1: 'FFFFFF', dk2: fonce, lt2: pale, accent1: vif, accent2: fonce, accent3: '0E9F6E', accent4: 'D9650B', accent5: '7C3AED', accent6: '4B5563', hlink: vif, folHlink: fonce }; return `${TETE}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Aura"><a:themeElements><a:clrScheme name="Aura">${Object.entries(c).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')}</a:clrScheme><a:fontScheme name="Aura">${['major', 'minor'].map((k) => `<a:${k}Font><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:${k}Font>`).join('')}</a:fontScheme><a:fmtScheme name="Aura"><a:fillStyleLst>${f.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${[6350, 12700, 19050].map((w) => `<a:ln w="${w}">${f}</a:ln>`).join('')}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${f.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`; };

const HAUT = 1750000, BAS = H - 560000, LARGE = L - 2 * M;
/** Lignes occupées, au plus large : une largeur moyenne de lettre d'un peu plus d'une demi-hauteur. */
const lignes = (s, t, l) => Math.max(1, Math.ceil(nu(s).length * t * 12700 * 0.56 / l));
const textes = (blocs) => blocs.flatMap((b) => (b.type === 'liste' ? [{ s: b.texte, puce: b.puce }] : b.type === 'code' ? b.texte.split('\n').filter(Boolean).map((s) => ({ s: `\`${s.replace(/`/g, '')}\`` })) : (b.lignes ?? []).map((s) => ({ s }))));
const hauteur = (ts, t, l) => ts.reduce((h, e) => h + (lignes(e.s, t, l - 200000 - (e.puce ? 380000 : 0)) * 1.2 + 0.5) * t * 12700, 0);
/** Deux à quatre points « **Mot** : explication » : des cartes côte à côte plutôt qu'une liste. */
const enCartes = (blocs) => { const c = blocs.map((b) => (b.type === 'liste' ? /^\*\*([^*]{1,28}?)\s*:?\*\*\s*[:–—-]?\s*(.{1,130})$/.exec(b.texte) : null)); return c.length >= 2 && c.length <= 4 && c.every(Boolean) ? c.map((m) => [m[1], m[2]]) : null; };

/** Une diapositive trop pleine continue sur la suivante : rien n'est coupé ni écrit trop petit. */
function repartir(d) {
  const out = [], neuve = () => out.push({ titre: out.length ? `${d.titre} (suite)` : d.titre, notes: out.length ? [] : d.notes, blocs: [], }), tables = d.blocs.filter((b) => b.type === 'table'), autres = d.blocs.filter((b) => b.type !== 'table');
  if (enCartes(autres) && !tables.length) return [{ ...d, cartes: enCartes(autres) }];
  neuve(); let ts = [];
  for (const e of textes(autres)) { if (ts.length && hauteur([...ts, e], 18, LARGE) > BAS - HAUT) { out.at(-1).textes = ts; ts = []; neuve(); } ts.push(e); }
  if (ts.length) out.at(-1).textes = ts;
  for (const t of tables) for (let i = 1; i < Math.max(2, t.lignes.length); i += 7) { if (out.at(-1).textes || out.at(-1).table) neuve(); out.at(-1).table = [t.lignes[0], ...t.lignes.slice(i, i + 7)]; }
  // Une phrase courte suivie d'un tableau : les deux tiennent ensemble.
  if (tables.length === 1 && tables[0].lignes.length <= 6 && out.length === 2 && hauteur(out[0].textes ?? [], 18, LARGE) < 900000) return [{ ...out[0], table: out[1].table }];
  return out;
}
function contenu(d) {
  let s = '', y = HAUT, id = 10;
  if (d.cartes) { const n = d.cartes.length, e = 260000, l = (LARGE - e * (n - 1)) / n, tc = n > 3 ? 20 : 24, h = Math.min(BAS - HAUT - 300000, Math.max(1900000, ...d.cartes.map(([a, b]) => (lignes(a, tc + 4, l - 460000) * (tc + 4) + lignes(b, tc, l - 460000) * tc) * 12700 * 1.25 + 700000))); return d.cartes.map(([a, b], i) => forme(id + i, `Carte ${i + 1}`, { geo: cadre(M + i * (l + e), HAUT + 300000, l, h), boite: rect('bg2', true), ancre: ' lIns="230000" tIns="230000" rIns="230000" bIns="230000" anchor="t"', corps: para(a, { t: tc + 4, c: 'accent1', g: true }, '<a:spcAft><a:spcPts val="800"/></a:spcAft>') + para(b, { t: tc, c: 'tx1' }) })).join(''); }
  if (d.textes) {
    const place = BAS - HAUT - (d.table ? d.table.length * 480000 + 200000 : 0), t = [28, 24, 22, 20, 18].find((k) => hauteur(d.textes, k, LARGE) <= place) ?? 18, h = d.table ? hauteur(d.textes, t, LARGE) + 150000 : place;
    s += forme(3, 'Contenu', { ph: '<p:ph type="body" idx="1"/>', geo: cadre(M, y, LARGE, h), corps: d.textes.map((e) => para(e.s, { t }, `<a:spcAft><a:spcPts val="${t * 45 | 0}"/></a:spcAft>${!e.puce ? '<a:buNone/>' : `<a:buClr><a:schemeClr val="accent1"/></a:buClr>${e.puce === '•' ? '<a:buFont typeface="Arial"/><a:buChar char="•"/>' : `<a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod" startAt="${Math.min(32767, Math.max(1, parseInt(e.puce, 10)))}"/>`}`}`, e.puce ? ' marL="380000" indent="-380000"' : ' marL="0" indent="0"')).join('') }); y += h;
  }
  if (d.table) {
    const n = d.table[0].length, l = Math.floor(LARGE / n), t = n > 5 ? 12 : n > 3 ? 15 : 18, bord = ['L', 'R', 'T', 'B'].map((k) => `<a:ln${k} w="6350">${plein('bg2')}</a:ln${k}>`).join('');
    s += `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Tableau"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${M}" y="${y | 0}"/><a:ext cx="${l * n}" cy="${d.table.length * 480000}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${`<a:gridCol w="${l}"/>`.repeat(n)}</a:tblGrid>${d.table.map((r, i) => `<a:tr h="480000">${r.map((c) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${para(c, { t, c: i ? 'tx1' : 'bg1', g: !i })}</a:txBody><a:tcPr anchor="ctr">${bord}${plein(!i ? 'accent1' : i % 2 ? 'bg1' : 'bg2')}</a:tcPr></a:tc>`).join('')}</a:tr>`).join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  }
  return s;
}
export function versPptx(md) {
  const p = lirePresentation(md); if (!p.diapos.length) throw new Error('Aucune diapositive trouvée dans cette réponse.');
  // Une première diapositive « titre » écrite par Aura devient la couverture ; sinon la couverture est ajoutée.
  const un = p.diapos[0], couv = un.blocs.every((b) => b.type !== 'table') && textes(un.blocs).length <= 3 && textes(un.blocs).every((e) => nu(e.s).length <= 110);
  const pages = [couv ? { couverture: true, titre: un.titre || p.titre, sous: textes(un.blocs).map((e) => e.s), notes: un.notes } : { couverture: true, titre: p.titre, sous: [], notes: [] }, ...p.diapos.slice(couv ? 1 : 0).flatMap(repartir)];
  const fond = (c) => `<p:bg><p:bgPr>${plein(c)}<a:effectLst/></p:bgPr></p:bg>`, PT = '<p:ph type="title"/>', PC = '<p:ph type="ctrTitle"/>', PS = '<p:ph type="subTitle" idx="1"/>', PB = '<p:ph type="body" idx="1"/>', PN = '<p:ph type="sldNum" sz="quarter" idx="12"/>';
  const barre = forme(20, 'Barre', { geo: cadre(M, 1420000, 900000, 60000), boite: rect('accent1') }), trait = forme(20, 'Barre', { geo: cadre(0, 0, 260000, H), boite: rect('accent1') });
  const gT = cadre(M, 420000, LARGE, 950000), gC = cadre(M + 300000, 1700000, LARGE - 600000, 2000000), gS = cadre(M + 300000, 3850000, LARGE - 600000, 1300000), gN = cadre(L - M - 900000, H - 460000, 900000, 300000);
  const num = (n) => forme(4, 'Numéro', { ph: PN, geo: n ? '' : gN, corps: `<a:p><a:pPr algn="r"/><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="fr-FR" sz="1200">${plein('accent6')}</a:rPr><a:t>${n || '‹#›'}</a:t></a:fld></a:p>` });
  const niveau = (n, t, c, plus = '') => `<a:lvl${n}pPr marL="0" indent="0" algn="l"><a:buNone/><a:defRPr sz="${t * 100}"${plus}>${plein(c)}<a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${n}pPr>`;
  const o = {
    'ppt/theme/theme1.xml': theme(STYLES[p.style]), 'ppt/theme/theme2.xml': theme(STYLES[p.style]), '_rels/.rels': rels([['officeDocument', 'ppt/presentation.xml']]),
    'ppt/slideMasters/slideMaster1.xml': `${TETE}<p:sldMaster ${NS}><p:cSld>${fond('bg1')}${arbre(forme(2, 'Titre', { ph: PT, geo: gT, ancre: ' anchor="ctr"', corps: para('Titre') }) + forme(3, 'Contenu', { ph: PB, geo: cadre(M, HAUT, LARGE, BAS - HAUT), corps: para('Texte') }) + num(0))}</p:cSld>${CLR}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/><p:sldLayoutId id="2147483650" r:id="rId2"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${niveau(1, 32, 'tx2', ' b="1"')}</p:titleStyle><p:bodyStyle>${niveau(1, 22, 'tx1')}</p:bodyStyle><p:otherStyle>${niveau(1, 18, 'tx1')}</p:otherStyle></p:txStyles></p:sldMaster>`,
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['slideLayout', '../slideLayouts/slideLayout2.xml'], ['theme', '../theme/theme1.xml']]),
    'ppt/slideLayouts/slideLayout1.xml': `${TETE}<p:sldLayout ${NS} type="title" preserve="1"><p:cSld name="Couverture">${fond('tx2')}${arbre(trait + forme(2, 'Titre', { ph: PC, geo: gC, ancre: ' anchor="b"', corps: para('Titre') }) + forme(3, 'Sous-titre', { ph: PS, geo: gS, corps: para('Sous-titre') }))}</p:cSld>${CARTE}</p:sldLayout>`,
    'ppt/slideLayouts/slideLayout2.xml': `${TETE}<p:sldLayout ${NS} type="obj" preserve="1"><p:cSld name="Titre et contenu">${arbre(barre + forme(2, 'Titre', { ph: PT, corps: para('Titre') }) + forme(3, 'Contenu', { ph: PB, corps: para('Texte') }) + num(0))}</p:cSld>${CARTE}</p:sldLayout>`,
    'ppt/notesMasters/notesMaster1.xml': `${TETE}<p:notesMaster ${NS}><p:cSld>${fond('bg1')}${arbre(`<p:sp><p:nvSpPr><p:cNvPr id="2" name="Diapositive"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr>${cadre(685800, 1143000, 5486400, 3086100)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>${forme(3, 'Notes', { ph: PB, geo: cadre(685800, 4400550, 5486400, 3600450), corps: para('Notes') })}`)}</p:cSld>${CLR}</p:notesMaster>`,
    'ppt/notesMasters/_rels/notesMaster1.xml.rels': rels([['theme', '../theme/theme2.xml']]),
    'ppt/presentation.xml': `${TETE}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${pages.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 4}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${L}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['notesMaster', 'notesMasters/notesMaster1.xml'], ['theme', 'theme/theme1.xml'], ...pages.map((_, i) => ['slide', `slides/slide${i + 1}.xml`])]),
  };
  for (const i of [1, 2]) o[`ppt/slideLayouts/_rels/slideLayout${i}.xml.rels`] = rels([['slideMaster', '../slideMasters/slideMaster1.xml']]);
  pages.forEach((d, i) => {
    const n = i + 1, t = nu(d.titre).length;
    const corps = d.couverture ? forme(2, 'Titre', { ph: PC, corps: para(d.titre, { t: t > 70 ? 32 : t > 40 ? 38 : 46, c: 'bg1', g: true }) }) + (d.sous.length ? forme(3, 'Sous-titre', { ph: PS, corps: d.sous.map((s) => para(s, { t: 20, c: 'bg2' })).join('') }) : '') : forme(2, 'Titre', { ph: PT, corps: para(d.titre, t > 60 ? { t: 26 } : {}) }) + contenu(d) + num(n);
    o[`ppt/slides/slide${n}.xml`] = `${TETE}<p:sld ${NS}><p:cSld>${arbre(corps)}</p:cSld>${CARTE}</p:sld>`;
    o[`ppt/slides/_rels/slide${n}.xml.rels`] = rels([['slideLayout', `../slideLayouts/slideLayout${d.couverture ? 1 : 2}.xml`], ...(d.notes.length ? [['notesSlide', `../notesSlides/notesSlide${n}.xml`]] : [])]);
    if (!d.notes.length) return;
    o[`ppt/notesSlides/notesSlide${n}.xml`] = `${TETE}<p:notes ${NS}><p:cSld>${arbre(`<p:sp><p:nvSpPr><p:cNvPr id="2" name="Diapositive"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp>${forme(3, 'Notes', { ph: PB, corps: d.notes.map((s) => para(s)).join('') })}`)}</p:cSld>${CARTE}</p:notes>`;
    o[`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`] = rels([['notesMaster', '../notesMasters/notesMaster1.xml'], ['slide', `../slides/slide${n}.xml`]]);
  });
  const TYPE = { presentation: 'presentation.main', slideMaster: 'slideMaster', slideLayout: 'slideLayout', slide: 'slide', notesMaster: 'notesMaster', notesSlide: 'notesSlide' };
  const types = Object.keys(o).filter((k) => k.startsWith('ppt/') && k.endsWith('.xml')).map((k) => { const f = k.split('/').pop().replace(/\d*\.xml$/, ''); return `<Override PartName="/${k}" ContentType="application/vnd.openxmlformats-officedocument.${f === 'theme' ? 'theme' : `presentationml.${TYPE[f]}`}+xml"/>`; }).join('');
  const tout = { '[Content_Types].xml': `${TETE}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types}</Types>`, ...o };
  return zip(Object.entries(tout).map(([nom, t]) => ({ nom, octets: new TextEncoder().encode(t) })));
}
