// Pièces jointes : on reste dans la discussion, le fichier part avec le message. Serveur simulé, lecture des fichiers réelle.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const zlib = require('zlib');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
const png = (r, g, b) => { const bloc = (t, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }, h = Buffer.alloc(13); h.writeUInt32BE(64, 0); h.writeUInt32BE(64, 4); h[8] = 8; h[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', h), bloc('IDAT', zlib.deflateSync(Buffer.concat(Array(64).fill(Buffer.from([0, ...Array(64).fill([r, g, b]).flat()]))))), bloc('IEND', Buffer.alloc(0))]); };
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4232, async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), p = await ctx.newPage(), errors = [], recus = []; p.on('pageerror', (e) => errors.push(e.message)); let n = 0, notes = 0;
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/functions/v1/**', (r) => { const u = r.request().url();
      if (u.includes('aura-fiches') && r.request().method() === 'POST') { const q = r.request().postDataJSON(); recus.push(q); return r.fulfill({ contentType: 'text/event-stream', body: `event: done\ndata: ${JSON.stringify({ message_id: `m${++n}`, conversation_id: 'c1', cited: [], intent: 'conversation', suggestions: {}, final_text: `Réponse ${n}`, ...(q.images ? { vue: 'Un carré rouge.' } : {}) })}\n\n` }); }
      if (u.includes('aura-document')) { notes++; return r.fulfill({ json: { notes: 'Point important.' } }); }
      return r.fulfill({ json: {} }); });
    await p.goto('http://localhost:4232/'); await p.waitForTimeout(1000);
    const envoyer = async (t) => { const k = recus.length; if (t) await p.fill('#input', t); await p.click('#sendBtn'); await p.waitForFunction((x) => document.querySelectorAll('.msg-actions:not([hidden]) [data-act="copy"]').length > x, k, { timeout: 20000 }); return recus.at(-1); };
    const joindre = async (f) => { await p.setInputFiles('#fileInput', f); await p.waitForFunction(() => document.querySelector('.piece') && !document.querySelector('.piece[aria-busy]')); };
    await joindre({ name: 'photo.png', mimeType: 'image/png', buffer: png(200, 40, 40) });
    check(await p.isHidden('#sheet') && await p.locator('.piece img').count() === 1, 'une photo jointe reste dans la discussion, avec sa vignette');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/joindre-photo.png` });
    let q = await envoyer('Génère d’autres modèles comme celui-ci'); check(q.images?.length === 1 && /^data:image\/jpeg/.test(q.images[0]) && q.image_reference && q.attachment_name === 'photo.png', 'la photo part avec le message');
    check(await p.locator('.msg-pieces img').count() === 1 && await p.locator('.piece').count() === 0, 'elle s’affiche dans le message envoyé, la zone d’écriture est libre');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/joindre-envoye.png` });
    q = await envoyer('Merci, et quel est le sujet ?'); check(!q.images && /Un carré rouge/.test(q.attachment_text) && q.attachment_suite, 'question suivante : Aura se souvient de la photo sans la renvoyer');
    q = await envoyer('plutôt en bleu'); check(q.images?.length === 1 && q.image_reference, 'nouvelle version demandée : la photo repart');
    await joindre([{ name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('Awa Koné, comptable à Bouaké.') }, { name: 'notes.md', mimeType: 'text/markdown', buffer: Buffer.from('# Notes\nDix ans de métier.') }]);
    q = await envoyer(''); check(/comptable/.test(q.attachment_text) && /Dix ans/.test(q.attachment_text) && q.attachment_document && /Lis ce document/.test(q.message) && !q.images, 'deux documents ensemble, envoyés sans rien écrire');
    await joindre({ name: 'long.txt', mimeType: 'text/plain', buffer: Buffer.from(`${'Une ligne banale du long document.\n'.repeat(900)}Le loyer du magasin est de 85 000 francs.\n${'Encore une ligne banale.\n'.repeat(400)}`) });
    q = await envoyer('Quel est le montant du loyer du magasin ?'); check(/85 000/.test(q.attachment_text) && q.attachment_text.length <= 9000 && notes === 0, 'long document : le bon passage est retrouvé');
    q = await envoyer('Fais-moi un résumé'); check(notes > 1 && /Point important/.test(q.attachment_text), 'résumé d’un long document : lu en entier');
    await joindre({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x y z') }); await p.click('[data-clear="piece"]'); check(await p.locator('.piece').count() === 0, 'un fichier joint se retire');
    await p.setInputFiles('#fileInput', { name: 'x.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 1, 2, 0]) }); await p.waitForFunction(() => /pas encore lu/.test(document.querySelector('#toast').textContent)); check(await p.isHidden('#sheet') && await p.locator('.piece').count() === 0, 'un format inconnu est expliqué, sans quitter la discussion');
    // Sécurité : programmes déguisés, macros, e-mails piégés, archives.
    const refuse = async (f, motif) => { await p.evaluate(() => { document.querySelector('#toast').textContent = ''; }); await p.setInputFiles('#fileInput', f); await p.waitForFunction((m) => new RegExp(m).test(document.querySelector('#toast').textContent), motif, { timeout: 5000 }); return await p.locator('.piece').count() === 0; };
    const mz = Buffer.concat([Buffer.from([0x4d, 0x5a, 0x90, 0]), Buffer.alloc(200)]);
    check(await refuse({ name: 'facture.pdf.exe', mimeType: 'application/pdf', buffer: mz }, 'déguisé') && await refuse({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: mz }, 'déguisé') && await refuse({ name: 'jeu.apk', mimeType: 'application/octet-stream', buffer: Buffer.from('PK') }, 'c’est un programme'), 'un programme est refusé, même sous un nom de facture ou de photo');
    const eml = ['From: "service@paypal.com" <alerte@pirate-xyz.top>', 'Reply-To: gain@autre-boite.ru', 'Subject: =?utf-8?B?' + Buffer.from('Compte bloqué').toString('base64') + '?=', 'Authentication-Results: mx; spf=fail', 'Content-Type: multipart/mixed; boundary="B"', '', '--B', 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: quoted-printable', '', '<p>Votre compte est bloqu=C3=A9.</p><script>window.pirate=1</script><img src=3D"https://pirate-xyz.top/suivi.gif"><a href=3D"https://pirate-xyz.top/vol">https://www.paypal.com</a>', '--B', 'Content-Type: application/zip; name="facture.exe"', 'Content-Disposition: attachment; filename="facture.exe"', 'Content-Transfer-Encoding: base64', '', 'TVqQ', '--B--'].join('\r\n');
    let suivi = 0; p.on('request', (r) => { if (/pirate/.test(r.url())) suivi++; });
    await joindre({ name: 'message.eml', mimeType: 'message/rfc822', buffer: Buffer.from(eml) }); q = await envoyer('C’est fiable ?'); const t = q.attachment_text;
    check(/Compte bloqué/.test(t) && /est bloqué/.test(t) && /mène à pirate-xyz\.top/.test(t) && /vient de alerte@pirate-xyz\.top/.test(t) && /gain@autre-boite\.ru/.test(t) && /ne pas ouvrir : facture\.exe/.test(t), 'e-mail piégé : vrai expéditeur, vraie adresse du lien et pièce dangereuse signalés');
    check(suivi === 0 && !(await p.evaluate(() => window.pirate)), 'rien n’est exécuté ni chargé depuis l’e-mail');
    await joindre({ name: 'ami.eml', mimeType: 'message/rfc822', buffer: Buffer.from('From: Mina <mina@example.com>\r\nSubject: Samedi\r\n\r\nOn se voit samedi à dix heures.') }); q = await envoyer('Résume'); check(/dix heures/.test(q.attachment_text) && !/Contrôle de sécurité/.test(q.attachment_text), 'un e-mail normal est lu sans fausse alerte');
    await p.evaluate(() => document.querySelector('#newChatBtn').click()); await p.fill('#input', 'Bonjour'); await p.click('#sendBtn'); await p.waitForSelector('.msg-actions:not([hidden])'); q = recus.at(-1); check(!q.attachment_text && !q.images, 'nouvelle discussion : rien n’est gardé');
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone'); check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 3).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
