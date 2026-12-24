// Relit chaque page du lot et cherche la citation mot pour mot. À lancer avant tout ajout : node scripts/verifier-sources.mjs
import { build } from 'esbuild';
const r = await build({ entryPoints: [new URL('../supabase/functions/_shared/sources_pilote.ts', import.meta.url).pathname], bundle: true, format: 'esm', write: false });
const { PREUVES } = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
const signes = { nbsp: ' ', amp: '&', rsquo: '’', lsquo: '‘', quot: '"', mdash: '—', ndash: '–', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', apos: "'" };
const net = (t) => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => signes[n] ?? m).replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/ ?: ?titleContent/g, '').toLowerCase(); // titleContent : texte caché des infobulles de Service Public
const urls = [...new Set(PREUVES.map((p) => p.url))], pages = new Map(), lire = async (u) => { try { const x = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; VerificationDeSources/1.0)' }, signal: AbortSignal.timeout(25000) }); return x.ok ? net((await x.text()).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, '')) : `HTTP ${x.status}`; } catch (e) { return `erreur ${e.message}`; } };
await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(async () => { for (let u; (u = urls.shift());) pages.set(u, await lire(u)); }));
// Un refus peut venir du réseau : ces pages sont relues une fois, sans se presser.
for (const u of new Set(PREUVES.filter((p) => !pages.get(p.url).includes(net(p.extrait))).map((p) => p.url))) pages.set(u, await lire(u));
let rate = 0;
for (const p of PREUVES) if (!pages.get(p.url).includes(net(p.extrait))) { rate++; console.log(`✗ ${p.id} : ${pages.get(p.url).slice(0, 80)} — ${p.url}`); }
console.log(`${PREUVES.length - rate} citations retrouvées sur ${PREUVES.length}.`); process.exit(rate ? 1 : 0);
