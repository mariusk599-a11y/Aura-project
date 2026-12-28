// Chaque apparence doit garder TOUTES les fonctions : écrire, parler, joindre, créer, outils, menu, réglages, sur téléphone et ordinateur. Serveur simulé.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const D = path.resolve(__dirname, '..', 'dist');
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(D, u.startsWith('/assets/') ? u : 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.webp') ? 'image/webp' : 'text/html' }); r.end(fs.readFileSync(f)); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated', user_metadata: {} };
const PORT = Number(process.env.PORT) || 4271;
srv.listen(PORT, async () => {
  const { APPARENCES } = await import('../web/src/apparences.js'); const { format: formatDe } = await import('../web/src/formats.js');
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ouvrir = async (id, vue = { width: 360, height: 740 }, init) => {
    const ctx = await b.newContext({ viewport: vue, permissions: ['microphone'], hasTouch: vue.width < 700 }), p = await ctx.newPage(), errors = [], recus = []; p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (/Content Security|décor/i.test(m.text())) errors.push(m.text()); });
    if (init) await ctx.addInitScript(init);
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/rest/v1/**', (r) => (/app_settings\?key=eq.apparence/.test(r.request().url()) && id === null ? r.abort() : r.fulfill({ json: /app_settings/.test(r.request().url()) && id ? [{ key: 'apparence', value: id }] : [] })));
    await ctx.route('**/functions/v1/**', (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 204 }); const j = r.request().postDataJSON?.() ?? {}; if (!j.message) return r.fulfill({ json: {} }); recus.push(j);
      return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: 'Voici **la réponse**.' })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${recus.length}`, conversation_id: 'c1' })}\n\n` }); });
    await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction((x) => document.documentElement.dataset.apparence === x && !document.documentElement.classList.contains('visage-attente'), id || 'actuelle'); await p.waitForTimeout(300);
    return { ctx, p, errors, recus };
  };
  const large = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  const vus = (p, l) => p.evaluate((l) => l.filter((s) => { const e = document.querySelector(s); if (!e) return true; const r = e.getBoundingClientRect(); return !r.width || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), l);

  const complet = async (a) => {
    const neuf = a.id !== 'actuelle', dire = (ok, m) => check(ok, `${a.nom} : ${m}`);
    const { ctx, p, errors, recus } = await ouvrir(a.id);
    try {
      let absents = await vus(p, ['#menuBtn', '#newChatBtn', '#input', '#micBtn', '#oralBtn', neuf ? '#plusBtn' : '#attachBtn']);
      dire(!absents.length && !(await large(p)), `accueil complet, rien ne déborde${absents.length ? ` (${absents})` : ''}`);
      if (a.scene) dire(await p.locator('#decor.pret').count() === 1 && await p.evaluate(async () => { const c = document.querySelector('#decor'), g = c.getContext('webgl'); return new Promise((ok) => requestAnimationFrame(() => { ok(!g.isContextLost() && c.width > 300); })); }), 'décor dessiné par la carte graphique');
      // Parler
      await p.click('#oralBtn'); await p.waitForSelector('.oral'); dire(await p.locator('.oral-sphere.pret').count() === 1, 'la conversation orale s’ouvre, avec sa sphère'); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.oral [data-fin], .oral [aria-label*="Terminer"], .oral [aria-label*="Fermer"], .oral [aria-label*="Raccrocher"]')?.click()); await p.waitForFunction(() => !document.querySelector('.oral'));
      if (neuf) {
        const plus = async (k) => { await p.click('#plusBtn'); await p.click(`dialog [data-k="${k}"]`); await p.waitForFunction(() => !document.querySelector('dialog[open]') || document.querySelector('dialog[open] [data-p], dialog[open] [type=radio]')); };
        await p.click('#plusBtn'); dire(!(await p.evaluate(() => { const z = document.querySelector('dialog .feuille-corps'); return z.scrollWidth > z.clientWidth + 1; })), 'feuille « + » sans débordement');
        await p.click('dialog label:has([data-pour="webToggle"])'); dire(!(await p.isChecked('#webToggle')), 'recherche sur internet désactivée depuis « + »'); await p.click('dialog [data-fin]');
        for (const k of ['photo', 'fichier']) { const [f] = await Promise.all([p.waitForEvent('filechooser'), plus(k)]); dire(Boolean(f), `« + » ${k} ouvre le choix de fichier`); await p.waitForTimeout(k === 'photo' ? 1050 : 0); }
        await plus('cap:document'); await p.waitForFunction(() => !document.querySelector('#sheet').hidden); await p.click('#sheet .sheet-back'); await p.waitForFunction(() => document.querySelector('#sheet').hidden);
        for (const k of ['cap:image', 'cap:film', 'cap:ecrit']) { await plus(k); await p.waitForTimeout(250); const fait = await p.evaluate(() => Boolean(document.querySelector('#input').value || document.querySelector('#sheet:not([hidden])') || document.querySelector('#messages li') || /image|vidéo|film|écri|rédig|texte/i.test(document.querySelector('#input').placeholder) || document.activeElement.id === 'input')); dire(fait, `« + » ${k.slice(4)} répond`); await p.evaluate(() => { document.querySelector('#sheet:not([hidden]) .sheet-back')?.click(); document.querySelector('#newChatBtn').click(); }); await p.fill('#input', ''); }
        await p.click('#plusBtn'); await p.click('dialog [data-k="outils"]'); const outils = await p.locator('dialog [data-p]').evaluateAll((l) => l.map((x) => x.dataset.p)); await p.keyboard.press('Escape'); const rates = [];
        for (const o of outils) { await p.click('#plusBtn'); await p.click('dialog [data-k="outils"]'); await p.click(`dialog [data-p="${o}"]`); if (!(await p.waitForFunction(() => !document.querySelector('#sheet').hidden && document.querySelector('#sheetBody').textContent.trim().length > 5, null, { timeout: 5000 }).catch(() => null)) || await large(p)) rates.push(o); await p.click('#sheet .sheet-back'); await p.waitForFunction(() => document.querySelector('#sheet').hidden); }
        dire(outils.length >= 11 && !rates.length, `les ${outils.length} outils s’ouvrent${rates.length ? ` sauf ${rates}` : ''}`);
        await p.click('#plusBtn'); await p.click('dialog [data-k="outils"]'); const m = p.locator('dialog [data-m]').first(), nm = await m.getAttribute('data-m'); await m.click(); dire(await p.locator(`#modes [data-mode="${nm}"][aria-pressed="true"]`).count() === 1, 'modèles d’écriture utilisables'); await p.click('#newChatBtn');
        await plus('voixBtn'); dire(await p.locator('dialog [type=radio]').count() > 1, 'choix de la voix'); await p.keyboard.press('Escape');
      }
      // Écrire : le bouton d'envoi prend la place de la voix
      await p.fill('#input', 'Bonjour Aura'); absents = await vus(p, ['#sendBtn']); dire(!absents.length, 'bouton d’envoi visible quand on écrit'); await p.click('#sendBtn'); await p.waitForSelector('.msg.assistant .msg-actions:not([hidden]) [data-act="copy"]');
      dire(/la réponse/.test(await p.textContent('.msg.assistant .body')) && recus.at(-1).message === 'Bonjour Aura' && recus.at(-1).use_web === !neuf && !(await large(p)), 'question envoyée, réponse affichée, réglages respectés');
      dire(await p.isVisible('#partagerConvBtn') && await p.isVisible('[data-act="partager"]'), 'copier et partager présents');
      await p.setInputFiles('#fileInput', { name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('Awa Koné, comptable.') }); await p.waitForFunction(() => document.querySelector('.piece') && !document.querySelector('.piece[aria-busy]')); absents = await vus(p, ['#sendBtn']);
      await p.click('#sendBtn'); await p.waitForFunction(() => document.querySelectorAll('.msg.assistant .msg-actions:not([hidden])').length === 2); dire(!absents.length && /comptable/.test(recus.at(-1).attachment_text), 'fichier joint et envoyé sans rien écrire');
      { const marges = await p.evaluate(() => ['.msg.user .bubble', '.msg.assistant .body', '.composer'].map((q) => { const r = [...document.querySelectorAll(q)].pop().getBoundingClientRect(); return Math.min(r.left, innerWidth - r.right); })); dire(marges[0] >= 20 && marges[1] >= 20 && marges[2] >= 14, `la conversation respire sur les côtés (${marges.map(Math.round)})`); }
      // Menu et réglages
      await p.click('#menuBtn'); await p.waitForSelector('#drawer:not([hidden])'); if (neuf) await p.click('#outilsBtn'); dire(await p.locator('#drawer .drawer-actions .nav-btn:visible').count() >= 11, 'menu : tous les outils'); await p.click('#drawer [data-panel="settings"]'); await p.waitForSelector('#setTaille');
      dire(await p.locator('#setLight').isVisible() === (a.theme === 'choix'), 'réglage clair ou sombre proposé seulement s’il a un effet'); await p.click('#sheet .sheet-back');
      await p.click('#newChatBtn'); dire(await p.isVisible('#welcome') && await p.locator('#messages li').count() === 0, 'nouvelle conversation');
      dire(!errors.length, `aucune erreur${errors.length ? ` (${errors[0]})` : ''}`);
    } catch (e) { check(false, `${a.nom} : ${e.message.split('\n').slice(0, 4).join(' ')}${errors[0] ? ` | ${errors[0]}` : ''}`); }
    await ctx.close();
    if (a.id === 'obsidienne') for (const [w, h] of [[360, 640], [412, 915]]) { const q = await ouvrir(a.id, { width: w, height: h }), l = q.p.locator('#welcome .cap:visible'); check(await l.count() === 4 && !(await vus(q.p, ['#hello', ...['image', 'ecrit', 'apprendre', 'document'].map((k) => `#welcome [data-cap="${k}"]`)])).length, `${a.nom} : quatre raccourcis entiers en ${w} × ${h}`); await q.p.click('#welcome [data-cap="apprendre"]'); check(await q.p.isVisible('#sheet'), `${a.nom} : un raccourci ouvre le vrai outil`); await q.ctx.close(); }
    const o = await ouvrir(a.id, { width: 1280, height: 760 }); const abs = await vus(o.p, ['#newChatBtn', '#input', '#micBtn', '#oralBtn', formatDe(a.id)?.reglages.menu === 'ferme' ? '#menuBtn' : '#drawer', neuf ? '#plusBtn' : '#attachBtn']); check(!abs.length && !(await large(o.p)) && !o.errors.length, `${a.nom} : ordinateur${abs.length ? ` (${abs})` : ''}`); await o.ctx.close();
  };
  try {
    const seul = process.argv[2], file = APPARENCES.filter((a) => !seul || a.id === seul);
    await Promise.all([0, 1, 2].map(async () => { while (file.length) await complet(file.shift()); }));
    if (!seul || seul === 'vivant') {
      // Le décor doit continuer de bouger pendant et après une conversation, même si l'appareil a peiné un moment.
      const bouge = (p) => p.evaluate(async () => { const g = document.querySelector('#decor').getContext('webgl'), f = g.drawArrays.bind(g); let n = 0; g.drawArrays = (...a) => { n++; return f(...a); }; await new Promise((r) => setTimeout(r, 1500)); g.drawArrays = f; return n; });
      for (const id of ['galaxie', 'meteo']) {
        const { ctx, p } = await ouvrir(id, { width: 300, height: 500 }); await p.fill('#input', 'Bonjour'); await p.click('#sendBtn'); await p.waitForSelector('.msg.assistant .msg-actions:not([hidden])'); await p.waitForTimeout(700);
        const n = await bouge(p); check(n > 1, `${id} : le décor bouge encore après la réponse (${n})`);
        await p.click('#newChatBtn'); await p.waitForTimeout(700); const m = await bouge(p); check(m > 1, `${id} : le décor bouge dans la conversation suivante (${m})`); await ctx.close();
      }
      { const { Decor } = await import('../web/src/decor.js'); let reprise; const st = globalThis.setTimeout; globalThis.setTimeout = (f, d) => { reprise = [f, d]; }; const d = Object.assign(Object.create(Decor.prototype), { gl: {}, reprises: 0, fixe: false }); d.reposer(); globalThis.setTimeout = st; const fige = d.fixe; reprise[0](); check(fige && !d.fixe && reprise[1] === 15000, 'appareil lent : le décor se repose puis repart'); }
      // Météo réelle : la ville du fuseau horaire est envoyée, jamais une position ; la personne peut la changer.
      { const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, timezoneId: 'Africa/Abidjan' }), p = await ctx.newPage(), villes = [], err = []; p.on('pageerror', (e) => err.push(e.message));
        await ctx.addInitScript(() => { navigator.geolocation.getCurrentPosition = () => { window.gps = 1; }; });
        await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
        await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: /app_settings/.test(r.request().url()) ? [{ key: 'apparence', value: 'meteo' }] : [] }));
        await ctx.route('**/functions/v1/**', (r) => { const j = r.request().method() === 'POST' ? r.request().postDataJSON?.() ?? {} : {}; if (!j.meteo) return r.fulfill({ status: 200, json: {} }); villes.push(j.meteo); return r.fulfill({ json: { ciel: j.meteo === 'Zzz' ? null : { lieu: j.meteo, temps: 'pluie', texte: 'pluie', degres: 24 } } }); });
        await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => /24 °C/.test(document.querySelector('#accueilMeteo').textContent)); check(villes[0] === 'Abidjan' && !(await p.evaluate(() => window.gps)), 'météo réelle : ville du fuseau horaire, sans position GPS');
        await p.click('#accueilMeteo'); await p.fill('#villeChamp', 'Zzz'); await p.click('#villeForm button'); await p.waitForFunction(() => /introuvable/.test(document.querySelector('#villeEtat').textContent)); check(await p.evaluate(() => localStorage.getItem('aura-ville')) === null, 'météo réelle : ville inconnue, message clair et rien de gardé');
        await p.fill('#villeChamp', 'Lyon'); await p.click('#villeForm button'); await p.waitForFunction(() => /^Lyon/.test(document.querySelector('#accueilMeteo').textContent) && !document.querySelector('dialog[open]')); check(!err.length, 'météo réelle : la ville se change depuis l’accueil'); await ctx.close(); }
    }
    if (!seul) {
      let s = await ouvrir(null); check(await s.p.isVisible('.hero-cta'), 'réglage illisible : apparence d’origine, rien ne casse'); await s.ctx.close();
      for (const [refus, m] of [[1, 'photos refusées une fois : redemandées, les planètes arrivent'], [99, 'photos introuvables : Aura s’affiche quand même']]) { const c = await b.newContext({ viewport: { width: 360, height: 740 } }), p = await c.newPage(); let n = 0; const err = []; p.on('pageerror', (e) => err.push(e.message)); await c.addInitScript(() => localStorage.setItem('aura-apparence-valeur', 'boule')); for (const x of ['auth/v1', 'functions/v1', 'rest/v1']) await c.route(`**/${x}/**`, (r) => r.abort()); await c.route('**/planche.webp', (r) => (++n <= refus ? r.fulfill({ status: 403, body: 'non' }) : r.continue())); await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(5000); check(n === 2 && !err.length && await p.isVisible('#input') && await p.locator('#decor.pret').count() === 1, m); await c.close(); }
      s = await ouvrir('boule', undefined, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; }); await s.p.fill('#input', 'Bonjour'); await s.p.click('#sendBtn'); await s.p.waitForSelector('.msg.assistant .msg-actions:not([hidden])'); check(!s.errors.length, 'téléphone sans carte graphique : Aura répond quand même'); await s.ctx.close();
      for (const [h, vu] of [[12, 'meteo'], [22, 'boule'], [3, 'boule']]) { const c = await b.newContext({ viewport: { width: 360, height: 740 } }), p = await c.newPage(); await c.addInitScript((x) => { Date.prototype.getHours = () => x; }, h); await c.route('**/auth/v1/**', (r) => r.abort()); await c.route('**/functions/v1/**', (r) => r.abort()); await c.route('**/rest/v1/**', (r) => r.fulfill({ json: /key=eq.apparence/.test(r.request().url()) ? [{ value: 'nuages+boule' }] : [] })); await p.goto(`http://localhost:${PORT}/`); check(Boolean(await p.waitForFunction((x) => document.documentElement.dataset.apparence === x, vu).catch(() => null)), `jour et nuit : à ${h} h, « ${vu} »`); await c.close(); }
      s = await ouvrir('actuelle', undefined, () => { HTMLCanvasElement.prototype.getContext = ((g) => function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); })(HTMLCanvasElement.prototype.getContext); }); await s.p.click('#oralBtn'); await s.p.waitForSelector('.oral'); check(await s.p.locator('.oral-sphere').count() === 0 && await s.p.evaluate(() => getComputedStyle(document.querySelector('.oral-core')).opacity !== '0') && !s.errors.length, 'assistant vocal sans carte graphique : cercle simple à la place'); await s.ctx.close();
      s = await ouvrir('actuelle'); await s.p.evaluate(() => localStorage.setItem('aura-apercu', JSON.stringify({ id: 'boule', fin: Date.now() + 60000 }))); await s.p.reload(); await s.p.waitForSelector('#apercuBarre'); check(await s.p.evaluate(() => document.documentElement.dataset.apparence === 'boule' && localStorage.getItem('aura-apparence') === 'actuelle') && !(await large(s.p)), 'essai : visible seulement dans ce navigateur'); if (process.env.CAPTURE) await s.p.screenshot({ path: `${process.env.CAPTURE}/essai.png` });
      await s.p.click('[data-quitter]'); await s.p.waitForFunction(() => document.documentElement.dataset.apparence === 'actuelle'); check(await s.p.locator('#decor').count() === 0, 'quitter l’essai : retour au modèle en ligne'); await s.ctx.close();
    }
  } catch (e) { check(false, e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
