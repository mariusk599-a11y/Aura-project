// Connexion par e-mail : le lien au nom d'Aura (/connexion?token_hash=…) et le code tapé sont validés par l'application.
// Serveur d'authentification simulé : aucun appel réel.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist');
const srv = http.createServer((req, res) => { const p = req.url.split('?')[0]; const f = path.join(dist, p === '/' || p === '/connexion' ? 'index.html' : p);
  const ok = fs.existsSync(f) && fs.statSync(f).isFile(); res.writeHead(ok ? 200 : 404, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/javascript' }); res.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, msg) => { if (ok) passes++; else { fails++; console.log('✗ ' + msg); } };
async function page(b, calls) {
  const p = await b.newPage();
  const user = { id: '11111111-1111-1111-1111-111111111111', email: 'test@exemple.com', is_anonymous: false, aud: 'authenticated', role: 'authenticated' };
  const sess = { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user };
  await p.route('**/auth/v1/**', (r) => { const u = r.request().url(); calls.push(u.split('/auth/v1/')[1].split('?')[0] + ' ' + (r.request().postData() ?? ''));
    if (u.includes('/otp')) return r.fulfill({ json: {} });
    if (u.includes('/user')) return r.fulfill({ json: user });
    if (u.includes('/signup')) return r.fulfill({ json: { ...sess, user: { ...user, is_anonymous: true, email: null } } });
    return r.fulfill({ json: sess }); });
  await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] })); await p.route('**/functions/v1/**', (r) => r.fulfill({ json: {} }));
  return p;
}
srv.listen(4191, async () => {
  const b = await chromium.launch();
  try {
    let calls = []; let p = await page(b, calls);
    await p.goto('http://localhost:4191/connexion?token_hash=abc123&type=email'); await p.waitForTimeout(2500);
    check(calls.some((c) => c.startsWith('verify') && c.includes('"token_hash":"abc123"') && c.includes('"type":"email"')), 'le lien /connexion valide le jeton');
    check(new URL(p.url()).search === '', "le jeton est retiré de l'adresse");
    calls = []; p = await page(b, calls);
    await p.goto('http://localhost:4191/'); await p.waitForTimeout(2000);
    await p.evaluate(() => document.querySelector('[data-panel="account"]').click()); await p.waitForTimeout(400);
    await p.fill('#acctOneEmail', 'test@exemple.com'); await p.click('#acctOne button'); await p.waitForSelector('#acctCodeIn', { timeout: 5000 });
    await p.fill('#acctCodeIn', '482 913'); await p.click('#acctCode button'); await p.waitForTimeout(800);
    check(calls.some((c) => c.startsWith('verify') && c.includes('"token":"482913"')), 'le code tapé (espaces retirés) est vérifié');
    // Robot qui photographie le site : accueil affiché, aucun compte créé. Une vraie personne, elle, reçoit son compte invité.
    for (const [ua, attendus] of [[undefined, 0], ['Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36', 1]]) {
      const ctx = await b.newContext(ua ? { userAgent: ua } : {}); calls = []; p = await page(ctx, calls); const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
      await p.route('https://aura.test/**', async (r) => { const u = new URL(r.request().url()); const x = await fetch('http://localhost:4191' + u.pathname); r.fulfill({ status: x.status, contentType: x.headers.get('content-type'), body: Buffer.from(await x.arrayBuffer()) }); });
      await p.goto('https://aura.test/'); await p.waitForTimeout(2000);
      check(calls.filter((c) => c.startsWith('signup')).length === attendus, ua ? 'une personne reçoit son compte invité' : 'un robot ne crée aucun compte');
      check(await p.locator('#welcome').isVisible() && !erreurs.length, `l'accueil s'affiche sans erreur (${erreurs[0] ?? 'ok'})`);
    }
  } catch (e) { fails++; console.log('✗ ' + e.message); }
  await b.close(); srv.close();
  console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
