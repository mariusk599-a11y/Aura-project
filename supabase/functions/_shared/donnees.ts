/** Outils d'Aura Core pour les tableaux : lecture, statistiques et anomalies. Que du calcul : rien n'est deviné ni écrit par un modèle. */
export type Table = { nom: string; colonnes: string[]; lignes: string[][] };
export type Genre = "nombre" | "date" | "texte" | "vide";
export type Colonne = { nom: string; genre: Genre; remplies: number; somme?: number; moyenne?: number; min?: number; max?: number; valeurs?: number };
export type Anomalie = { type: string; ligne: number | null; colonne: string; valeur: string; raison: string; gravite: 1 | 2 | 3 };
const nu = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const cellules = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** Tableaux écrits « | a | b | » ; la première ligne porte les titres. Le nom vient du titre placé au-dessus. */
export function lireTables(md: string): Table[] {
  const out: Table[] = []; let nom = "", bloc: string[] = [];
  const finir = () => { const l = bloc.map(cellules).filter((c) => !c.every((x) => /^:?-{2,}:?$/.test(x))); if (l.length >= 3 && l[0].length >= 2) { const n = l[0].length; out.push({ nom: nom || `Tableau ${out.length + 1}`, colonnes: l[0].map((c, i) => c || `Colonne ${i + 1}`), lignes: l.slice(1).map((r) => Array.from({ length: n }, (_, i) => r[i] ?? "")) }); } bloc = []; };
  for (const l of md.split("\n")) { if (/^\s*\|.*\|\s*$/.test(l)) bloc.push(l); else { if (bloc.length) finir(); const t = /^#{1,6}\s+(.+)/.exec(l); if (t) nom = t[1].trim(); } }
  finir(); return out;
}
export function nombre(s: string): number | null {
  let t = s.replace(/[\s\u00a0\u202f]/g, "").replace(/(?:FCFA|F?CFA|XOF|EUR|€|\$|%|F)$/i, "").replace(/−/g, "-"); const paren = /^\(.+\)$/.test(t); if (paren) t = t.slice(1, -1);
  if (!/^-?\d[\d.,]*$/.test(t)) return null;
  if (/^-?\d{1,3}(?:\.\d{3}){2,}$|^-?\d{1,3}(?:,\d{3}){2,}$/.test(t)) t = t.replace(/[.,]/g, ""); else if (/,\d+$/.test(t)) t = t.replace(/\./g, "").replace(",", "."); else t = t.replace(/,/g, "");
  const n = Number(t); return Number.isFinite(n) ? paren ? -n : n : null;
}
/** « 45 min », « 1 h 30 », « 30 s » en secondes ; null sinon. */
export function duree(s: string): number | null {
  const m = /^(?:(\d{1,3}) ?h(?:eures?)?)?(?: ?(\d{1,4})(?: ?(?:min(?:utes?)?|mn)|(?<=h(?:eures?)? ?\d{1,2})(?!\d)(?! ?s)))?(?: ?(\d{1,4}) ?s(?:ec(?:ondes?)?)?)?$/i.exec(s.replace(/[*_]/g, "").replace(/[\u00a0\u202f]/g, " ").trim()); if (!m || !/[a-z]/i.test(s) || !(m[1] || m[2] || m[3])) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}
export const direDuree = (n: number): string => { const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), x = Math.round(n % 60); return h && m && !x ? `${h} h ${String(m).padStart(2, "0")}` : [[h, "h"], [m, "min"], [x, "s"]].filter(([v]) => v).map(([v, u]) => `${v} ${u}`).join(" ") || "0 min"; };
/** Jour (nombre), `NaN` si la date n'existe pas (31/02), `null` si ce n'est pas une date. */
export function date(s: string): number | null {
  const a = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/.exec(s.trim()), b = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?: .*)?$/.exec(s.trim()); if (!a && !b) return null;
  const [y, m, d] = a ? [+a[1], +a[2], +a[3]] : [+b![3], +b![2], +b![1]], x = new Date(Date.UTC(y, m - 1, d));
  return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.getTime() / 86_400_000 : NaN;
}
const genreDe = (v: string[]): Genre => { const p = v.filter(Boolean); if (!p.length) return "vide"; const part = (f: (s: string) => unknown) => p.filter((x) => f(x) !== null).length / p.length; return part(date) >= 0.6 ? "date" : part(nombre) >= 0.6 ? "nombre" : "texte"; };
const arrondi = (n: number) => Math.round(n * 100) / 100;
const quantile = (t: number[], q: number) => { const i = (t.length - 1) * q, b = Math.floor(i); return t[b] + (t[Math.min(b + 1, t.length - 1)] - t[b]) * (i - b); };
const estTotal = (r: string[]) => r.some((c) => /^(?:sous[- ]?)?total(?:\s+general)?\b/.test(nu(c)));
/** Identifiant, téléphone, année : des chiffres qui ne se mesurent pas. */
const CODE = /(?:^|[^a-z])(?:id|code|ref|reference|numero|num|no|n°|matricule|tel|telephone|contact|annee|cp)(?:$|[^a-z])/;
const REPERE = /(?:^|[^a-z])(?:id|identifiant|ref|reference|matricule|facture|n° ?\w*|numero(?: de \w+)?)(?:$|[^a-z])/;

