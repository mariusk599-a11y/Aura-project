// Console : avis d'un professionnel sur les fiches à risque élevé. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const ids = ['domaine-quotidien-secours', 'domaine-quotidien-noyade', 'methode-quotidien-secoursplan'];
const etat = { personnes: [], fiches: ids.map((id, i) => ({ id, nom: i ? `Fiche ${i}` : '<img src=x onerror=alert(1)>', famille: 'quotidien', version: 1, statut: 'EN_VALIDATION', contenu: { regles: 'protéger, alerter, secourir', pieges: 'attendre' }, avis: [], sources: i === 2 ? [] : [{ organisme: 'NHS', titre: 'Page', url: i ? 'javascript:alert(1)' : 'https://www.nhs.uk/x', extrait: 'call 999', confirme: 'alerter' }] })) };
const groupes = [{ cle: '09', titre: 'Secouriste', qui: 'un formateur', fiches: ids.map((id) => ({ id, question: 'Est-ce le bon ordre ?' })) }];
srv.listen(4206, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); const appels = [];
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c);
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (c.action === 'validation_liste') return r.fulfill({ json: { fiches: [] } });
      if (c.action === 'competences_liste') return r.fulfill({ json: { total: 0, page: 0, pages: 1, competences: [], resume: { integrees: 1, modifiees: 0, utilisees: 0, ouvertures: 0, plus: 0, moins: 0, registre: null } } });
      if (c.action === 'revue_pro_liste') return r.fulfill({ json: { groupes, ...etat } });
      if (c.action === 'revue_pro_enregistrer') {
        if (!etat.personnes.length) etat.personnes.push({ id: 'p1', ...c.personne, groupe: '09' });
        for (const a of c.avis) { const f = etat.fiches.find((x) => x.id === a.id); f.statut = a.verdict === 'juste' ? 'PUBLIEE' : 'REFUSEE'; f.avis.push({ nom: etat.personnes[0].nom, metier: 'Pompier', pays: 'Pays', avis: a.verdict === 'juste' ? 'favorable' : 'defavorable', motif: a.remarque || 'juste' }); }
        return r.fulfill({ json: { professionnel: 'p1', resultats: c.avis.map((a) => ({ id: a.id, statut: 'PUBLIEE' })) } });
      }
      if (c.action === 'validation_reprendre') { etat.fiches.find((x) => x.id === c.id).statut = 'EN_VALIDATION'; return r.fulfill({ json: { statut: 'EN_VALIDATION' } }); }
      if (c.action === 'revue_pro_retirer') { etat.personnes = []; etat.fiches.forEach((f) => { f.avis.forEach((a) => { a.nom = null; a.retire = true; }); }); return r.fulfill({ json: { fiches: 1 } }); }
      return r.fulfill({ json: { ok: true } });
    });
    const dit = (re) => p.waitForFunction((s) => new RegExp(s).test(document.querySelector('#revEtat').textContent), re.source, { timeout: 5000 }), envoyer = () => p.click('#revForm .btn.primary');
    await p.goto('http://localhost:4206/admin#competences'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('#revGroupe', { timeout: 8000 }); check(await p.locator('#revGroupe option').count() === 2 && await p.locator('#revForm').count() === 0, 'on choisit d’abord le métier');
    await p.selectOption('#revGroupe', '09'); check(await p.locator('[data-rev]').count() === 3, 'les fiches du métier s’affichent');
    check(await p.locator('#revZone img').count() === 0 && await p.locator('#revZone a[href^="javascript"]').count() === 0, 'ni titre piégé ni lien piégé');
    check(await p.isDisabled(`[name="v-${ids[2]}"][value="juste"]`), 'sans source, « Juste » est impossible');
    await envoyer(); await dit(/au moins un avis/); await p.check(`[name="v-${ids[0]}"][value="juste"]`); await p.check(`[name="v-${ids[1]}"][value="corriger"]`);
    await envoyer(); await dit(/Écrivez la remarque/); await p.fill(`[name="r-${ids[1]}"]`, 'Il manque le massage cardiaque');
    await envoyer(); await dit(/nom, le métier/); await p.fill('[name="nom"]', 'Awa Test'); await p.fill('[name="metier"]', 'Pompier'); await p.fill('[name="pays"]', 'Pays');
    await envoyer(); await dit(/accord/); check(!appels.some((c) => c.action === 'revue_pro_enregistrer'), 'rien ne part tant qu’il manque un avis, une remarque, un nom ou l’accord');
    if (process.env.CAPTURE) await p.locator('#revZone').screenshot({ path: `${process.env.CAPTURE}/revue.png` });
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone');
    await p.check('[name="accord"]'); await envoyer(); await dit(/✅ 2 avis/); const c = appels.find((x) => x.action === 'revue_pro_enregistrer');
    check(c.accord === true && c.personne.nom === 'Awa Test' && c.avis.length === 2 && c.avis[1].verdict === 'corriger' && c.avis.every((a) => a.version === 1), 'les avis partent avec la personne et la version lue');
    await p.locator('#revZone summary').first().click(); await p.locator('[data-rouvrir]').first().click(); await p.waitForFunction(() => document.querySelectorAll('[data-rev]').length === 2); check(true, 'une fiche se rouvre');
    await p.selectOption('[name="professionnel"]', 'p1'); check(await p.isHidden('#revPersonne'), 'une personne déjà connue n’est pas ressaisie');
    p.once('dialog', (x) => x.accept()); await p.locator('#revZone summary').last().click(); await p.click('[data-retirer]'); await dit(/Nom effacé/); check(!(await p.textContent('#revZone')).includes('Awa'), 'le nom effacé disparaît');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
