// Dictée et micro muet, dans Chromium avec un faux micro et une fausse reconnaissance vocale. Serveur simulé.
// Lancer : node tests/dictee.test.cjs   (après « node build.mjs »)
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'dist', 'aura-test-dictee.html');
execFileSync('node', ['build.mjs'], { cwd: ROOT, env: { ...process.env, AURA_SUPABASE_URL: 'https://essai.supabase.co', AURA_SUPABASE_KEY: 'sb_publishable_essai', AURA_OUT: FILE } });

let passed = 0, failed = 0;
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion'); };
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** Serveur simulé : connexion, base vide, transcription et réponse d'Aura. */
function fakeServer() {
  const uid = '11111111-1111-4111-8111-111111111111', exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: uid, role: 'authenticated', exp, is_anonymous: true, aud: 'authenticated' })}.c2ln`;
  const user = { id: uid, aud: 'authenticated', role: 'authenticated', is_anonymous: true, email: '', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const calls = { media: 0, fiches: [], mediaSizes: [] };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  async function handle(route) {
    const req = route.request(), url = new URL(req.url());
    const json = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.startsWith('/auth/v1/')) return url.pathname.endsWith('/user') ? json(200, user) : json(200, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user });
    if (req.method() === 'GET' && url.pathname.startsWith('/functions/v1/')) return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });   // réveil
    if (url.pathname === '/functions/v1/aura-media') { calls.media++; const buf = req.postDataBuffer() || Buffer.alloc(0); calls.mediaSizes.push(buf.length); calls.lastMediaBody = buf.toString('latin1'); return json(200, { text: 'Ça va bien, et toi ?', language: 'french', name: 'oral.webm' }); }
    if (url.pathname === '/functions/v1/aura-fiches') {
      const body = JSON.parse(req.postData() || '{}'); calls.fiches.push(body);
      // Test de voix : deux phrases, puis le résultat.
      const phrase = (n) => `**Phrase ${n} sur 2**\n\n**« Phrase à lire numéro ${n}. »**`, lues = calls.fiches.filter((b) => b.message !== 'Teste ma voix').length;
      const dit = !calls.fiches.some((b) => b.message === 'Teste ma voix') ? 'Très bien, merci ! Et toi, ta journée ?' : lues < 2 ? `Tout entendu.\n\n${phrase(lues + 1)}` : '**Test de voix terminé.**';
      const ev = [['state', { state: 'writing' }], ['delta', { text: dit }], ['done', { message_id: '22222222-2222-4222-8222-222222222222', conversation_id: '33333333-3333-4333-8333-333333333333', cited: [], charged: 0, final_text: dit }]];
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: ev.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('') });
    }
    if (url.pathname.startsWith('/rest/v1/profiles')) return /vnd\.pgrst\.object/.test(req.headers().accept || '') ? json(200, { display_name: 'Awa', is_anonymous: true }) : json(200, [{ display_name: 'Awa' }]);
    if (url.pathname.startsWith('/rest/v1/rpc/')) return json(200, null);
    if (url.pathname.startsWith('/rest/v1/')) return /vnd\.pgrst\.object/.test(req.headers().accept || '') ? json(406, { code: 'PGRST116', message: 'aucune ligne' }) : json(200, []);
    return json(200, {});
  }
  return { handle, calls };
}


/** Fausse reconnaissance du navigateur : `suite` décrit ce qu'elle fait. Compte aussi les ouvertures du micro. */
const prepare = (suite) => {
  window.__micro = 0; const vrai = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => {
    window.__micro++;
    if (suite === 'refus') throw new DOMException('x', 'NotAllowedError');
    if (suite === 'muet' && window.__micro === 1) { const ac = new AudioContext(); return ac.createMediaStreamDestination().stream; }
    return vrai(c);
  };
  delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
  Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: ['absente', 'refus', 'muet'].includes(suite) ? undefined : class {
    start() { setTimeout(() => {
      if (suite === 'marche') { this.onresult?.({ resultIndex: 0, results: [[{ transcript: 'Bonjour' }]] }); this.onresult?.({ resultIndex: 0, results: [[{ transcript: 'Bonjour Aura' }]] }); }
      else this.onerror?.({ error: suite });
      this.onend?.();
    }, 200); }
    stop() { this.onend?.(); } abort() { this.onend?.(); }
  } });
};
async function scenario(name, suite, agir) {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.join(ROOT, 'tests', 'fixtures', 'oral-immediat-faible.wav')}`, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], locale: 'fr-FR' });
  const srv = fakeServer(); await ctx.route('https://essai.supabase.co/**', srv.handle); await ctx.route('https://huggingface.co/**', (r) => r.abort());
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); await page.addInitScript(prepare, suite);
  const attendre = async (f, quoi, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return; await page.waitForTimeout(100); } throw new Error(quoi); };
  try {
    await page.goto('file://' + FILE); await page.waitForSelector('#micBtn'); await page.waitForTimeout(800);
    await agir(page, srv.calls, attendre);
    assert(!errors.length, `erreurs JavaScript : ${errors.join(' | ')}`); passed++; console.log('  ✓', name);
  } catch (e) { failed++; console.log('  ✗', name, '\n     ', e.message); } finally { await browser.close(); }
}
const micro = (page) => page.evaluate(() => window.__micro);
const repos = (page) => page.evaluate(() => document.querySelector('#micBtn').getAttribute('aria-pressed') === 'false');