export function decrire(t: Table): Colonne[] {
  const l = t.lignes.filter((r) => !estTotal(r));
  return t.colonnes.map((nom, i) => {
    const v = l.map((r) => r[i]), p = v.filter(Boolean); let genre = genreDe(v); if (genre === "nombre" && CODE.test(nu(nom))) genre = "texte";
    const n = genre === "nombre" ? p.map(nombre).filter((x): x is number => x !== null) : [];
    return { nom, genre, remplies: p.length, ...(n.length ? { somme: arrondi(n.reduce((a, b) => a + b, 0)), moyenne: arrondi(n.reduce((a, b) => a + b, 0) / n.length), min: Math.min(...n), max: Math.max(...n) } : { valeurs: new Set(p.map(nu)).size }) };
  });
}
export function anomalies(t: Table, aujourdhui = Date.now() / 86_400_000): Anomalie[] {
  const out: Anomalie[] = [], cols = decrire(t), data = t.lignes.map((r, i) => ({ r, n: i + 2 })).filter((x) => !estTotal(x.r) && x.r.some(Boolean));
  const dit = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n).replace(/[\u202f\u00a0]/g, " ");
  const vus = new Map<string, number>();
  for (const { r, n } of data) { const k = r.map(nu).join("|"), a = vus.get(k); if (a) out.push({ type: "Ligne en double", ligne: n, colonne: "Toute la ligne", valeur: r.filter(Boolean).slice(0, 3).join(", "), raison: `identique à la ligne ${a}`, gravite: 3 }); else vus.set(k, n); }
  const doubles = new Set(out.map((a) => a.ligne));
  cols.forEach((c, i) => {
    const v = data.map(({ r, n }) => ({ s: r[i], n }));
    if (c.remplies >= data.length * 0.7) for (const x of v) if (!x.s) out.push({ type: "Case vide", ligne: x.n, colonne: c.nom, valeur: "(vide)", raison: "les autres lignes sont remplies", gravite: 2 });
    if (REPERE.test(nu(c.nom)) && c.genre === "texte") { const d = new Map<string, number>(); for (const x of v) { if (!x.s || doubles.has(x.n)) continue; const a = d.get(nu(x.s)); if (a) out.push({ type: "Numéro répété", ligne: x.n, colonne: c.nom, valeur: x.s, raison: `déjà utilisé à la ligne ${a}`, gravite: 3 }); else d.set(nu(x.s), x.n); } }
    if (c.genre === "nombre") {
      const n = v.flatMap((x) => { const y = nombre(x.s); if (x.s && y === null) out.push({ type: "Nombre illisible", ligne: x.n, colonne: c.nom, valeur: x.s, raison: "un nombre est attendu ici", gravite: 3 }); return y === null ? [] : [{ y, n: x.n, s: x.s }]; });
      const neg = n.filter((x) => x.y < 0); if (neg.length && neg.length <= n.length * 0.1) for (const x of neg) out.push({ type: "Valeur négative", ligne: x.n, colonne: c.nom, valeur: x.s, raison: "les autres valeurs sont positives", gravite: 3 });
      const tri = n.map((x) => x.y).sort((a, b) => a - b);
      if (tri.length >= 6) { const q1 = quantile(tri, 0.25), q3 = quantile(tri, 0.75), med = quantile(tri, 0.5), e = Math.max(q3 - q1, Math.abs(med) * 0.1); if (e > 0) for (const x of n) if (x.y >= 0 && (x.y > q3 + 3 * e || x.y < q1 - 3 * e)) out.push({ type: "Valeur très écartée", ligne: x.n, colonne: c.nom, valeur: x.s, raison: `la valeur du milieu est ${dit(med)}`, gravite: 2 }); }
    }
    if (c.genre === "date") for (const x of v) { if (!x.s) continue; const d = date(x.s); if (d === null || Number.isNaN(d)) out.push({ type: "Date impossible", ligne: x.n, colonne: c.nom, valeur: x.s, raison: "cette date n'existe pas ou n'est pas lisible", gravite: 3 }); else if (d > aujourdhui + 1 && !/echeance|prevu|fin|limite|expir|livraison|prochain/.test(nu(c.nom))) out.push({ type: "Date future", ligne: x.n, colonne: c.nom, valeur: x.s, raison: "postérieure à aujourd'hui", gravite: 2 }); }
    if (c.genre === "texte" && (c.valeurs ?? 0) <= Math.max(12, data.length / 2)) {
      const f = new Map<string, Map<string, number[]>>(); for (const x of v) if (x.s) { const k = nu(x.s), m = f.get(k) ?? new Map<string, number[]>(); m.set(x.s, [...m.get(x.s) ?? [], x.n]); f.set(k, m); }
      for (const m of f.values()) if (m.size > 1) { const [juste, ...autres] = [...m].sort((a, b) => b[1].length - a[1].length); for (const [s, l] of autres) out.push({ type: "Écriture différente", ligne: l[0], colonne: c.nom, valeur: s, raison: `écrit « ${juste[0]} » ailleurs`, gravite: 1 }); }
    }
  });
  // Quantité × prix = total : la relation n'est retenue que si presque toutes les lignes la respectent.
  const num = cols.map((c, i) => c.genre === "nombre" ? i : -1).filter((i) => i >= 0).slice(0, 8);
  chercher: for (const z of num) for (const a of num) for (const b of num) {
    if (a >= b || z === a || z === b) continue;
    const l = data.flatMap(({ r, n }) => { const x = nombre(r[a]), y = nombre(r[b]), w = nombre(r[z]); return x === null || y === null || w === null ? [] : [{ n, x, y, w, ok: Math.abs(x * y - w) <= Math.max(1, Math.abs(w) * 0.005) }]; });
    const justes = l.filter((x) => x.ok).length; if (l.length < 4 || justes < 3 || justes / l.length < 0.7 || l.every((x) => x.x === 1 || x.y === 1)) continue;
    for (const x of l) if (!x.ok) out.push({ type: "Calcul faux", ligne: x.n, colonne: t.colonnes[z], valeur: t.lignes[x.n - 2][z], raison: `${t.colonnes[a]} × ${t.colonnes[b]} donne ${dit(x.x * x.y)}`, gravite: 3 });
    break chercher;
  }
  // Ligne « Total » : comparée à la somme des lignes au-dessus.
  t.lignes.forEach((r, k) => { if (!/^total(?:\s+general)?\b/.test(nu(r.find(Boolean) ?? ""))) return; for (const i of num) { const w = nombre(r[i]); if (w === null) continue; const s = data.filter((x) => x.n < k + 2).reduce((q, x) => q + (nombre(x.r[i]) ?? 0), 0); if (Math.abs(s - w) > Math.max(1, Math.abs(s) * 0.001) && !/prix|unitaire|taux|%/.test(nu(t.colonnes[i]))) out.push({ type: "Total faux", ligne: k + 2, colonne: t.colonnes[i], valeur: r[i], raison: `la somme des lignes donne ${dit(s)}`, gravite: 3 }); } });
  // Durées : le total d'un programme ou d'un scénario est recalculé, jamais une colonne d'heures d'horloge.
  t.colonnes.forEach((c, i) => { if (/(?:^|[^a-z])(?:heures?|horaires?|debut|fin|a partir|cumul\w*)(?:$|[^a-z])/.test(nu(c))) return; const v = data.map((x) => ({ n: x.n, d: duree(x.r[i] ?? "") })), bons = v.filter((x) => x.d !== null); if (bons.length < 2 || bons.length < data.length) return;
    t.lignes.forEach((r, k) => { if (!/^total(?:\s+general)?\b/.test(nu(r.find(Boolean) ?? ""))) return; const w = duree(r[i] ?? ""), s = bons.filter((x) => x.n < k + 2).reduce((q, x) => q + x.d!, 0); if (w !== null && Math.abs(s - w) >= 1) out.push({ type: "Total faux", ligne: k + 2, colonne: t.colonnes[i], valeur: r[i], raison: `la somme des durées donne ${direDuree(s)}`, gravite: 3 }); }); });
  return out.sort((a, b) => b.gravite - a.gravite || (a.ligne ?? 0) - (b.ligne ?? 0));
}
