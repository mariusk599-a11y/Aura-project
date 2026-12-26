// Entraîne l'Intent Engine d'Aura sur l'appareil : quelques secondes, sans service extérieur. Usage : npm run intention
import fs from 'node:fs';
import { TACHES, TAILLE, nu, traits } from '../../supabase/functions/_shared/intention_traits.ts';
import { exemples } from './donnees.mjs';
import { EPREUVE } from './epreuve.mjs';
const interdits = new Set(EPREUVE.map(([x]) => nu(x)));   // une phrase d'épreuve produite par hasard est retirée de l'entraînement
const K = TACHES.length, ex = exemples().filter(([x]) => !interdits.has(nu(x))).map(([x, t]) => ({ v: traits(x), y: TACHES.indexOf(t) }));
const W = new Float64Array(K * TAILLE), B = new Float64Array(K), n = Array(K).fill(0); ex.forEach((e) => n[e.y]++);
let g = 20261226; const hasard = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648;
const probas = (v, w = W, b = B) => { const s = [...b]; for (let k = 0; k < K; k++) { let t = 0; for (const i of v) t += w[k * TAILLE + i]; s[k] += t / Math.sqrt(v.length || 1); } const m = Math.max(...s), e = s.map((x) => Math.exp(x - m)), z = e.reduce((a, c) => a + c, 0); return e.map((x) => x / z); };
for (let tour = 0; tour < 14; tour++) {
  for (let i = ex.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [ex[i], ex[j]] = [ex[j], ex[i]]; }
  const pas = 0.5 / (1 + tour * 0.35);
  for (const { v, y } of ex) { const p = probas(v), poids = Math.min(3, ex.length / K / n[y]), r = Math.sqrt(v.length || 1);
    for (let k = 0; k < K; k++) { const d = pas * poids * ((k === y) - p[k]); B[k] += d * 0.1; for (const i of v) W[k * TAILLE + i] += d / r - pas * 1e-5 * W[k * TAILLE + i]; } }
}
const max = Math.max(...W.map(Math.abs)), q = Int8Array.from(W, (x) => Math.round(x / max * 127)), wq = Float64Array.from(q, (x) => x / 127 * max);
let bon = 0; for (const [x, t] of EPREUVE) { const p = probas(traits(x), wq), m = p.indexOf(Math.max(...p)); if (TACHES[m] === t) bon++; else console.log(`  ✗ ${x} → ${TACHES[m]} (${p[m].toFixed(2)}) au lieu de ${t}`); }
console.log(`${ex.length} exemples ; épreuve ${bon}/${EPREUVE.length}`);
if (bon / EPREUVE.length < 0.9) { console.error('Moins de 90 % : les poids en service ne sont pas remplacés.'); process.exit(1); }
fs.writeFileSync(new URL('../../supabase/functions/_shared/intention_poids.ts', import.meta.url), `// Fichier produit par « npm run intention » : ne pas modifier à la main. ${ex.length} exemples, épreuve ${bon}/${EPREUVE.length}.\nexport const ECHELLE = ${(max / 127).toPrecision(8)};\nexport const BIAIS = [${[...B].map((x) => x.toFixed(4)).join(', ')}];\nexport const POIDS = "${Buffer.from(q.buffer).toString('base64')}";\n`);
