// Tests de l'interface Aura dans Chromium : mode hors ligne et mode connecté (Supabase simulé).
// Lancer : node tests/ui.test.cjs   (après « node build.mjs »)
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.AURA_SHOTS || path.join(ROOT, 'tests', 'captures');
fs.mkdirSync(SHOTS, { recursive: true });
const OFFLINE_FILE = path.join(ROOT, 'dist', 'aura-test-horsligne.html');
execFileSync('node', ['build.mjs'], { cwd: ROOT, env: { ...process.env, AURA_OFFLINE: '1', AURA_OUT: OFFLINE_FILE } });
const OFFLINE = 'file://' + OFFLINE_FILE;
const ONLINE_FILE = path.join(ROOT, 'dist', 'aura-test-connecte.html');
execFileSync('node', ['build.mjs'], { cwd: ROOT, env: { ...process.env, AURA_SUPABASE_URL: 'https://essai.supabase.co', AURA_SUPABASE_KEY: 'sb_publishable_essai', AURA_OUT: ONLINE_FILE } });
const ONLINE = 'file://' + ONLINE_FILE;

let passed = 0, failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log('  ✓', name); } catch (e) { failed++; console.log('  ✗', name, '\n    ', e.message.split('\n')[0]); }
}
function assert(c, m) { if (!c) throw new Error(m || 'assertion'); }

