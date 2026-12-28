// La zone d'écriture : elle grandit avec le texte, même clavier ouvert, et peut prendre tout l'écran.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const DIST = path.join(__dirname, '..', 'dist'); let ok = 0, ko = 0; const check = (c, n) => { c ? ok++ : ko++; console.log(`  ${c ? '✓' : '✗'} ${n}`); };
const srv = http.createServer((q, r) => { const f = path.join(DIST, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.existsSync(f) && fs.statSync(f).isFile() ? r.end(fs.readFileSync(f)) : (r.statusCode = 404, r.end()); });
const user = { id: '1', email: null, is_anonymous: true, user_metadata: {}, app_metadata: {}, aud: 'authenticated', role: 'authenticated' };
srv.listen(4311, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 384, height: 780 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] })); await p.route('**/functions/v1/**', (r) => r.fulfill({ status: 204 }));
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.goto('http://localhost:4311/'); await p.waitForSelector('#input'); await p.waitForTimeout(700);
    const photo = async (n) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${n}.png` }); };
    const h = () => p.evaluate(() => document.querySelector('#input').offsetHeight), long = 'Bonjour Aura, voici mon projet avec toutes mes idées pour bien expliquer ce que je veux. '.repeat(9);
    await p.click('#input'); const vide = await h(); check(!(await p.locator('#grandBtn').isVisible()), 'case vide : pas de bouton « agrandir »'); check(await p.evaluate(() => { const y = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.top + r.height / 2; }, i = document.querySelector('#input'); return document.querySelector('#composer').offsetHeight < 62 && ['#attachBtn', '#micBtn', '#oralBtn'].every((q) => Math.abs(y(q) - y('#input')) < 4) && i.scrollHeight <= i.clientHeight + 1; }), 'vide : une seule ligne, texte et boutons côte à côte'); await photo('saisie-vide');
    const tailles = []; for (const n of [1, 2, 3, 4]) { await p.fill('#input', Array(n).fill('ligne').join('\n')); tailles.push(await h()); if (n === 2) await photo('saisie-deux'); } check(tailles.every((x, i) => !i || x > tailles[i - 1]), `elle s’ouvre ligne après ligne (${tailles.join(' → ')})`);
    await p.fill('#input', long); check(await h() > vide * 4, 'un long message agrandit la case');
    await p.setViewportSize({ width: 384, height: 420 }); await p.waitForTimeout(250); await photo('saisie-clavier');
    check(await h() >= 200, `clavier ouvert : au moins 200 points de haut, contre 168 avant (${await h()})`);
    await p.click('#grandBtn'); await p.waitForTimeout(150); await photo('saisie-grand'); const grand = await h(); check(grand > 270, `« agrandir » : la case prend l’écran (${grand})`);
    check(await p.evaluate(() => { const s = document.querySelector('#sendBtn').getBoundingClientRect(), t = document.querySelector('#composer').getBoundingClientRect(); return s.bottom <= innerHeight && t.top >= 0 && document.activeElement.id === 'input'; }), 'le bouton d’envoi reste visible et le clavier reste ouvert');
    await p.click('#grandBtn'); check(await h() < grand, 'un second appui la réduit');
    await p.fill('#input', 'Bonjour'); check(await h() <= vide + 2 && !(await p.locator('#grandBtn').isVisible()), 'message court : elle reprend sa taille');
    check(await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#input')).fontSize)) >= 17, 'texte de 17 points au moins');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement'); check(!erreurs.length, `aucune erreur JavaScript ${erreurs[0] ?? ''}`);
  } catch (e) { ko++; console.log('  ✗', e.message); }
  await b.close(); srv.close(); console.log(`${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
});
