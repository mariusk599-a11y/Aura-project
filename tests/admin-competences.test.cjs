// Console, onglet Compétences : liste, recherche, pages, essai sans IA, modification, désactivation, rétablissement. Serveur simulé.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
srv.listen(4198, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    const appels = []; let actif = true, modifiee = false;
    const fiche = () => ({ id: 'metiers-macon-devis', famille: 'metiers', domaine: 'maçon', titre: 'Maçon : <img src=x onerror=alert(1)>', mots_domaine: ['macon', 'beton'], mots_methode: ['devis'], fiche: 'Méthode — faire un devis, avec toutes les étapes nécessaires.', actif, modifiee, usage: { n: 12, plus: 3, moins: 1 } });
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c);
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (c.action === 'competences_liste') return r.fulfill({ json: { total: 16000, page: c.page, pages: 400, competences: [fiche()], resume: { integrees: 16000, modifiees: modifiee ? 1 : 0, desactivees: 0, utilisees: 1, ouvertures: 12, plus: 3, moins: 1 } } });
      if (c.action === 'competence_essayer') return r.fulfill({ json: { resultats: c.phrases.split('\n').map((x, i) => ({ phrase: x, id: i ? null : 'x', titre: i ? null : 'Maçon : faire un devis' })) } });
      if (c.action === 'competence_activer') { actif = c.actif; modifiee = true; }
      if (c.action === 'competence_enregistrer') modifiee = true;
      if (c.action === 'competence_retablir') { actif = true; modifiee = false; }
      return r.fulfill({ json: { ok: true } });
    });
    const url = 'http://localhost:4198/admin#competences';
    await p.goto(url); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('#compListe table', { timeout: 8000 });
    check(/16\s000/.test(await p.textContent('#compKpi')), 'les 16 000 compétences sont annoncées dès l’ouverture');
    check((await p.locator('#compListe img').count()) === 0, 'un titre piégé est affiché comme du texte');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/admin.png` });
    await p.fill('#compCherche [name=q]', 'devis'); await p.selectOption('#compCherche [name=vue]', 'ameliorer'); await p.click('#compCherche .primary'); await p.waitForTimeout(200);
    check(appels.at(-1).q === 'devis' && appels.at(-1).vue === 'ameliorer', 'la recherche et le filtre « À améliorer » sont transmis');
    await p.click('[data-page="1"]'); await p.waitForTimeout(200); check(appels.at(-1).page === 1, 'page suivante');
    await p.fill('#compEssai textarea', 'fais un devis de maçon\nbonjour'); await p.click('#compEssai button'); await p.waitForTimeout(200);
    check(/réponse directe/.test(await p.textContent('#compEssaiRes')), 'le simulateur répond sans IA');
    await p.click('[data-voir]'); await p.fill('#compForm [name=titre]', 'Devis de maçon'); await p.click('#compForm .primary'); await p.waitForTimeout(300);
    check(appels.some((c) => c.action === 'competence_enregistrer' && c.id === 'metiers-macon-devis' && c.titre === 'Devis de maçon') && /Modifiée/.test(await p.textContent('#compListe')), 'une fiche se modifie');
    await p.click('[data-actif]'); await p.waitForTimeout(300); check(actif === false && /Activer/.test(await p.textContent('#compListe')), 'une fiche se désactive');
    p.on('dialog', (d) => d.accept()); await p.click('[data-retablir]'); await p.waitForTimeout(300); check(actif && !modifiee, 'une fiche se rétablit');
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
