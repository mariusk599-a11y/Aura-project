// Défilement : l'écran reste où la personne lit. Le message envoyé se pose en haut, la réponse s'écrit dessous sans rien déplacer ; deux flèches sur le côté.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const racine = path.join(__dirname, '..'), sortie = path.join(racine, 'dist', 'aura-test-defil.html');
execFileSync('node', ['build.mjs'], { cwd: racine, env: { ...process.env, AURA_SUPABASE_URL: 'https://essai.supabase.co', AURA_SUPABASE_KEY: 'sb_publishable_essai', AURA_OUT: sortie } });
let ok = 0, ko = 0; const check = (c, t, d = '') => { c ? ok++ : ko++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : ` (${d})`}`); };
(async () => {
  const s = http.createServer((q, r) => { if (q.url !== '/') { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(sortie)); }).listen(0), port = s.address().port;
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), err = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => err.push(e.message));
  const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} };
  const code = Array.from({ length: 80 }, (_, i) => `<p class="ligne-${i}">Ligne ${i}</p>`).join('\n'), longue = Array.from({ length: 30 }, (_, i) => `Paragraphe ${i} de la réponse.`).join('\n\n');
  const reponses = [longue, `Voici le fichier.\n\n\`\`\`html\n${code}\n\`\`\`\n\nDites-moi si cela convient.`, longue, longue]; let n = 0;
  await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
  await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
  await ctx.route('**/functions/v1/**', async (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 204 }); if (!r.request().postDataJSON?.()?.message) return r.fulfill({ json: {} });
    await new Promise((f) => setTimeout(f, 400)); const t = reponses[n++ % 4]; return r.fulfill({ contentType: 'text/event-stream', body: (t.match(/[\s\S]{1,200}/g)).map((x) => `event: delta\ndata: ${JSON.stringify({ text: x })}\n\n`).join('') + `event: done\ndata: ${JSON.stringify({ message_id: `m${n}`, conversation_id: 'c1' })}\n\n` }); });
  await p.goto(`http://localhost:${port}/`); await p.waitForSelector('#input'); await p.waitForTimeout(400);
  const reste = () => p.evaluate(() => { const t = document.querySelector('#thread'); return Math.round(t.scrollHeight - t.scrollTop - t.clientHeight); });
  let vu; const dire = async (m) => { const avant = await p.locator('.msg.assistant .msg-actions:not([hidden])').count(); await p.fill('#input', m); await p.click('#sendBtn'); await p.waitForTimeout(150); vu = await p.evaluate(() => { const r = [...document.querySelectorAll('.msg.user')].pop().getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight - 200; }); await p.waitForFunction((k) => document.querySelectorAll('.msg.assistant .msg-actions:not([hidden])').length > k, avant); await p.waitForTimeout(350); };
  const haut = async () => { await p.evaluate(() => document.querySelector('#thread').scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(150); };
  const sommet = () => p.evaluate(() => Math.round([...document.querySelectorAll('.msg.user')].pop().getBoundingClientRect().top - document.querySelector('#thread').getBoundingClientRect().top));
  await dire('Première question'); check(vu && Math.abs(await sommet() - 12) < 30 && await reste() > 200, 'la réponse se lit depuis son début, l’écran ne file pas en bas', `${await sommet()} ${await reste()}`);
  { const f = await p.evaluate(() => { const r = document.querySelector('#basBtn').getBoundingClientRect(); return innerWidth - r.right; }); check(await p.isVisible('#basBtn') && f >= 0 && f < 20, 'la flèche du bas est sur le côté droit, pas au milieu', f); }
  await haut(); check(await p.isVisible('#basBtn'), 'en haut : le bouton « Aller en bas » apparaît');
  if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}-haut.png` });
  await p.click('#basBtn'); await p.waitForTimeout(900); check(await reste() < 40 && await p.isHidden('#basBtn'), 'un toucher ramène en bas', await reste());
  await haut(); const place = await p.evaluate(() => document.querySelector('#thread').scrollTop); await dire('Donne-moi le code'); check(await p.evaluate(() => document.querySelector('#thread').scrollTop) === place && await p.locator('#basBtn.neuve').isVisible(), 'envoyé en lisant plus haut : l’écran ne bouge pas, la flèche signale la réponse');
  await p.click('#basBtn'); await p.waitForTimeout(900); check(await reste() < 40 && await p.locator('#basBtn.neuve').count() === 0, 'la flèche mène à la réponse', await reste());
  await p.click('#precBtn'); await p.waitForTimeout(900); check(Math.abs(await sommet() - 12) < 6, 'flèche du haut : mon message précédent', await sommet()); await p.click('#precBtn'); await p.waitForTimeout(900); check(await p.evaluate(() => { const r = document.querySelector('.msg.user').getBoundingClientRect(); return r.top > 0 && r.top < 200; }) && await p.isHidden('#precBtn'), 'puis celui d’avant ; plus rien au-dessus : la flèche disparaît');
  if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}-code.png` });
  const fig = p.locator('figure.code').last(), taille = () => fig.evaluate((f) => { const c = f.querySelector('pre'); return { h: c.clientHeight, total: c.scrollHeight, y: getComputedStyle(c).overflowY }; });
  let t = await taille(); check(t.h <= 200 && t.y === 'hidden', 'un long code reste replié', JSON.stringify(t));
  await fig.locator('[data-act="deplier-code"]').click(); t = await taille(); check(t.total - t.h < 2 && /Replier/.test(await fig.textContent()), 'ouvert : tout le code est visible, sans zone qui bloque le doigt', JSON.stringify(t));
  await fig.locator('[data-act="deplier-code"]').click(); t = await taille(); check(t.h <= 200, 'le code se replie', t.h);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement');
  // Remonter pendant la réponse : on n'est pas ramené de force.
  const lit = await p.evaluate(async () => { const t = document.querySelector('#thread'); t.scrollTo({ top: 50, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 120)); document.querySelector('#messages').insertAdjacentHTML('beforeend', '<li class="msg assistant"><div class="body">Suite</div></li>'); await new Promise((r) => setTimeout(r, 200)); return t.scrollTop; });
  check(lit === 50, 'lecture en haut : l’écran ne bouge pas tout seul', lit);
  check(!err.length, 'aucune erreur JavaScript', err.join(' | '));
  await b.close(); s.close(); fs.rmSync(sortie, { force: true }); console.log(`${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
})();
