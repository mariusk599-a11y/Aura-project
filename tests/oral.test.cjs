// Tests de la conversation orale mains libres, dans Chromium avec un faux micro qui joue un enregistrement.
// Le serveur est simulé : on vérifie que le téléphone ENTEND la personne, ENVOIE sa phrase, LIT la réponse et réécoute.
// Lancer : node tests/oral.test.cjs   (après « node build.mjs »)
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'dist', 'aura-test-oral.html');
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
    if (url.pathname === '/functions/v1/aura-media') { calls.media++; const buf = req.postDataBuffer() || Buffer.alloc(0); calls.mediaSizes.push(buf.length); calls.lastMediaBody = buf.toString('latin1'); (calls.corps ??= []).push(calls.lastMediaBody); if (process.env.SONS) { const i = buf.indexOf(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])); require('node:fs').writeFileSync(`${process.env.SONS}/${Date.now()}.webm`, buf.subarray(i)); } return json(200, Array.isArray(calls.reponseMedia) ? calls.reponseMedia[Math.min(calls.media, calls.reponseMedia.length) - 1] : calls.reponseMedia ?? { text: 'Ça va bien, et toi ?', language: 'french', name: 'oral.webm' }); }
    if (url.pathname === '/functions/v1/aura-fiches') {
      const body = JSON.parse(req.postData() || '{}'); calls.fiches.push(body);
      const n = calls.fiches.length, delai = calls.delais?.[n - 1] ?? 0; if (delai) await new Promise((ok) => setTimeout(ok, delai));
      const dit = calls.reponses?.[Math.min(n, calls.reponses.length) - 1] ?? 'Très bien, merci ! Et toi, ta journée ?';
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

/** Ouvre la conversation orale avec un faux micro qui joue `wav`, puis observe les étapes. */
const aRejouer = [];
async function scenario(name, wav, check, prep, essai = 1, partage = false) {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.join(ROOT, 'tests', 'fixtures', wav)}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], locale: 'fr-FR', ...(prep?.ua ? { userAgent: prep.ua } : {}) });
  const srv = fakeServer(); if (prep) { await ctx.addInitScript(typeof prep.page === 'string' ? { content: prep.page } : prep.page ?? (() => {})); if (prep.media) srv.calls.reponseMedia = prep.media; srv.calls.reponses = prep.reponses; srv.calls.delais = prep.delais; }
  await ctx.route('https://essai.supabase.co/**', srv.handle);
  await ctx.route('https://huggingface.co/**', (r) => r.abort());   // pas de téléchargement de voix pendant les tests
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const steps = [], ecran = new Set();
  try {
    await page.goto('file://' + FILE); await page.waitForSelector('#oralBtn'); await page.waitForTimeout(800);
    await page.click('#oralBtn'); await page.waitForSelector('.oral');
    const t0 = Date.now(); let last = '';
    if (prep?.pendant) prep.pendant(page).catch((e) => errors.push(e.message));
    while (Date.now() - t0 < (prep?.dureeMs ?? 30000)) {
      const s = await page.evaluate(() => { const o = document.querySelector('.oral'); return o ? `${o.dataset.phase}|${o.querySelector('.oral-aura').textContent}` : 'fermé'; });
      ecran.add(await page.evaluate(() => `${document.querySelector('.oral-state')?.textContent}|${document.querySelector('.oral-hint')?.textContent}|${document.querySelector('#stateLabel')?.textContent}`));
      if (s !== last) { steps.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${s.slice(0, 70)}`); last = s; }
      if (!prep?.dureeMs && srv.calls.fiches.length && /Très bien, merci/.test(s) && /^(listening|hearing)/.test(s)) break;
      await page.waitForTimeout(150);
    }
    if (process.env.CAPTURE) await page.screenshot({ path: `${process.env.CAPTURE}-oral.png` });
    // L'écho enregistré commence 4,4 s après la question. Machine trop lente : il sonnerait avant qu'Aura parle, comme une vraie personne. On rejoue, sans rien juger.
    if (prep?.echo && essai < 4) {
      const quand = (p) => parseFloat(steps.find((x) => x.includes(`s ${p}|`)) ?? 'NaN');
      if (!(quand('speaking') - quand('hearing') <= 4.8)) {   // plus tard, ou pas encore : même relance (au 4e essai, on juge quand même)
        console.log(`  … machine trop lente (${steps.length} étapes), essai ${essai + 1} : ${name}`); await browser.close(); return await scenario(name, wav, check, prep, essai + 1); }
    }
    await check(srv.calls, steps, page);
    const interne = [...ecran].filter((t) => /réfléchi|recherche|analyse|charge|préparation|transcription|écrit|note…|\d %|\d o\)/i.test(t));
    assert(!interne.length, `information interne affichée : ${interne.join(' / ')}`);
    assert(!errors.length, `erreurs JavaScript : ${errors.join(' | ')}`);
    passed++; console.log('  ✓', name);
  } catch (e) {
    // Quatre navigateurs se partagent la machine : un échec à ce moment-là est rejoué seul, à la fin. Une vraie panne échoue encore, et compte.
    if (partage) { aRejouer.push([name, wav, check, prep]); console.log('  … à rejouer seul :', name, '(', e.message, ')'); return; }
    failed++; console.log('  ✗', name, '\n     ', e.message, '\n      étapes :', steps.join(' → '));
  } finally { await browser.close(); }
}

(async () => {
  console.log('Conversation orale mains libres');
  // Quatre navigateurs à la fois : mêmes contrôles, beaucoup moins d'attente.
  const file = []; const lancer = async (...a) => { file.push(a); };
  await lancer('réponse immédiate et à voix basse : Aura entend, envoie la phrase, répond et réécoute', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.media >= 1, 'la phrase n’a jamais été envoyée à la transcription (voix non détectée)');
    assert(calls.mediaSizes[0] > 2000, 'enregistrement vide');
    assert(calls.fiches.length >= 1, 'aucune question envoyée à Aura');
    const q = calls.fiches[0];
    assert(q.message === 'Ça va bien, et toi ?' && q.voice === true && q.lang === 'français', `requête inattendue : ${JSON.stringify(q).slice(0, 160)}`);
  });
  await lancer('silence au début : Aura salue la première, puis entend la réponse et répond', 'oral-apres-salut.wav', async (calls, steps) => {
    assert(steps.some((s) => /Salut/.test(s)), 'Aura n’a pas salué la première');
    assert(calls.media >= 1 && calls.fiches.length >= 1, 'la réponse après le salut n’a pas été traitée');
    assert(steps.some((s) => /Très bien, merci/.test(s)), 'la réponse d’Aura n’a pas été affichée / lue');
  });
  await lancer('voix très faible (téléphone posé loin) : la phrase part quand même', 'oral-tres-faible.wav', async (calls) => {
    assert(calls.media >= 1, 'voix très faible jamais envoyée');
    assert(calls.fiches.length >= 1, 'aucune réponse demandée');
  });
  await lancer('le fichier envoyé porte le bon nom et le mode « oral »', 'oral-apres-salut.wav', async (calls) => {
    assert(calls.media >= 1, 'rien envoyé');
    assert(/name="file"; filename="oral\.(webm|m4a|ogg)"/.test(calls.lastMediaBody ?? ''), 'nom de fichier absent ou incorrect');
    assert(/name="mode"\r\n\r\noral/.test(calls.lastMediaBody ?? ''), 'mode « oral » non transmis');
  });
  await lancer('ancienne langue mémorisée (espagnol) ignorée ; langue du téléphone transmise ; aucun choix de langue affiché', 'oral-immediat-faible.wav', async (calls, steps, page) => {
    assert(/name="usuelles"\r\n\r\nfr/.test(calls.lastMediaBody ?? ''), 'le français n’est pas proposé en premier');
    assert(calls.fiches[0].lang === 'français', `langue : ${calls.fiches[0].lang}`);
    const vu = await page.evaluate(() => document.querySelector('.oral').innerText); assert(!/espagnol|français|🌐/.test(vu), 'langue encore affichée');
  }, { page: () => localStorage.setItem('aura-oral', JSON.stringify({ lang: 'spanish', tone: 'amical' })) });
  await lancer('phrase anglaise douteuse : réponse en anglais, mais la conversation reste en français', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.fiches[0].lang === 'anglais', `langue : ${calls.fiches[0].lang}`);
    assert(/name="usuelles"\r\n\r\nfr/.test(calls.lastMediaBody), 'la conversation a changé de langue');
  }, { media: { text: 'Good morning', language: 'english', code: 'en', sure: false } });
  for (const [appareil, ua] of [['Android', 'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'], ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'], ['ordinateur', undefined]]) await lancer(`${appareil} : micro pris tel quel, phrase envoyée, réponse donnée, conversation reprise`, 'oral-apres-salut.wav', async (calls, steps, page) => {
    const c = await page.evaluate(() => window.__reglages); assert(c?.length && c.every((x) => x.echoCancellation === false && x.noiseSuppression === false), `réglages : ${JSON.stringify(c)}`);
    assert(calls.media >= 1 && calls.fiches.length >= 1, 'phrase non traitée'); const dites = await page.evaluate(() => window.__dites); assert(dites.some((t) => /Très bien, merci/.test(t)), `réponse non remise à la voix : ${JSON.stringify(dites)}`); assert(/listening|hearing/.test(steps.at(-1)), 'conversation non reprise');
  }, { ua, page: () => { const m = navigator.mediaDevices, vrai = m.getUserMedia.bind(m); window.__reglages = []; window.__dites = [];
    // Voix du téléphone simulée : muette tant qu'une voix précise est demandée (comme une voix mal installée), elle parle avec sa voix par défaut.
    const tel = [{ name: 'Voix cassée', lang: 'fr-FR', localService: true }]; let enCours = null;
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => tel, addEventListener() {}, removeEventListener() {}, resume() {}, pause() {}, cancel() { const u = enCours; enCours = null; u?.onerror?.({ error: 'canceled' }); },
      speak(u) { if (!u.text.trim()) return; enCours = u; if (u.voice) return; setTimeout(() => { if (enCours !== u) return; window.__dites.push(u.text); u.onstart?.(); setTimeout(() => { if (enCours === u) { enCours = null; u.onend?.(); } }, 300); }, 30); } } });
    m.getUserMedia = (c) => { window.__reglages.push(c.audio); return vrai(c); }; } });
  await lancer('aucune voix ne part : le texte reste, « Réécouter » relit la réponse', 'oral-immediat-faible.wav', async (calls, steps, page) => {
    assert(await page.evaluate(() => window.__relue === true), 'non relue juste après l’appui, ou bouton encore affiché');
  }, { dureeMs: 20000, page: () => {
    window.__dites = []; window.__muette = true; let enCours = null;
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], addEventListener() {}, removeEventListener() {}, resume() {}, pause() {}, cancel() { const u = enCours; enCours = null; u?.onerror?.({ error: 'canceled' }); },
      speak(u) { if (!u.text.trim()) return; enCours = u; setTimeout(() => { if (enCours !== u) return; if (window.__muette) { enCours = null; return u.onerror?.({ error: 'synthesis-failed' }); } window.__dites.push(u.text); u.onstart?.(); setTimeout(() => { if (enCours === u) { enCours = null; u.onend?.(); } }, 300); }, 30); } } });
  }, pendant: async (page) => { await page.waitForFunction(() => /Très bien/.test(document.querySelector('.oral-aura')?.textContent) && document.querySelector('[data-o="relire"]'), null, { timeout: 18000 }); await page.evaluate(() => { window.__muette = false; }); await page.click('[data-o="relire"]');
    await page.waitForFunction(() => window.__dites.some((t) => /Très bien, merci/.test(t)) && !document.querySelector('[data-o="relire"]'), null, { timeout: 2000 }); await page.evaluate(() => { window.__relue = true; }); } });
  await lancer('phrase anglaise mal entendue : Aura répond en français', 'oral-immediat-faible.wav', async (calls) => { assert(calls.fiches[0].lang === 'français' && calls.fiches[0].mal_entendu === true, JSON.stringify(calls.fiches[0]).slice(0, 200)); }, { media: { text: 'Get your pockets in the air', language: 'english', code: 'en', sure: false, incertaine: true } });
  await lancer('langue sans voix intégrée (yoruba) : aucune langue imposée à Aura', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.fiches.length && calls.fiches[0].lang === undefined, `langue : ${calls.fiches[0]?.lang}`);
  }, { media: { text: 'Bawo ni, se daadaa ni', language: 'yoruba', code: 'yo', sure: true } });
  await lancer('langue sans voix naturelle (japonais) : Aura sait quelle langue répondre', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.fiches.length && calls.fiches[0].lang === "japonais", `langue : ${calls.fiches[0]?.lang}`);
  }, { media: { text: 'こんにちは、元気ですか', language: 'japanese', code: 'ja', sure: true } });
  await lancer('bruits sans voix (chocs, souffle) : rien n’est envoyé, Aura n’invente pas de phrase', 'oral-bruit.wav', async (calls) => {
    assert(calls.media === 0 && calls.fiches.length === 0, `${calls.media} bruit(s) envoyé(s)`);
  });
  await lancer('bruit de rue fort : la phrase est entendue, sa fin est trouvée toute seule', 'oral-rue.wav', async (calls, steps) => {
    assert(calls.media >= 1 && calls.fiches.length >= 1, 'phrase perdue dans le bruit');
    const t = parseFloat(steps.find((x) => /s (thinking|opening|speaking)\b|Très bien/.test(x)))   /* la réponse affichée prouve aussi que la fin a été trouvée */; assert(t < 9, `fin de phrase trouvée trop tard : ${t} s`);
  });
  await lancer('hésitation au milieu : Aura attend la suite et répond à la phrase entière', 'oral-hesitation.wav', async (calls) => {
    assert(calls.fiches[0].message === 'Je voudrais aller à Bouaké demain.', `reçu : ${calls.fiches[0]?.message}`); assert(calls.fiches.length === 1, 'réponse donnée à une demi-phrase');
    assert(/name="contexte"\r\n\r\n[^\r]*Je voudrais aller/.test(calls.corps[1]), 'le début n’est pas donné à la transcription');
  }, { media: [{ text: 'Je voudrais aller à…', language: 'french', code: 'fr', sure: true }, { text: 'Bouaké demain.', language: 'french', code: 'fr', sure: true }] });
  await lancer('phrase mal entendue : Aura est prévenue pour faire confirmer', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.fiches[0].mal_entendu === true, 'doute non transmis');
  }, { media: { text: 'Le lé dans la rue', language: 'french', code: 'fr', sure: true, incertaine: true } });
  await lancer('phrase mal entendue : la seconde écoute part avec la question', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.fiches[0].autre_ecoute === 'Le lait dans la rue', `seconde écoute : ${calls.fiches[0].autre_ecoute}`);
  }, { media: { text: 'Le lé dans la rue', autre: 'Le lait dans la rue', language: 'french', code: 'fr', sure: true, incertaine: true } });
  await lancer('longue phrase finie par des points de suspension : la réponse part en moins de 2,5 s', 'oral-immediat-faible.wav', async (calls, steps) => {
    const quand = (p, d = 0) => parseFloat(steps.slice(d).find((x) => p.test(x)) ?? 'NaN'), i = steps.findIndex((x) => /s thinking/.test(x));
    assert(i >= 0 && calls.fiches.length === 1, 'aucune question'); const attente = quand(/Très bien/, i) - quand(/s thinking/); assert(attente < 2.5, `attente : ${attente} s`);
  }, { media: { text: 'Je voudrais savoir comment on fait pour ouvrir une petite boutique…', language: 'french', code: 'fr', sure: true } });
  // ---------------------------------------------------------------- tour de parole : qui parle, qui écoute
  // Voix du téléphone simulée : chaque phrase dure 2,5 s, comme sur un vrai appareil ; tout ce qui est lu ou coupé est noté.
  const telephone = () => {
    window.lus = []; let cours = null;
    const s = { getVoices: () => [], addEventListener() {}, speaking: false,
      speak(u) { if (!u.text.trim()) return; window.lus.push({ t: performance.now(), dit: u.text }); cours = { u, h: setTimeout(() => { cours = null; u.onend?.(); }, 2500) }; },
      cancel() { if (cours) { window.lus.push({ t: performance.now(), coupe: true }); clearTimeout(cours.h); cours = null; } }, pause() {}, resume() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  };
  const LONGUE = 'Choisissez un quartier passant. Demandez ensuite l’accord de la mairie. Comparez les prix des fournisseurs. Tenez un cahier de comptes.';
  const Q = { text: 'Explique-moi comment ouvrir une boutique à Bouaké.', language: 'french', code: 'fr', sure: true }, M = (text) => ({ ...Q, text });
  const lus = (page) => page.evaluate(() => window.lus);
  await lancer('on lui coupe la parole : Aura se tait tout de suite et répond à la nouvelle phrase, en sachant où elle en était', 'oral-coupe.wav', async (calls, steps, page) => {
    const l = await lus(page), coupe = l.findIndex((x) => x.coupe);
    assert(coupe > 0, 'Aura a continué à parler'); assert(calls.fiches.length === 2, `${calls.fiches.length} question(s)`);
    assert(calls.fiches[1].message === 'Pourquoi pas plutôt vendre du riz au marché ?', calls.fiches[1].message);
    assert(/^Choisissez un quartier passant/.test(calls.fiches[1].interrompu) && !/cahier/.test(calls.fiches[1].interrompu), `interrompu : ${calls.fiches[1].interrompu}`);
    assert(/Très bien/.test(l.at(-1).dit) || l.some((x) => /Très bien/.test(x.dit)), 'pas de réponse à la nouvelle phrase');
  }, { page: telephone, dureeMs: 17000, reponses: [LONGUE, 'Très bien, parlons du riz.'], media: [Q, M('Pourquoi pas plutôt vendre du riz au marché ?')] });
  await lancer('« hm » pendant qu’elle parle : elle continue jusqu’au bout sans s’arrêter ni se répéter', 'oral-coupe.wav', async (calls, steps, page) => {
    const l = await lus(page), d = l.filter((x) => x.dit).map((x) => x.dit); assert(calls.fiches.length === 1, 'nouvelle question envoyée'); assert(!l.some((x) => x.coupe), 'elle s’est interrompue');
    assert(/cahier/.test(d.at(-1)) && d.length === 4, `lu : ${d.join(' / ')}`);
  }, { page: telephone, dureeMs: 21000, reponses: [LONGUE], media: [Q, M('Hm hm.')] });
  await lancer('« attends » : Aura se tait et écoute, sans répondre', 'oral-coupe.wav', async (calls, steps, page) => {
    const l = await lus(page); assert(calls.fiches.length === 1, 'elle a répondu à « attends »'); assert(l.at(-1).coupe, 'elle a repris la parole'); assert(/listening|hearing/.test(steps.at(-1)), steps.at(-1));
  }, { page: telephone, dureeMs: 15000, reponses: [LONGUE], media: [Q, M('Attends, attends.')] });
  await lancer('la personne continue pendant qu’Aura réfléchit : une seule réponse, à la phrase entière', 'oral-suite.wav', async (calls, steps, page) => {
    const f = calls.fiches.at(-1); assert(calls.fiches.length === 2 && f.message === 'Je voudrais ouvrir une boutique à Bouaké pour vendre du riz.' && f.remplace === true, JSON.stringify(calls.fiches.map((x) => x.message)));
    const d = (await lus(page)).filter((x) => x.dit).map((x) => x.dit); assert(d.length && !d.some((x) => /moitié/.test(x)), `lu : ${d.join(' / ')}`);
    assert(await page.locator('#messages .msg.user').count() === 1, 'la demi-phrase est restée dans la discussion');
  }, { page: telephone, dureeMs: 14000, delais: [6000], reponses: ['Réponse à la moitié.', 'Très bien, merci !'], media: [M('Je voudrais ouvrir une boutique.'), M('à Bouaké pour vendre du riz.')] });
  await lancer('la voix d’Aura revient dans le micro : elle ne se coupe pas elle-même', 'oral-echo.wav', async (calls, steps, page) => {
    const l = await lus(page); assert(!l.some((x) => x.coupe), 'elle s’est interrompue'); assert(calls.fiches.length === 1, 'elle s’est répondu'); assert(/cahier/.test(l.at(-1).dit), 'réponse incomplète');
  }, { echo: true, page: telephone, dureeMs: 16000, reponses: [LONGUE], media: [Q, M('')] });
  await lancer('le micro reprend les mots d’Aura : ils ne deviennent jamais ceux de la personne', 'oral-coupe.wav', async (calls, steps, page) => {
    const l = await lus(page); assert(!l.some((x) => x.coupe), 'elle s’est interrompue elle-même'); assert(calls.fiches.length === 1, `elle s’est répondu : ${JSON.stringify(calls.fiches.map((x) => x.message))}`);
    assert(await page.locator('#messages .msg.user').count() === 1, 'ses mots sont écrits dans la discussion comme ceux de la personne');
  }, { page: telephone, dureeMs: 17000, reponses: [LONGUE], media: [Q, M('Choisissez un quartier passant. Demandez ensuite')] });
  await lancer('aucun bouton pour couper Aura ou le micro ; toucher le cercle ne l’arrête pas', 'oral-echo.wav', async (calls, steps, page) => {
    const b = await page.evaluate(() => [...document.querySelectorAll('.oral button:not([data-o="relire"]), .oral input')].map((x) => x.getAttribute('aria-label'))); assert(b.length === 3 && b.includes('Terminer la conversation') && b.includes('Continuer dans la conversation écrite'), b.join(', '));
    assert(await page.evaluate(() => document.querySelector('.oral-orb').disabled), 'le cercle réagit'); assert(!(await lus(page)).some((x) => x.coupe), 'elle a été coupée');
  }, { echo: true, page: telephone, dureeMs: 12000, reponses: [LONGUE], media: [Q, M('')], pendant: async (page) => { await page.waitForSelector('.oral[data-phase="speaking"]', { timeout: 11000 }); await page.click('.oral-orb', { force: true, timeout: 1000 }).catch(() => {}); } });
  await lancer('début de phrase (« ah, tu sais… ») : Aura attend, puis répond à la phrase entière', 'oral-hesitation.wav', async (calls) => {
    assert(calls.fiches.length === 1 && calls.fiches[0].message === 'Ah, tu sais je cherche un travail.', JSON.stringify(calls.fiches.map((x) => x.message))); assert(!calls.fiches[0].remplace, 'un ancien message serait effacé');
  }, { media: [M('Ah, tu sais,'), M('je cherche un travail.')] });
  await lancer('« attends » pendant qu’elle écoute : aucune réponse, elle reste à l’écoute', 'oral-immediat-faible.wav', async (calls, steps) => {
    assert(calls.media >= 1 && calls.fiches.length === 0, `${calls.fiches.length} question(s)`); assert(/listening|hearing|opening/.test(steps.at(-1)), steps.at(-1));
  }, { dureeMs: 9000, media: M('Attends, s’il te plaît.') });
  await lancer('conversation écrite et orale ensemble : la barre laisse lire et écrire, le brouillon reste', 'oral-immediat-faible.wav', async (calls, steps, page) => {
    assert(calls.fiches.length >= 1 && calls.fiches[0].voice === true, 'rien envoyé'); assert(await page.isVisible('.dock .oral.reduit') && await page.isVisible('#messages .msg.user'), 'la conversation est cachée');
    assert(await page.inputValue('#input') === 'mon brouillon', 'le brouillon a été effacé'); assert(await page.isHidden('#micBtn'), 'deux micros proposés');
    const n = calls.fiches.length; await page.fill('#input', 'Une question écrite'); await page.click('#sendBtn'); await page.waitForTimeout(700); assert(calls.fiches.length > n && calls.fiches.some((q) => q.message === 'Une question écrite' && !q.voice), 'la question écrite n’est pas partie');
    if (process.env.CAPTURE) await page.screenshot({ path: `${process.env.CAPTURE}-reduit.png` });
    const dessus = () => page.evaluate(() => { const b = document.querySelector('.oral.reduit .oral-close').getBoundingClientRect(); return Boolean(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.oral')); });
    await page.evaluate(() => document.querySelector('[data-tab="files"]').click()); await page.waitForSelector('#sheet:not([hidden])'); await page.waitForTimeout(300); assert(await dessus(), 'cachée par les fichiers'); if (process.env.CAPTURE) await page.screenshot({ path: `${process.env.CAPTURE}-fichiers.png` });
    await page.evaluate(() => document.querySelector('[data-tab="chat"]').click()); await page.click('#newChatBtn'); await page.waitForTimeout(400); assert(await page.isVisible('#welcome') && await dessus() && await page.isVisible('.dock .oral.reduit'), 'perdue en revenant à l’accueil'); if (process.env.CAPTURE) await page.screenshot({ path: `${process.env.CAPTURE}-accueil.png` });
    await page.click('[data-o="vue"]'); assert(await page.isVisible('body > .oral:not(.reduit)'), 'elle ne s’agrandit pas'); await page.click('[data-o="close"]'); assert(await page.locator('.oral').count() === 0, 'elle ne se ferme pas');
  }, { pendant: async (page) => { await page.click('[data-o="vue"]'); await page.fill('#input', 'mon brouillon'); } });
  await lancer('autre application ouverte : minuteries ralenties par le téléphone, Aura entend et répond toujours', 'oral-immediat-faible.wav', async (calls) => {
    assert(calls.media >= 1 && calls.fiches.length >= 1, 'elle n’entend plus');
  }, { page: () => { const lente = (f) => (g, ms, ...a) => f(g, document.querySelector('.oral') ? Math.max(1000, ms || 0) : ms, ...a); window.setInterval = lente(window.setInterval.bind(window)); window.setTimeout = lente(window.setTimeout.bind(window)); Object.defineProperty(document, 'hidden', { get: () => Boolean(document.querySelector('.oral')) }); } });
  await lancer('autre application ouverte et réseau perdu : le micro reste ouvert, Aura se remet à écouter seule', 'oral-immediat-faible.wav', async (calls, steps, page) => {
    const r = await page.evaluate(() => ({ ...window.vu, vivant: window.vu.pistes.at(-1)?.readyState, pistes: window.vu.pistes.length, phase: document.querySelector('.oral')?.dataset.phase }));
    assert(r.refus === 1, `panne non jouée (${r.refus})`); assert(r.pistes === 1 && r.vivant === 'live', `micro refermé (${r.pistes}, ${r.vivant})`); assert(['listening', 'hearing', 'opening', 'speaking', 'thinking'].includes(r.phase), `arrêtée : ${r.phase}`);
    assert(!steps.some((s) => / (paused|error)\|/.test(s)), 'elle s’est mise en pause');
  }, { dureeMs: 14000, page: () => { window.vu = { refus: 0, pistes: [] }; const f = window.fetch.bind(window), m = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.fetch = (u, o) => (/aura-fiches/.test(String(u?.url ?? u)) && o?.method === 'POST' && !window.vu.refus++ ? Promise.reject(new TypeError('Failed to fetch')) : f(u, o));
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await m(c); window.vu.pistes.push(s.getAudioTracks()[0]); return s; };
    Object.defineProperty(document, 'hidden', { get: () => Boolean(document.querySelector('.oral')) }); } });
  await lancer('téléphone qui gèle la page : une piste discrète la garde active, et le retour est dit et signalé', 'oral-immediat-faible.wav', async (calls, steps, page) => {
    const p = () => page.evaluate(() => ({ joue: window.sons.filter((x) => x.loop && !x.paused && x.volume > 0 && !x.muted).length, titre: navigator.mediaSession.metadata?.title, etat: navigator.mediaSession.playbackState }));
    const avant = await p(); assert(avant.joue === 1 && avant.titre === 'Conversation avec Aura' && avant.etat === 'playing', JSON.stringify(avant));
    await page.evaluate(() => { window.cache = true; document.dispatchEvent(new Event('visibilitychange')); window.sons.find((x) => x.loop).pause(); const t = Date.now.bind(Date); Date.now = () => t() + 45000; });
    const vu = page.waitForRequest((r) => /aura-media.*oral=gel4\d-micro\.(ouvert|muet)-piste\.non/.test(r.url()), { timeout: 5000 });
    await page.evaluate(() => { window.cache = false; document.dispatchEvent(new Event('visibilitychange')); }); await vu;
    assert(/mis Aura en pause/.test(await page.textContent('.oral-hint')), 'arrêt passé sous silence'); assert((await p()).joue === 1, 'la piste n’est pas relancée');
    await page.click('[data-o="close"]'); const apres = await p(); assert(apres.joue === 0 && !apres.titre && apres.etat === 'none', `reste après la fin : ${JSON.stringify(apres)}`);
  }, { dureeMs: 9000, page: () => { window.sons = []; const A = window.Audio; window.Audio = function (u) { const x = new A(u); window.sons.push(x); return x; }; Object.defineProperty(document, 'hidden', { get: () => Boolean(window.cache) }); } });
  const filtre = process.env.SEUL; if (filtre) file.splice(0, file.length, ...file.filter(([n]) => new RegExp(filtre).test(n)));
  const seuls = file.filter((a) => a[3]?.echo), autres = file.filter((a) => !a[3]?.echo);   // l'écho dépend du temps exact : joué seul, à la fin
  await Promise.all([0, 1, 2, 3].map(async () => { for (let a; (a = autres.shift());) await scenario(a[0], a[1], a[2], a[3], 1, true); }));
  for (const a of [...aRejouer, ...seuls]) await scenario(...a);
  console.log(`\n${passed} réussis, ${failed} en échec.`);
  process.exit(failed ? 1 : 0);
})();
