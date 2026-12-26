// Correction dans le fichier Word d'origine : seuls les mots fautifs changent. Police, logo, tableaux, en-têtes et notes ne sont pas touchés.
import { crc32 } from '../../admin/zip.js';
import { deplier } from './lire.js';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', PARTS = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/, LETTRES = /\p{L}{2}/u, MAX = 1800;
const tous = (e, n) => [...e.getElementsByTagNameNS(W, n)], dedans = (e, ...noms) => { for (let p = e.parentElement; p; p = p.parentElement) if (p.namespaceURI === W && noms.includes(p.localName)) return p; return null; };
const ouvrirXml = (o) => { const d = new DOMParser().parseFromString(new TextDecoder().decode(o), 'application/xml'); if (d.querySelector('parsererror')) throw new Error('Ce fichier Word est abîmé.'); return d; };

/** Morceaux de texte continus d'un document : une ligne d'un paragraphe, avec les nœuds qui la portent. */
function morceaux(doc) {
  const out = [], champs = []; let cours = null, para = null;
  const finir = () => { if (cours && LETTRES.test(cours.texte)) out.push(cours); cours = null; };
  for (const e of doc.getElementsByTagNameNS(W, '*')) {
    const n = e.localName;
    if (n === 'fldChar') { const t = e.getAttributeNS(W, 'fldCharType'); if (t === 'begin') champs.push(''); else if (t === 'end') champs.pop(); continue; }
    if (n === 'instrText') { if (champs.length) champs[champs.length - 1] += e.textContent; continue; }
    if (n === 'p' || ((n === 'br' || n === 'cr' || n === 'tab') && e.parentElement?.localName === 'r')) { finir(); continue; }
    if (n !== 't' || e.parentElement?.localName !== 'r') continue;
    const p = dedans(e, 'p'); if (p !== para) { finir(); para = p; }
    // Alternative d'une zone de texte pour les vieux Word : même texte, corrigé par sa propre lecture.
    cours ??= { texte: '', noeuds: [] };
    // Sommaire, date, numéro de page : Word les recalcule. Un lien garde son adresse, son texte peut être corrigé.
    const fige = champs.some((c) => !/^\s*HYPERLINK/i.test(c)) || Boolean(dedans(e, 'fldSimple'));
    cours.noeuds.push({ e, debut: cours.texte.length, fin: cours.texte.length + e.textContent.length, fige }); cours.texte += e.textContent;
  }
  finir(); return out;
}
/** Un long paragraphe est envoyé en plusieurs passages, coupés entre deux phrases. */
function passagesDe(m) { const l = []; let d = 0; while (m.texte.length - d > MAX) { const t = m.texte.slice(d, d + MAX), k = Math.max(...['. ', '! ', '? ', '; '].map((s) => t.lastIndexOf(s))) + 2, c = k > 300 ? k : Math.max(t.lastIndexOf(' ') + 1, 0) || MAX; l.push([d, d + c]); d += c; } l.push([d, m.texte.length]); return l; }

