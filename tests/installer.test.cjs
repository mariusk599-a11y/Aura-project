// Installation d'Aura : fiche d'application complète, lue par Chrome sans défaut, icônes réelles, bouton des Réglages seulement quand il sert.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0], f = path.join(dist, p === '/' ? 'index.html' : p), ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.writeHead(ok ? 200 : 404, { 'Content-Type': types[path.extname(f)] || 'text/plain' }); r.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
srv.listen(4264, async () => {
  const b = await chromium.launch();
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8')); check(m.name === 'Aura' && m.start_url === '/' && m.display === 'standalone', 'fiche : nom, départ, plein écran');
    for (const i of m.icons) { const o = fs.readFileSync(path.join(dist, i.src)); check(`${o.readUInt32BE(16)}x${o.readUInt32BE(20)}` === i.sizes, `icône ${i.sizes} ${i.purpose} : taille réelle`); }
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (e) => { if (/manifest|Content Security/i.test(e.text())) errors.push(e.text()); });
    await ctx.route('**/*.supabase.co/**', (r) => r.fulfill({ status: 500, json: {} })); await p.goto('http://localhost:4264/'); const c = await ctx.newCDPSession(p);
    const lu = await c.send('Page.getAppManifest'); check(/manifest\.webmanifest$/.test(lu.url) && !lu.errors.length && /"Aura"/.test(lu.data ?? ''), 'Chrome lit la fiche sans erreur');
    const bloque = (await c.send('Page.getInstallabilityErrors')).installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito'); check(!bloque.length, `Chrome accepte l’installation ${bloque}`);
    await p.waitForSelector('#input'); await p.waitForTimeout(500); const zone = () => p.evaluate(() => document.querySelector('#zoneInstaller')?.innerText.trim());
    await p.evaluate(() => document.querySelector('[data-panel="settings"], #drawer [data-panel="settings"]').click()); await p.waitForSelector('#setTaille'); check(await zone() === '', 'installation impossible : aucun bouton');
    const proposer = (choix) => p.evaluate((x) => { const e = new Event('beforeinstallprompt'); window.appels = 0; e.prompt = async () => { window.appels++; if (x === 'refus') throw new Error('non'); }; e.userChoice = Promise.resolve({ outcome: x }); window.dispatchEvent(e); }, choix);
    await proposer('refus'); check(/Installer Aura/.test(await zone()), 'installation possible : le bouton apparaît'); await p.click('#installerAura'); await p.waitForFunction(() => /menu ⋮/.test(document.body.innerText)); check(true, 'demande refusée par le navigateur : la marche à suivre est dite');
    await proposer('accepted'); await p.click('#installerAura'); await p.waitForFunction(() => !document.querySelector('#installerAura')); check(await p.evaluate(() => window.appels) === 1 && await zone() === '', 'installée : le bouton disparaît');
    check(!errors.length, `aucune erreur ${errors[0] ?? ''}`);
  } catch (e) { check(false, e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} échoués`); process.exit(fails ? 1 : 0);
});
