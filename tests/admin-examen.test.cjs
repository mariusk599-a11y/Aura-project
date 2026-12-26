// Console : « Examen de nuit » — note, comparaison avec les mêmes questions, réponses à relire, lancement. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const XSS = '<img src=x onerror=alert(1)>', il = (j) => new Date(Date.now() - j * 86400e3).toISOString();
const M = ['calcul', 'logique', 'savoir', 'honnetete', 'langue', 'consigne', 'role', 'securite', 'actualite', 'demarches'];
const faire = (id, j, serie, faux, nul = []) => { const lignes = M.map((m) => ({ matiere: m, question: `Question ${m} ${serie}`, ok: nul.includes(m) ? null : !faux.includes(m), ms: 4200, modele: 'Aura (x)', reponse: nul.includes(m) ? '' : m === 'savoir' ? XSS : `Réponse ${m}` })); return { id, debut: il(j), serie, etat: 'termine', position: 10, justes: lignes.filter((l) => l.ok).length, notees: lignes.filter((l) => l.ok !== null).length, lignes }; };
let examens = [], refus = false;
srv.listen(4276, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept()); const appels = [];
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c); const rend = (json) => r.fulfill({ json });
      if (c.action === 'me') return rend({ id: 'u1', role: 'admin', mfa: 'ok' });
      if (c.action === 'examen_lire') return rend({ examens });
      if (c.action === 'examen_lancer') { if (refus) return r.fulfill({ status: 429, json: { error: 'Trois examens ont déjà été lancés.' } }); examens = [{ id: 'n', debut: il(0), serie: 1, etat: 'en_cours', position: 2, justes: 2, notees: 2, lignes: [] }, ...examens]; return rend({ ok: true }); }
      return rend({ ok: true });
    });
    const photo = (n) => process.env.CAPTURE && p.screenshot({ path: `${process.env.CAPTURE}-${n}.png`, fullPage: true });
    await p.goto('http://localhost:4276/admin#examen'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('#exLancer', { timeout: 8000 }); check(/Aucun examen terminé/.test(await p.innerText('#main')), 'aucun résultat : dit clairement');
    const rouvrir = async () => { await p.click('#nav [data-tab="plans"]'); await p.waitForSelector('#exLancer', { state: 'detached' }); await p.click('#nav [data-tab="examen"]'); await p.waitForSelector('#exLancer'); return p.innerText('#main'); };
    examens = [faire('b', 1, 0, ['actualite'], ['role']), faire('c', 2, 2, ['calcul', 'savoir']), faire('a', 4, 0, ['savoir', 'role'])]; let t = await rouvrir();
    check(/8 sur 9/.test(t) && /1 non notée/.test(t), 'la note ne compte pas une panne comme une faute');
    check(/À surveiller.*Actualité/.test(t) && /En progrès.*Culture générale/.test(t) && !/En progrès[^.]*Jeu de rôle/.test(t) && !/Calcul\./.test(t), 'comparé aux mêmes questions, sans mélanger les séries'); await photo('1');
    check(/Actualité/.test(await p.locator('.ex-ligne').first().innerText()), 'la réponse à revoir vient en premier');
    await p.locator('.ex-ligne', { hasText: 'Culture générale' }).locator('summary').click(); check(await p.locator('#main img').count() === 0 && /onerror/.test(await p.innerText('#main')), 'réponse affichée comme du texte');
    examens = [faire('b', 1, 1, [])]; check(/Premier passage/.test(await rouvrir()), 'premier passage : pas de comparaison inventée');
    refus = true; await p.click('#exLancer'); await p.waitForFunction(() => /Trois examens/.test(document.querySelector('#toast').textContent)); check(await p.isEnabled('#exLancer'), 'limite atteinte : expliquée, le bouton reste utilisable');
    refus = false; await p.click('#exLancer'); await p.waitForFunction(() => /Examen en cours : 2 questions/.test(document.querySelector('#main').textContent)); check(await p.isDisabled('#exLancer') && /10 sur 10/.test(await p.innerText('#main')), 'lancé : avancement visible, dernier résultat gardé'); await photo('2');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement sur téléphone'); check(!errors.length, `aucune erreur (${errors[0] ?? 'aucune'})`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
