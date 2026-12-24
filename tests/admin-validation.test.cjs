// Console : valider les fiches par dix, refuser, reprendre ; télécharger la sauvegarde contrôlée. Serveur simulé, archive ouverte pour de vrai.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto'); const zlib = require('zlib'); const { execFileSync } = require('child_process');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const fiches = Array.from({ length: 12 }, (_, i) => ({ id: `domaine-etudes-f${i}`, nom: i ? `Fiche ${i}` : '<img src=x onerror=alert(1)>', famille: 'etudes', version: 1, statut: 'EN_VALIDATION', risque: 'faible', contenu: { regles: 'vérifier le résultat', pieges: 'oublier une unité' }, sources: [{ organisme: 'NASA', titre: 'Page', url: i === 1 ? 'javascript:alert(1)' : 'https://science.nasa.gov/x', extrait: 'a distance, not a time', confirme: 'la règle', verifie_le: '2026-12-24' }] }));
const gz = zlib.gzipSync('{"a":"é"}'), sha = crypto.createHash('sha256').update(gz).digest('hex');
srv.listen(4205, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    const appels = []; let abime = false, coupures = 1;
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/storage/v1/**', (r) => (coupures-- > 0 ? r.abort() : r.fulfill({ body: abime ? Buffer.from('x') : gz, headers: { 'access-control-allow-origin': '*' } })));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c); const f = fiches.find((x) => x.id === c.id);
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (c.action === 'validation_liste') return r.fulfill({ json: { fiches } });
      if (c.action === 'validation_avis') return c.id.endsWith('f11') ? r.fulfill({ status: 400, json: { error: 'Cette fiche a changé : rechargez la page.' } }) : r.fulfill({ json: { statut: c.avis === 'favorable' ? 'PUBLIEE' : 'REFUSEE' } });
      if (c.action === 'validation_reprendre') return r.fulfill({ json: { statut: 'EN_VALIDATION' } });
      if (c.action === 'competences_liste') return r.fulfill({ json: { total: 0, page: 0, pages: 1, competences: [], resume: { integrees: 16813, modifiees: 0, utilisees: 0, ouvertures: 0, plus: 0, moins: 0, registre: { briques: 616, qualifiees: 0, en_validation: 616, risque_eleve: 65 } } } });
      if (c.action === 'status') return r.fulfill({ json: { keys: {}, quality: [], safety: [], spent_today_usd: 0, users: 1, revenue_month_xof: 0, sources: { published: 1, draft: 0 } } });
      if (c.action === 'sauvegarde_etat') return r.fulfill({ json: { copies: [{ id: 's1', fin: '2026-12-24T07:00:00Z', etat: 'terminee', lignes: 44417, octets: 97 * 1048576, telechargee_le: null }] } });
      if (c.action === 'sauvegarde_liens') return r.fulfill({ json: { id: 's1', fin: '2026-12-24T07:00:00Z', fichiers: ['messages/0', 'plans/0', 'profiles/0'].map((n) => ({ nom: `s1/${n}.jsonl.gz`, url: `https://projet.supabase.co/storage/v1/${n}`, sha256: sha })) } });
      return r.fulfill({ json: { ok: true } });
    });
    await p.goto('http://localhost:4205/admin#competences'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('.val', { timeout: 8000 });
    check(await p.locator('.val').count() === 10 && /0 validée\(s\), 12 à lire/.test(await p.textContent('#valEtat')), 'dix fiches à la fois, compteur juste');
    check(await p.locator('#valListe img').count() === 0 && await p.locator('#valListe a[href^="javascript"]').count() === 0, 'ni titre piégé ni lien piégé');
    check(await p.isDisabled('#valTout'), 'rien ne se valide en groupe sans confirmer la lecture');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/validation.png` });
    p.once('dialog', (d) => d.accept('La règle est incomplète')); await p.click('.val [data-avis="defavorable"]'); await p.waitForTimeout(250);
    check(appels.some((c) => c.avis === 'defavorable' && c.remarque === 'La règle est incomplète' && c.lu === false), 'un refus part avec son motif');
    await p.check('#valLu'); await p.click('#valTout'); await p.waitForFunction(() => /10 validée/.test(document.querySelector('#valEtat').textContent));
    check(appels.filter((c) => c.avis === 'favorable' && c.lu === true && c.version === 1).length === 10, 'dix avis favorables, un par fiche');
    await p.click('.val [data-avis="favorable"]'); await p.waitForTimeout(250);
    check(/❌.*a changé/.test(await p.textContent('#valEtat')) && await p.locator('.val').count() === 1, 'un refus du serveur s’affiche et la fiche reste à lire');
    await p.click('#valListe summary'); await p.click('[data-reprendre]'); await p.waitForTimeout(250); check(await p.locator('.val').count() === 2, 'un avis se reprend');
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone');
    await p.goto('http://localhost:4205/admin#dash'); await p.reload(); await p.waitForSelector('#copiePrendre', { timeout: 8000 });
    if (process.env.CAPTURE) await p.locator('#copieCard').screenshot({ path: `${process.env.CAPTURE}/copie.png` });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#copiePrendre')]); const f = `${fs.mkdtempSync(require('os').tmpdir() + '/zip-')}/a.zip`; await dl.saveAs(f);
    const lu = JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,json,sys,gzip; z=zipfile.ZipFile(sys.argv[1]); print(json.dumps([z.testzip(), z.namelist(), gzip.decompress(z.read("plans/0.jsonl.gz")).decode()]))', f]).toString());
    check(lu[0] === null && lu[1].length === 3 && lu[2] === '{"a":"é"}', 'l’archive s’ouvre et ses fichiers sont intacts, même après une coupure');
    await p.waitForFunction(() => /✅/.test(document.querySelector('#copieEtat').textContent)); check(appels.some((c) => c.action === 'sauvegarde_telechargee' && c.id === 's1'), 'la date de téléchargement est notée');
    abime = true; await p.click('#copiePrendre'); await p.waitForFunction(() => /❌.*abîmé/.test(document.querySelector('#copieEtat').textContent), null, { timeout: 8000 }); check(true, 'un fichier abîmé arrête tout');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
