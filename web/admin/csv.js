/** Tableau pour Excel : point-virgule, accents corrects, et aucune cellule ne peut être lue comme une formule. */
export const csv = (entetes, lignes) => '\ufeff' + [entetes, ...lignes].map((l) => l.map((v) => { const s = String(v ?? '').replace(/[\r\n]+/g, ' '); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; }).join(';')).join('\r\n');