/** @returns {Promise<{passages: string[], appliquer: Function, changements: Function}>} */
export async function ouvrirWord(octets) {
  const fichiers = await deplier(octets, (n) => PARTS.test(n)); if (!fichiers.has('word/document.xml')) throw new Error('Ce fichier Word est abîmé.');
  const plan = () => [...fichiers].map(([nom, o]) => { const doc = ouvrirXml(o); return { nom, doc, l: morceaux(doc) }; });
  const refs = [], passages = [];
  plan().forEach((p, i) => p.l.forEach((m, j) => { for (const [a, b] of passagesDe(m)) { const t = m.texte.slice(a, b), debut = /^\s*/.exec(t)[0].length; if (!LETTRES.test(t)) continue; refs.push({ i, j, a: a + debut, fige: m.noeuds.filter((x) => x.fige).map((x) => [x.debut, x.fin]) }); passages.push(t.trim()); } }));
  return {
    passages,
    /** Mots changés, un par un, avec un peu du texte autour. Un passage réécrit au lieu d'être corrigé est refusé. */
    changements(textes) {
      const liste = [], refuses = [];
      passages.forEach((p, i) => {
        let t = textes[i]; if (t == null) return; t = t.trim(); if (!/\*\*|__/.test(p)) t = t.replace(/\*\*|__/g, ''); if (t === p) return;
        const d = differences(p, t), touche = d.reduce((n, x) => n + x.fin - x.debut, 0);
        if (nombres(p) !== nombres(t) || (p.length > 60 && touche > p.length * 0.6) || t.length > p.length * 1.5 + 20) { refuses.push(p); return; }
        for (const x of d) if (!refs[i].fige.some(([a, b]) => refs[i].a + x.debut < b && refs[i].a + Math.max(x.fin, x.debut + 1) > a)) liste.push({ ...x, i, avant: p.slice(x.debut, x.fin), gauche: p.slice(Math.max(0, x.debut - 28), x.debut).replace(/^\S*\s/, (m) => (x.debut > 28 ? '' : m)), droite: p.slice(x.fin, x.fin + 28).replace(/\s\S*$/, '') });
      });
      return { liste, refuses };
    },
    /** Écrit les corrections. `visibles` : Word les montre et propose de les accepter ou de les refuser une par une. */
    async appliquer(liste, { visibles = false, quand = new Date() } = {}) {
      const p = plan(), change = new Set(); let id = 1 + Math.max(0, ...p.flatMap((x) => ['ins', 'del', 'bookmarkStart', 'comment', 'rPrChange', 'pPrChange'].flatMap((n) => tous(x.doc, n).map((e) => Number(e.getAttributeNS(W, 'id')) || 0))));
      const marque = (doc, n) => { const e = doc.createElementNS(W, `w:${n}`); e.setAttributeNS(W, 'w:id', String(id++)); e.setAttributeNS(W, 'w:author', 'Aura'); e.setAttributeNS(W, 'w:date', quand.toISOString().replace(/\.\d+Z/, 'Z')); return e; };
      const attendus = new Map();
      // De la fin vers le début : les positions des mots précédents restent justes.
      for (const c of [...liste].sort((a, b) => b.i - a.i || b.debut - a.debut)) {
        const r = refs[c.i], part = p[r.i], m = part.l[r.j], cle = `${r.i}/${r.j}`; change.add(r.i); const a = r.a + c.debut, b = r.a + c.fin;
        const t = attendus.get(cle) ?? m.texte; attendus.set(cle, t.slice(0, a) + c.apres + t.slice(b));
        const touches = m.noeuds.filter((x) => (a === b ? x.debut <= a && x.fin >= a : x.debut < b && x.fin > a)); if (a === b) touches.splice(1);
        let reste = c.apres;
        touches.forEach((x, k) => { const s = x.e.textContent, d = Math.max(0, a - x.debut), f = Math.min(x.fin, b) - x.debut, neuf = k === 0 ? reste : ''; if (k === 0) reste = '';
          if (visibles && !dedans(x.e, 'ins', 'moveTo')) suivre(part.doc, x, d, Math.max(d, f), neuf, marque); else { x.e.textContent = s.slice(0, d) + neuf + s.slice(Math.max(d, f)); garder(x.e); } });
      }
      const neufs = new Map(); for (const i of change) neufs.set(p[i].nom, new TextEncoder().encode(enTexte(p[i].doc)));
      const sortie = await remplacer(octets, neufs); await relire(sortie, p, attendus, fichiers); return sortie;
    },
  };
}
const garder = (t) => t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
const enTexte = (d) => { const t = new XMLSerializer().serializeToString(d); return t.startsWith('<?xml') ? t : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${t}`; };
/** Mot supprimé et mot ajouté, marqués comme le fait Word. Le style du mot d'origine est repris. */
function suivre(doc, x, d, f, neuf, marque) {
  const t = x.e, r = t.parentElement, s = t.textContent, style = [...r.children].find((c) => c.localName === 'rPr'), place = r.parentElement;
  const run = (nom, texte) => { const n = doc.createElementNS(W, 'w:r'); if (style) n.append(style.cloneNode(true)); const q = doc.createElementNS(W, `w:${nom}`); q.textContent = texte; garder(q); n.append(q); return n; };
  // Le reste du morceau (image, note, autre texte) part dans son propre morceau, juste après.
  const apres = []; while (t.nextSibling) { apres.push(t.nextSibling); t.nextSibling.remove(); }
  const ajouts = []; if (f > d) { const e = marque(doc, 'del'); e.append(run('delText', s.slice(d, f))); ajouts.push(e); } if (neuf) { const e = marque(doc, 'ins'); e.append(run('t', neuf)); ajouts.push(e); }
  if (s.length > f) ajouts.push(run('t', s.slice(f)));
  if (apres.some((n) => n.nodeType === 1)) { const n = doc.createElementNS(W, 'w:r'); if (style) n.append(style.cloneNode(true)); n.append(...apres); ajouts.push(n); }
  t.textContent = s.slice(0, d); garder(t); let ici = r; for (const n of ajouts) { place.insertBefore(n, ici.nextSibling); ici = n; }
}
/** Le fichier fabriqué est relu : texte attendu partout, et autant d'images, de tableaux et de paragraphes qu'au départ. */
async function relire(sortie, plan, attendus, avant) {
  const f = await deplier(sortie, (n) => PARTS.test(n)), compte = (d) => ['drawing', 'pict', 'tbl', 'p', 'hyperlink', 'footnoteReference', 'sectPr'].map((n) => tous(d, n).length).join();
  for (const [i, p] of plan.entries()) { const d = ouvrirXml(f.get(p.nom)), l = morceaux(d), o = ouvrirXml(avant.get(p.nom)), lo = morceaux(o);
    if (compte(d) !== compte(o) || l.length !== lo.length || l.some((m, j) => m.texte !== (attendus.get(`${i}/${j}`) ?? lo[j].texte))) throw new Error('Le Word corrigé ne correspond pas à l’original : il n’a pas été remis. Téléchargez la version simple.'); }
}

const nombres = (t) => (t.match(/\d+/g) ?? []).join();
/** Différences mot à mot. @returns {{debut: number, fin: number, apres: string}[]} positions dans `a` */
export function differences(a, b) {
  const mots = (t) => t.match(/[\p{L}\p{N}]+|\s+|[^\p{L}\p{N}\s]/gu) ?? [], x = mots(a), y = mots(b);
  let d = 0; while (d < x.length && d < y.length && x[d] === y[d]) d++; let f = 0; while (f < x.length - d && f < y.length - d && x[x.length - 1 - f] === y[y.length - 1 - f]) f++;
  const n = x.length - d - f, m = y.length - d - f, L = new Uint16Array((n + 1) * (m + 1)), k = (i, j) => i * (m + 1) + j;
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[k(i, j)] = x[d + i] === y[d + j] ? L[k(i + 1, j + 1)] + 1 : Math.max(L[k(i + 1, j)], L[k(i, j + 1)]);
  const out = []; let pos = x.slice(0, d).join('').length, i = 0, j = 0, c = null;
  const clore = () => { if (c) out.push(c); c = null; };
  while (i < n || j < m) {
    if (i < n && j < m && x[d + i] === y[d + j]) { clore(); pos += x[d + i].length; i++; j++; }
    else { c ??= { debut: pos, fin: pos, apres: '' }; if (j < m && (i >= n || L[k(i, j + 1)] > L[k(i + 1, j)])) c.apres += y[d + j++]; else { pos += x[d + i].length; c.fin = pos; i++; } }
  }
  clore();
  // Deux changements séparés par une seule espace n'en font qu'un : « a manger » → « ont mangé ».
  return out.reduce((l, z) => { const p = l.at(-1); if (p && /^\s$/.test(a.slice(p.fin, z.debut))) { p.apres += a.slice(p.fin, z.debut) + z.apres; p.fin = z.fin; } else l.push({ ...z }); return l; }, []);
}

/** Recopie l'archive telle quelle et n'y remplace que les parties corrigées. */
async function remplacer(octets, neufs) {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.length), morceauxZ = [], index = []; let f = octets.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  const total = v.getUint16(f + 10, true); let p = v.getUint32(f + 16, true), pos = 0;
  for (let n = total; n > 0; n--) {
    const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), entree = octets.slice(p, p + 46 + ln + le + lc), e = new DataView(entree.buffer), nom = new TextDecoder().decode(octets.subarray(p + 46, p + 46 + ln)), d = v.getUint32(p + 42, true);
    const pris = v.getUint32(p + 20, true), corps = d + 30 + v.getUint16(d + 26, true) + v.getUint16(d + 28, true), neuf = neufs.get(nom);
    const donnees = neuf ? new Uint8Array(await new Response(new Blob([neuf]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : octets.subarray(corps, corps + pris);
    if (neuf) { e.setUint16(10, 8, true); e.setUint32(16, crc32(neuf), true); e.setUint32(20, donnees.length, true); e.setUint32(24, neuf.length, true); }
    e.setUint16(8, e.getUint16(8, true) & ~8, true); e.setUint32(42, pos, true);   // tailles écrites dans l'en-tête : plus de rappel après les données
    const tete = new Uint8Array(30 + ln), t = new DataView(tete.buffer); t.setUint32(0, 0x04034b50, true); for (let k = 0; k < 26; k += 2) t.setUint16(4 + k, e.getUint16(6 + k, true), true); t.setUint16(26, ln, true); t.setUint16(28, 0, true); tete.set(octets.subarray(p + 46, p + 46 + ln), 30);
    morceauxZ.push(tete, donnees); index.push(entree); pos += tete.length + donnees.length; p += 46 + ln + le + lc;
  }
  const taille = index.reduce((n, x) => n + x.length, 0), fin = new Uint8Array(22), q = new DataView(fin.buffer); q.setUint32(0, 0x06054b50, true); q.setUint16(8, total, true); q.setUint16(10, total, true); q.setUint32(12, taille, true); q.setUint32(16, pos, true);
  return new Uint8Array(await new Blob([...morceauxZ, ...index, fin]).arrayBuffer());
}
