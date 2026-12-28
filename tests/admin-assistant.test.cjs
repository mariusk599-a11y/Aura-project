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
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000); const errors = [], appels = [], gestes = []; let histoire = []; p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } }); if (c.action === 'assistant_historique') return r.fulfill({ json: histoire }); if (c.action === 'correction_essai') return r.fulfill({ json: { correction: /^Qui est ADO/.test(c.question) ? { question: 'Qui est ADO en Côte d’Ivoire ?' } : null } }); if (c.action !== 'assistant') { gestes.push(c); return r.fulfill({ json: { ok: true } }); } appels.push(c);
      if (/Corrigeons/.test(c.message)) return r.fulfill({ json: { texte: 'Voici ce que je propose.', sources: [{ titre: 'Présidence', url: 'https://www.presidence.ci/x' }, { titre: 'Piège', url: 'javascript:alert(1)' }], cas: { id: 'm1', question: 'ADO, c’est qui ?', reponse: 'Une autorité.' }, proposition: { type: 'correction', message_id: 'm1', question: 'Qui est ADO en Côte d’Ivoire ?', formulations: 'ADO c’est qui', consigne: 'Ado désigne une personne.', ideale: 'ADO, c’est Alassane Dramane Ouattara.' } } });
      if (/Suivant/.test(c.message)) return r.fulfill({ json: { texte: 'Celui-ci est une panne.', cas: { id: 'm2', question: 'repond', reponse: 'Un plan.' }, proposition: { type: 'programme', message_id: 'm2', titre: 'Reprise', detail: 'La demande n’a pas été reprise.' } } });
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
    await dire('Corrigeons ensemble'); check(/ADO, c’est qui/.test(await p.innerText('.as-cas')) && !gestes.some((g) => g.action === 'correction_enregistrer'), 'une correction est proposée, rien n’est enregistré tout seul');
    check(/Alassane Dramane/.test(await p.inputValue('.as-carte [name=ideale]')), 'la bonne réponse est montrée, pas seulement l’erreur'); await p.fill('.as-carte [name=consigne]', 'ADO est le surnom d’Alassane Ouattara.'); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}-carte.png`, fullPage: true });
    await p.click('.as-carte button:has-text("Enregistrer la correction")'); await p.waitForSelector('button:has-text("Passer au suivant")'); const g1 = gestes.find((g) => g.action === 'correction_enregistrer'); check(g1?.message_id === 'm1' && /surnom/.test(g1.consigne), 'la correction part avec le texte modifié'); await p.waitForFunction(() => /ne se déclenche pas pour « ADO, c’est qui/.test(document.querySelector('.as-fil').innerText)); check(true, 'la correction est essayée aussitôt, et dite incomplète si la phrase d’origine lui échappe'); check(await p.locator('.as-sources a').count() === 1, 'les pages consultées s’ouvrent, une adresse piégée est écartée');
    await p.click('button:has-text("Passer au suivant")'); await p.waitForSelector('button:has-text("Noter la réparation")'); await p.click('button:has-text("Noter la réparation")'); await p.waitForFunction(() => /pas encore réparé/.test(document.querySelector('.as-fil').innerText)); check(gestes.some((g) => g.action === 'reparation_noter') && gestes.some((g) => g.action === 'suivi_statut' && g.message_id === 'm2'), 'un défaut du programme est noté et la réponse classée');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'la proposition tient sur téléphone');
    await p.click('button:has-text("Passer au suivant")'); await p.waitForFunction(() => document.querySelectorAll('.as-carte:not([data-fait])').length === 1); await dire('Corrigeons ensemble'); check(await p.locator('.as-carte:not([data-fait])').count() === 1 && await p.locator('.as-carte button:has-text("Noter la réparation")').count() === 0, 'la proposition d’un cas quitté disparaît');
    await p.click('#menuBtn'); const boite = await p.locator('#nav [data-tab="settings"]').boundingBox(); check(boite && boite.x >= 0 && boite.x < 60 && await p.locator('#nav .nav-groupe').first().isVisible(), 'sur téléphone, « Menu » montre toutes les rubriques'); await p.keyboard.press('Escape'); check(await p.getAttribute('#menuBtn', 'aria-expanded') === 'false', 'le menu se referme');
    check(await p.evaluate(() => document.querySelector('.admin-top').getBoundingClientRect().bottom <= document.querySelector('#nav').getBoundingClientRect().top + 1), 'l’en-tête ne coupe pas les rubriques');
    histoire = [{ id: 1, role: 'user', texte: 'Bonjour assistant' }, { id: 2, role: 'assistant', texte: 'On en était à ADO.', detail: { cas: { id: 'm3', question: 'ADO ?', reponse: 'x' } } }]; await p.reload(); await p.waitForFunction(() => /On en était à ADO/.test(document.querySelector('.as-fil')?.innerText ?? '')); check(true, 'la conversation est retrouvée au retour');
    await dire('Et donc ?'); check(appels.at(-1).cas === 'm3', 'la suite porte sur la même réponse');
    await dire('Ouvre les réglages'); await p.click('.as-elle button:has-text("Réglages")'); await p.waitForFunction(() => location.hash === '#settings' || !document.querySelector('#asTexte')); check(true, 'le bouton ouvre le bon écran'); check(!errors.length, `aucune erreur (${errors.join(' | ')})`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
