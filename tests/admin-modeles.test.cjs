// Console : modèles du sélecteur (activer, essayer, ajouter, refuser un modèle payant par surprise). Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const m = (id, nom, fournisseur, modele, plus = {}) => ({ id, nom, description: 'Usage général', fournisseur, modele, note: '', reflexion: false, payant: false, actif: true, ...plus });
const reponse = { modeles: [m('gpt', 'GPT-OSS 120B', 'groq', 'openai/gpt-oss-120b'), m('ultra', 'Nemotron 3 Ultra', 'openrouter', 'nvidia/ultra:free'), m('ernie', 'ERNIE 5.5 Flash', 'openrouter', 'baidu/ernie', { payant: true, actif: false }), m('vieux', '<img src=x>', 'groq', 'disparu')], enregistre_le: null,
  catalogue: [{ fournisseur: 'groq', modele: 'openai/gpt-oss-120b', nom: 'gpt', gratuit: null }, { fournisseur: 'openrouter', modele: 'nvidia/ultra:free', nom: 'Ultra', gratuit: true }, { fournisseur: 'openrouter', modele: 'baidu/ernie', nom: 'Baidu: ERNIE', gratuit: false }, { fournisseur: 'openrouter', modele: 'z-ai/glm-5.3:free', nom: 'Z.ai: GLM 5.3 (free)', gratuit: true }, { fournisseur: 'openrouter', modele: 'z-ai/glm-payant', nom: 'GLM payant', gratuit: false }],
  services: [{ id: 'groq', nom: 'Groq', pret: true, lu: true }, { id: 'openrouter', nom: 'OpenRouter', pret: false, lu: true }] };
srv.listen(4247, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), errors = [], appels = []; p.on('pageerror', (e) => errors.push(e.message)); let accepter = false, dit = ''; p.on('dialog', (d) => { dit = d.message(); accepter ? d.accept() : d.dismiss(); });
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c);
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (c.action === 'modeles_ligne_lire') return r.fulfill({ json: reponse });
      if (c.action === 'llm_server_get') return r.fulfill({ json: { configured: false, url: '', has_token: false, reachable: false, version: null } });
      if (c.action === 'models_list') return r.fulfill({ json: { models: [], server: { configured: false, reachable: false }, on_server: [] } });
      if (c.action === 'modele_ligne_essai') return r.fulfill({ json: { essai: { ok: true, le: '2026-12-24T10:00:00Z', ms: 1400, detail: 'Yamoussoukro.' } } });
      return r.fulfill({ json: { ok: true } });
    });
    await p.goto('http://localhost:4247/admin#modeles'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('#ligneListe .val', { timeout: 8000 }); const carte = (i) => p.locator(`#ligneListe [data-i="${i}"]`);
    check(await p.locator('#ligneListe .val').count() === 4 && !(await p.locator('#ligneListe img').count()), 'les modèles s’affichent, sans code piégé'); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/admin-modeles.png` });
    check(/Visible sur le site/.test(await carte(0).textContent()) && /Clé manquante : OPENROUTER_API_KEY/.test(await carte(1).textContent()) && await carte(1).locator('[data-a="essai"]').isDisabled(), 'une clé manquante est dite clairement');
    check(/Payant/.test(await carte(2).textContent()) && /Absent du catalogue/.test(await carte(3).textContent()), 'modèle payant ou disparu signalé');
    await carte(0).locator('[data-a="essai"]').click(); await p.waitForFunction(() => /Répond/.test(document.querySelector('#ligneListe [data-i="0"]').textContent)); check(/1,4 s/.test(await carte(0).textContent()) && /Yamoussoukro/.test(await carte(0).textContent()), 'l’essai montre la réponse et le temps');
    await carte(1).locator('summary').click(); await carte(1).locator('[data-a="monter"]').click(); check(/Nemotron 3 Ultra/.test(await carte(0).textContent()), 'l’ordre se change');
    check(!/payant/i.test(await p.textContent('#ligneCat .val')), 'les modèles payants sont masqués au départ'); await p.fill('#ligneQ', 'glm'); await p.click('[data-ajout]'); check(await carte(4).locator('[data-f="nom"]').inputValue() === 'GLM 5.3' && !(/Visible sur le site/.test(await carte(4).textContent())), 'un modèle ajouté attend votre accord');
    await carte(3).locator('[data-a="actif"]').click(); check(/Masqué|Activer/.test(await carte(3).textContent()), '« Désactiver » masque le modèle'); await carte(3).locator('[data-a="actif"]').click(); check(await carte(3).locator('[data-a="retirer"]').isVisible(), '« Retirer » visible sans déplier'); await carte(2).locator('[data-a="actif"]').click(); await p.click('#ligneOk'); await p.waitForTimeout(200); check(/ERNIE 5.5 Flash.*payant/.test(dit) && !appels.some((c) => c.action === 'modeles_ligne_enregistrer'), 'un modèle payant demande une confirmation');
    accepter = true; await p.click('#ligneOk'); await p.waitForFunction(() => /Enregistré/.test(document.querySelector('#ligneEtat').textContent)); const c = appels.find((x) => x.action === 'modeles_ligne_enregistrer');
    check(c.accepte_payant === true && c.modeles.length === 5 && c.modeles[0].id === 'ultra' && c.modeles[1].essai.ok, 'la liste entière est enregistrée');
    check(await p.locator('#srvForm').count() === 1, 'l’écran du serveur personnel est toujours là'); check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone'); check(!errors.length, `aucune erreur JavaScript ${errors[0] ?? ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