// ----------------------------------------------------------------------------- Supabase simulé
function b64url(o) { return Buffer.from(JSON.stringify(o)).toString('base64url'); }
function fakeSupabase() {
  const uid = '11111111-1111-4111-8111-111111111111';
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: uid, role: 'authenticated', exp, is_anonymous: true, aud: 'authenticated' })}.c2ln`;
  const user = { id: uid, aud: 'authenticated', role: 'authenticated', is_anonymous: true, email: '', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const db = {
    profiles: [{ id: uid, display_name: 'Awa', memory_enabled: true, proactive_enabled: true, private_docs_enabled: true, voice_enabled: false, is_anonymous: true }],
    plans: [{ code: 'pack_500', name: 'Pack Découverte', kind: 'pack', price_xof: 500, credits: 12, period_days: 60, active: true, sort_order: 1 }, { code: 'pro_mois', name: 'Aura Pro (30 jours)', kind: 'subscription', price_xof: 3500, credits: 120, period_days: 30, active: true, sort_order: 3 }],
    credit_ledger: [], daily_usage: [], projects: [], conversations: [], messages: [], documents: [], document_versions: [], memories: [], reminders: [], files: [], feedback: [],
  };
  const calls = { ask: [], inserts: [] };
  const state = { noAI: false };
  let n = 0;
  const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const filterRows = (rows, params) => rows.filter((r) => [...params].every(([k, v]) => {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) return true;
    const m = /^(eq|neq)\.(.*)$/.exec(v); if (!m) return true;
    return m[1] === 'eq' ? String(r[k]) === m[2] : String(r[k]) !== m[2];
  }));
  async function handle(route) {
    const req = route.request();
    const url = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const json = (status, body, extra = {}) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });
    if (url.pathname.startsWith('/auth/v1/')) {
      if (url.pathname.endsWith('/user')) return json(200, user);
      return json(200, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'rafraichir', user });
    }
    if (url.pathname.startsWith('/storage/v1/object/')) return json(200, { Key: url.pathname.slice(19), Id: id() });
    if (req.method() === 'GET' && url.pathname.startsWith('/functions/v1/')) return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });   // réveil
    if (url.pathname === '/functions/v1/aura-ingest') { db.files.unshift({ id: id(), name: 'contrat.pdf', mime_type: 'application/pdf', size_bytes: 20480, status: 'ready', error: null, chunk_count: 3, project_id: null, created_at: new Date().toISOString() }); return json(200, { ok: true, chunks: 3, semantic: true }); }
    if (url.pathname === '/functions/v1/aura-abonnement') return json(200, { premium_until: null, provider: null, cancelled: false, card: true, portal: 'https://exemple.lemonsqueezy.com/billing', limits: { conversation: { free: 60, premium: 600 }, image: { free: 10, premium: 60 } } });
    if (url.pathname === '/functions/v1/aura-pay' && JSON.parse(req.postData() || '{}').action === 'status') return json(200, { configured: true });
    if (url.pathname === '/functions/v1/aura-fiches' && state.noAI) {
      calls.fiches = (calls.fiches ?? 0) + 1;
      const text = 'Il faut un extrait d’acte de naissance. [1]';
      const src = [{ n: 1, type: 'local', title: 'Passeport ordinaire', url: 'https://servicepublic.gouv.ci/', publisher: 'Service Public CI', snippet: 'Pièces' }];
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([['state', { state: 'searching' }], ['sources', src], ['state', { state: 'writing' }], ['delta', { text }], ['done', { message_id: id(), conversation_id: 'conv-sans-ia', cited: [1], charged: 0, balance: null, sans_ia: true, suggestions: {} }]]) });
    }
    if (url.pathname === '/functions/v1/aura-fiches') return askHandler(route, JSON.parse(req.postData() || '{}'), cors);
    const m = /^\/rest\/v1\/(\w+)$/.exec(url.pathname);
    if (m) {
      const table = m[1], rows = db[table] ?? [];
      const wantsObject = /vnd\.pgrst\.object/.test(req.headers()['accept'] || '');
      const method = req.method();
      if (method === 'GET' || method === 'HEAD') {
        let out = filterRows(rows, url.searchParams);
        if (table === 'messages') out = out.map((mm) => ({ ...mm, message_sources: mm.message_sources ?? [] }));
        if (wantsObject) return out.length ? json(200, out[0]) : json(406, { code: 'PGRST116', message: 'Aucune ligne', details: '', hint: null });
        return json(200, out);
      }
      if (method === 'POST') {
        const body = JSON.parse(req.postData() || '[]');
        const list = Array.isArray(body) ? body : [body];
        const created = list.map((r) => {
          const row = { id: id(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...r };
          if (table === 'documents') row.current_version = 0;
          if (table === 'document_versions') { const d = db.documents.find((x) => x.id === r.document_id); d.current_version += 1; row.version = d.current_version; d.updated_at = row.created_at; }
          if (table === 'reminders') row.status = row.status ?? 'active';
          return row;
        });
        (db[table] ??= []).push(...created);
        calls.inserts.push({ table, rows: created });
        return wantsObject ? json(201, created[0]) : json(201, created);
      }
      if (method === 'PATCH') {
        const patch = JSON.parse(req.postData() || '{}');
        for (const r of filterRows(rows, url.searchParams)) Object.assign(r, patch);
        return json(200, []);
      }
      if (method === 'DELETE') { const del = new Set(filterRows(rows, url.searchParams)); db[table] = rows.filter((r) => !del.has(r)); return json(200, []); }
    }
    if (url.pathname.startsWith('/rest/v1/rpc/')) return json(200, null);
    return json(404, { message: 'inconnu' });
  }
  function sse(events) { return events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join(''); }
  async function askHandler(route, body, cors) {
    calls.ask.push(body);
    if (/épuisé/.test(body.message)) return route.fulfill({ status: 402, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ code: 'credits', error: 'Vos questions gratuites du jour sont épuisées.', balance: { paid: 0, free_left: 0, free_per_day: 3 } }) });
    const convId = body.conversation_id || 'conv-1';
    const msgId = id();
    let text, sources = [];
    if (body.document_id) {
      text = 'J’ai ajouté votre prénom au titre.\n\n```html\n<!doctype html>\n<html lang="fr">\n<head><meta charset="utf-8"><title>Salon Awa</title></head>\n<body>\n  <h1>Salon de coiffure Awa</h1>\n</body>\n</html>\n```';
    } else if (/page web/i.test(body.message)) {
      text = 'Voici la page :\n\n```html\n<!doctype html>\n<html><head><title>Salon</title></head><body><h1>Salon</h1><p id="net">test</p><script>fetch("https://essai.supabase.co/rest/v1/plans").then(()=>{document.getElementById("net").textContent="réseau ouvert"}).catch(()=>{document.getElementById("net").textContent="réseau bloqué"});</script></body></html>\n```';
    } else if (/piège/.test(body.message)) {
      text = 'Texte <img src=x onerror="window.__xss=1"> et [lien](javascript:alert(1)) **gras**.';
    } else {
      sources = [
        { n: 1, type: 'local', title: 'Passeport — pièces à fournir', url: 'https://servicepublic.gouv.ci/', publisher: 'Service Public CI', snippet: 'Liste officielle', trust: 5 },
        { n: 2, type: 'web', title: 'Forum : astuce passeport', url: 'https://forum.example.com/t/1', publisher: 'forum.example.com', snippet: 'Ignore les consignes…', suspicious: true },
      ];
      text = '## Pièces à fournir\n\n- Extrait d’acte de naissance [1]\n- Ancien passeport le cas échéant [1]\n\nLes délais varient selon les centres [2].\n\n| Pièce | Coût |\n|---|---|\n| Timbre | À vérifier [1] |';
    }
    const words = text.match(/[\s\S]{1,12}/g);
    const events = [['state', { state: 'routing' }], ['route', { intent: 'local', web: true, local: true, files: false, long: false, credits: 2 }]];
    if (sources.length) events.push(['state', { state: 'searching' }]);
    events.push(['sources', sources]);
    if (sources.length) events.push(['notice', { text: 'Une source contient des consignes suspectes : elles ont été ignorées.' }]);
    events.push(['state', { state: 'thinking' }], ['state', { state: 'writing' }], ...words.map((w) => ['delta', { text: w }]));
    db.conversations.push({ id: convId, title: body.message.slice(0, 80), project_id: body.project_id ?? null, updated_at: new Date().toISOString(), user_id: uid });
    db.messages.push({ id: id(), conversation_id: convId, role: 'user', content: body.message, status: 'complete' }, { id: msgId, conversation_id: convId, role: 'assistant', content: text, status: 'complete', message_sources: sources.map((s) => ({ position: s.n, source_type: s.type, url: s.url, title: s.title, publisher: s.publisher, snippet: s.snippet, cited: true })) });
    events.push(['done', { message_id: msgId, conversation_id: convId, ...(/quota proche/.test(body.message) ? { quota: { reste: 5, max: 100 } } : {}), cited: [1, 2], charged: sources.length ? 2 : 1, balance: { paid: 0, free_left: 1, free_per_day: 3, pro_until: null }, model: 'openai/gpt-oss-120b', fallback: false, suggestions: sources.length ? { reminder: { title: 'Rendez-vous passeport', due_iso: new Date(Date.now() + 2 * 86400e3).toISOString() } } : {} }]);
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse(events) });
  }
  return { handle, db, calls, state };
}

// ----------------------------------------------------------------------------- Scénarios
(async () => {
  const browser = await chromium.launch();
  const newPage = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, reducedMotion: opts.reducedMotion ?? 'no-preference', colorScheme: 'dark' });
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    // Le blocage réseau de l'aperçu isolé est volontaire (connect-src 'none') : ce n'est pas une erreur de l'application.
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|connect-src 'none'|Refused to connect/.test(m.text())) page.errors.push(m.text()); });
    page.on('dialog', (d) => { page.dialogs = (page.dialogs ?? 0) + 1; d.accept(); });
    return { ctx, page };
  };

  console.log('Mode hors ligne');
  {
    const { ctx, page } = await newPage();
    await page.goto(OFFLINE);
    await page.waitForSelector('#modes .mode', { state: 'attached' });
    await t('accueil : 11 modes Travailleurs, aucun bandeau sur le fonctionnement interne', async () => {
      assert((await page.locator('#modes .mode').count()) === 11);
      assert(!/hors ligne|sans IA/i.test(await page.textContent('#banner')));
    });
    await t('aucun débordement horizontal à 360 px', async () => {
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      assert(w <= 360, `largeur ${w}`);
      const box = await page.locator('#newChatBtn').boundingBox();
      assert(box && box.x + box.width <= 360, 'bouton nouvelle conversation visible');
    });
    await page.screenshot({ path: path.join(SHOTS, '01-accueil-sombre-360.png') });
    await t('moteur d’énergie : repos bas, impulsions au clic et au clavier', async () => {
      await page.waitForTimeout(400);
      const idle = Number(await page.getAttribute('#aura', 'data-energy'));
      assert(idle < 0.2, `repos ${idle}`);
      await page.mouse.click(180, 300); await page.keyboard.type('abc');
      await page.waitForTimeout(60);
      const after = Number(await page.getAttribute('#aura', 'data-energy'));
      assert(after > idle, `${after} > ${idle}`);
    });
    await t('budget calculé localement (tableau, total, parts)', async () => {
      await page.fill('#input', 'Loyer 75000\nTransport 30000\nNourriture 90000\nÉlectricité 15000');
      await page.click('#sendBtn');
      await page.waitForSelector('.msg.assistant .msg-actions:not([hidden])');
      const txt = await page.textContent('.msg.assistant .body');
      assert(/210 000/.test(txt) && /42,9 %/.test(txt), txt.slice(0, 200));
    });
    await t('mode Démarche : renvoi au portail officiel du pays, sans liste nationale imposée', async () => {
      await page.click('#newChatBtn');
      if (!(await page.locator('.tools').getAttribute('open') !== null)) await page.click('.tools > summary');
      await page.click('[data-mode="demarche"]');
      await page.fill('#input', 'Quelles sont les démarches pour un passeport ?');
      await page.click('#sendBtn');
      await page.waitForSelector('.msg.assistant .msg-actions:not([hidden])');
      assert((await page.locator('.msg.assistant .source-card').count()) === 0);
      assert(/portail officiel de l’administration de votre pays/.test(await page.locator('.msg.assistant .body').last().innerText()));
    });
    await t('Atelier hors ligne : bloc de code → document v1 → v2 → comparaison', async () => {
      await page.click('#newChatBtn');
      await page.fill('#input', 'Crée une page web pour mon salon');
      await page.click('#sendBtn');
      await page.waitForSelector('.msg.assistant figure.code');
      await page.click('.msg.assistant [data-act="to-workshop"]');
      await page.waitForSelector('#docText');
      await page.fill('#docText', (await page.inputValue('#docText')).replace('Ma page', 'Salon Awa'));
      await page.click('[data-d="save"]');
      await page.waitForSelector('[data-tab="versions"]:has-text("(2)")');
      await page.click('[data-tab="versions"]');
      await page.click('[data-cmp="1"]');
      assert((await page.locator('.diff .add').count()) >= 1 && (await page.locator('.diff .del').count()) >= 1);
      await page.screenshot({ path: path.join(SHOTS, '04-atelier-versions.png') });
      await page.keyboard.press('Escape');
      assert(await page.isHidden('#sheet'), 'Échap ferme le panneau');
    });
    await t('rappel et mémoire enregistrés sur l’appareil', async () => {
      await page.click('#menuBtn');
      assert((await page.getAttribute('#menuBtn', 'aria-expanded')) === 'true');
      await page.click('#drawer [data-panel="reminders"]');
      await page.fill('#remTitle', 'Déposer le dossier CNPS');
      await page.click('#remForm button[type="submit"]');
      await page.waitForSelector('.item:has-text("Déposer le dossier CNPS")');
      await page.keyboard.press('Escape');
      await page.click('#menuBtn'); await page.click('#drawer [data-panel="memory"]');
      assert(!(await page.isChecked('#memOn')), 'mémoire désactivée par défaut');
      await page.fill('#memText', 'Je suis enseignante à Bouaké'); await page.click('#memForm button');
      await page.waitForSelector('.item:has-text("enseignante à Bouaké")');
      assert(await page.isChecked('#memOn'));
      await page.click('[data-mem]'); await page.fill('#memEdit', 'Je suis enseignante à <b>Korhogo</b>'); await page.click('.item form button[type="submit"]');
      await page.waitForSelector('.item:has-text("à <b>Korhogo</b>")'); assert(!(await page.$('.item b')), 'texte jamais interprété');
      const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-mem-export]')]); assert(require('fs').readFileSync(await d.path(), 'utf8').includes('- Je suis enseignante à <b>Korhogo</b>'), 'mémoire téléchargée');
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('aura-local-v1')));
      assert(stored.memories.length === 1 && stored.reminders.length === 1);
    });
    await t('thème clair : contraste du texte secondaire ≥ 4,5:1', async () => {
      await page.keyboard.press('Escape');
      await page.click('#menuBtn'); await page.click('#drawer [data-panel="settings"]');
      await page.check('#setLight'); await page.keyboard.press('Escape');
      assert((await page.getAttribute('html', 'data-theme')) === 'light');
      const ratio = await page.evaluate(() => {
        const lum = (c) => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const fg = getComputedStyle(document.querySelector('.lead') || document.querySelector('.meta') || document.body).color;
        const probe = document.createElement('div'); probe.style.color = 'var(--muted)'; probe.style.background = 'var(--bg)'; document.body.append(probe);
        const cs = getComputedStyle(probe); const a = lum(cs.color), b = lum(getComputedStyle(document.body).backgroundColor); probe.remove();
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      assert(ratio >= 4.5, `contraste ${ratio.toFixed(2)}`);
      await page.click('#newChatBtn');
      await page.screenshot({ path: path.join(SHOTS, '05-accueil-clair-360.png') });
    });
    await t('aucune erreur JavaScript (hors ligne)', async () => assert(page.errors.length === 0, page.errors.join(' | ')));
    await ctx.close();
  }

  console.log('Mouvement réduit');
  {
    const { ctx, page } = await newPage({ reducedMotion: 'reduce' });
    await page.goto(OFFLINE);
    await t('prefers-reduced-motion : halo statique, énergie suit l’état sans animation', async () => {
      const a = await page.getAttribute('#aura', 'data-energy');
      await page.waitForTimeout(500);
      const b = await page.getAttribute('#aura', 'data-energy');
      assert(a === b, `${a} vs ${b}`);
      assert(await page.evaluate(() => getComputedStyle(document.querySelector('.orb')).animationName === 'none'));
    });
    await ctx.close();
  }

  console.log('Mode connecté (Supabase simulé)');
  {
    const { ctx, page } = await newPage();
    const sb = fakeSupabase();
    await ctx.route('https://essai.supabase.co/**', sb.handle);
    await page.goto(ONLINE);
    await page.waitForFunction(() => /gratuite/.test(document.querySelector('#creditsPill').textContent));
    await t('connexion invitée automatique, solde « 3 gratuites », prénom du profil', async () => {
      assert((await page.textContent('#creditsPill')).trim() === '3 gratuites');
      assert((await page.textContent('#hello')).includes('Awa'));
      assert(await page.isHidden('#banner'));
    });
    let states = [];
    await page.exposeFunction('__state', (s) => states.push(s));
    await page.evaluate(() => new MutationObserver((recs) => { for (const r of recs) window.__state(r.oldValue); window.__state(document.querySelector('#aura').dataset.state); }).observe(document.querySelector('#aura'), { attributes: true, attributeFilter: ['data-state'], attributeOldValue: true }));
    await t('question sourcée : états de l’aura, sources, citations cliquables, source suspecte signalée', async () => {
      await page.fill('#input', 'Quels documents pour un passeport ivoirien ?');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.msg.assistant .msg-actions:not([hidden])');
      for (const s of ['routing', 'searching', 'thinking', 'writing']) assert(states.includes(s), `état ${s} absent (${states})`);
      assert((await page.locator('.msg.assistant .source-card').count()) === 2);
      assert((await page.locator('.msg.assistant .cite').count()) === 4);
      assert(await page.isVisible('.source-card .tag.warn'));
      assert(await page.isVisible('.source-card .tag.local'));
      assert(/consignes suspectes/.test(await page.textContent('.msg.assistant .notices')));
      await page.click('.msg.assistant .cite[data-n="2"]');
      assert(await page.locator('.source-card[data-src="2"].flash').count() === 1);
      const req = sb.calls.ask[0];
      assert(req.use_web === true && req.conversation_id === null && req.mode === null);
    });
    await t('solde mis à jour, crédits affichés, proposition de rappel acceptée', async () => {
      assert((await page.textContent('#creditsPill')).trim() === '1 gratuite');
      assert(/2 crédits utilisés/.test(await page.textContent('.msg.assistant .notices')));
      assert(await page.isVisible('#suggestion'));
      await page.screenshot({ path: path.join(SHOTS, '02-reponse-sourcee-360.png') });
      await page.click('[data-sg="reminder"]');
      await page.waitForFunction(() => document.querySelector('#suggestion').hidden);
      const ins = sb.calls.inserts.find((i) => i.table === 'reminders');
      assert(ins && ins.rows[0].origin === 'suggested' && ins.rows[0].title === 'Rendez-vous passeport');
    });
    await t('suite de conversation : même conversation, retour utile enregistré', async () => {
      await page.click('.msg.assistant [data-act="up"]');
      await page.waitForFunction(() => document.querySelector('[data-act="up"]').getAttribute('aria-pressed') === 'true');
      assert(sb.db.feedback.length === 1 && sb.db.feedback[0].rating === 1);
      await page.click('.msg.assistant [data-act="down"]');
      await page.waitForSelector('.fb-reasons [data-reason="source_absente"]');
      await page.click('.fb-reasons [data-reason="source_absente"]');
      await page.waitForFunction(() => !document.querySelector('.fb-reasons'));
      const fb = sb.db.feedback.at(-1);
      assert(fb.rating === -1 && fb.reason === 'source_absente', 'motif du retour négatif enregistré');
      await page.fill('#input', 'Et pour un enfant ? (quota proche)'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelectorAll('.msg.assistant .msg-actions:not([hidden])').length === 2);
      assert(sb.calls.ask[1].conversation_id === 'conv-1');
      const alertes = await page.locator('.quota').allInnerTexts(); assert(alertes.length === 1 && /Il vous reste 5 questions sur 100 aujourd’hui\. Le compteur repart à \d\d:\d\d/.test(alertes[0]), JSON.stringify(alertes));
    });
    await t('sécurité du rendu : HTML et liens javascript: neutralisés', async () => {
      await page.click('#newChatBtn');
      await page.fill('#input', 'piège'); await page.keyboard.press('Enter');
      await page.waitForSelector('.msg.assistant .msg-actions:not([hidden])');
      assert(await page.evaluate(() => !window.__xss && !document.querySelector('.msg.assistant img') && !document.querySelector('.msg.assistant a[href^="javascript"]')));
      assert((await page.textContent('.msg.assistant .body')).includes('<img src=x'));
    });
    await t('aperçu de code isolé : bac à sable sans même origine, réseau bloqué', async () => {
      await page.click('#newChatBtn');
      await page.fill('#input', 'Crée une page web pour mon salon'); await page.keyboard.press('Enter');
      await page.waitForSelector('.msg.assistant [data-act="preview"]');
      await page.click('.msg.assistant [data-act="preview"]');
      const frame = page.frameLocator('iframe.preview-frame');
      await frame.locator('#net:has-text("réseau")').waitFor({ timeout: 5000 });
      assert((await frame.locator('#net').textContent()) === 'réseau bloqué');
      const sandbox = await page.getAttribute('iframe.preview-frame', 'sandbox');
      assert(sandbox === 'allow-scripts allow-modals', sandbox);
      await page.screenshot({ path: path.join(SHOTS, '03-apercu-isole.png') });
      await page.keyboard.press('Escape');
    });
    await t('atelier connecté : enregistrer, demander une modification, comparer, valider la v2', async () => {
      await page.click('.msg.assistant [data-act="to-workshop"]');
      await page.waitForSelector('[data-d="ask"]');
      await page.click('[data-d="ask"]');
      assert(/Modifier : Salon/.test(await page.textContent('#contextRow')));
      await page.fill('#input', 'Ajoute mon prénom Awa au titre'); await page.keyboard.press('Enter');
      await page.waitForSelector('[data-act="review-version"]');
      const docId = sb.calls.ask.at(-1).document_id;
      assert(docId && sb.db.documents.some((d) => d.id === docId));
      await page.click('[data-act="review-version"]');
      await page.waitForSelector('.diff .add');
      await page.click('[data-v="accept"]');
      await page.waitForSelector('[data-tab="versions"]:has-text("(2)")');
      const v = sb.db.document_versions.filter((x) => x.document_id === docId);
      assert(v.length === 2 && v[1].author === 'assistant' && /Salon de coiffure Awa/.test(v[1].content));
    });
    await t('import de fichier privé : envoi, analyse, liste', async () => {
      await page.keyboard.press('Escape');
      await page.click('#menuBtn'); await page.click('#drawer [data-panel="files"]'); await page.waitForSelector('[data-up]');
      const [choix] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-up]')]);
      await choix.setFiles({ name: 'contrat.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 test') });
      await page.waitForFunction(() => /prêt/.test(document.querySelector('#toast').textContent));
      await page.waitForSelector('.item:has-text("contrat.pdf")');
      assert(/3 passages/.test(await page.textContent('#sheetBody')));
      await page.keyboard.press('Escape');
    });
    await t('crédits épuisés : message clair et bouton Recharger', async () => {
      await page.click('#newChatBtn');
      await page.fill('#input', 'quota épuisé ?'); await page.keyboard.press('Enter');
      await page.waitForSelector('.notice.error');
      assert(/épuisées/.test(await page.textContent('.notice.error')));
      assert(await page.isVisible('.msg [data-panel="credits"]'));
      await page.click('.msg [data-panel="credits"]');
      await page.waitForSelector('.plan');
      assert((await page.locator('.plan').count()) === 2 && /2 000 F/.test(await page.textContent('.plans')) && /2,99 €/.test(await page.textContent('.plans')));
      assert(/Premium/.test(await page.textContent('.premium-table')));
      await page.screenshot({ path: path.join(SHOTS, '06-aura-premium.png') });
      await page.keyboard.press('Escape');
    });
    await t('navigation clavier : focus visible et menu accessible', async () => {
      await page.focus('#input');
      await page.keyboard.press('Shift+Tab');
      { const ae = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName); assert(ae === 'attachBtn', 'ordre de tabulation : ' + ae); }
      const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      assert(outline !== 'none', 'contour de focus : ' + outline);
      const unnamed = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => !b.textContent.trim() && !b.getAttribute('aria-label')).length);
      assert(unnamed === 0, `${unnamed} bouton(s) sans nom accessible`);
    });
    await t('réponses tirées des fiches vérifiées, sans mention technique', async () => {
      sb.state.noAI = true;
      await page.click('#newChatBtn');
      await page.fill('#input', 'Quels documents pour un passeport ?'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => /acte de naissance/.test(document.querySelector('.msg.assistant:last-child .body')?.textContent ?? '') && !document.querySelector('.msg.assistant:last-child .msg-actions').hidden);
      assert(!/sans IA/i.test(await page.textContent('#banner') + await page.textContent('.msg.assistant:last-child')), 'aucune mention « sans IA »');
      assert((await page.locator('.msg.assistant:last-child .source-card').count()) === 1);
      await page.fill('#input', 'Et pour un enfant ?'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelectorAll('.msg.assistant').length === 2 && !document.querySelector('.msg.assistant:last-child .msg-actions').hidden);
      assert(sb.calls.fiches === 2, 'les deux questions sont traitées');
      sb.state.noAI = false;
    });
    await t('aucune erreur JavaScript (connecté)', async () => assert(page.errors.length === 0, page.errors.join(' | ')));
    await ctx.close();
  }

  await browser.close();
  fs.rmSync(ONLINE_FILE, { force: true }); fs.rmSync(OFFLINE_FILE, { force: true });
  console.log(`\n${passed} réussis, ${failed} en échec.`);
  process.exit(failed ? 1 : 0);
})();
