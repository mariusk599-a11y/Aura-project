// Modifier un message envoyé : il s'écrit sur place et la conversation repart de là ; la barre sous les réponses reste discrète.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4303, async () => {
  const b = await chromium.launch();
  try {
    for (const [nom, w, tel] of [['tel', 390, true], ['pc', 1200, false]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 800 }, hasTouch: tel, isMobile: tel }), p = await ctx.newPage(), errors = [], envois = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message)); let n = 0, panne = false;
      await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } })); await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
      await ctx.route('**/functions/v1/**', (r) => { if (!r.request().url().includes('aura-fiches') || !r.request().postData()) return r.fulfill({ json: {} }); const c = JSON.parse(r.request().postData()); envois.push(c); if (panne) { panne = false; return r.fulfill({ contentType: 'text/event-stream', body: `event: error\ndata: ${JSON.stringify({ code: 'x', message: 'Panne' })}\n\n` }); } return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: `Réponse à : ${c.message}` })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${++n}`, conversation_id: 'c1', cited: [] })}\n\n` }); });
      const fini = (k) => p.waitForFunction((x) => document.querySelectorAll('.msg.assistant > .msg-actions:not([hidden])').length === x && !document.querySelector('#sendBtn.stop'), k), photo = async (x) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${nom}-${x}.png` }); };
      const demander = async (q, k) => { await p.fill('#input', q); await p.click('#sendBtn'); await fini(k); }, bulles = () => p.locator('.msg.user .bubble').allInnerTexts();
      await p.goto('http://localhost:4303/'); await p.waitForTimeout(900);
      await demander('Combien coûte le passeport ?', 1); await demander('Et pour un enfant ?', 2); await demander('Merci', 3); await photo('fil');
      const m = await p.evaluate(() => { const li = [...document.querySelectorAll('.msg.assistant')], v = (x) => [...x.querySelectorAll(':scope > .msg-actions > button')].filter((e) => e.offsetWidth).length, u = document.querySelector('.msg.user'); return { h: li.map((x) => x.querySelector('.msg-actions').offsetHeight), vieux: v(li[0]), der: v(li[2]), u: u.offsetHeight - u.querySelector('.bubble').offsetHeight, l: document.documentElement.scrollWidth }; });
      check(m.h.every((h) => h <= 30) && m.u <= 1 && m.l <= w, `${nom} : barre basse fine (${m.h[2]} px), rien sous mon message`); check(m.vieux === 3 && m.der >= 5, `${nom} : anciennes réponses, trois icônes (copier, écouter, « ⋯ ») ; la dernière les garde toutes`);
      const vieux = p.locator('.msg.assistant').first(); await vieux.locator('[data-act="suite"]').click(); check(await vieux.locator('[data-act="up"]').isVisible() && await vieux.locator('[data-act="tout-fil"]').last().isVisible(), `${nom} : « ⋯ » rend toutes les actions`); await vieux.locator('[data-act="suite"]').click();
      const deux = p.locator('.msg.user').nth(1); if (!tel) await deux.hover(); await deux.locator('[data-act="modifier"]').click(); await photo('edition');
      check(await p.inputValue('.edition-zone textarea') === 'Et pour un enfant ?' && /sera remplacée/.test(await p.innerText('.edition-bas')), `${nom} : le message s’écrit sur place, la suite est annoncée`);
      await p.click('.edition-non'); check((await bulles()).length === 3 && await p.locator('.edition-zone').count() === 0 && envois.length === 3, `${nom} : annuler ne change rien`);
      await p.fill('#input', 'brouillon'); if (!tel) await deux.hover(); await deux.locator('[data-act="modifier"]').click(); await p.fill('.edition-zone textarea', 'Et pour un bébé ?'); await p.click('.edition-zone [type="submit"]'); await fini(2);
      check((await bulles()).join('|') === 'Combien coûte le passeport ?|Et pour un bébé ?' && /bébé/.test(await p.locator('.msg.assistant').last().innerText()), `${nom} : la conversation repart du message modifié`);
      check(JSON.stringify(envois.at(-1).modifie) === '{"texte":"Et pour un enfant ?","rang":2}' && await p.inputValue('#input') === 'brouillon', `${nom} : le serveur sait quoi remplacer ; le brouillon est gardé`);
      await demander('Une suite', 3); check(!('modifie' in envois.at(-1)), `${nom} : un message normal ne remplace rien`);
      panne = true; await p.locator('.msg.user').last().hover(); await p.locator('.msg.user').last().locator('[data-act="modifier"]').click(); await p.fill('.edition-zone textarea', '<img src=x onerror=window.pirate=1>'); await p.click('.edition-zone [type="submit"]'); await p.click('[data-act="retry"]'); await fini(3);
      check(envois.at(-1).modifie?.texte === 'Une suite' && !(await p.evaluate(() => window.pirate)), `${nom} : « Réessayer » garde la modification ; texte piégé inoffensif`);
      check(errors.length === 0, `${nom} : aucune erreur JavaScript ${errors.join(' ')}`); await ctx.close();
    }
  } catch (e) { check(false, e.message.replace(/\s+/g, ' ').slice(0, 400)); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
