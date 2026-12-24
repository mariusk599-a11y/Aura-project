// Objets 3D : Aura décrit l'objet avec des formes simples (bloc « scene3d »), ce module fabrique le maillage, l'affiche et l'exporte.
// Repère : X à droite, Y au fond, Z vers le haut. « position » est le centre de la forme. Aucune bibliothèque externe.
const RAD = Math.PI / 180, MAX_OBJETS = 400, MAX_TRI = 120000;
const nombre = (v, nom, min = -1e5) => { const n = Number(v); if (v === null || v === '' || v === undefined || !Number.isFinite(n) || n < min || n > 1e5) throw new Error(`« ${nom} » doit être un nombre${min > 0 ? ' plus grand que zéro' : ''}`); return n; };
const positif = (v, nom) => nombre(v, nom, 1e-4);
const triplet = (v, nom, defaut) => { if (v === undefined || v === null) return defaut; if (!Array.isArray(v) || v.length !== 3) throw new Error(`« ${nom} » doit contenir trois nombres`); return v.map((x) => nombre(x, nom)); };
const aire = (p) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0) / 2;

/** Découpe un contour plein en triangles (oreilles). */
export function trianguler(points) {
  const idx = points.map((_, i) => i), out = [];
  const croix = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let garde = idx.length * idx.length + 10;
  while (idx.length > 3) {
    if (garde-- < 0) throw new Error('le contour se croise');
    let fait = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx.at(i - 1), ib = idx[i], ic = idx[(i + 1) % idx.length], [a, b, c] = [points[ia], points[ib], points[ic]];
      if (croix(a, b, c) <= 1e-12) continue;
      if (idx.some((k) => k !== ia && k !== ib && k !== ic && croix(a, b, points[k]) >= 0 && croix(b, c, points[k]) >= 0 && croix(c, a, points[k]) >= 0)) continue;
      out.push([ia, ib, ic]); idx.splice(i, 1); fait = true; break;
    }
    if (!fait) throw new Error('le contour se croise ou contient des points alignés');
  }
  out.push([...idx]); return out;
}
const contour = (v, min) => {
  if (!Array.isArray(v) || v.length < min || v.length > 400) throw new Error(`« points » doit contenir au moins ${min} points`);
  const p = v.map((x) => { if (!Array.isArray(x) || x.length !== 2) throw new Error('chaque point doit contenir deux nombres'); return x.map((n) => nombre(n, 'points')); });
  if (p.length > 3 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop();
  return p;
};
/** Corps de révolution : profil [rayon, hauteur] de bas en haut, tourné autour de Z. ferme : le profil est une boucle (tube, anneau). */
function revolution(profil, ferme, n) {
  const s = [], t = [], ligne = profil.map(([r, z]) => { if (r < 1e-9) { s.push([0, 0, z]); return Array(n).fill(s.length - 1); } const d = s.length; for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n; s.push([r * Math.cos(a), r * Math.sin(a), z]); } return Array.from({ length: n }, (_, k) => d + k); });
  const tri = (a, b, c) => { if (a !== b && b !== c && a !== c) t.push([a, b, c]); };
  for (let i = 0; i < (ferme ? ligne.length : ligne.length - 1); i++) { const A = ligne[i], B = ligne[(i + 1) % ligne.length]; for (let k = 0; k < n; k++) { const m = (k + 1) % n; tri(A[k], A[m], B[m]); tri(A[k], B[m], B[k]); } }
  return [s, t];
}
const FORMES = {
  boite(o) { const [x, y, z] = triplet(o.taille, 'taille').map((v) => positif(v, 'taille') / 2); return prisme([[-x, -y], [x, -y], [x, y], [-x, y]], 2 * z); },
  cylindre(o, n) { const h = positif(o.hauteur, 'hauteur') / 2, r = nombre(o.rayon, 'rayon', 0), r2 = o.rayon_haut === undefined ? r : nombre(o.rayon_haut, 'rayon_haut', 0); if (r + r2 <= 0) throw new Error('le rayon est nul'); return revolution([...(r > 0 ? [[0, -h]] : []), [r, -h], [r2, h], ...(r2 > 0 ? [[0, h]] : [])], false, n); },
  cone(o, n) { return FORMES.cylindre({ ...o, rayon_haut: o.rayon_haut ?? 0 }, n); },
  sphere(o, n) { const r = positif(o.rayon, 'rayon'), m = Math.max(6, n >> 1); return revolution(Array.from({ length: m + 1 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / m; return [i === 0 || i === m ? 0 : r * Math.cos(a), r * Math.sin(a)]; }), false, n); },
  tube(o, n) { const h = positif(o.hauteur, 'hauteur') / 2, r = positif(o.rayon, 'rayon'), i = positif(o.rayon_interieur, 'rayon_interieur'); if (i >= r) throw new Error('« rayon_interieur » doit être plus petit que « rayon »'); return revolution([[i, -h], [r, -h], [r, h], [i, h]], true, n); },
  tore(o, n) { const r = positif(o.rayon, 'rayon'), e = positif(o.epaisseur, 'epaisseur'); if (e >= r) throw new Error('« epaisseur » doit être plus petite que « rayon »'); const m = Math.max(8, n >> 1); return revolution(Array.from({ length: m }, (_, i) => [r + e * Math.cos(2 * Math.PI * i / m), e * Math.sin(2 * Math.PI * i / m)]), true, n); },
  extrusion(o) { return prisme(contour(o.points, 3), positif(o.hauteur, 'hauteur')); },
  revolution(o, n) {
    let p = contour(o.points, 2); if (p.some(([r]) => r < 0)) throw new Error('un rayon du profil est négatif');
    if (p[0][1] > p.at(-1)[1]) p = p.reverse();
    if (p[0][0] > 0) p.unshift([0, p[0][1]]); if (p.at(-1)[0] > 0) p.push([0, p.at(-1)[1]]);
    return revolution(p, false, n);
  },
};
const NOMS = { cube: 'boite', box: 'boite', pave: 'boite', cylinder: 'cylindre', cone: 'cone', boule: 'sphere', sphere: 'sphere', torus: 'tore', anneau: 'tore', tuyau: 'tube' };
function prisme(points, h) {
  let p = points; if (Math.abs(aire(p)) < 1e-9) throw new Error('le contour est plat'); if (aire(p) < 0) p = [...p].reverse();
  const n = p.length, t = trianguler(p), s = [...p.map(([x, y]) => [x, y, -h / 2]), ...p.map(([x, y]) => [x, y, h / 2])];
  return [s, [...t.map(([a, b, c]) => [c, b, a]), ...t.map(([a, b, c]) => [a + n, b + n, c + n]), ...p.flatMap((_, i) => { const j = (i + 1) % n; return [[i, j, j + n], [i, j + n, i + n]]; })]];
}
const volume = (s, t) => t.reduce((v, [a, b, c]) => { const [p, q, r] = [s[a], s[b], s[c]]; return v + (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; }, 0);

/** Lit le bloc « scene3d » et fabrique le maillage de chaque forme. Lève une erreur claire si la description est fausse. */
export function fabriquer(texte) {
  let d; try { d = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (e) { throw new Error(`description illisible (${e.message})`); }
  const objets = Array.isArray(d) ? d : d?.objets;
  if (!Array.isArray(objets) || !objets.length) throw new Error('aucun objet dans la description');
  if (objets.length > MAX_OBJETS) throw new Error(`trop d’objets (${MAX_OBJETS} au plus)`);
  let total = 0;
  const corps = objets.map((o, i) => {
    try {
      const cle = String(o?.forme ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), f = FORMES[NOMS[cle] ?? cle];
      if (!f || !Object.hasOwn(FORMES, NOMS[cle] ?? cle)) throw new Error(`forme inconnue « ${String(o?.forme).slice(0, 30)} »`);
      const n = Math.round(Math.min(96, Math.max(3, nombre(o.facettes ?? 48, 'facettes')))), [s, t] = f(o, n), p = triplet(o.position, 'position', [0, 0, 0]), [a, b, c] = triplet(o.rotation, 'rotation', [0, 0, 0]).map((x) => x * RAD);
      if ((total += t.length) > MAX_TRI) throw new Error('objet trop détaillé');
      const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
      const sommets = s.map(([x, y, z]) => { [y, z] = [y * ca - z * sa, y * sa + z * ca]; [x, z] = [x * cb + z * sb, -x * sb + z * cb]; [x, y] = [x * cc - y * sc, x * sc + y * cc]; return [x + p[0], y + p[1], z + p[2]]; });
      const triangles = volume(sommets, t) < 0 ? t.map(([x, y, z]) => [z, y, x]) : t;
      return { nom: String(o.nom ?? o.forme).slice(0, 60), couleur: /^#[0-9a-f]{6}$/i.test(o.couleur ?? '') ? o.couleur : '#8fb4ff', sommets, triangles };
    } catch (e) { throw new Error(`objet ${i + 1} : ${e.message}`); }
  });
  const tous = corps.flatMap((c) => c.sommets), min = [0, 1, 2].map((k) => tous.reduce((m, s) => Math.min(m, s[k]), Infinity)), max = [0, 1, 2].map((k) => tous.reduce((m, s) => Math.max(m, s[k]), -Infinity));
  return { titre: String(d.titre ?? 'Objet 3D').slice(0, 80), unite: ['mm', 'cm', 'm'].includes(d.unite) ? d.unite : 'mm', corps, triangles: total, min, max, taille: max.map((v, k) => v - min[k]) };
}
const normale = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
/** STL binaire, en millimètres : le format des imprimantes 3D. */
export function versStl(m) {
  const b = new ArrayBuffer(84 + 50 * m.triangles), v = new DataView(b), k = { mm: 1, cm: 10, m: 1000 }[m.unite]; new Uint8Array(b).set(new TextEncoder().encode('Objet cree avec Aura (millimetres)')); v.setUint32(80, m.triangles, true);
  let p = 84;
  for (const c of m.corps) for (const t of c.triangles) { const s = t.map((i) => c.sommets[i]); for (const q of [normale(...s), ...s.map((x) => x.map((y) => y * k))]) for (const x of q) { v.setFloat32(p, x, true); p += 4; } p += 2; }
  return new Uint8Array(b);
}
/** OBJ : lu par Blender et la plupart des logiciels 3D (Y vers le haut). */
export function versObj(m) {
  let d = 1; const out = [`# ${m.titre.replace(/\s+/g, ' ')} - unite : ${m.unite}`], f = (x) => String(+x.toFixed(5));
  m.corps.forEach((c, i) => { out.push(`o ${i + 1}_${c.nom.replace(/\s+/g, '_')}`); for (const [x, y, z] of c.sommets) out.push(`v ${f(x)} ${f(z)} ${f(-y)}`); for (const t of c.triangles) out.push(`f ${t.map((j) => j + d).join(' ')}`); d += c.sommets.length; });
  return `${out.join('\n')}\n`;
}
/** Vue interactive : glisser pour tourner, molette ou deux doigts pour zoomer, flèches au clavier. */
export function afficher(canvas, m) {
  const g = canvas.getContext('2d'), centre = m.min.map((v, k) => (v + m.max[k]) / 2), R = Math.hypot(...m.taille) / 2 || 1; let rz = -35 * RAD, rx = 25 * RAD, zoom = 1, attente = false;
  const faces = m.corps.flatMap((c) => { const rgb = [1, 3, 5].map((i) => parseInt(c.couleur.slice(i, i + 2), 16)); return c.triangles.map((t) => { const s = t.map((i) => c.sommets[i].map((v, k) => (v - centre[k]) / R)); return { s, n: normale(...s), rgb }; }); });
  const dessiner = () => {
    attente = false; const L = canvas.width, H = canvas.height, k = Math.min(L, H) * 0.46 * zoom, [cz, sz, cx, sx] = [Math.cos(rz), Math.sin(rz), Math.cos(rx), Math.sin(rx)];
    const tourner = ([x, y, z]) => { const a = x * cz - y * sz, b = x * sz + y * cz; return [a, b * sx + z * cx, -b * cx + z * sx]; };   // droite, haut, vers l'œil
    // Tampon de profondeur : chaque point de l'image garde la face la plus proche, même quand les pièces se croisent.
    const img = g.createImageData(L, H), px = new Uint32Array(img.data.buffer), prof = new Float32Array(L * H).fill(-Infinity);
    for (const f of faces) {
      const n = tourner(f.n); if (n[2] <= 0) continue;
      const [A, B, C] = f.s.map(tourner).map(([x, y, z]) => [L / 2 + x * k, H / 2 - y * k, z]), l = 0.35 + 0.65 * Math.max(0, n[0] * 0.3 + n[1] * 0.55 + n[2] * 0.78), [r, v, b] = f.rgb.map((c) => Math.min(255, Math.round(c * l))), teinte = (255 << 24 | b << 16 | v << 8 | r) >>> 0;
      const D = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(D) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(L - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      const ub = (C[1] - A[1]) / D, uc = (A[1] - B[1]) / D;   // pas de u (B) et v (C) quand x avance de 1
      for (let y = y0; y <= y1; y++) {
        let p = ((x0 + 0.5 - A[0]) * (C[1] - A[1]) - (y + 0.5 - A[1]) * (C[0] - A[0])) / D, q = ((B[0] - A[0]) * (y + 0.5 - A[1]) - (B[1] - A[1]) * (x0 + 0.5 - A[0])) / D;
        for (let x = x0, i = y * L + x0; x <= x1; x++, i++, p += ub, q += uc) if (p >= -1e-4 && q >= -1e-4 && p + q <= 1.0001) { const z = A[2] + p * (B[2] - A[2]) + q * (C[2] - A[2]); if (z > prof[i]) { prof[i] = z; px[i] = teinte; } }
      }
    }
    g.putImageData(img, 0, 0);
  };
  const demander = () => { if (!attente) { attente = true; requestAnimationFrame(dessiner); } }, doigts = new Map();
  const borner = () => { rx = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, rx)); zoom = Math.max(0.4, Math.min(6, zoom)); demander(); };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture?.(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointermove', (e) => {
    const a = doigts.get(e.pointerId); if (!a) return; const ecart = () => { const [p, q] = [...doigts.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
    if (doigts.size === 2) { const avant = ecart(); doigts.set(e.pointerId, [e.clientX, e.clientY]); zoom *= ecart() / (avant || 1); }
    else { rz += (e.clientX - a[0]) * 0.01; rx += (e.clientY - a[1]) * 0.01; doigts.set(e.pointerId, [e.clientX, e.clientY]); }
    borner();
  });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => doigts.delete(e.pointerId));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom *= e.deltaY < 0 ? 1.1 : 0.9; borner(); }, { passive: false });
  canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key]; if (d) { e.preventDefault(); rz += d[0]; rx += d[1]; borner(); } else if (e.key === '+' || e.key === '-') { zoom *= e.key === '+' ? 1.1 : 0.9; borner(); } });
  dessiner();
}
