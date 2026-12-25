// Film et montage fabriqués dans la réponse, sur écran de téléphone. Serveur, images et moteur de voix simulés ; montage et enregistrement réels.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const zlib = require('zlib');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
const VOIX = `onmessage=(e)=>{const n=16000,b=new DataView(new ArrayBuffer(44+n*2)),t=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));t(0,'RIFF');b.setUint32(4,36+n*2,true);t(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,16000,true);b.setUint32(28,32000,true);b.setUint16(32,2,true);b.setUint16(34,16,true);t(36,'data');b.setUint32(40,n*2,true);for(let i=0;i<n;i++)b.setInt16(44+i*2,Math.sin(i/8)*9000,true);postMessage({type:'audio',id:e.data.id,wav:new Blob([b],{type:'audio/wav'})});};`;
const srv = http.createServer((q, r) => { const v = q.url.startsWith('/voix/worker.js'); r.writeHead(200, { 'content-type': v ? 'text/javascript' : 'text/html' }); r.end(v ? VOIX : page0); });
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
const png = (r, g, b) => { const bloc = (t, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }, h = Buffer.alloc(13); h.writeUInt32BE(64, 0); h.writeUInt32BE(64, 4); h[8] = 8; h[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', h), bloc('IDAT', zlib.deflateSync(Buffer.concat(Array(64).fill(Buffer.from([0, ...Array(64).fill([r, g, b]).flat()]))))), bloc('IEND', Buffer.alloc(0))]); };
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' }, B = '```';
const film = (o = {}) => `**Léo et la mangue**\n\nUn lionceau apprend à partager.\n\n${B}film\n${JSON.stringify({ style: 'dessin-anime-3d', duree: 7, format: '9:16', langue: 'français', auto: true, titre: 'Léo et la mangue', personnages: ['Léo'], scenes: [{ lieu: 'Savane', action: 'Léo trouve une mangue', narration: 'Léo trouve une belle mangue.', image_en: 'a lion cub' }, { lieu: 'Arbre', action: 'Il partage', narration: 'Il la partage <b>avec</b> son amie.', image_en: 'sharing' }], ...o })}\n${B}`;
const dialogue = film({ musique: 'joyeuse', narrateur: { type: 'homme', ton: 'grave', debit: 'normal' }, personnages: [{ nom: 'Léo', voix: { type: 'garcon', ton: 'normal', debit: 'normal' } }, { nom: 'Awa', voix: { type: 'femme', ton: 'normal', debit: 'lent' } }], scenes: [{ narration: 'a b c', image_en: 'a lion cub', repliques: [{ qui: 'Narrateur', texte: 'a' }, { qui: 'Léo', texte: 'b' }, { qui: 'Awa', texte: 'c' }] }] });
srv.listen(4231, async () => {
  const b = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }, args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1, acceptDownloads: true }), p = await ctx.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message));
    let reponse = '', n = 0, images = 0, refus = 0; const photos = [];
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/functions/v1/**', (r) => { const u = r.request().url();
      if (u.includes('aura-fiches')) return r.fulfill({ contentType: 'text/event-stream', body: `event: done\ndata: ${JSON.stringify({ message_id: `m${++n}`, conversation_id: 'c1', cited: [], intent: 'film', suggestions: {}, final_text: reponse })}\n\n` });
      if (u.includes('aura-production')) { if (refus === 2) { const c = r.request().postDataJSON(); if (c.action !== 'photo') return r.fulfill({ status: 429, json: { error: 'Limite atteinte : toutes les images du jour ont déjà été créées.', code: 'reserve', photos: true } }); photos.push(c); return photos.length > 1 ? r.fulfill({ status: 404, json: { error: 'Aucune', code: 'aucune' } }) : r.fulfill({ json: { image: `data:image/png;base64,${png(90, 160, 60).toString('base64')}`, id: '42', auteur: 'Awa <b>', page: 'https://pixabay.com/photos/lion-42/' } }); }
        if (refus) return r.fulfill({ status: 429, json: { error: 'Vous avez atteint la limite d’images pour aujourd’hui.' } }); images++; return r.fulfill({ json: { image: `data:image/png;base64,${png(images * 60, 90, 160).toString('base64')}` } }); }
      return r.fulfill({ json: {} }); });
    await p.addInitScript(() => { window.dits = []; const pm = Worker.prototype.postMessage; Worker.prototype.postMessage = function (d, ...r) { if (d?.voiceId) window.dits.push(d); return pm.call(this, d, ...r); }; });
    await p.goto('http://localhost:4231/'); await p.waitForTimeout(1000);
    check(await p.locator('[data-panel="studio"],[data-panel="production"],[data-cap="studio"]').count() === 0, 'les studios ne sont plus dans le menu ni sur l’accueil');
    await p.locator('[data-cap="film"]').click(); check(/dessin animé/.test(await p.inputValue('#input')) && await p.isHidden('#sheet'), 'la carte « Film » prépare une demande dans la conversation');
    const demander = async (t) => { reponse = t; const k = await p.locator('.msg-actions:not([hidden]) [data-act="copy"]').count(); await p.fill('#input', 'crée un film'); await p.click('#sendBtn'); await p.waitForFunction((x) => document.querySelectorAll('.msg-actions:not([hidden]) [data-act="copy"]').length > x, k); return p.locator('.msg-actions:not([hidden])').last().locator('xpath=ancestor::li[1]'); };
    let m = await demander(film());
    await p.waitForTimeout(300); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/film-encours.png` });
    await m.locator('video').waitFor({ timeout: 40000 }); check(images === 2, 'la vidéo se fabrique toute seule dans la réponse, une image par scène');
    const v = await m.locator('video').evaluate(async (x) => { if (!x.videoWidth) await new Promise((o) => { x.onloadeddata = o; }); return [x.videoWidth, x.videoHeight]; }); check(v[1] > v[0], `la vidéo se lit, en vertical (${v.join(' × ')})`);
    const [d] = await Promise.all([p.waitForEvent('download'), m.locator('a[download]').click()]); check(/^Léo et la mangue\.(mp4|webm)$/.test(d.suggestedFilename()) && fs.statSync(await d.path()).size > 5000, `téléchargée (${d.suggestedFilename()})`);
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/film-fini.png` });
    check(!/image_en|bloc de code/.test(await m.textContent()), 'aucun détail technique affiché');
    m = await demander(film({ auto: false })); await p.waitForTimeout(400); check(images === 2 && await m.locator('[data-film="creer"]').isVisible(), 'un scénario seul attend l’accord avant de fabriquer');
    await m.locator('summary').click(); check(await m.locator('.prod-scenes li').count() === 2 && await m.locator('.prod-scenes b').count() === 0, 'le scénario se lit, sans code injecté');
    check(await m.locator('select,textarea,input').count() === 0 && /dites-le dans la conversation/.test(await m.textContent()), 'aucun réglage dans la réponse : tout se dit dans la conversation');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/film-scenario.png` });
    await m.locator('[data-film="creer"]').click(); await m.locator('video').waitFor({ timeout: 40000 }); check(images === 2, 'mêmes images : rien n’est redessiné');
    m = await demander(dialogue); await m.locator('video').waitFor({ timeout: 40000 }); const dits = await p.evaluate(() => window.dits.slice(-3)); check(new Set(dits.map((d) => `${d.voiceId} ${d.vitesse}`)).size === 3 && new Set(dits.map((d) => d.voiceId.split('#')[0])).size === 1, `narrateur et personnages ont chacun leur voix, un seul téléchargement (${dits.map((d) => d.voiceId).join(', ')})`);
    m = await demander(film({ auto: false, scenes: [{ narration: 'Autre.', image_en: 'autre image' }] }));
    refus = 1; await m.locator('[data-film="creer"]').click(); await m.locator('[role="alert"]').waitFor(); check(/limite/.test(await m.locator('[role="alert"]').textContent()) && await m.locator('[data-film="creer"]').isVisible(), 'une limite atteinte est expliquée et l’on peut recommencer'); refus = 0;
    refus = 2; m = await demander(film({ scenes: [{ narration: 'Un.', image_en: 'neuf 1' }, { narration: 'Deux.', image_en: 'neuf 2' }] })); await m.locator('[data-film="photos"]').waitFor(); check(/personnages inventés n’y seront pas/.test(await m.textContent()), 'réserve vide : de vraies photos sont proposées, honnêtement');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/film-photos.png` });
    await m.locator('[data-film="photos"]').click(); await m.locator('video').waitFor({ timeout: 40000 }); check(photos.length === 2 && photos[0].format === '9:16' && photos[1].exclure[0] === '42', 'la vidéo se fait avec des photos, sans répéter la recherche');
    check(await m.locator('a[href="https://pixabay.com/photos/lion-42/"]').count() === 1 && /Awa <b>/.test(await m.textContent()), 'auteur et source affichés, sans code injecté'); refus = 0;
    m = await demander(`Voici.\n\n${B}film\n{"titre":"x","scenes":[]}\n${B}`); check(/mal écrit/.test(await m.textContent()), 'un scénario incomplet est signalé');
    m = await demander(`Ajoutez vos photos.\n\n${B}montage\n{}\n${B}`); await m.locator('input[type="file"]').first().setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: png(200, 40, 40) }, { name: 'b.png', mimeType: 'image/png', buffer: png(40, 200, 40) }]);
    await m.locator('.studio-clip').nth(1).waitFor(); check(true, 'le montage de ses propres photos s’ouvre dans la réponse');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/montage.png` });
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone'); check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 3).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
