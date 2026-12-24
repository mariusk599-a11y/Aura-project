// Choix de la voix et du modèle, sur un écran de téléphone. Serveur et voix simulés.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
const wav = (() => { const n = 1600, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b.toString('base64'); })();
const worker = `onmessage=(e)=>{const d=e.data;if(d.voiceId.includes('tom'))return postMessage({type:'error',id:d.id,message:'non'});const s=atob('${wav}'),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);postMessage({type:'audio',id:d.id,wav:new Blob([u],{type:'audio/wav'})});}`;
const srv = http.createServer((q, r) => { if (q.url === '/voix/worker.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(worker); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4232, async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 }), p = await ctx.newPage(), errors = [], envois = []; p.on('pageerror', (e) => errors.push(e.message));
    await ctx.addInitScript(() => {
      window.dits = []; window.joues = 0; class U { constructor(t) { this.text = t; } } window.SpeechSynthesisUtterance = U;
      const v = [['Amélie', 'fr-CA', true], ['Google français', 'fr-FR', false], ['Thomas <b>', 'fr-FR', true], ['Samantha', 'en-US', true]].map(([name, lang, localService]) => ({ name, lang, localService }));
      const f = { getVoices: () => v, speak: (u) => { window.dits.push([u.text, u.voice?.name]); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 20); }, cancel() {}, addEventListener() {}, removeEventListener() {}, resume() {}, pause() {} };
      Object.defineProperty(window, 'speechSynthesis', { value: f }); const j = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.joues++; return j.call(this); };
    });
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/functions/v1/**', (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 204 }); if (r.request().url().includes('aura-fiches')) envois.push(r.request().postDataJSON()); return r.fulfill({ contentType: 'text/event-stream', body: 'event: delta\ndata: {"text":"Le ciel est bleu. Il est grand."}\n\nevent: done\ndata: {"message_id":"m1"}\n\n' }); });
    await p.goto('http://localhost:4232/'); await p.waitForTimeout(1000);
    const photo = async (n) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${n}.png` }); }, demander = async () => { const n = await p.locator('[data-act="listen"]').count(); await p.fill('#input', 'Pourquoi le ciel est bleu ?'); await p.click('#sendBtn'); await p.waitForFunction((k) => document.querySelectorAll('[data-act="listen"]').length > k, n); return envois.at(-1); };
    check(await p.isVisible('#modelPick') && (await p.locator('#modelPick option').count()) === 4, 'quatre choix de modèle sous la zone de texte'); await photo('modeles');
    let e = await demander(); check(!('allure' in e) && e.model_id === null, 'Auto : rien n’est imposé');
    for (const a of ['rapide', 'approfondi', 'autre']) { await p.selectOption('#modelPick', a); e = await demander(); check(e.allure === a && e.model_id === null, `« ${a} » part au serveur`); }
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'aucun débordement'); await p.reload(); await p.waitForTimeout(900); check(await p.inputValue('#modelPick') === 'autre', 'le modèle choisi est gardé');
    const reglages = async () => { await p.click('#menuBtn'); await p.click('#drawer [data-panel="settings"]'); await p.waitForSelector('#voixNom'); };
    await reglages(); check((await p.locator('#voixNom option').count()) === 6 && !(await p.locator('#voixNom b').count()), 'voix françaises : automatique, 2 naturelles, 3 du téléphone'); await p.locator('#voixNom').scrollIntoViewIfNeeded(); await photo('voix');
    await p.selectOption('#voixNom', 'tel:Amélie'); await p.waitForTimeout(100); check(await p.evaluate(() => window.dits.at(-1)?.[1]) === 'Amélie', 'la voix choisie se présente aussitôt');
    check(!(await p.locator('#voixLangue').count()), 'aucune langue à choisir'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.fill('#input', 'Why is the sky blue? Please explain it to me.'); await p.click('#sendBtn'); await p.waitForSelector('[data-act="listen"]'); await reglages(); check(/Samantha/.test(await p.textContent('#voixNom')) && !/Amélie/.test(await p.textContent('#voixNom')), 'conversation en anglais : les voix anglaises arrivent toutes seules'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const lire = async () => { await demander(); await p.evaluate(() => { window.dits = []; window.joues = 0; }); await p.locator('[data-act="listen"]').last().click(); await p.waitForTimeout(900); return p.evaluate(() => [window.dits, window.joues]); };
    let [d, j] = await lire(); check(d.length === 2 && d.every((x) => x[1] === 'Amélie'), 'les réponses sont lues avec la voix choisie');
    await p.evaluate(() => localStorage.setItem('aura-voix', JSON.stringify({ fr: 'aura:fr_FR-siwis-medium' }))); await p.reload(); await p.waitForTimeout(900);
    [d, j] = await lire(); check(d.length === 0 && j === 2, `voix naturelle : deux phrases jouées, sans la voix du téléphone (${d.length}, ${j})`); check(await p.locator('[data-act="listen"]').last().getAttribute('aria-pressed') === 'false', 'la lecture se termine proprement');
    await p.evaluate(() => localStorage.setItem('aura-voix', JSON.stringify({ fr: 'aura:fr_FR-tom-medium' }))); await p.reload(); await p.waitForTimeout(900);
    [d, j] = await lire(); check(d.length === 2 && j === 0, 'voix naturelle impossible : le téléphone prend le relais'); check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
