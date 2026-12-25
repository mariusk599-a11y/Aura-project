// Téléphone : message long replié, conversation copiée ou téléchargée en une touche (archive ouverte et contrôlée), cadre de saisie visible, lumière de présence.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFileSync } = require('child_process');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated', user_metadata: {} };
const LONG = Array.from({ length: 60 }, (_, i) => `Paragraphe ${i + 1} : une phrase assez longue pour occuper de la place à l’écran.`).join('\n\n');
const REP = '## Budget\n\n| Quoi | Prix |\n|---|---|\n| Riz | 200 |\n\nFichier `calcul.py` :\n\n```python\nprint(2 + 3)\n```\n\nEt `calcul.py` corrigé :\n\n```python\nprint(5)\n```';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const ancienne = [['user', 'Regarde ma photo\n\n📎 chat.png'], ['assistant', LONG], ['user', 'Une image ?'], ['assistant', 'Voici.\n\n![Un chat bleu](aura-file:abc12345-0000/images/chat-bleu.png)'], ['user', LONG], ['assistant', `${LONG}\n\nFin.`]].map(([role, content], i) => ({ id: `m${i}`, role, content, status: 'complete', message_sources: [] }));
const ouvrirZip = async (d) => { const z = await d.path(), dos = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-zip-')); execFileSync('python3', ['-I', '-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2])', z, dos]); const l = []; const lire = (x) => fs.readdirSync(x, { withFileTypes: true }).forEach((e) => e.isDirectory() ? lire(path.join(x, e.name)) : l.push(path.relative(dos, path.join(x, e.name)))); lire(dos); return { dos, l: l.sort() }; };
srv.listen(4251, async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1, acceptDownloads: true }), p = await ctx.newPage(), errors = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(e.message));
    let lent = 0, rep = REP;
    await ctx.addInitScript(() => { window.copies = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async (i) => { window.copies.push(await (await i[0].getType('text/plain')).text()); }, writeText: async (t) => { window.copies.push(t); } } }); });
    await ctx.route('**/rest/v1/**', (r) => { const u = r.request().url(); return r.fulfill({ json: /\/conversations/.test(u) ? [{ id: 'c1', title: 'Ancienne', project_id: null }] : /\/messages/.test(u) ? ancienne : [] }); });
    await ctx.route('**/storage/v1/**', (r) => r.fulfill({ contentType: 'image/png', body: PNG }));
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/functions/v1/**', async (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 204 }); if (lent) await new Promise((ok) => setTimeout(ok, lent)); return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: rep })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: '11111111-1111-4111-8111-111111111111', conversation_id: 'c1', suggestions: {} })}\n\n` }); });
    await p.goto('http://localhost:4251/'); await p.waitForTimeout(900);
    const photo = async (n) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${n}.png` }); };
    const large = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.querySelector('#thread').scrollWidth > document.querySelector('#thread').clientWidth + 1);
    const poser = async (t) => { const k = await p.locator('.msg.assistant .msg-actions:not([hidden]) [data-act="copy"]').count(); await p.fill('#input', t); await p.click('#sendBtn'); await p.waitForFunction((x) => document.querySelectorAll('.msg.assistant .msg-actions:not([hidden]) [data-act="copy"]').length > x, k); };
    check(await p.isHidden('#finFil'), 'accueil : pas de bouton inutile');
    for (const th of ['dark', 'light']) { const r = await p.evaluate((t) => { document.documentElement.dataset.theme = t; const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), L = (x) => { c.fillStyle = x; c.fillRect(0, 0, 1, 1); const [a, b, d] = [...c.getImageData(0, 0, 1, 1).data].map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a + .7152 * b + .0722 * d; }, z = document.querySelector('.composer'); z.style.transition = 'none'; const [h, l] = [L(getComputedStyle(z).borderTopColor), L(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())].sort((x, y) => y - x); return (h + .05) / (l + .05); }, th); check(r >= 3, `cadre de saisie visible, ${th === 'dark' ? 'nuit' : 'jour'} (${r.toFixed(2)} pour 3)`); }
    // Discussion neuve, avec un fichier envoyé
    await p.setInputFiles('#fileInput', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('mes notes') }); await p.waitForSelector('.piece:not([aria-busy])');
    lent = 700; await p.fill('#input', 'Fais un budget'); await p.click('#sendBtn'); await p.waitForTimeout(350);
    check(await p.isHidden('#finFil') && await p.evaluate(() => getComputedStyle(document.querySelector('.composer'), '::after').animationName) === 'presence', 'pendant la réponse : lumière animée, boutons de fin cachés'); await photo('presence'); lent = 0;
    await p.waitForSelector('.msg-actions:not([hidden]) [data-act="copy"]'); await p.waitForTimeout(400);
    check(await p.isVisible('#finFil') && !(await large()) && await p.evaluate(() => getComputedStyle(document.querySelector('.composer'), '::after').animationName) === 'none', 'réponse finie : boutons présents, lumière éteinte, rien ne déborde'); await photo('fin'); if (process.env.CAPTURE) { await p.evaluate(() => { const t = document.querySelector('#thread'); t.scrollTop = t.scrollHeight; }); await photo('fin-bas'); }
    check(await p.locator('.plier').count() === 0, 'messages courts : pas de « Afficher plus »');
    await p.click('[data-fil="copier"]'); await p.waitForFunction(() => window.copies.length); check(/^Vous :\nFais un budget\n\nAura :\nBudget/.test(await p.evaluate(() => window.copies.at(-1))), 'conversation copiée en une touche');
    let [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-fil="tout"]')]), z = await ouvrirZip(d);
    check(d.suggestedFilename() === 'Fais un budget.zip', `nom de l’archive (${d.suggestedFilename()})`);
    check(z.l.join('|') === ['Codes/calcul-2.py', 'Codes/calcul.py', 'Documents/Budget.xlsx', 'Fais un budget.docx', 'Fais un budget.pdf', 'Fais un budget.txt', 'Vos fichiers/notes.txt'].sort().join('|'), `contenu de l’archive (${z.l.join(', ')})`);
    check(fs.readFileSync(path.join(z.dos, 'Vos fichiers/notes.txt'), 'utf8') === 'mes notes' && /print\(2 \+ 3\)/.test(fs.readFileSync(path.join(z.dos, 'Codes/calcul.py'), 'utf8')) && fs.readFileSync(path.join(z.dos, 'Fais un budget.pdf')).subarray(0, 5).toString() === '%PDF-', 'fichiers intacts');
    rep = '## Chanson\n\n```partition\n{"titre":"Test","tempo":120,"pistes":[{"instrument":"piano","notes":"C4:1 E4:1 G4:2"}]}\n```\n\n```scene3d\n{"titre":"Cube","unite":"mm","objets":[{"forme":"cylindre","rayon":10,"hauteur":10}]}\n```\n\n' + LONG; await poser('Une chanson et un cube');
    const cree = await p.locator('[data-act="wav"], [data-act="stl"]').count(); check(cree === 2 && await p.locator('.plier').count() === 0, `réponse avec créations : elle reste entière (${cree})`);
    [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-fil="tout"]')]); z = await ouvrirZip(d); check(['Musiques/Chanson.wav', 'Musiques/Chanson.mid', 'Objets 3D/Chanson.stl'].every((x) => z.l.includes(x)), `musique et objet 3D dans l’archive (${z.l.filter((x) => /Mus|Obj/.test(x)).join(', ')})`);
    // Messages longs
    rep = LONG; await poser(LONG); const m = p.locator('.msg.user').last(), r = p.locator('.msg.assistant').last(), h = (l) => l.evaluate((e) => e.querySelector('.bubble, .body').getBoundingClientRect().height);
    check(await h(m) <= 205 && await m.locator('.plier').textContent() === 'Afficher plus', 'mon message long est replié'); check(await h(r) > 900 && await r.locator('.plier').textContent() === 'Afficher moins', 'une réponse neuve reste ouverte');
    await m.locator('.plier').click(); check(await h(m) > 900 && await m.locator('.plier').getAttribute('aria-expanded') === 'true', '« Afficher plus » ouvre tout'); await m.locator('.plier').click(); check(await h(m) <= 205, '« Afficher moins » referme');
    await r.locator('.plier').click(); check(await h(r) <= 425 && await r.evaluate((e) => { const a = e.getBoundingClientRect(), t = document.querySelector('#thread').getBoundingClientRect(); return a.bottom > t.top && a.top < t.bottom; }), 'réponse repliée : elle reste à l’écran'); await photo('replie');
    const n = await p.evaluate(() => window.copies.length); await r.locator('.body').click(); await p.waitForFunction((x) => window.copies.length > x, n); check(/Paragraphe 60/.test(await p.evaluate(() => window.copies.at(-1))), 'message replié : la copie est complète');
    // Ancienne conversation
    await p.click('#menuBtn'); await p.click('#drawer [data-conv="c1"], #drawer [data-id="c1"]'); await p.waitForFunction(() => document.querySelectorAll('#messages > .msg').length === 6); await p.waitForTimeout(400);
    const plis = await p.locator('#messages > .msg').evaluateAll((l) => l.map((e) => e.querySelector('.replie') ? 'plié' : e.querySelector('.plier') ? 'ouvert' : '-')); check(plis.join() === '-,plié,-,-,plié,ouvert', `conversation rouverte : seule la dernière réponse est ouverte (${plis})`);
    [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-fil="tout"]')]); z = await ouvrirZip(d); check(z.l.includes('Images/Un chat bleu.png') && fs.readFileSync(path.join(z.dos, 'Images/Un chat bleu.png')).equals(PNG), 'image créée dans l’archive'); await p.waitForTimeout(100); check(/visite précédente/.test(await p.locator('body').innerText()), 'fichier absent : la personne est prévenue');
    await p.click('#menuBtn'); await p.click('[data-plus="c1"]'); await p.click('[data-c="partager"]'); await photo('volet'); [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-pt="tout"]')]); z = await ouvrirZip(d); check(z.l.includes('Images/Un chat bleu.png'), 'depuis le menu, sans ouvrir la conversation');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 6).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
