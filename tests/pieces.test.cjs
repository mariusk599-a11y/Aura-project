// Documents envoyés dans une conversation : toujours connus après un rechargement, visibles et effaçables dans « Mes fichiers ».
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4234, async () => {
  const b = await chromium.launch();
  try {
    for (const [nom, w] of [['tel', 390], ['pc', 1200]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 800 } }), p = await ctx.newPage(), errors = [], envois = [], effaces = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept());
      let pieces = [{ id: 'p1', nom: 'mon-cv.docx', created_at: '2026-12-26T04:00:00Z' }, { id: 'p2', nom: '<img src=x onerror=window.pirate=1>.pdf', created_at: '2026-12-25T04:00:00Z' }];
      await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
      await ctx.route('**/rest/v1/**', (r) => { const u = decodeURIComponent(r.request().url());
        if (u.includes('/pieces_jointes')) { if (r.request().method() === 'DELETE') { effaces.push(u); pieces = pieces.filter((x) => !u.includes(x.id)); return r.fulfill({ status: 204, body: '' }); } return r.fulfill({ json: u.includes('texte') ? [{ nom: 'mon-cv.docx', texte: 'MINA TOTO, technicienne chez TARINKOU' }] : pieces }); }
        if (u.includes('/conversations') && u.includes('updated_at')) return r.fulfill({ json: [{ id: 'c1', title: 'Mon CV', project_id: null, updated_at: '2026-12-26T04:00:00Z' }] });
        if (u.includes('/messages')) return r.fulfill({ json: [{ id: 'm0', role: 'user', content: 'Lis mon CV\n\n📎 mon-cv.docx', status: 'complete', sources: [] }, { id: 'm1', role: 'assistant', content: 'Bien reçu.', status: 'complete', sources: [] }] });
        return r.fulfill({ json: [] }); });
      await ctx.route('**/functions/v1/**', (r) => { if (!r.request().url().includes('aura-fiches') || !r.request().postData()) return r.fulfill({ json: {} }); envois.push(JSON.parse(r.request().postData())); return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: 'Oui.' })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: 'm2', conversation_id: 'c1', cited: [] })}\n\n` }); });
      await p.goto('http://localhost:4234/'); await p.waitForTimeout(900); await p.evaluate(() => [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim() === 'Mon CV')?.click()); await p.waitForSelector('.msg.assistant'); await p.waitForTimeout(300);
      await p.fill('#input', 'envoie-le en Word'); await p.click('#sendBtn'); await p.waitForFunction(() => document.querySelectorAll('.msg.assistant').length === 2);
      check(envois.at(-1)?.attachment_name === 'mon-cv.docx' && /TARINKOU/.test(envois.at(-1).attachment_text) && envois.at(-1).attachment_suite === true, `${nom} : après un rechargement, le document envoyé est toujours connu`);
      await p.evaluate(() => (document.querySelector('[data-panel="files"], [data-sheet="files"], [data-open="files"]') ?? [...document.querySelectorAll('button')].find((x) => /^(Mes f|F)ichiers$/.test(x.textContent.trim()))).click()); await p.waitForSelector('[data-piece]');
      if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/pieces-${nom}.png` });
      check(await p.locator('[data-piece]').count() === 2 && /Seul votre compte peut les voir/.test(await p.innerText('#sheetBody')) && !(await p.evaluate(() => window.pirate)), `${nom} : documents envoyés listés, nom piégé inoffensif`);
      check(await p.evaluate(() => document.documentElement.scrollWidth) <= w, `${nom} : rien ne dépasse`);
      await p.click('[data-piece="p1"]'); await p.waitForFunction(() => document.querySelectorAll('[data-piece]').length === 1); check(effaces.length === 1 && /p1/.test(effaces[0]), `${nom} : un document s’efface seul`);
      await p.evaluate(() => document.querySelector('#sheet [data-close]').click()); await p.fill('#input', 'et maintenant ?'); await p.click('#sendBtn'); await p.waitForFunction(() => document.querySelectorAll('.msg.assistant').length === 3);
      check(!envois.at(-1).attachment_text, `${nom} : effacé, le document n’est plus renvoyé`);
      check(errors.length === 0, `${nom} : aucune erreur JavaScript ${errors.join(' ')}`); await ctx.close();
    }
  } catch (e) { check(false, e.message.replace(/\s+/g, ' ').slice(0, 400)); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
