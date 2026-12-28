// Construit dist/aura.html : un seul fichier, sans dépendance externe, léger pour la 3G.
// Configuration : AURA_SUPABASE_URL et AURA_SUPABASE_KEY (clé publique « publishable/anon », jamais la clé de service).
// Sans configuration, Aura démarre en mode hors ligne ; la configuration peut aussi être saisie plus tard
// dans la balise <script id="aura-config"> du fichier construit.
import { build } from 'esbuild';
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// Adresse et clé PUBLIQUE du serveur : variables d'environnement, sinon aura.config.json. AURA_OFFLINE=1 force le mode hors ligne.
const fileCfg = !process.env.AURA_OFFLINE && existsSync('aura.config.json') ? JSON.parse(readFileSync('aura.config.json', 'utf8')) : {};
const url = process.env.AURA_OFFLINE ? '' : (process.env.AURA_SUPABASE_URL ?? fileCfg.supabaseUrl ?? '');
const key = process.env.AURA_OFFLINE ? '' : (process.env.AURA_SUPABASE_KEY ?? fileCfg.supabaseKey ?? '');
if (/service_role|sb_secret_/.test(key)) { console.error('Refusé : ne mettez jamais la clé de service dans le site.'); process.exit(1); }

const js = await build({ entryPoints: ['web/src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', write: false, legalComments: 'none', charset: 'utf8' });
const css = await build({ entryPoints: ['web/src/style.css'], bundle: true, minify: true, write: false, loader: { '.css': 'css' }, external: ['/assets/*'] });

// Politique de sécurité : aucun script ni style externe ; réseau limité à Supabase.
// 'unsafe-inline' est nécessaire au fichier unique et à l'aperçu de code (qui ajoute sa propre politique sans réseau) ;
// le rendu des réponses échappe tout le HTML, et aucune donnée ne passe par innerHTML sans échappement.
const csp = [
  "default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:", "media-src 'self' blob:", "manifest-src 'self'",
  "connect-src https://*.supabase.co wss://*.supabase.co", "worker-src 'self' blob:", "frame-src 'self' about: data: blob:", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
].join('; ');
const config = `window.AURA_CONFIG = ${JSON.stringify({ supabaseUrl: url, supabaseKey: key, supabaseRegion: process.env.AURA_SUPABASE_REGION ?? fileCfg.supabaseRegion ?? '' })};`;
const html = readFileSync('web/src/index.html', 'utf8')
  .replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${csp}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`)
  .replace('/*CSS*/', () => css.outputFiles[0].text)
  .replace('<script>/*CONFIG*/</script>', () => `<script id="aura-config">\n${config}\n</script>`)
  .replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
mkdirSync('dist', { recursive: true });
const out = process.env.AURA_OUT ?? 'dist/aura.html';
writeFileSync(out, html);
if (!process.env.AURA_OUT) writeFileSync('dist/index.html', html); // page d'accueil du site (Vercel, tout hébergeur statique)
if (!process.env.AURA_OUT) writeFileSync('dist/connexion.html', html); // lien reçu par e-mail : …/connexion?token_hash=…
if (!process.env.AURA_OUT) { mkdirSync('dist/assets/aura', { recursive: true }); for (const f of readdirSync('web/assets/aura')) copyFileSync(`web/assets/aura/${f}`, `dist/assets/aura/${f}`); } // visuels d'Aura
if (!process.env.AURA_OUT) for (const d of ['planetes', 'apparences', 'police', 'icones']) if (existsSync(`web/assets/${d}`)) { mkdirSync(`dist/assets/${d}`, { recursive: true }); for (const f of readdirSync(`web/assets/${d}`)) copyFileSync(`web/assets/${d}/${f}`, `dist/assets/${d}/${f}`); } // décor et miniatures de la console
console.log(`${out} : ${(html.length / 1024).toFixed(0)} Ko${url ? ' (connecté à ' + url + ')' : ' (mode hors ligne)'}`);

// IA locale : module chargé seulement à l'activation (dist/ia/worker.js) + moteur ONNX servi par le site lui-même.
if (!process.env.AURA_OUT) {
  mkdirSync('dist/ia', { recursive: true });
  await build({ entryPoints: ['web/ia/worker.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'dist/ia/worker.js', legalComments: 'none', logLevel: 'error' });
  for (const f of readdirSync('node_modules/onnxruntime-web/dist').filter((f) => /^ort-wasm-simd-threaded\.(jsep|asyncify)?\.?(mjs|wasm)$/.test(f))) copyFileSync(`node_modules/onnxruntime-web/dist/${f}`, `dist/ia/${f}`);
  console.log(`dist/ia : ${readdirSync('dist/ia').length} fichiers (IA locale)`);
}

// Espace d'essai du code : page isolée + moteur Python servi par le site, chargé seulement quand un code Python est testé.
if (!process.env.AURA_OUT) {
  mkdirSync('dist/python', { recursive: true });
  copyFileSync('web/executer.html', 'dist/executer.html');
  for (const f of ['sql-wasm.js', 'sql-wasm.wasm']) copyFileSync(`node_modules/sql.js/dist/${f}`, `dist/python/${f}`);
  await build({ stdin: { contents: "export { transform } from 'sucrase';", resolveDir: '.' }, bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', outfile: 'dist/python/sucrase.mjs', legalComments: 'none', logLevel: 'error' });
  for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) copyFileSync(`node_modules/pyodide/${f}`, `dist/python/${f}`);
}

// Lecture des documents : lecteur PDF et reconnaissance de texte servis par le site, chargés au premier document.
if (!process.env.AURA_OUT) {
  mkdirSync('dist/document', { recursive: true });
  await build({ entryPoints: ['web/document/worker.js'], bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', outfile: 'dist/document/worker.js', legalComments: 'none', logLevel: 'error' });
  copyFileSync('node_modules/tesseract.js/dist/worker.min.js', 'dist/document/tesseract-worker.js');
  for (const f of readdirSync('node_modules/tesseract.js-core').filter((f) => /-?lstm\.wasm\.js$/.test(f))) copyFileSync(`node_modules/tesseract.js-core/${f}`, `dist/document/${f}`);
  for (const l of ['fra', 'eng', 'ara', 'spa', 'por']) copyFileSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `dist/document/${l}.traineddata.gz`);
}

// Voix de synthèse (Piper) : module chargé seulement quand on produit une vidéo ; phonémiseur servi par le site.
if (!process.env.AURA_OUT) {
  mkdirSync('dist/voix', { recursive: true });
  await build({ entryPoints: ['web/voix/worker.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'dist/voix/worker.js', legalComments: 'none', logLevel: 'error', external: ['path', 'fs', 'crypto', 'url', 'module', 'worker_threads'] });
  for (const f of ['piper_phonemize.data', 'piper_phonemize.wasm']) copyFileSync(`node_modules/@diffusionstudio/piper-wasm/build/${f}`, `dist/voix/${f}`);
  console.log(`dist/voix : ${readdirSync('dist/voix').length} fichiers (voix)`);
}

// Politique de confidentialité : page simple, sans script.
if (!process.env.AURA_OUT) for (const f of ['sw.js', 'manifest.webmanifest', 'confidentialite.html', 'decouvrir.html', 'robots.txt', 'sitemap.xml']) copyFileSync(`web/${f}`, `dist/${f}`);   // les trois derniers : pour être trouvé par les moteurs de recherche

// Audit : à qui appartient une plage d'adresses IP (domaine public, iptoasn.com), lu par le serveur morceau par morceau.
if (!process.env.AURA_OUT) { mkdirSync('dist/reseaux', { recursive: true }); for (const f of readdirSync('web/reseaux')) copyFileSync(`web/reseaux/${f}`, `dist/reseaux/${f}`); }

// Console d'administration : page séparée (dist/admin.html), mêmes règles de sécurité, aucune action sans compte administrateur.
if (!process.env.AURA_OUT) {
  const ajs = await build({ entryPoints: ['web/admin/admin.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', write: false, legalComments: 'none', charset: 'utf8' });
  const acss = readFileSync('web/src/style.css', 'utf8') + '\n' + readFileSync('web/admin/admin.css', 'utf8');
  const acssMin = (await build({ stdin: { contents: acss, loader: 'css' }, minify: true, write: false })).outputFiles[0].text;
  const adminCsp = csp.replace("frame-src 'self' about: data: blob:", "frame-src 'self'");
  const ahtml = readFileSync('web/admin/index.html', 'utf8')
    .replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${adminCsp}">\n<meta name="referrer" content="no-referrer">`)
    .replace('/*CSS*/', () => acssMin)
    .replace('<script>/*CONFIG*/</script>', () => `<script id="aura-config">\n${config}\n</script>`)
    .replace('/*JS*/', () => ajs.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
  writeFileSync('dist/admin.html', ahtml);
  console.log(`dist/admin.html : ${(ahtml.length / 1024).toFixed(0)} Ko`);
}
