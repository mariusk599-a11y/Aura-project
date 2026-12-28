// Prompts et rôles : modèles, champs à remplir, enregistrement, rôle affiché et quitté. Aucun appel au vrai serveur.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist');
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0]; const f = path.join(dist, p === '/' ? 'index.html' : p); const ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.writeHead(ok ? 200 : 404, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4197, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    const miens = []; let roleEfface = false;
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.route('**/rest/v1/**', (r) => {
      const q = r.request(), u = q.url();
      if (u.includes('/prompts')) { if (q.method() === 'POST') { miens.push({ id: 'p1', ...q.postDataJSON() }); return r.fulfill({ status: 201, body: '' }); } if (q.method() === 'DELETE') { miens.length = 0; return r.fulfill({ status: 204, body: '' }); } return r.fulfill({ json: miens }); }
      if (u.includes('/conversations') && q.method() === 'PATCH') { roleEfface = q.postDataJSON().role_aura === null; return r.fulfill({ status: 204, body: '' }); }
      return r.fulfill({ json: [] });
    });
    await p.route('**/functions/v1/**', (r) => r.request().url().includes('aura-fiches')
      ? r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: {"text":"Bonjour, première question."}\n\nevent: done\ndata: ${JSON.stringify({ message_id: 'm1', conversation_id: 'c1', cited: [], charged: 0, role: 'un recruteur', competence: 'Commercial : préparer un entretien', suggestions: {}, final_text: 'Bonjour, première question.' })}\n\n` })
      : r.fulfill({ json: {} }));
    await p.goto('http://localhost:4197/'); await p.waitForTimeout(1500);
    const ouvrir = async () => { await p.click('#tabbar [data-tab="tools"]'); await p.click('#drawer [data-panel="prompts"]'); await p.waitForSelector('#prListe'); };
    await ouvrir();
    check((await p.locator('[data-copie]').count()) >= 18, 'les modèles prêts à l’emploi');
    check(await p.locator('#prListe .pr-famille').count() === 8 && await p.locator('.prompt-item:visible').count() === 0, 'huit familles, une ligne chacune'); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/prompts-familles.png` });
    await p.click('.pr-aide summary'); check(await p.locator('.pr-aide li').count() === 4 && /bilan/.test(await p.textContent('.pr-aide')), 'l’aide des rôles tient en quatre lignes'); await p.click('.pr-aide summary');
    await p.locator('#prListe .pr-famille').nth(2).locator('summary').click();
    const c = p.locator('.prompt-item:visible').first(), haut = (await c.boundingBox()).height;
    check(await c.locator('.prompt-entier').isHidden() && await c.evaluate((x) => { const t = getComputedStyle(x.querySelector('.t')), d = getComputedStyle(x.querySelector('.s')); return parseFloat(t.fontSize) >= parseFloat(d.fontSize) + 3 && x.querySelector('.s').offsetHeight < 30; }), 'le titre domine, le texte tient sur une ligne');
    await c.locator('[data-voir]').click(); check(/ce que j’ai vraiment répondu\.$/.test((await c.locator('.prompt-entier p').textContent()).trim()) && await c.locator('[data-copie]').isVisible() && await c.locator('[data-voir]').getAttribute('aria-expanded') === 'true', 'l’aperçu montre le prompt entier');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/prompts-apercu.png` });
    await c.locator('[data-voir]').click(); check(await c.locator('.prompt-entier').isHidden() && Math.abs((await c.boundingBox()).height - haut) < 1, 'l’aperçu se replie');
    check(await p.locator('.prompt-item:visible').count() === 11 && /Recruteur/.test(await p.locator('.prompt-item:visible').first().textContent()), 'une famille ouverte montre ses prompts');
    for (const [q, t] of [['trouver un travail', 'CV et lettre de motivation'], ['m’entraîner pour un entretien', 'Recruteur'], ['faire mon budget', 'Budget familial'], ['demander une augmentation', 'Négociation'], ['réviser pour le bac', 'Fiche de révision'], ['j’hésite entre deux métiers', 'Aide à la décision'], ['écrire à mon chef', 'E-mail professionnel'], ['j’ai une rumeur à vérifier', 'Vérifier une information'], ['ECRIRE a mon proprietaire', 'Lettre officielle'], ['acheter un téléphone', 'Comparer avant de choisir']]) { await p.fill('#prQ', q); check((await p.locator('.prompt-item .t').first().innerText()) === t, `recherche par besoin : « ${q} » mène à ${t}`); }
    await p.fill('#prQ', 'xyzzy'); check((await p.locator('[data-copie]').count()) === 0, 'rien à voir : aucun faux résultat'); await p.fill('#prQ', 'entretien d’embauche réaliste'); check((await p.locator('[data-copie]').count()) < 6 && (await p.locator('.prompt-item .t').first().innerText()) === 'Recruteur', 'la recherche filtre les modèles');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/prompts.png` });
    await p.click('[data-use]'); await p.locator('#prZone textarea').first().fill('vendeur'); await p.click('#prZone .primary');
    check(/poste de vendeur/.test(await p.inputValue('#input')) && await p.isHidden('#sheet'), 'le champ rempli arrive dans la zone de saisie');
    await p.click('#sendBtn'); await p.waitForTimeout(900);
    check(/un recruteur/.test(await p.textContent('#roleChip')) && await p.isVisible('#roleChip'), 'le rôle en cours est affiché');
    check(!/Compétence utilisée|Commercial : préparer un entretien/.test(await p.textContent('#messages')), 'la méthode interne n’est pas montrée au public');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/role.png` });
    await p.click('#roleChip button'); await p.waitForTimeout(300);
    check(roleEfface && await p.isHidden('#roleChip'), 'le rôle se quitte en un geste');
    await ouvrir(); await p.click('#prLast'); check(/poste de vendeur/.test(await p.inputValue('#prZone textarea')), 'la dernière demande peut être enregistrée');
    await p.fill('#prZone [name="titre"]', 'Mon <b>entretien'); await p.click('#prZone .primary'); await p.waitForTimeout(400);
    check((await p.locator('[data-edit]').count()) === 1 && (await p.locator('#prListe b').count()) === 0, 'le prompt est enregistré, son titre affiché sans danger');
    p.on('dialog', (d) => d.accept()); await p.locator('.prompt-item').first().locator('[data-voir]').click(); await p.click('[data-del]'); await p.waitForTimeout(400);
    check((await p.locator('[data-edit]').count()) === 0, 'le prompt est supprimé');
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
