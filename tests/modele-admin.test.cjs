// Sélecteur : l'administrateur voit ses deux modèles Aura, même après une panne de lecture du profil ou en quittant « Voir comme le public ». Serveur simulé.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: 'a@exemple.org', is_anonymous: false, aud: 'authenticated', role: 'authenticated' };
srv.listen(4293, async () => {
  const b = await chromium.launch();
  const ouvrir = async (role, { pannes = 0, publique = false } = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.setDefaultTimeout(8000); let lus = 0; const envois = [];
    if (publique) await p.addInitScript(() => { if (!sessionStorage.getItem('vu')) { sessionStorage.setItem('vu', '1'); localStorage.setItem('aura-voir-public', 'oui'); } });
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.route('**/rest/v1/**', (r) => { if (!/\/profiles/.test(r.request().url())) return r.fulfill({ json: [] }); if (lus++ < pannes) return r.fulfill({ status: 400, json: { message: 'panne' } }); const o = { id: '1', role }; return r.fulfill({ json: /pgrst\.object/.test(r.request().headers().accept ?? '') ? o : [o] }); });
    await p.route('**/functions/v1/**', (r) => { if (r.request().url().includes('aura-fiches') && r.request().postData()) { envois.push(JSON.parse(r.request().postData())); return r.fulfill({ contentType: 'text/event-stream', body: 'event: delta\ndata: {"text":"Bonjour"}\n\nevent: done\ndata: {"message_id":"m1","conversation_id":"c1"}\n\n' }); } return r.fulfill({ json: r.request().url().includes('modeles=1') ? { modeles: [], ...(role === 'admin' ? { aura: [{ id: 'modele-aura', nom: 'Aura v1 (aura-v1-2)', etat: 'En service' }, { id: 'modele-aura-essai', nom: 'Aura v2 (aura-v2-3)', etat: 'En essai' }] } : {}) } : {} }); });
    await p.goto('http://localhost:4293/'); await p.waitForTimeout(1900); return { p, envois };
  };
  const noms = async (p) => { if (await p.locator('#modelBtn').isHidden()) return ''; await p.click('#modelBtn'); const t = (await p.locator('.feuille .choix strong').allInnerTexts()).join('|'); await p.click('.feuille [data-fin]'); return t; };
  try {
    const a = await ouvrir('admin'); check(await noms(a.p) === 'Auto|Aura v1 (aura-v1-2)|Aura v2 (aura-v2-3)', 'administrateur : ses deux versions portent leur vrai nom');
    await a.p.click('#modelBtn'); check(/Aura Core est le cerveau/.test(await a.p.locator('.feuille [data-coeur]').innerText()) && (await a.p.locator('.feuille .choix-e').allInnerTexts()).join('|') === 'Recommandé|En service|En essai', 'Aura Core expliqué, état de chaque version affiché'); await a.p.click('.feuille [data-fin]');
    await a.p.click('#modelBtn'); await a.p.click('.feuille .choix:has-text("Aura v2")'); await a.p.click('.feuille [data-fin]'); await a.p.fill('#input', 'Bonjour'); await a.p.click('#sendBtn'); await a.p.waitForTimeout(500); check(a.envois.at(-1)?.modele === 'modele-aura-essai', 'la version en essai est bien demandée au serveur');
    check(/Aura v2/.test(await noms((await ouvrir('admin', { pannes: 1 })).p)), 'profil en panne une fois : les modèles restent');
    const u = await ouvrir('user'); check(!/Aura v\d/.test(await noms(u.p)), 'une personne ordinaire ne les voit pas');
    const v = await ouvrir('admin', { publique: true }); check(!/Aura v\d/.test(await noms(v.p)), '« Voir comme le public » les cache');
    await v.p.click('#menuBtn'); await v.p.click('#drawer [data-panel="settings"]'); await v.p.waitForSelector('#setAsPublic', { state: 'attached' }); await v.p.evaluate(() => document.querySelector('#setAsPublic').click()); await v.p.waitForTimeout(400); await v.p.keyboard.press('Escape'); await v.p.waitForTimeout(400);
    check(/Aura v2/.test(await noms(v.p)), 'réglage éteint : ils reviennent aussitôt, sans recharger');
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 500)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
