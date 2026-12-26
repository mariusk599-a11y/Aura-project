// Console : langage clair — aucun code affiché, actualités rangées par sujet, chaque système expliqué. Serveur simulé, téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html')), srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m, d = '') => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}${ok ? '' : `\n${String(d).slice(0, 900)}`}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const fil = (id, label, theme, x = {}) => ({ id, label, publisher: label, url: `https://${id}.test/rss`, country: 'FR', trust: 4, official: false, enabled: true, last_fetched_at: '2026-12-26T10:00:00Z', last_error: null, theme, articles: 3, ...x });
const REP = {
  feeds_list: { feeds: [fil('a', 'Gamekult', 'Jeux vidéo'), fil('b', 'IGN', 'Jeux vidéo', { last_error: 'HTTP 403' }), fil('c', 'RFI', null, { country: 'CI' })], recent: [{ title: 'Une nouvelle', url: 'https://a.test/1', published_at: '2026-12-26T10:00:00Z', corroboration: 2, feed_id: 'a' }] },
  log_list: [{ action: 'fiche_modifiee', created_at: '2026-12-26T10:00:00Z', detail: { id: 'efe9bb0e', title: 'Passeport <img src=x onerror=alert(1)>', status: 'published' } }, { action: 'chose_inconnue', created_at: '2026-12-26T10:00:00Z', detail: { zz: { a: 1 } } }],
  safety_list: [{ kind: 'erreur_fournisseur', created_at: '2026-12-26T10:00:00Z', detail: 'The signal has been aborted' }, { kind: 'quota_heberge', created_at: '2026-12-26T10:00:00Z', detail: '' }],
};
srv.listen(4282, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(8000);
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } })); await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => { const c = r.request().postDataJSON(); return r.fulfill({ json: c.action === 'me' ? { id: 'u1', role: 'admin', mfa: 'ok' } : REP[c.action] ?? { ok: true } }); });
    await p.goto('http://localhost:4282/admin#comprendre'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    const ecran = async (k) => { await p.click(`#nav [data-tab="${k}"]`); await p.waitForFunction(() => !/Chargement/.test(document.querySelector('#main').innerText)); return p.innerText('#main'); }, CODE = /[{}]|"\w+":|\b[a-z]+_[a-z]+\b|HTTP \d|undefined|null/;
    await p.waitForSelector('[data-aller]'); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}-comprendre.png`, fullPage: true });
    let t = await p.innerText('#main'); check(['Aura Core', 'Aura Verifier', 'Aura Rewriter', 'Aura Recovery', 'Tâches programmées', 'Quota'].every((x) => t.includes(x)) && !CODE.test(t), 'chaque système expliqué sans code', t);
    const morts = await p.evaluate(() => [...document.querySelectorAll('[data-aller]')].filter((x) => !document.querySelector(`#nav [data-tab="${x.dataset.aller}"]`)).length); check(morts === 0, 'chaque bouton « Ouvrir » mène à un écran qui existe');
    await p.click('[data-aller="veille"]'); await p.waitForSelector('#feedForm'); t = await p.innerText('#main'); check(/3 sources suivies · 1 avec un souci/.test(t) && /Jeux vidéo \(2\) · 1 avec un souci/.test(t), 'actualités : comptées et rangées par sujet', t);
    await p.click('summary:has-text("Jeux vidéo")'); t = await p.innerText('#main'); check(/refuse la lecture automatique/.test(t) && /France/.test(t) && !CODE.test(t), 'souci expliqué, pays en toutes lettres', t); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}-actualites.png` });
    await p.click('[data-feed="b"]'); check(await p.inputValue('#fd_url') === 'https://b.test/rss', 'modifier une source marche toujours');
    t = await ecran('log'); check(/Fiche modifiée/.test(t) && /titre : Passeport/.test(t) && /statut : publiée/.test(t) && /Chose inconnue/.test(t) && !CODE.test(t), 'journal en phrases', t);
    t = await ecran('safety'); check(/n’a pas répondu/.test(t) && /Part gratuite épuisée/.test(t) && !CODE.test(t), 'sécurité expliquée', t);
    check(!(await p.$('#main img')) && !errors.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nom piégé affiché en texte, aucun débordement', errors);
  } catch (e) { check(false, e.message); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
