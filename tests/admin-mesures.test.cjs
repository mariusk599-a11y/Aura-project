// Console : « Mesures des modèles » — par métier, quota plein compté à part, services payants éteints. Serveur simulé, téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html')), srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m, d = '') => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}${ok ? '' : `\n${String(d).slice(0, 900)}`}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const l = (metier, fournisseur, modele, x) => ({ metier, fournisseur, modele, ok: 0, coupe: 0, quota: 0, panne: 0, lent: 0, vide: 0, premier_ms: 0, total_ms: 0, entree: 0, sortie: 0, cout_usd: 0, ...x });
const vide = { pret: true, lignes: [], notes: [], depense_jour: 0, budget: 0, services: { groq: 'Groq', cloudflare: 'Cloudflare' }, places: [{ id: 'openai', nom: 'OpenAI', pret: false, manque: ['OPENAI_API_KEY', 'PAYANT_BUDGET_JOUR'] }, { id: 'anthropic', nom: 'Anthropic', pret: false, manque: ['ANTHROPIC_API_KEY'] }] };
let rep = { ...vide, pret: false };
srv.listen(4281, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), errors = [], appels = []; p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(8000);
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } })); await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => { const c = r.request().postDataJSON(); appels.push(c); return r.fulfill({ json: c.action === 'me' ? { id: 'u1', role: 'admin', mfa: 'ok' } : c.action === 'mesures_lire' ? rep : { ok: true } }); });
    await p.goto('http://localhost:4281/admin#mesures'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    const lire = async (v) => { await p.selectOption('.mes-jours', v); await p.waitForTimeout(250); return p.innerText('#main'); };
    await p.waitForSelector('.mes-jours'); check(/pas encore en service/.test(await p.innerText('#main')), 'table pas encore créée : dit clairement');
    rep = vide; check(/Aucun appel mesuré/.test(await lire('30')) && appels.at(-1).jours === 30, 'aucune mesure : dit clairement, période envoyée');
    rep = { ...vide, notes: [{ modele: 'openai/gpt-oss-120b', notees: 26, justes: 17 }], lignes: [l('code', 'groq', 'openai/gpt-oss-120b', { ok: 45, coupe: 1, panne: 2, lent: 2, quota: 30, premier_ms: 27600, total_ms: 184000, entree: 2000, sortie: 100, en_cache: 1500 }), l('redaction', 'cloudflare', '@cf/meta/<img src=x onerror=alert(1)>', { ok: 3, premier_ms: 6000, total_ms: 24000 })] };
    const t = await lire('7'); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}.png`, fullPage: true });
    check(/92 %/.test(t) && /0,6 s/.test(t) && /4,0 s/.test(t) && /30 quota plein/.test(t) && /65 %/.test(t), 'réussite, vitesse, examens ; un quota plein n’est pas un échec', t); check(/2\s?000 jetons, dont 75 %/.test(t) && /ce mois-ci : 0,000 \$/.test(t), 'texte réutilisé et dépense du mois affichés', t);
    check(/3 utilisations : trop peu/.test(t) && /Gratuit/.test(t), 'peu d’essais : signalé ; coût affiché'); check(t.indexOf('Rédaction') > -1 && t.indexOf('Rédaction') < t.indexOf('Code'), 'classé par métier');
    check((t.match(/Éteint/g) ?? []).length === 2 && /la clé du service, le budget du jour/.test(t) && !/OPENAI_API_KEY|openai\/gpt/.test(t) && /GPT-OSS grand/.test(t), 'OpenAI et Anthropic : places prêtes, éteintes, avec ce qui manque');
    check(!(await p.$('#main img')) && !errors.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nom piégé affiché en texte, aucun débordement', errors);
  } catch (e) { check(false, e.message); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
