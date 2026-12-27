// Écouter une réponse depuis son petit haut-parleur : un appui lit, un second arrête ; aucun réglage dans les paramètres.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4306, async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errors = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message));
    // Voix du téléphone simulée : on note ce qui est lu ; la phrase dure jusqu'à ce qu'on la termine.
    await ctx.addInitScript(() => {
      window.lus = []; window.file = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, getVoices: () => [], addEventListener() {}, cancel() { window.file = []; }, speak(u) { if (u.volume === 0) return; window.lus.push(u.text); window.file.push(u); } } });
    });
    let n = 0; const textes = ['Le marché ouvre à huit heures.', 'La pharmacie ferme à vingt heures.'];
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    // Un compte qui avait activé l'ancien réglage : rien ne doit se lire tout seul.
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/profiles') ? (/object/.test(r.request().headers().accept) ? { voice_enabled: true, is_anonymous: true } : [{ voice_enabled: true, is_anonymous: true }]) : [] }));
    await ctx.route('**/functions/v1/**', (r) => { if (!r.request().url().includes('aura-fiches') || !r.request().postData()) return r.fulfill({ json: {} }); return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: textes[n] })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${++n}`, conversation_id: 'c1' })}\n\n` }); });
    await p.goto('http://localhost:4306/'); await p.waitForTimeout(800);
    for (const [i, q] of ['À quelle heure ouvre le marché ?', 'Et la pharmacie ?'].entries()) { await p.fill('#input', q); await p.click('#sendBtn'); await p.waitForFunction((k) => document.querySelectorAll('.msg.assistant .msg-actions:not([hidden])').length > k, i); }
    await p.waitForTimeout(300); await p.evaluate(() => document.activeElement?.blur());
    check((await p.evaluate(() => window.lus.length)) === 0, 'rien ne se lit sans appui, même avec l’ancien réglage actif');
    const h = p.locator('.msg.assistant [data-act="listen"]'); const lus = () => p.evaluate(() => window.lus.join(' '));
    check(await h.count() === 2 && await h.nth(0).isVisible() && await h.nth(1).isVisible(), 'le haut-parleur est visible sous chaque réponse, anciennes comprises');
    const t = await h.nth(1).evaluate((e) => ({ l: e.offsetWidth, h: e.offsetHeight, i: e.querySelector('svg').getBoundingClientRect().width, texte: e.innerText.trim(), rang: e.parentElement.getBoundingClientRect().height })); check(t.i <= 16 && t.l <= 36 && t.h <= 40 && !t.texte && t.rang < 60, `petit logo seul, sur la ligne des autres (${JSON.stringify(t)})`);
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/repos.png` });
    await h.nth(0).tap(); await p.waitForFunction(() => window.lus.length); check(/marché ouvre/.test(await lus()) && !/pharmacie/.test(await lus()), 'un appui lit cette réponse, pas une autre');
    check(await h.nth(0).getAttribute('aria-pressed') === 'true' && await h.nth(0).getAttribute('aria-label') === 'Arrêter la lecture' && await h.nth(1).getAttribute('aria-pressed') === 'false', 'le logo devient « arrêter » pendant la lecture');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/lecture.png` });
    await h.nth(0).tap(); check(await p.evaluate(() => window.file.length) === 0 && await h.nth(0).getAttribute('aria-label') === 'Écouter', 'un second appui arrête la lecture');
    await h.nth(0).tap(); await h.nth(1).tap(); await p.waitForFunction(() => /pharmacie/.test(window.lus.join(' '))); check(await h.nth(0).getAttribute('aria-pressed') === 'false' && await h.nth(1).getAttribute('aria-pressed') === 'true' && await p.evaluate(() => window.file.every((u) => /pharmacie/.test(u.text))), 'écouter une autre réponse remplace la première');
    await p.evaluate(() => window.file.at(-1).onend()); check(await h.nth(1).getAttribute('aria-label') === 'Écouter', 'à la fin de la lecture, le haut-parleur revient');
    await h.nth(1).tap(); await p.fill('#input', ''); await p.evaluate(() => document.activeElement?.blur());
    const suite = p.locator('.msg.assistant').first().locator('[data-act="suite"]'); await p.locator('#input').tap(); await suite.tap(); check(await suite.getAttribute('aria-expanded') === 'true' && !(await p.locator('dialog[open]').count()), 'sous une ancienne réponse, « ⋯ » s’ouvre aussi du premier coup');
    check(!page0.includes('Lire les réponses à voix haute') && !page0.includes('setVoice"'), 'le réglage n’est plus dans les paramètres');
    check(!errors.length, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 3).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
