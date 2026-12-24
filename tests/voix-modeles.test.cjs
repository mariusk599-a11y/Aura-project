// Choix de la voix et du modèle, sur un écran de téléphone. Serveur et voix simulés.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
const wav = (() => { const n = 1600, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b.toString('base64'); })();
const worker = `onmessage=(e)=>{const d=e.data;if(d.voiceId.includes('tom'))return postMessage({type:'error',id:d.id,message:'non'});const s=atob('${wav}'),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);postMessage({type:'audio',id:d.id,wav:new Blob([u],{type:'audio/wav'})});}`;
const srv = http.createServer((q, r) => { if (q.url === '/voix/worker.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(worker); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
const LISTE = [['nemotron-3-ultra', 'Nemotron 3 Ultra', 'Raisonnement, questions complexes', 'N’écrivez rien de personnel.'], ['panne', 'Nemotron 3.5 Super VL', 'Usage général', ''], ['x', '<img src=x>', 'Piège', '']].map(([id, nom, description, note]) => ({ id, nom, description, note, payant: false }));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4232, async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), p = await ctx.newPage(), errors = [], envois = []; p.on('pageerror', (e) => errors.push(e.message));
    await ctx.addInitScript(() => {
      window.dits = []; window.vitesses = []; window.joues = 0; class U { constructor(t) { this.text = t; } } window.SpeechSynthesisUtterance = U;
      const v = [['Amélie', 'fr-CA', true], ['Google français', 'fr-FR', false], ['Thomas <b>', 'fr-FR', true], ['Samantha', 'en-US', true], ['Karen', 'en-AU', true]].map(([name, lang, localService]) => ({ name, lang, localService }));
      const f = { getVoices: () => v, speak: (u) => { window.vitesses.push(u.rate); window.dits.push([u.text, u.voice?.name]); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); }, cancel() {}, addEventListener() {}, removeEventListener() {}, resume() {}, pause() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: f }); const j = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.joues++; return j.call(this); };
    });
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/functions/v1/**', (r) => { if (r.request().method() === 'GET') return r.request().url().includes('modeles=1') ? r.fulfill({ json: { modeles: LISTE } }) : r.fulfill({ status: 204 }); if (r.request().url().includes('aura-fiches')) envois.push(r.request().postDataJSON()); return r.fulfill({ contentType: 'text/event-stream', body: 'event: delta\ndata: {"text":"Le ciel est bleu. Il est grand."}\n\nevent: done\ndata: ' + JSON.stringify({ message_id: 'm1', ...(envois.at(-1)?.modele ? { choix: { nom: 'Nemotron 3 Ultra', repondu: envois.at(-1).modele !== 'panne' } } : {}) }) + '\n\n' }); });
    await p.goto('http://localhost:4232/'); await p.waitForTimeout(1000);
    const photo = async (n) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${n}.png` }); }, demander = async () => { const n = await p.locator('[data-act="listen"]').count(); await p.fill('#input', 'Pourquoi le ciel est bleu ?'); await p.click('#sendBtn'); await p.waitForFunction((k) => document.querySelectorAll('[data-act="listen"]').length > k, n); return envois.at(-1); };
    const modele = async (id) => { await p.click('#modelBtn'); await p.check(`.feuille input[value="${id}"]`); }, fermer = async () => { await p.click('.feuille [data-fin]'); await p.waitForSelector('.feuille', { state: 'detached' }); };
    check(await p.textContent('#modelBtn b') === 'Auto' && !(await p.locator('select#modelPick').count()), 'un vrai bouton « Modèle : Auto »'); await photo('accueil');
    let e = await demander(); check(!('allure' in e) && e.model_id === null, 'Auto : rien n’est imposé');
    await p.click('#modelBtn'); check(await p.locator('.feuille .choix').count() === 4 && !(await p.locator('.feuille img').count()), 'la feuille montre Auto et les modèles de la console, sans code piégé'); await fermer();
    await modele('nemotron-3-ultra'); check(/personnel/.test(await p.textContent('.feuille .choix-note')), 'le conseil de confidentialité s’affiche'); await photo('modeles'); await fermer();
    check(await p.textContent('#modelBtn b') === 'Nemotron 3 Ultra', 'le bouton montre le modèle choisi'); e = await demander(); check(e.modele === 'nemotron-3-ultra' && e.model_id === null, 'le modèle choisi part au serveur');
    check(/Réponse de Nemotron 3 Ultra/.test(await p.textContent('#messages')), 'la réponse dit quel modèle a répondu'); await modele('panne'); await fermer(); await demander(); check(/n’était pas disponible/.test(await p.textContent('#messages')), 'un remplacement est annoncé');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement'); await p.reload(); await p.waitForTimeout(900); check(await p.textContent('#modelBtn b') === 'Nemotron 3.5 Super VL', 'le modèle choisi est gardé');
    const reglages = async () => { await p.click('#voixBtn'); await p.waitForSelector('.feuille .choix'); };
    await reglages(); const ici = p.locator('.feuille [role="radiogroup"]').first(); check((await ici.locator('.choix').count()) === 8 && !(await p.locator('.feuille .choix b').count()), 'bouton « Voix » : automatique, 3 du téléphone, 4 naturelles pour le français'); await photo('voix');
    check(/France/.test(await ici.locator('.choix').nth(1).textContent()) && /Canada/.test(await ici.locator('.choix').nth(3).textContent()), 'France avant Canada');
    check((await p.locator('.voix-continent').evaluateAll((l) => l.map((x) => x.dataset.continent).join())) === 'Afrique,Amériques,Asie,Moyen-Orient,Europe,Océanie', 'voix du monde rangées par continent, Océanie comprise (voix du téléphone)');
    await p.click('[data-continent="Asie"] summary'); check(await p.locator('[data-continent="Asie"] .voix-ligne:visible').count() >= 12, 'l’Asie s’ouvre'); await photo('voix-asie');
    await p.evaluate(() => { window.joues = 0; }); await p.click('[data-lire="aura:hi_IN-rohan-medium"]'); await p.waitForTimeout(500); check(await p.evaluate(() => window.joues > 0 && !localStorage.getItem('aura-voix')), '▶ fait entendre une voix sans la choisir');
    await p.check('.feuille input[value="aura:hi_IN-rohan-medium"]'); check(await p.evaluate(() => localStorage.getItem('aura-voix')) === '{"hi":"aura:hi_IN-rohan-medium"}' && await p.textContent('#voixBtn b') === 'Automatique', 'une voix hindi ne change pas la voix du français');
    await p.click('[data-lire="aura:fr_FR-tom-medium"]'); await p.waitForTimeout(400); check(await p.textContent('[data-lire="aura:fr_FR-tom-medium"]') === 'Échec' && !(await p.evaluate(() => window.dits.length)), 'voix impossible à charger : c’est dit, sans faire entendre une autre voix');
    await p.click('[data-voix-auto]'); check(await p.evaluate(() => localStorage.getItem('aura-voix')) === null, 'tout remettre en automatique');
    await p.locator('[data-vitesse]').fill('1.3'); await p.click('[data-lire="tel:Amélie"]'); await p.waitForTimeout(150); check(await p.evaluate(() => Math.abs(window.vitesses.at(-1) - 1.326) < 0.001), 'la vitesse choisie s’applique');
    check(await p.evaluate(() => document.querySelector('.feuille').scrollWidth <= innerWidth), 'feuille des voix sans débordement'); await p.locator('[data-vitesse]').fill('1');
    await p.check('.feuille input[value="tel:Amélie"]'); await p.waitForTimeout(100); check(await p.evaluate(() => window.dits.at(-1)?.[1]) === 'Amélie', 'la voix choisie se présente aussitôt');
    check(!(await p.locator('#voixLangue').count()), 'aucune langue à choisir'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.fill('#input', 'Why is the sky blue? Please explain it to me.'); await p.click('#sendBtn'); await p.waitForSelector('[data-act="listen"]'); await reglages(); check(/Samantha/.test(await ici.textContent()) && !/Amélie/.test(await ici.textContent()), 'conversation en anglais : les voix anglaises arrivent toutes seules'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const lire = async () => { await demander(); await p.evaluate(() => { window.dits = []; window.joues = 0; }); await p.locator('[data-act="listen"]').last().click(); await p.waitForTimeout(900); return p.evaluate(() => [window.dits, window.joues]); };
    let [d, j] = await lire(); check(d.length === 2 && d.every((x) => x[1] === 'Amélie'), 'les réponses sont lues avec la voix choisie');
    await p.evaluate(() => localStorage.setItem('aura-voix', JSON.stringify({ fr: 'aura:fr_FR-siwis-medium' }))); await p.reload(); await p.waitForTimeout(900);
    [d, j] = await lire(); check(d.length === 0 && j === 2, `voix naturelle : deux phrases jouées, sans la voix du téléphone (${d.length}, ${j})`); check(await p.locator('[data-act="listen"]').last().getAttribute('aria-pressed') === 'false', 'la lecture se termine proprement');
    await p.evaluate(() => localStorage.setItem('aura-voix', JSON.stringify({ fr: 'aura:fr_FR-tom-medium' }))); await p.reload(); await p.waitForTimeout(900);
    [d, j] = await lire(); check(d.length === 2 && j === 0, 'voix naturelle impossible : le téléphone prend le relais'); check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
