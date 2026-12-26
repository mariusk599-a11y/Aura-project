// Notifications : rien sans appui, abonnement gardé côté serveur, échec dit, coupure réelle, et le programme n'annonce aucun contenu.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const dist = path.resolve(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'application/javascript' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0], f = path.join(dist, p === '/' ? 'index.html' : p), ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.writeHead(ok ? 200 : 404, { 'Content-Type': types[path.extname(f)] || 'text/plain' }); r.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: 'a@exemple.org', is_anonymous: false, aud: 'authenticated', role: 'authenticated' };
srv.listen(4293, async () => {
  const b = await chromium.launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' }), p = await c.newPage(), appels = [], errors = []; let cle = null; p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(e.message));
    // Le service de notification du navigateur n'existe pas ici : seul son abonnement est simulé.
    await p.addInitScript(() => { let s = null; window.Notification = class { static permission = 'default'; static async requestPermission() { window.demandes = (window.demandes ?? 0) + 1; return Notification.permission = window.reponse ?? 'granted'; } };
      PushManager.prototype.getSubscription = async () => s; PushManager.prototype.subscribe = async (o) => { window.options = { visible: o.userVisibleOnly, cle: o.applicationServerKey.length }; return s = { endpoint: 'https://fcm.googleapis.com/fcm/send/essai', unsubscribe: async () => { s = null; return true; } }; }; });
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.route('**/functions/v1/**', (r) => r.fulfill({ json: {} }));
    await p.route('**/rest/v1/**', (r) => { const u = r.request().url(), m = /rpc\/(aura_push_publique|aura_appareil_\w+)/.exec(u); if (m) { appels.push([m[1], r.request().postDataJSON()?.p_adresse]); return r.fulfill({ json: m[1] === 'aura_push_publique' ? cle : null }); } return r.fulfill({ json: [] }); });
    await p.goto('http://localhost:4293/'); await p.waitForTimeout(1200);
    await p.click('#tabbar [data-tab="tools"]'); await p.waitForTimeout(300); await p.click('#drawer [data-panel="taches"]'); await p.waitForSelector('[data-t="activer"]');
    check(!(await p.evaluate(() => window.demandes)) && !appels.length && !(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)), 'rien n’est demandé avant un appui'); if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE });
    await p.click('[data-t="activer"]'); await p.waitForFunction(() => /pas encore prêtes/.test(document.querySelector('#toast').textContent)); check(await p.isEnabled('[data-t="activer"]'), 'serveur pas prêt : c’est dit, le bouton reste');
    cle = 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'; await p.click('[data-t="activer"]'); await p.waitForSelector('[data-t="couper"]');
    check(appels.some((x) => x[0] === 'aura_appareil_poser' && x[1].endsWith('/essai')) && JSON.stringify(await p.evaluate(() => window.options)) === '{"visible":true,"cle":65}', 'appareil enregistré avec la bonne clé');
    check(/sw\.js$/.test(await p.evaluate(async () => (await navigator.serviceWorker.getRegistration('/')).active.scriptURL)), 'programme de notification en place');
    await p.click('[data-t="couper"]'); await p.waitForSelector('[data-t="activer"]'); check(appels.at(-1)[0] === 'aura_appareil_retirer', 'coupées : appareil retiré du serveur');
    await p.evaluate(() => { window.reponse = 'denied'; }); await p.click('[data-t="activer"]'); await p.waitForFunction(() => /refusées/.test(document.querySelector('#toast').textContent)); check(true, 'refus dit clairement');
    const sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8'); check(!/\.data|fetch|caches/.test(sw) && /showNotification/.test(sw), 'aucun contenu lu, aucun fichier gardé');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !errors.length, `rien ne dépasse, aucune erreur ${errors.join(' ')}`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
