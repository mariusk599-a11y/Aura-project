// Navigation façon assistant pro : barre latérale fixe et pages sur ordinateur, barre d'onglets et pages plein écran sur téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.js': 'application/javascript' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0]; const f = path.join(dist, p === '/' ? 'index.html' : p); const ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.writeHead(ok ? 200 : 404, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, msg) => { if (ok) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
async function page(b, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
  await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] })); await p.route('**/functions/v1/**', (r) => r.fulfill({ json: {} }));
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://localhost:4196/'); await p.waitForTimeout(1800);
  return { p, errors };
}
srv.listen(4196, async () => {
  const b = await chromium.launch();
  try {
    let { p, errors } = await page(b, 1440, 900);
    check(await p.isVisible('#drawer'), 'ordinateur : barre latérale visible sans ouvrir de menu');
    check(!(await p.isVisible('#menuBtn')) && !(await p.isVisible('#tabbar')), 'ordinateur : ni bouton menu ni barre d’onglets');
    await p.click('#drawer [data-panel="settings"]'); await p.waitForTimeout(400);
    check(await p.isVisible('#sheet') && await p.isHidden('#scrim'), 'ordinateur : Réglages s’ouvre comme une page, sans voile sombre');
    check(await p.isVisible('#drawer') && (await p.getAttribute('#drawer [data-panel="settings"]', 'aria-current')) !== null, 'ordinateur : la barre reste visible et l’outil actif est surligné');
    const box = await p.locator('#sheet').boundingBox();
    check(box && box.x >= 260 && box.width > 1100, 'ordinateur : la page occupe toute la zone à droite de la barre');
    await p.click('#drawer [data-action="new"]'); await p.waitForTimeout(300);
    check(await p.isHidden('#sheet'), 'ordinateur : « Nouvelle conversation » ferme la page et revient à la discussion');
    check(errors.length === 0, 'ordinateur : aucune erreur JavaScript' + (errors.length ? ` (${errors[0]})` : ''));
    await p.close();
    ({ p, errors } = await page(b, 390, 844));
    check(await p.isVisible('#tabbar') && await p.isHidden('#drawer'), 'téléphone : barre d’onglets visible, menu fermé');
    await p.click('#tabbar [data-tab="settings"]'); await p.waitForTimeout(400);
    const sb = await p.locator('#sheet').boundingBox(); const tb = await p.locator('#tabbar').boundingBox();
    check(await p.isVisible('#sheet') && sb.y <= 1 && sb.y + sb.height <= tb.y + 1, 'téléphone : Réglages en plein écran, au-dessus de la barre d’onglets');
    await p.click('#tabbar [data-tab="tools"]'); await p.waitForTimeout(400);
    check(await p.isVisible('#drawer') && await p.isHidden('#sheet'), 'téléphone : « Outils » ouvre la liste des outils');
    await p.click('#tabbar [data-tab="chat"]'); await p.waitForTimeout(300);
    check(await p.isHidden('#drawer') && await p.isVisible('#input'), 'téléphone : « Discuter » revient à la conversation');
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    check(!overflow, 'téléphone : aucun débordement horizontal');
    check(errors.length === 0, 'téléphone : aucune erreur JavaScript' + (errors.length ? ` (${errors[0]})` : ''));
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close();
  console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
