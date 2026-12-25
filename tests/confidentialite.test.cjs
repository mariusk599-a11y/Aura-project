// Politique de confidentialité : page lisible sur téléphone, liens présents, suppression du compte (Supabase simulé). Lancer après « npm run build ».
const { chromium } = require('playwright'); const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path'); const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'dist', 'aura-test-confidentialite.html');
execFileSync('node', ['build.mjs'], { cwd: ROOT, env: { ...process.env, AURA_SUPABASE_URL: 'https://essai.supabase.co', AURA_SUPABASE_KEY: 'sb_publishable_essai', AURA_OUT: APP } });
let ok = 0, ko = 0; const t = async (n, f) => { try { await f(); ok++; console.log('  ✓', n); } catch (e) { ko++; console.log('  ✗', n, '\n    ', e.message.split('\n')[0]); } }; const assert = (c, m) => { if (!c) throw new Error(m); };
const uid = '11111111-1111-4111-8111-111111111111', b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const user = { id: uid, aud: 'authenticated', role: 'authenticated', is_anonymous: true, email: '', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const jwt = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: uid, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, is_anonymous: true })}.c2ln`;
(async () => {
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(q.url.startsWith('/decouvrir') ? path.join(ROOT, 'dist', 'decouvrir.html') : q.url.startsWith('/confidentialite') ? path.join(ROOT, 'dist', 'confidentialite.html') : APP)); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, nav = await chromium.launch(), ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), page = await ctx.newPage(), appels = [], accords = [];
  await ctx.route('https://essai.supabase.co/**', async (route) => {
    const r = route.request(), u = new URL(r.url()), rep = (o) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
    if (r.method() === 'OPTIONS') return rep({});
    if (u.pathname.endsWith('/auth/v1/user') && r.method() === 'PUT') { const d = r.postDataJSON().data; accords.push(d); if (accords.length === 3) return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{}' }); return rep({ ...user, user_metadata: d }); }
    if (u.pathname.endsWith('/signup')) return rep({ access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user });
    if (u.pathname.includes('/object/list/')) { const p = r.postDataJSON().prefix; appels.push('liste ' + p); return rep(p === uid ? [{ name: 'images', id: null }, { name: 'f1', id: null }] : p.endsWith('images') ? [{ name: 'a.jpg', id: '1' }] : [{ name: 'cv.pdf', id: '2' }]); }
    if (r.method() === 'DELETE' && u.pathname.includes('/storage/')) { appels.push('retrait ' + r.postDataJSON().prefixes.join(',')); return rep([]); }
    if (u.pathname.includes('/rpc/')) { const f = u.pathname.split('/').pop(); if (/delete/.test(f)) appels.push(f); return rep(f === 'aura_delete_my_account' ? 'supprime' : null); }
    if (u.pathname.endsWith('/profiles')) { const p = { id: uid, display_name: 'Awa', role: 'user', is_anonymous: true }; return rep(/object/.test(r.headers().accept ?? '') ? p : [p]); }
    return rep(/object/.test(r.headers().accept ?? '') ? {} : []);
  });
  await t('page : titres, retour, aucun débordement à 390 et 320 px', async () => {
    for (const w of [320, 390]) { await page.setViewportSize({ width: w, height: 844 }); await page.goto(`${base}/confidentialite`); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `déborde à ${w}`); }
    assert(await page.locator('h2').count() === 8 && await page.locator('a[href="/"]').count() === 1, 'structure');
    await page.screenshot({ path: process.env.CAPTURE || path.join(ROOT, 'dist', 'confidentialite.png'), fullPage: true });
  });
  await t('page : l’essentiel est dit, sans détail interne', async () => {
    const x = await page.textContent('main');
    for (const m of ['adresse IP', 'Prestataires', 'améliorer leurs produits', 'États-Unis', 'supprimer votre compte', '30 jours', 'sauvegarde', 'que si vous l’acceptez', 'désactivé par défaut', 'après votre accord']) assert(x.includes(m), `manque : ${m}`);
    assert(!/ARTCI|Supabase|Groq|Gemini|Mistral|Cloudflare|audit/i.test(x), 'détail interne visible');
  });
  await t('moteurs de recherche : page de présentation, plan du site et adresses officielles', async () => {
    await page.setViewportSize({ width: 320, height: 844 }); await page.goto(`${base}/decouvrir`); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await page.locator('h1').count() === 1, 'présentation');
    if (process.env.CAPTURE_DECOUVRIR) await page.screenshot({ path: process.env.CAPTURE_DECOUVRIR }); await page.setViewportSize({ width: 390, height: 844 });
    const lire = (f) => fs.readFileSync(path.join(ROOT, 'dist', f), 'utf8'), plan = lire('sitemap.xml'); assert(/Sitemap: https:/.test(lire('robots.txt')) && !/admin/.test(plan + lire('robots.txt')), 'robots');
    for (const m of plan.matchAll(/vercel\.app(\/[a-z]*)</g)) assert(fs.existsSync(path.join(ROOT, 'dist', m[1] === '/' ? 'index.html' : `${m[1]}.html`)), `page absente : ${m[1]}`);
    assert(/rel="canonical"/.test(lire('index.html')), 'adresse officielle');
  });
  await page.goto(base); await page.waitForTimeout(1200); await page.click('#tabbar [data-tab="settings"]'); await page.waitForSelector('[data-wipe]');
  await t('Réglages : lien vers la politique', async () => assert(await page.locator('#sheetBody a[href="/confidentialite"]').count() === 1, 'lien absent'));
  await t('entraînement : éteint au départ, daté quand on accepte, retiré quand on refuse, inchangé en cas de panne', async () => {
    const c = page.locator('#setEntrainement'); assert(!(await c.isChecked()), 'allumé au départ');
    const fini = async (n) => { await page.waitForFunction(() => !document.querySelector('#setEntrainement').disabled); assert(accords.length >= n, `${accords.length} envoi(s)`); };
    await c.check(); await fini(1); assert(Date.now() - Date.parse(accords[0].entrainement_depuis) < 60000, 'date absente');
    await c.uncheck(); await fini(2); assert(accords[1].entrainement_depuis === null, 'accord gardé');
    await c.click(); await fini(3); assert(!(await c.isChecked()), 'affiché allumé alors que rien n’est enregistré');
  });
  await t('supprimer mon compte : refus de confirmation = rien', async () => { page.once('dialog', (d) => d.dismiss()); await page.click('[data-compte-supprimer]'); await page.waitForTimeout(200); assert(!appels.length, appels.join()); });
  await t('supprimer mon compte : fichiers et images, puis compte', async () => {
    page.once('dialog', (d) => d.accept()); await page.click('[data-compte-supprimer]'); await page.waitForFunction(() => /compte est supprimé/.test(document.querySelector('#toast').textContent));
    const s = appels.join(' | '); assert(s.includes(`retrait ${uid}/images/a.jpg,${uid}/f1/cv.pdf`) && s.endsWith('aura_delete_my_account'), s);
  });
  await nav.close(); srv.close(); fs.rmSync(APP, { force: true });
  console.log(`\n${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
})();
