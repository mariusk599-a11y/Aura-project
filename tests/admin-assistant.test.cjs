// Console : « Assistant » — demandes écrites, accord au doigt avant d'ouvrir un compte, écran de téléphone. Serveur simulé.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const COMPTE = 'Ouvre le compte awa@exemple.com';
srv.listen(4291, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000); const errors = [], appels = []; p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } }); if (c.action !== 'assistant') return r.fulfill({ json: { ok: true } }); appels.push(c);
      if (/point/.test(c.message)) return r.fulfill({ json: { texte: 'Vous avez 1 chose à faire.', lignes: [{ texte: 'Relire <img src=x onerror=alert(1)> 2 avis négatifs.', ecran: 'feedback' }] } });
      if (c.message === COMPTE) return r.fulfill({ json: c.accord ? { texte: 'Compte awa@exemple.com.', lignes: [{ texte: 'Accès gratuit.' }] } : { texte: 'Voulez-vous que j’ouvre ce compte ?', confirmer: 'awa@exemple.com' } });
      if (/panne/.test(c.message)) return r.fulfill({ status: 500, json: { error: 'Le serveur ne répond pas.' } });
      return r.fulfill({ json: { texte: 'Réglages.', ecran: 'settings' } });
    });
    await p.goto('http://localhost:4291/admin#assistant'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary'); await p.waitForSelector('#asTexte');
    const dire = async (t) => { const n = await p.locator('.as-elle').count(); await p.fill('#asTexte', t); await p.press('#asTexte', 'Enter'); await p.waitForFunction((x) => document.querySelectorAll('.as-elle').length > x, n); };
    await p.click('[data-idees] button:has-text("Fais-moi le point")'); await p.waitForSelector('.as-elle'); check(/1 chose à faire/.test(await p.innerText('.as-fil')), 'une idée proposée se lance d’un appui');
    check(await p.locator('.as-fil img').count() === 0 && /<img/.test(await p.innerText('.as-fil')), 'un texte reçu n’est jamais exécuté comme du code');
    check(await p.locator('.as-fil ul .btn').evaluate((e) => e.offsetHeight < 50 && e.scrollWidth <= e.clientWidth + 1), 'le bouton « Ouvrir » tient sur une ligne');
    await dire(COMPTE); check(appels.at(-1).accord === null && await p.locator('button:has-text("Ouvrir ce compte")').isVisible(), 'un compte demande d’abord l’accord');
    const n = appels.length; await p.click('.as-elle button:has-text("Annuler")'); await p.waitForTimeout(150); check(appels.length === n && /je ne l’ouvre pas/.test(await p.innerText('.as-fil')), '« Annuler » : rien n’est lu');
    await dire(COMPTE); await p.click('button:has-text("Ouvrir ce compte")'); await p.waitForFunction(() => /Accès gratuit/.test(document.querySelector('.as-fil').innerText)); check(appels.at(-1).accord === 'awa@exemple.com' && await p.locator('button:has-text("Ouvrir ce compte")').count() === 0, 'l’accord vaut pour ce compte, une seule fois');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}.png`, fullPage: true });
    await p.fill('#asTexte', 'panne'); await p.press('#asTexte', 'Enter'); await p.waitForFunction(() => /ne répond pas/.test(document.querySelector('[data-etat]').textContent)); check(true, 'une panne est dite clairement');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement sur téléphone');
    await dire('Ouvre les réglages'); await p.click('.as-elle button:has-text("Réglages")'); await p.waitForFunction(() => location.hash === '#settings' || !document.querySelector('#asTexte')); check(true, 'le bouton ouvre le bon écran'); check(!errors.length, `aucune erreur (${errors.join(' | ')})`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
