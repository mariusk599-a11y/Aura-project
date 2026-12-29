// Rangées de cartes : la personne fait défiler, rien ne bouge seul. Serveur simulé, aucun modèle d'IA appelé.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const racine = path.join(__dirname, '..'), sortie = path.join(racine, 'dist', 'aura-test-rangees.html');
execFileSync('node', ['build.mjs'], { cwd: racine, env: { ...process.env, AURA_SUPABASE_URL: 'https://essai.supabase.co', AURA_SUPABASE_KEY: 'sb_publishable_essai', AURA_OUT: sortie } });
let ok = 0, ko = 0; const check = (c, t, d = '') => { c ? ok++ : ko++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : ` (${d})`}`); };
const idee = (n, nom) => `### Idée ${n} : ${nom}\nUn cadeau simple et utile tous les jours.\n- **Pour qui** : une personne qui aime cuisiner\n- **Prix** : à vérifier en boutique`;
const REPONSES = {
  cadeaux: `Voici cinq idées.\n\n${['Un tablier en coton', 'Un livre de recettes', 'Une boîte à épices', 'Un bon couteau', 'Un cours de cuisine'].map((n, i) => idee(i + 1, n)).join('\n\n')}\n\nDites-moi son âge et je précise.`,
  gras: `**Option 1 : Le bus**\nLent mais simple.\n\n**Option 2 : Le train**\nRapide.\n\n**Option 3 : La voiture**\nLibre.\n\n## Mon avis\nLe train.`,
  etapes: '### Étape 1 : Laver\nÀ l’eau claire.\n\n### Étape 2 : Couper\nEn dés.\n\n### Étape 3 : Cuire\nVingt minutes.',
  deux: '### Option 1 : Louer\nSouple.\n\n### Option 2 : Acheter\nDurable.',
  code: `### Option 1 : A\nTexte\n\n### Option 2 : B\n\`\`\`js\nconst a = 1;\n\`\`\`\n\n### Option 3 : C\nTexte`,
};
const SOURCES = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, type: 'web', title: `Source numéro ${i + 1}`, publisher: 'Organisme', url: `https://exemple.org/${i}` }));
(async () => {
  const s = http.createServer((q, r) => { if (q.url !== '/') { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(sortie)); }).listen(0), port = s.address().port, b = await chromium.launch();
  const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} };
  const essai = async (tel, apparence) => {
    const nom = `${apparence} ${tel ? 'tel' : 'pc'}`, ctx = await b.newContext({ viewport: tel ? { width: 360, height: 780 } : { width: 1280, height: 800 }, hasTouch: tel, isMobile: tel, permissions: ['clipboard-read', 'clipboard-write'] }), p = await ctx.newPage(), err = []; let envois = 0; p.setDefaultTimeout(8000); p.on('pageerror', (e) => err.push(e.message));
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: /app_settings/.test(r.request().url()) ? [{ key: 'apparence', value: apparence }] : [] }));
    await ctx.route('**/functions/v1/**', (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 204 }); const j = r.request().postDataJSON?.() ?? {}; if (!j.message) return r.fulfill({ json: {} }); envois++;
      return r.fulfill({ contentType: 'text/event-stream', body: `event: sources\ndata: ${JSON.stringify(SOURCES)}\n\nevent: delta\ndata: ${JSON.stringify({ text: REPONSES[j.message] })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${envois}`, conversation_id: 'c1' })}\n\n` }); });
    await p.goto(`http://localhost:${port}/`); await p.waitForFunction((x) => document.documentElement.dataset.apparence === x && !document.documentElement.classList.contains('visage-attente'), apparence); await p.waitForTimeout(400);
    const dire = async (t) => { const n = await p.locator('.msg.assistant').count(); await p.fill('#input', t); await p.click('#sendBtn'); await p.waitForFunction((k) => document.querySelectorAll('.msg.assistant .msg-actions:not(.user-actions):not([hidden])').length > k, n); await p.waitForTimeout(350); return p.locator('.msg.assistant').last(); };
    const m = await dire('cadeaux'), piste = m.locator('.rg-piste'), devant = () => piste.evaluate((e) => [...e.children].findIndex((c) => c.classList.contains('devant'))), x = () => piste.evaluate((e) => e.scrollLeft);
    check(await piste.locator('.rg-carte').count() === 5 && await m.locator('.body h4').count() === 0, `${nom} : cinq idées, cinq cartes`);
    check(await m.locator('.body > p').last().textContent() === 'Dites-moi son âge et je précise.', `${nom} : la phrase de fin reste hors des cartes`);
    const avant = m.locator('.body .avant'), apres = m.locator('.body .apres'); check(await avant.isDisabled() && await apres.isEnabled(), `${nom} : au début, une seule flèche active`);
    await p.waitForTimeout(1500); check(await x() === 0 && await devant() === 0 && await piste.locator('.devant').count() === 1, `${nom} : rien ne défile tout seul, la première carte est devant`, await x());
    await p.evaluate(() => document.querySelector('#thread').scrollTo({ top: 0, behavior: 'instant' })); await apres.click(); await p.waitForTimeout(700); const un = await x(); check(await devant() === 1 && await avant.isEnabled() && await m.locator('.rg-compte').textContent() === '2 sur 5', `${nom} : la flèche met la deuxième carte devant`, `${un}, ${await devant()}`);
    await piste.locator('.rg-carte').nth(2).click({ position: { x: 12, y: 60 } }); await p.waitForTimeout(700); check(await devant() === 2, `${nom} : toucher une carte voisine l’amène devant`, await devant());
    await m.locator('.rg-point').nth(0).click(); await p.waitForTimeout(800); check(await devant() === 0, `${nom} : un point ramène à sa carte`, await devant());
    if (!tel) { const r = await piste.boundingBox(); await p.mouse.move(r.x + 500, r.y + 20); await p.mouse.down(); await p.mouse.move(r.x + 200, r.y + 20, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700); check(await devant() > 0, `${nom} : la rangée se tire à la souris`, await devant()); }
    for (let i = 0; i < 5 && await apres.isEnabled(); i++) { await apres.click(); await p.waitForTimeout(600); } check(await apres.isDisabled(), `${nom} : à la fin, la flèche s’éteint`);
    const der = await piste.evaluate((e) => { const r = e.lastElementChild.getBoundingClientRect(), q = e.getBoundingClientRect(); return r.right <= q.right + 2 && r.left >= q.left - 2; }); check(der, `${nom} : la dernière carte se voit en entier`);
    await piste.focus(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500); check(await apres.isEnabled() && await devant() === 3, `${nom} : le clavier fait aussi défiler`, await devant());
    await p.fill('#input', 'mon brouillon'); await piste.locator('.rg-choisir').last().click(); check(await piste.locator('.choisie').count() === 1 && await piste.locator('.rg-choisir').last().textContent() === 'Choisi ✓', `${nom} : la carte choisie est cochée`); const z = await p.inputValue('#input'); check(z.startsWith('mon brouillon') && /Je choisis « Idée 5 : Un cours de cuisine »/.test(z) && envois === 1, `${nom} : « Choisir » prépare le message sans l’envoyer`, z);
    await m.locator('[data-act="copy"]').click(); await p.waitForTimeout(200); const cp = await p.evaluate(() => navigator.clipboard.readText()); check(/Idée 1 : Un tablier/.test(cp) && !/Choisir/.test(cp) && /Idée 5/.test(cp), `${nom} : la copie garde tout le texte`, cp.slice(0, 80));
    check(await m.locator('.rg-sources .apres').isVisible() === !tel && await m.locator('.source-card').count() === 6, `${nom} : les sources défilent aussi, ${tel ? 'au doigt' : 'avec leurs flèches'}`);
    if (process.env.CAPTURE) { await p.evaluate(() => { document.querySelectorAll('.rg-piste').forEach((e) => { e.scrollLeft = (e.scrollWidth - e.clientWidth) * .3; }); document.activeElement.blur(); }); await p.fill('#input', ''); await p.waitForTimeout(2600); await p.screenshot({ path: `${process.env.CAPTURE}/${apparence}-${tel ? 'tel' : 'pc'}.png` }); }
    if (apparence === 'epure') {
      const g = await dire('gras'); check(await g.locator('.rg-carte').count() === 3 && /Mon avis/.test(await g.locator('.body > h3').textContent()) && await g.locator('.body > p').last().textContent() === 'Le train.', `${nom} : les titres en gras marchent, la suite reste dessous`);
      for (const [t, h] of [['etapes', 3], ['deux', 2], ['code', 3]]) { const r = await dire(t); check(await r.locator('.rg-carte').count() === 0 && await r.locator('.body h4').count() === h, `${nom} : « ${t} » reste un texte normal`); }
    }
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !err.length, `${nom} : aucun débordement, aucune erreur`, err.join(' | ')); await ctx.close();
  };
  try { await Promise.all([essai(true, 'epure'), essai(false, 'epure'), essai(true, 'azur'), essai(true, 'messagerie')]); } catch (e) { ko++; console.log(`  ✗ ${e.message.split('\n').slice(0, 4).join(' ')}`); }
  await b.close(); s.close(); fs.rmSync(sortie, { force: true }); console.log(`${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
})();
