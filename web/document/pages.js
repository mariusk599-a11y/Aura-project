// Texte d'un PDF, morceau par morceau et position par position → Markdown : titres, paragraphes, listes et tableaux.
const nette = (s) => s.replace(/\u00ad/g, '').replace(/[ \t\u00a0]+/g, ' ').trim();
const mediane = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };

/** Lignes d'une page, dans l'ordre du document (les colonnes ne sont donc pas mélangées). */
export function lignes(items) {
  const out = []; let l = null;
  for (const it of items) {
    if (!it.str && !it.hasEOL) continue;
    if (it.str?.trim()) {
      const t = it.fontSize || it.height || 10, fin = l?.cases.at(-1), x2 = it.x + (it.width || 0);
      const meme = l && Math.abs(l.y - it.y) < Math.min(t, l.taille) * 0.5 && (it.dir === 'rtl' || it.x >= fin.x2 - t * 3);
      if (!meme) { l = { y: it.y, taille: t, cases: [{ x: it.x, x2, t: it.str }] }; out.push(l); continue; }
      const trou = it.dir === 'rtl' ? fin.x - x2 : it.x - fin.x2;
      if (trou > t * 1.6 && it.dir !== 'rtl') l.cases.push({ x: it.x, x2, t: it.str });
      else { fin.t += (trou > t * 0.18 && !/\s$/.test(fin.t) && !/^\s/.test(it.str) ? ' ' : '') + it.str; fin.x2 = Math.max(fin.x2, x2); fin.x = Math.min(fin.x, it.x); }
      l.taille = Math.max(l.taille, t);
    } else if (l && it.str) l.cases.at(-1).t += ' ';
  }
  return out.map((r) => ({ ...r, cases: r.cases.map((c) => ({ ...c, t: nette(c.t) })).filter((c) => c.t) })).filter((r) => r.cases.length);
}
/** @param {object[][]} pages éléments de texte, page par page */
export function pagesEnMarkdown(pages) {
  const toutes = pages.map(lignes), corps = mediane(toutes.flat().flatMap((l) => Array(Math.max(1, Math.round(l.cases.reduce((n, c) => n + c.t.length, 0) / 20))).fill(l.taille)));
  const texteDe = (l) => l.cases.map((c) => c.t).join(' '), out = []; let para = null;
  const fermer = () => { if (para) out.push(para.t); para = null; };
  for (const page of toutes) {
    if (page.length && /^(page\s*)?\d{1,4}(\s*(\/|sur|of|de)\s*\d{1,4})?$/i.test(texteDe(page.at(-1)))) page.pop();   // numéro de page
    const droite = Math.max(0, ...page.map((l) => l.cases.at(-1).x2));
    for (let i = 0; i < page.length; i++) {
      const l = page[i];
      if (l.cases.length > 1) {   // tableau : au moins deux lignes qui se suivent, colonnes alignées
        const t = [l]; while (page[i + t.length]?.cases.length > 1 && page[i + t.length].cases.length <= l.cases.length && page[i + t.length].cases.every((c) => l.cases.some((d) => Math.abs(c.x - d.x) < l.taille * 2 || Math.abs(c.x2 - d.x2) < l.taille * 2))) t.push(page[i + t.length]);
        if (t.length > 1) {
          fermer(); const r = t.map((q) => { const c = l.cases.map(() => ''); for (const k of q.cases) { let b = 0, d = Infinity; l.cases.forEach((e, n) => { const v = Math.min(Math.abs(k.x - e.x), Math.abs(k.x2 - e.x2)); if (v < d) { d = v; b = n; } }); c[b] = `${c[b]} ${k.t}`.trim(); } return `| ${c.map((s) => s.replace(/\|/g, '¦')).join(' | ')} |`; });
          out.push([r[0], `|${l.cases.map(() => '---|').join('')}`, ...r.slice(1)].join('\n')); i += t.length - 1; continue;
        }
      }
      const t = texteDe(l), puce = /^[•▪◦●■‣–]\s*(.+)$/.exec(t);
      if (l.taille > corps * 1.18 && t.length < 160 && /\p{L}/u.test(t)) { const n = l.taille > corps * 1.7 ? 1 : l.taille > corps * 1.35 ? 2 : 3; if (para?.n === n && Math.abs(para.y - l.y) < l.taille * 1.8) { para.t += ` ${t}`; para.y = l.y; } else { fermer(); para = { t: `${'#'.repeat(n)} ${t}`, n, y: l.y }; } continue; }
      if (puce || /^(\d{1,2}[.)]|-)\s+\S/.test(t)) { fermer(); para = { t: puce ? `- ${puce[1]}` : t, y: l.y, x2: l.cases.at(-1).x2, liste: true }; continue; }
      // Même paragraphe : la ligne précédente va jusqu'au bord et l'écart est normal. Un paragraphe coupé par une page est recollé.
      const suite = para && !para.n && (para.y > l.y ? para.y - l.y < l.taille * 1.9 && para.x2 > droite * 0.72 : /[^.!?:;]$/.test(para.t) && /^\p{Ll}/u.test(t));
      if (suite) { para.t = /\p{L}-$/u.test(para.t) && /^\p{Ll}/u.test(t) ? para.t.slice(0, -1) + t : `${para.t} ${t}`; para.y = l.y; para.x2 = l.cases.at(-1).x2; }
      else { fermer(); para = { t, y: l.y, x2: l.cases.at(-1).x2 }; }
    }
  }
  fermer(); return out.join('\n\n').replace(/^(- .+)\n\n(?=- )/gm, '$1\n');
}
