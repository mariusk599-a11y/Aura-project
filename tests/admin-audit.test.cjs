// Console : page Audit. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const T = '2026-12-24T17:00:00Z', ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const comptes = Array.from({ length: 35 }, (_, i) => ({ id: `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`, email: i === 1 ? '=1+1@exemple.test' : null, invite: i !== 1, role: 'user', cree_le: T, dernier: T, questions: 3, creations: 1, agent: i === 2 ? null : ANDROID, ip: i === 2 ? null : '192.0.2.7', pays: i === 2 ? null : 'CI', operateur: i ? 'OPERATEUR' : '<img src=x onerror=alert(1)>', nature: i ? 'abonne' : 'vpn', connexions: 1, robot: false }));
const synthese = { comptes: 35, inscrits: 1, invites: 34, nouveaux: 5, questions: 105, vpn: 1, creations: 35, robots: 777, pays: [{ pays: 'CI', n: 34, vpn: 1 }, { pays: null, n: 1, vpn: 0 }], operateurs: [{ operateur: 'OPERATEUR-AVEC-UN-NOM-TRES-LONG-SANS-ESPACE', pays: 'CI', nature: 'abonne', n: 34 }], agents: [{ agent: ANDROID, n: 34 }, { agent: null, n: 1 }], types: [{ origine: 'reponse', genre: 'scene3d', n: 2, octets: null }, { origine: 'image', genre: 'image/jpeg', n: 1, octets: 204800 }], jours: [{ jour: '2026-12-24', questions: 9, comptes: 3 }] };
srv.listen(4207, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); const appels = []; let panne = false;
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c);
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (panne) return r.fulfill({ status: 400, json: { error: 'Panne simulée' } });
      const l = c.filtre === 'vpn' ? comptes.slice(0, 1) : comptes, liste = { total: l.length, comptes: l.slice(c.debut ?? 0, (c.debut ?? 0) + (c.limite ?? 30)) };
      if (c.action === 'audit') return r.fulfill({ json: { synthese, liste, incomplets: 0 } });
      if (c.action === 'audit_comptes') return r.fulfill({ json: liste });
      if (c.action === 'audit_compte') return r.fulfill({ json: { conversations: 2, connexions: [{ agent: ANDROID, ip: '192.0.2.7', pays: 'CI', operateur: 'OPERATEUR', nature: 'vpn', debut: T, dernier: T }], jours: [{ jour: '2026-12-24', questions: 3, premiere: T, derniere: T }], creations: [{ origine: 'reponse', genre: 'python', octets: null, le: T }] } });
      return r.fulfill({ json: {} });
    });
    await p.goto('http://localhost:4207/admin#audit'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('.aud-compte', { timeout: 8000 }); const t = await p.textContent('#main');
    check(/Côte d’Ivoire|Côte d'Ivoire/.test(t) && t.includes('Pays inconnu'), 'les pays sont écrits en toutes lettres'); check(t.includes('modèle caché par le navigateur') && t.includes('Chrome 143'), 'l’appareil et le navigateur sont lisibles');
    check(t.includes('777') && appels.find((c) => c.action === 'audit').robots === false, 'les robots sont écartés et comptés'); check(await p.locator('#main img').count() === 0, 'un nom de réseau piégé reste du texte');
    check(await p.locator('.aud-compte').count() === 30, '30 comptes au départ'); await p.click('#audPlus'); await p.waitForFunction(() => document.querySelectorAll('.aud-compte').length === 35); check(await p.isHidden('#audPlus'), '« Afficher plus » montre la suite');
    await p.locator('.aud-compte summary').first().click(); await p.waitForFunction(() => /Python/.test(document.querySelector('.aud-compte > div').textContent)); check(appels.some((c) => c.action === 'audit_compte' && c.user_id === comptes[0].id), 'une fiche s’ouvre avec connexions, fichiers et activité');
    const large = await p.evaluate(() => Math.max(document.body.scrollWidth, ...[...document.querySelectorAll('#main > *, .aud-compte > div > *, .table-wrap')].map((x) => x.getBoundingClientRect().right))); check(large <= 390, `aucun débordement sur téléphone, fiche ouverte (${Math.round(large)} px)`);
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/audit.png`, fullPage: true }); if (process.env.CAPTURE) { await p.locator('.aud-compte').first().screenshot({ path: `${process.env.CAPTURE}/audit-fiche.png` }); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${process.env.CAPTURE}/audit-haut.png` }); }
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#audCsv')]); const f = fs.readFileSync(await d.path(), 'utf8');
    check(/^aura-audit-.*\.csv$/.test(d.suggestedFilename()) && f.trim().split('\r\n').length === 36, 'le fichier Excel contient tous les comptes'); check(f.includes(`"'=1+1@exemple.test"`), 'aucune cellule ne devient une formule');
    await p.selectOption('[name=filtre]', 'vpn'); await p.waitForFunction(() => document.querySelectorAll('.aud-compte').length === 1); check(true, 'le filtre VPN s’applique seul');
    panne = true; await p.click('#audForm .primary'); await p.waitForFunction(() => /Panne simulée/.test(document.querySelector('#audEtat').textContent)); check(true, 'une panne est expliquée');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