(async () => {
  console.log('Dictée et micro muet');
  await Promise.all([
    scenario('message vocal : le micro reste allumé malgré les silences, et s’arrête quand on le touche', 'marche', async (page, calls, attendre) => {
      await page.click('#micBtn'); await page.waitForTimeout(17000);
      assert(!await repos(page) && calls.media === 0, 'le micro s’est coupé tout seul');
      assert(/^0:1\d$/.test(await page.textContent('#recTime')), 'durée non affichée'); assert(!/Prenez votre temps/.test(await page.evaluate(() => document.body.innerText)), 'message inutile affiché'); assert(await micro(page) === 1, 'le micro a été ouvert deux fois');
      await page.click('#micBtn'); await attendre(() => page.evaluate(() => document.querySelector('#input').value), 'texte non affiché'); await page.waitForTimeout(500);
      assert(calls.media === 1 && calls.fiches.length === 0, 'message envoyé sans l’accord de la personne'); assert(await page.inputValue('#input') === 'Ça va bien, et toi ?', 'texte dicté absent');
      await page.fill('#input', 'Ça va très bien'); await page.click('#sendBtn'); await attendre(() => calls.fiches.length, 'rien envoyé'); assert(calls.fiches[0].message === 'Ça va très bien', 'correction perdue'); assert(await repos(page), 'le micro reste allumé');
      assert(await page.evaluate(() => !document.querySelector('[data-act="save-doc"]')), 'une réponse courte propose encore d’être gardée');
    }),
    scenario('le micro réagit tout de suite : barre affichée, traits qui suivent la voix, annulation sans envoi', 'marche', async (page, calls, attendre) => {
      const t = Date.now(); await page.click('#micBtn'); await page.waitForSelector('#recBar:not([hidden])', { timeout: 1000 }); assert(Date.now() - t < 1500, 'barre trop lente');
      await attendre(() => page.evaluate(() => Math.max(...[...document.querySelectorAll('#recWave i')].map((i) => parseFloat(i.style.height) || 0)) > 25), 'les traits ne suivent pas la voix');
      if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE + '-dictee.png' });
      await page.click('#recCancel'); await page.waitForTimeout(800);
      assert(calls.media === 0 && calls.fiches.length === 0, 'message envoyé malgré l’annulation'); assert(await page.isVisible('#input') && await repos(page), 'zone de texte non rétablie');
    }),
    scenario('la flèche termine le message vocal, puis envoie ; le texte déjà écrit est gardé', 'marche', async (page, calls, attendre) => {
      await page.fill('#input', 'Bonjour.'); await page.click('#micBtn'); await page.waitForTimeout(1500); await page.click('#sendBtn'); await attendre(async () => /toi/.test(await page.inputValue('#input')), 'texte non affiché'); assert(calls.fiches.length === 0, 'envoyé trop tôt');
      await page.click('#sendBtn'); await attendre(() => calls.fiches.length, 'rien envoyé'); assert(calls.fiches[0].message === 'Bonjour. Ça va bien, et toi ?', calls.fiches[0].message);
      assert(calls.media === 1 && calls.fiches.length === 1, 'envoi incorrect'); assert(/name="usuelles"\r\n\r\nfr/.test(calls.lastMediaBody), 'langue du téléphone non transmise');
    }),
    scenario('sans enregistreur : la reconnaissance du téléphone est seule à utiliser le micro', 'marche', async (page, calls, attendre) => {
      await page.evaluate(() => { delete window.MediaRecorder; window.MediaRecorder = undefined; });
      await page.click('#micBtn'); await attendre(async () => await page.inputValue('#input') === 'Bonjour Aura', 'texte non affiché'); await page.click('#sendBtn'); await attendre(() => calls.fiches.length, 'rien envoyé');
      assert(calls.fiches[0].message === 'Bonjour Aura', `texte : ${calls.fiches[0].message}`); assert(await micro(page) === 0, 'micro ouvert deux fois');
    }),
    scenario('micro refusé : message clair et bouton remis au repos', 'refus', async (page, calls, attendre) => {
      await page.click('#micBtn'); await attendre(() => page.evaluate(() => /Micro refusé/.test(document.body.innerText)), 'aucun message'); assert(await repos(page), 'le micro reste allumé');
    }),
    scenario('test de voix : un seul toucher, le micro s’arrête seul, la phrase suivante s’écoute, rien n’est soufflé à l’écoute', 'marche', async (page, calls, attendre) => {
      await page.fill('#input', 'Teste ma voix'); await page.click('#sendBtn'); await page.waitForSelector('.msg:last-child [data-lire]');
      assert(await micro(page) === 0, 'micro ouvert avant l’accord'); assert(await page.evaluate(() => [...document.querySelectorAll('.msg:last-child .choix-action button')].map((b) => b.textContent).join()) === 'Lire la phrase,Passer,Arrêter', 'boutons');
      if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE + '-essai-voix.png' });
      await page.click('.msg:last-child [data-lire]'); await attendre(() => page.evaluate(() => /Test de voix terminé/.test(document.querySelector('.msg:last-child').textContent)), 'le test ne se termine pas seul', 45000);
      assert(calls.media === 2 && calls.fiches.length === 3 && calls.fiches[1].message === 'Ça va bien, et toi ?', `${calls.media} écoutes, ${calls.fiches.length} messages`); assert(!/name="contexte"/.test(calls.lastMediaBody), 'la phrase affichée est soufflée à l’écoute');
      await page.waitForTimeout(1500); assert(await micro(page) === 2 && await repos(page), 'micro rouvert après la fin');
      // La dictée ordinaire n'a pas changé : relue avant l'envoi, avec l'aide du contexte.
      await page.click('#micBtn'); await page.waitForTimeout(1500); await page.click('#micBtn'); await attendre(async () => /toi/.test(await page.inputValue('#input')), 'dictée ordinaire'); await page.waitForTimeout(400); assert(calls.fiches.length === 3 && /name="contexte"/.test(calls.lastMediaBody), 'dictée ordinaire modifiée');
    }),
    scenario('conversation orale : un micro muet est rouvert et la phrase part', 'muet', async (page, calls, attendre) => {
      await page.click('#oralBtn'); await attendre(() => calls.fiches.length, 'rien envoyé'); assert(await micro(page) >= 2, 'micro non rouvert');
    }),
  ]);
  console.log(`\n${passed} réussis, ${failed} en échec.`); process.exit(failed ? 1 : 0);
})();
