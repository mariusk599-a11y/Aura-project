// Console : « Modèle Aura » — réserve d’apprentissage. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const quand = new Date().toISOString(), XSS = '<img src=x onerror=alert(1)>';
const etat = { total: 24, semaine: 24, sources: [{ id: 'nasa', nom: 'NASA', langue: 'en', licence: 'Libre', licence_url: 'https://www.nasa.gov/x', actif: true, releve_le: quand, erreur: null }, { id: 'gov-uk', nom: 'GOV.UK', langue: 'en', licence: 'OGL', licence_url: 'javascript:alert(1)', actif: true, releve_le: null, erreur: XSS }],
  textes: [{ id: 't1', titre: XSS, url: 'javascript:alert(1)', contenu: XSS, ecarte: false }, { id: 't2', titre: 'Une mission', url: 'https://www.nasa.gov/a', contenu: 'Texte', ecarte: false }] };
srv.listen(4276, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', () => errors.push('alerte ouverte')); const appels = []; let panne = false;
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c); const rend = (json, status = 200) => r.fulfill({ status, json });
      switch (c.action) {
        case 'me': return rend({ id: 'u1', role: 'admin', mfa: 'ok' });
        case 'status': return rend({ users: 1, spent_today_usd: 0, revenue_month_xof: 0, sources: { published: 1, draft: 0 }, quality: [], keys: {} });
        case 'reserve_lire': return rend(etat);
        case 'reserve_relever': if (panne) return rend({ error: 'Relevé impossible.' }, 500); etat.total = 30; return rend({ ajoutes: 6, erreurs: 1 });
        case 'reserve_ecarter': etat.textes.find((t) => t.id === c.id).ecarte = c.ecarte; return rend({ ok: true });
        case 'reserve_source': etat.sources.find((s) => s.id === c.id).actif = c.actif; return rend({ ok: true });
        case 'export_entrainement': return rend({ lignes: [{ title: 'a' }, { title: 'b' }, { title: 'c' }], reserve: 2 });
        default: return rend({ ok: true });
      }
    });
    await p.goto('http://localhost:4276/admin#dash'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('[data-rv="relever"]', { timeout: 8000 }); const z = p.locator('#reserveZone');
    check(/24 texte/.test(await z.innerText()) && /NASA/.test(await z.innerText()), 'nombre de textes et sources');
    check(await z.locator('img').count() === 0 && await z.locator('a[href^="javascript"]').count() === 0, 'texte et lien piégés inoffensifs');
    await z.locator('summary').click(); if (process.env.CAPTURE) await z.screenshot({ path: `${process.env.CAPTURE}-reserve.png` });
    await p.click('[data-rv="ecarter"][data-id="t2"]'); await p.waitForFunction(() => /Remettre/.test(document.querySelector('#reserveZone').textContent)); check(appels.some((a) => a.action === 'reserve_ecarter' && a.id === 't2' && a.ecarte === true) && await z.locator('details').evaluate((d) => d.open), 'écarter un texte, la liste reste ouverte');
    await p.click('[data-rv="source"][data-id="nasa"]'); await p.waitForFunction(() => /Reprendre/.test(document.querySelector('#reserveZone').textContent)); check(appels.some((a) => a.action === 'reserve_source' && a.actif === false), 'mettre une source en pause');
    await p.click('[data-rv="relever"]'); await p.waitForFunction(() => /6 nouveau/.test(document.querySelector('[data-rv-etat]').textContent)); check(/1 source\(s\) en panne/.test(await z.innerText()) && /30 texte/.test(await z.innerText()), 'relever maintenant : résultat affiché');
    panne = true; await p.click('[data-rv="relever"]'); await p.waitForFunction(() => /Relevé impossible/.test(document.querySelector('[data-rv-etat]').textContent)); check(await p.isEnabled('[data-rv="relever"]'), 'panne : message clair, on peut réessayer');
    await p.click('#modeEmploi summary'); check(await p.locator('#modeEmploi > ol > li').count() === 4 && await p.locator('#cmdKaggle').isVisible(), 'mode d’emploi : 4 étapes'); if (process.env.CAPTURE) await p.locator('#modeEmploi').screenshot({ path: `${process.env.CAPTURE}-mode.png` });
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await p.click('#copierKaggle'); await p.waitForFunction(() => /copiée/.test(document.querySelector('#kaggleEtat').textContent));
    check(/^!rm -rf aura && git clone .*Aura-project aura && bash aura\/modele\/kaggle\.sh$/.test(await p.evaluate(() => navigator.clipboard.readText())) && fs.existsSync(path.resolve(__dirname, '..', 'modele', 'kaggle.sh')), 'la commande Kaggle est copiée en entier');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#exportBiblio')]); check(d.suggestedFilename() === 'bibliotheque.jsonl' && /dont 2 de la réserve/.test(await p.innerText('#exportEtat')), 'le fichier d’entraînement contient la réserve');
    check(await p.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map((x) => x.id); return new Set(ids).size === ids.length; }), 'aucun identifiant en double sur le tableau de bord');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement sur téléphone'); check(!errors.length, `aucune erreur (${errors.join(' | ')})`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
