// Console : choisir l'apparence d'Aura, l'essayer, revenir en arrière, lire les mises à jour. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const D = path.resolve(__dirname, '..', 'dist');
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(D, u.startsWith('/assets/') ? u : u.startsWith('/admin') ? 'admin.html' : 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.webp') ? 'image/webp' : 'text/html' }); r.end(fs.readFileSync(f)); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
srv.listen(4273, async () => {
  const { APPARENCES: TOUTES } = await import('../web/src/apparences.js'), APPARENCES = TOUTES.filter((a) => a.famille !== 'Atelier' && a.id !== 'actuelle');   // les modèles de l'Atelier ont leur page (atelier.test.cjs)
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), p = await ctx.newPage(), errors = [], appels = []; p.setDefaultTimeout(10000); p.on('pageerror', (e) => errors.push(e.message)); let accepter = false, dit = ''; p.on('dialog', (d) => { dit = d.message(); accepter ? d.accept() : d.dismiss(); });
    let etat = { actuelle: 'meteo', precedentes: [] };
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: /app_settings/.test(r.request().url()) ? [{ key: 'apparence', value: etat.actuelle }] : [] }));
    await ctx.route('**/functions/v1/**', (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 204 }); const c = r.request().postDataJSON(); appels.push(c);
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (c.action === 'apparence_appliquer') etat = { actuelle: c.id, precedentes: [{ id: etat.actuelle }, ...etat.precedentes] };
      return r.fulfill({ json: /^apparence_/.test(c.action) ? etat : {} }); });
    await p.goto('http://localhost:4273/admin#apparence'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('.app-carte'); const couleur = () => p.evaluate(() => getComputedStyle(document.querySelector('.card')).backgroundColor); check(await couleur() === 'rgb(238, 236, 230)', 'console crème au départ'); await p.click('#themeBtn'); const gris = await couleur(); await p.click('#themeBtn'); check(gris === 'rgb(227, 228, 230)' && await couleur() === 'rgb(238, 236, 230)', 'bouton crème ou gris'); const carte = (i) => p.locator(`.app-carte[data-id="${i}"]`);
    check(await carte('actuelle').count() === 0 && await p.locator('.app-carte').count() === APPARENCES.length && await carte('epure').count() === 1, `les ${APPARENCES.length} modèles sont proposés, « Épuré » compris`);
    for (const a of APPARENCES) await carte(a.id).locator('img').scrollIntoViewIfNeeded(); await p.waitForFunction(() => [...document.querySelectorAll('.app-carte img')].every((i) => i.complete && i.naturalWidth > 0)); check(true, 'chaque modèle montre sa vraie image');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/console-apparence.png`, fullPage: true });
    check(await carte('meteo').locator('[data-appliquer]').isDisabled() && await p.locator('#appRetour').count() === 0, 'modèle en ligne signalé, pas de retour inutile');
    const [essai] = await Promise.all([ctx.waitForEvent('page'), carte('boule').locator('[data-essai]').click()]); await essai.waitForSelector('#apercuBarre'); check(await essai.evaluate(() => document.documentElement.dataset.apparence) === 'boule' && !appels.some((c) => c.action === 'apparence_appliquer'), '« Essayer » ouvre Aura avec ce modèle, sans rien changer pour les autres'); await essai.close();
    await carte('boule').locator('[data-appliquer]').click(); check(/tous les utilisateurs/.test(dit) && !appels.some((c) => c.action === 'apparence_appliquer'), 'une confirmation est demandée ; refuser ne change rien');
    accepter = true; await carte('boule').locator('[data-appliquer]').click(); await p.waitForFunction(() => /Dans la sphère/.test(document.querySelector('#appActuelle').textContent)); check(appels.at(-1).id === 'boule' && await p.isVisible('#appRetour'), 'modèle appliqué pour tout le monde');
    await p.click('#appRetour'); await p.waitForFunction(() => /Météo réelle/.test(document.querySelector('#appActuelle').textContent)); check(appels.at(-1).id === 'meteo', 'retour au modèle précédent en un geste');
    await p.selectOption('[data-duo="0"]', 'epure'); const [duo] = await Promise.all([ctx.waitForEvent('page'), p.click('.app-duo [data-essai]')]); await duo.waitForSelector('[data-moment]'); const moment = () => duo.evaluate(() => document.documentElement.dataset.apparence), un = await moment(); await duo.click('[data-moment]'); await duo.waitForFunction((x) => document.documentElement.dataset.apparence !== x && document.querySelector('[data-moment]'), un); check([un, await moment()].sort().join() === 'boule,epure', 'jour et nuit : l’essai montre les deux moments'); await duo.close();
    await p.click('.app-duo [data-appliquer]'); await p.waitForFunction(() => /Épuré le jour, Dans la sphère la nuit/.test(document.querySelector('#appActuelle').textContent)); check(appels.at(-1).id === 'epure+boule', 'jour et nuit appliqué');
    const maj = await p.locator('.app-maj').allTextContents(); check(maj.length >= 2 && maj.some((t) => /2 nouveaux modèles/.test(t)) && maj.some((t) => /Sans nouveau modèle/.test(t)), 'mises à jour : fonctions ajoutées, avec ou sans nouveau modèle');
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone'); check(!errors.length, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
