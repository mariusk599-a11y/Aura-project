// Console : « Réglages » — quota de chaque personne, consommation du jour et alertes. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const ligne = (type, nom, total, site, plus = {}) => ({ type, nom, limites: { free: 100, premium: 600, site, sitePremium: 5000 }, total, personnes: 3, record: 49, proches: 0, atteints: 0, niveau: total >= site ? 'atteint' : total >= site * 0.8 ? 'attention' : 'ok', ...plus });
srv.listen(4275, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept()); const appels = [];
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c); const rend = (json) => r.fulfill({ json });
      switch (c.action) {
        case 'me': return rend({ id: 'u1', role: 'admin', mfa: 'ok' });
        case 'settings_get': return rend({ values: { web_search: true, banner: '', local_ai: 'off' } });
        case 'quotas_lire': return rend({ jour: '2026-12-25', minute: 15, email: true, mois: { pret: true, regle: null, total: 0, personnes: 0, record: 0 }, consommation: [ligne('conversation', 'Questions', 2500, 3000, { proches: 2, atteints: 1 }), ligne('oral', 'Phrases à voix haute', 10, 1500), ligne('image', 'Images', 200, 200)] });
        case 'settings_save': return rend({ ok: true, note: 'Appliqué dans la minute qui suit.' });
        default: return rend({ ok: true });
      }
    });
    const photo = (n) => process.env.CAPTURE && p.screenshot({ path: `${process.env.CAPTURE}-${n}.png`, fullPage: true });
    await p.goto('http://localhost:4275/admin#settings'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('.quota', { timeout: 8000 }); const q = (x) => p.innerText(`.quota[data-type="${x}"]`);
    const c = await q('conversation'); check(/2\s?500 sur 3\s?000/.test(c) && /Bientôt atteinte/.test(c) && /2 proches de la limite/.test(c) && /1 à la limite/.test(c), 'consommation du jour et alerte à 80 %');
    check(/Tout va bien/.test(await q('oral')) && /Atteinte/.test(await q('image')), 'chaque service a son état'); check(!/Plafond de dépense/.test(await p.innerText('#setForm')), 'les anciens réglages sans effet ont disparu'); await photo('1');
    check(await p.inputValue('#s_crea') === 'equilibree' && await p.inputValue('#s_long') === 'normale' && await p.inputValue('#s_cons') === '', 'comportement : valeurs habituelles par défaut'); await p.selectOption('#s_long', 'courte'); await p.fill('#s_cons', '  Sois chaleureuse.  ');
    await p.fill('.quota[data-type="conversation"] [data-l="free"]', '40'); await p.fill('#s_rate', '10'); await p.click('#setForm .primary[type="submit"]'); await p.waitForFunction(() => /Réglages enregistrés/.test(document.body.innerText));
    const v = appels.find((a) => a.action === 'settings_save').values; check(v.quotas.minute === 10 && v.quotas.limites.conversation.free === 40 && v.quotas.limites.conversation.site === 3000 && v.quotas.limites.image.premium === 600, 'le nouveau quota est enregistré, les autres sont gardés');
    check(v.quotas.mois === null && /rien n’est limité au mois/.test(await p.innerText('#s_mois_bloc')), 'plafond du mois : éteint par défaut');
    await p.check('#s_mois'); check(/après l’enregistrement/.test(await p.innerText('#s_mois_bloc')), 'plafond du mois : l’écran suit la case cochée'); await p.fill('[data-m="free"]', '300'); const avantM = appels.length; await p.click('#setForm .primary[type="submit"]'); await p.waitForTimeout(300); check(JSON.stringify(appels.slice(avantM).find((a) => a.action === 'settings_save')?.values.quotas.mois) === '{"free":300,"premium":1500,"site":4500}', 'plafond du mois : allumé et enregistré'); await photo('mois');
    check(v.comportement.longueur === 'courte' && v.comportement.creativite === 'equilibree' && v.comportement.consignes === 'Sois chaleureuse.', 'comportement enregistré');
    await p.fill('.quota[data-type="oral"] [data-l="free"]', '0'); const n = appels.length; await p.click('#setForm .primary[type="submit"]'); await p.waitForTimeout(200); check(appels.length === n, 'un quota à zéro est refusé');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement sur téléphone'); check(!errors.length, `aucune erreur (${errors.join(' | ')})`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
