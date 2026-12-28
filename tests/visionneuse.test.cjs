// Ouvrir une image ou une vidéo de la conversation en grand : appui, zoom, suivante, téléchargement, fermeture.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const DIST = path.join(__dirname, '..', 'dist'); let ok = 0, ko = 0; const check = (c, n) => { c ? ok++ : ko++; console.log(`  ${c ? '✓' : '✗'} ${n}`); };
const srv = http.createServer((q, r) => { const f = path.join(DIST, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.existsSync(f) && fs.statSync(f).isFile() ? r.end(fs.readFileSync(f)) : (r.statusCode = 404, r.end()); });
const user = { id: '1', email: null, is_anonymous: true, user_metadata: {}, app_metadata: {}, aud: 'authenticated', role: 'authenticated' };
const svg = (w, h, c) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/><circle cx="50%" cy="50%" r="${h / 4}" fill="#fff"/></svg>`;
const REPONSE = 'Voici trois directions.\n\n**1. Dégradé**\n\n![Dégradé](aura-file:u/images/a.jpg)\n\n**2. Verre**\n\n![Verre](aura-file:u/images/b.jpg)';
srv.listen(4337, async () => {
  const b = await chromium.launch();
  try {
    const c = await b.newContext({ viewport: { width: 384, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), p = await c.newPage(), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/storage/v1/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: /b\.jpg/.test(r.request().url()) ? svg(1200, 600, '#7a4bd6') : svg(1024, 1024, '#17495a') }));
    await p.route('**/functions/v1/**', (r) => /aura-fiches/.test(r.request().url()) && r.request().method() === 'POST' ? r.fulfill({ contentType: 'text/event-stream', body: `event: done\ndata: ${JSON.stringify({ final_text: REPONSE, conversation_id: 'c1', message_id: 'm1', sources: [], intent: 'image' })}\n\n` }) : r.fulfill({ status: 204 }));
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.goto('http://localhost:4337/'); await p.waitForSelector('#input'); await p.waitForTimeout(700);
    const photo = async (n) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${n}.png` }); }, ouverte = () => p.locator('dialog.visionneuse[open]').count();
    // Une photo et une vidéo envoyées par la personne, deux images créées par Aura.
    const png = await p.evaluate(() => { const k = document.createElement('canvas'); k.width = 1600; k.height = 900; const g = k.getContext('2d'); g.fillStyle = '#c0572b'; g.fillRect(0, 0, 1600, 900); return k.toDataURL('image/png').split(',')[1]; });
    await p.setInputFiles('#fileInput', { name: 'marche.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForTimeout(700);
    await p.fill('#input', 'Montre-moi ces interfaces'); await p.click('#sendBtn'); await p.waitForSelector('.gen-img img[src]', { timeout: 15000 }); await p.waitForTimeout(500);
    check(await p.locator('.gen-img img[src]').count() === 2 && await p.locator('.gen-img figcaption', { hasText: 'Image créée par Aura' }).count() === 2, 'deux images, chacune dite « créée par Aura »');
    check(await p.evaluate(() => { const i = document.querySelectorAll('.gen-img img')[1]; return i.offsetWidth > i.offsetHeight * 1.8; }), 'une image large garde sa forme dans la discussion'); await photo('vis-discussion');
    await p.locator('.gen-img img').first().tap(); await p.waitForTimeout(300); check(await ouverte() === 1, 'un appui ouvre l’image en grand'); await photo('vis-grand');
    check(await p.evaluate(() => { const d = document.querySelector('.visionneuse').getBoundingClientRect(), i = document.querySelector('.vis-zone img').getBoundingClientRect(); return d.width === innerWidth && d.height === innerHeight && i.width >= innerWidth * .95 && i.right <= innerWidth + 1; }), 'elle occupe tout l’écran sans déborder');
    check(await p.locator('.vis-rang').innerText() === '2 sur 3', 'elle indique sa place parmi les images de la discussion');
    const large = () => p.evaluate(() => document.querySelector('.vis-zone img').getBoundingClientRect().width), base = await large();
    await p.click('[data-v="plus"]'); check(await large() > base * 1.4, '« agrandir » zoome'); await p.click('[data-v="moins"]'); check(Math.abs(await large() - base) < 2, '« réduire » revient');
    await p.locator('.vis-zone').tap(); await p.waitForTimeout(60); await p.locator('.vis-zone').tap(); check(await large() > base * 2, 'deux appuis zooment'); await photo('vis-zoom'); await p.waitForTimeout(400);
    await p.locator('.vis-zone').tap(); await p.waitForTimeout(60); await p.locator('.vis-zone').tap(); check(Math.abs(await large() - base) < 2, 'deux autres appuis reviennent');
    const cdp = await c.newCDPSession(p), doigts = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
    await doigts('touchStart', [[170, 400], [214, 400]]); for (const k of [20, 50, 80]) await doigts('touchMove', [[170 - k, 400], [214 + k, 400]]); await doigts('touchEnd', []); check(await large() > base * 1.8, `deux doigts écartés zooment (${Math.round(base)} → ${Math.round(await large())})`);
    await p.click('[data-v="apres"]'); await p.waitForTimeout(150); check(await p.locator('.vis-nom').innerText() === 'Verre', '« suivante » montre l’autre image'); await photo('vis-suivante');
    await doigts('touchStart', [[90, 400]]); for (const x of [150, 220, 290]) await doigts('touchMove', [[x, 402]]); await doigts('touchEnd', []); await p.waitForTimeout(150); check(await p.locator('.vis-nom').innerText() === 'Dégradé', 'glisser vers la droite revient à la précédente');
    const [t] = await Promise.all([p.waitForEvent('download'), p.click('[data-v="garder"]')]); check(/^aura-image\./.test(t.suggestedFilename()), 'la flèche télécharge l’image');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); check(await ouverte() === 0, 'Échap (ou Retour) la ferme');
    await p.locator('.msg-pieces img').tap(); await p.waitForTimeout(300); check(await ouverte() === 1 && await p.evaluate(() => document.querySelector('.vis-zone img').naturalWidth) === 1600, 'ma photo envoyée s’ouvre en pleine qualité'); await p.click('[data-v="fermer"]'); check(await ouverte() === 0, 'la croix ferme');
    await p.locator('.gen-img img').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200); check(await ouverte() === 1, 'au clavier, Entrée ouvre'); await p.keyboard.press('Escape');
    // Une vidéo partagée se voit dans le message et s’ouvre avec ses commandes.
    await p.setInputFiles('#fileInput', { name: 'essai.mp4', mimeType: 'video/mp4', buffer: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(3000)]) });
    await p.waitForTimeout(900); const prete = await p.locator('.ctx.piece:not([aria-busy])').count();
    if (prete) { await p.fill('#input', 'Que dit cette vidéo ?'); await p.click('#sendBtn'); await p.waitForTimeout(900); }
    check(prete && await p.locator('.msg-pieces video').count() === 1, 'la vidéo envoyée se voit dans le message');
    if (await p.locator('.msg-pieces video').count()) { await p.locator('.msg-pieces video').tap(); await p.waitForTimeout(250); check(await p.locator('.vis-zone video[controls]').count() === 1, 'un appui l’ouvre en grand, avec ses commandes'); await p.click('[data-v="fermer"]'); }
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement'); check(!erreurs.length, `aucune erreur JavaScript ${erreurs[0] ?? ''}`);
  } catch (e) { ko++; console.log('  ✗', e.message); }
  await b.close(); srv.close(); console.log(`${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
});
