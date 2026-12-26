// Tâches : la liste dit l'état réel, chaque bouton agit vraiment, rien n'est supprimé sans confirmation.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0], f = path.join(dist, p === '/' ? 'index.html' : p), ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.writeHead(ok ? 200 : 404, { 'Content-Type': types[path.extname(f)] || 'text/plain' }); r.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, msg) => { if (ok) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } };
const user = { id: '1', email: 'a@exemple.org', is_anonymous: false, aud: 'authenticated', role: 'authenticated' };
let taches = [
  { id: 't1', genre: 'programmee', titre: 'Actualité <img src=x onerror=window.pirate=1>', cadence: 'jour', minutes: 450, jour_semaine: null, prochaine: '2030-01-02T07:30:00Z', etat: 'active', derniere: null, resultat: null, conversation_id: 'c1', donnees: {} },
  { id: 't2', genre: 'longue', titre: 'Le cacao', cadence: 'une_fois', minutes: null, jour_semaine: null, prochaine: '2026-01-01T00:00:00Z', etat: 'pause', derniere: null, resultat: null, conversation_id: 'c1', donnees: { plan: [{ etat: 'faite' }, { etat: 'a_faire' }, { etat: 'a_faire' }] } },
  { id: 't3', genre: 'longue', titre: 'Le riz', cadence: 'une_fois', minutes: null, jour_semaine: null, prochaine: '2026-01-01T00:00:00Z', etat: 'echec', derniere: '2026-01-01T00:00:00Z', resultat: 'Services indisponibles', conversation_id: '33333333-3333-4333-8333-333333333333', donnees: {} }];
srv.listen(4241, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = [], appels = []; p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.route('**/functions/v1/**', (r) => r.fulfill({ json: {} }));
    await p.route('**/rest/v1/**', (r) => {
      const q = r.request(), u = q.url();
      if (u.includes('rpc/aura_tache_pause')) { const d = q.postDataJSON(); appels.push(d); taches.find((t) => t.id === d.p_id).etat = d.p_pause ? 'pause' : 'active'; return r.fulfill({ json: true }); }
      if (u.includes('/taches')) { if (q.method() === 'DELETE') { appels.push('supprime'); taches = taches.filter((t) => !u.includes(`eq.${t.id}`)); return r.fulfill({ status: 204, body: '' }); } return r.fulfill({ json: taches }); }
      return r.fulfill({ json: [] });
    });
    await p.goto('http://localhost:4241/'); await p.waitForTimeout(1500);
    const ouvrir = async () => { await p.click('#tabbar [data-tab="tools"]'); await p.waitForTimeout(300); await p.click('#drawer [data-panel="taches"]'); await p.waitForSelector('[data-ex]'); };
    await ouvrir(); const t = await p.innerText('#sheetBody');
    check(/Chaque jour à 7 h 30 · prochaine fois/.test(t), 'horaire et prochaine fois écrits'); check(/En pause · 1 partie sur 3/.test(t), 'avancement réel de la mission longue'); check(/Non aboutie · Services indisponibles/.test(t), 'échec dit tel quel');
    check(!(await p.evaluate(() => window.pirate)) && await p.locator('#sheetBody img').count() === 0, 'aucun code exécuté depuis un titre');
    const [ra, rb] = await Promise.all(['#tRegion', '#tHeure'].map((x) => p.locator(x).boundingBox())); check(ra.x + ra.width < rb.x && Math.abs(ra.y - rb.y) < 2, 'région et heure côte à côte, sans se chevaucher');
    if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE });
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse de l’écran');
    await p.click('[data-tache="t1"] [data-t="pause"]'); await p.waitForSelector('[data-tache="t1"] [data-t="reprendre"]'); check(appels[0]?.p_pause === true, 'mise en pause envoyée');
    await p.click('[data-tache="t2"] [data-t="reprendre"]'); await p.waitForSelector('[data-tache="t2"] [data-t="pause"]'); check(appels[1]?.p_pause === false, 'reprise envoyée');
    await p.click('[data-tache="t3"] [data-t="supprimer"]'); await p.waitForTimeout(200); check(!appels.includes('supprime'), 'premier appui : rien n’est supprimé');
    await p.click('[data-tache="t3"] [data-t="supprimer"]'); await p.waitForTimeout(500); check(appels.includes('supprime') && await p.locator('[data-tache="t3"]').count() === 0, 'suppression après confirmation');
    taches.push({ ...taches[0], id: 't4', titre: 'Résultat du jour', derniere: '2026-02-01T07:00:00Z', conversation_id: '33333333-3333-4333-8333-333333333333' });
    await p.click('[data-tache="t1"] [data-t="reprendre"]'); await p.waitForSelector('[data-tache="t4"] [data-t="ouvrir"]'); const lue = p.waitForRequest((q) => q.url().includes('/messages') && q.url().includes('33333333'), { timeout: 4000 });
    await p.click('[data-tache="t4"] [data-t="ouvrir"]'); check(Boolean(await lue.catch(() => null)), '« Voir le résultat » ouvre la conversation'); await p.waitForTimeout(400); await ouvrir();
    await p.click('[data-ex="0"]'); check(/^Tous les lundis à 8 h/.test(await p.inputValue('#input')), 'un exemple est écrit dans la zone de saisie, sans être envoyé');
    await ouvrir(); await p.selectOption('#tRegion', { label: 'Afrique de l’Ouest' }); await p.selectOption('#tHeure', 'minuit'); await p.click('[data-t="actualite"]');
    check(await p.inputValue('#input') === 'Chaque jour à minuit, résume-moi toute l’actualité de l’Afrique de l’Ouest', 'région et heure choisies : la demande est écrite, sans être envoyée');
    check(errors.length === 0, 'aucune erreur' + (errors[0] ? ` (${errors[0]})` : ''));
  } catch (e) { fails++; console.log('  ✗ ' + e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} échoués`); process.exit(fails ? 1 : 0);
});
