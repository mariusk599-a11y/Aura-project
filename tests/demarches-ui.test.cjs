// Démarches : la fiche de mission dit l'état réel du plan ; un plan non enregistré reste visible, sans bouton qui ne marcherait pas.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0], f = path.join(dist, p === '/' ? 'index.html' : p), ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.writeHead(ok ? 200 : 404, { 'Content-Type': types[path.extname(f)] || 'text/plain' }); r.end(ok ? fs.readFileSync(f) : ''); });
let fails = 0, passes = 0; const check = (ok, msg) => { if (ok) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
const plan = { ok: true, titre: 'Passeport', pays: 'France', resume: 'Résumé.', documents: [{ id: 'd1', nom: 'Photo', detail: '' }], etapes: [{ id: 'e1', titre: 'Prendre rendez-vous', detail: '', ou: '', delai: '', cout: '' }], cout_total: '', delai_total: '', attention: [], sources: [{ titre: 'S', url: 'https://a.org' }] };
srv.listen(4235, async () => {
  const b = await chromium.launch();
  try {
    for (const garde of [true, false]) {
      const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = [], rappels = []; let ecrits = 0; p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
      await p.route('**/rest/v1/**', (r) => { if (r.request().url().includes('procedures') && r.request().method() === 'PATCH') ecrits++; if (r.request().url().includes('reminders') && r.request().method() === 'POST') rappels.push(r.request().postDataJSON()); return r.fulfill({ json: [] }); });
      await p.route('**/functions/v1/**', (r) => r.fulfill({ json: r.request().url().includes('aura-demarches') ? { id: garde ? 'x1' : null, titre: plan.titre, plan, checked: [], deadline: null, mission: garde ? { etat: 'fait', texte: "**C'est fait :** plan enregistré." } : { etat: 'partie', texte: "**Fait en partie.** Reste : l'enregistrement <img src=x>." } } : {} }));
      await p.goto('http://localhost:4235/'); await p.waitForTimeout(1500);
      await p.click('#tabbar [data-tab="tools"]'); await p.waitForTimeout(300); await p.click('#drawer [data-panel="demarches"]'); await p.waitForTimeout(300);
      await p.fill('#dmDemande', 'Renouveler mon passeport'); await p.fill('#dmPays', 'France'); await p.click('#dmForm [type="submit"]'); await p.waitForSelector('#dmMission', { timeout: 5000 });
      const n = garde ? 'plan enregistré' : 'plan non enregistré', t = await p.innerText('#dmMission');
      check(t.includes(garde ? "C'est fait" : 'Fait en partie') && !t.includes('**'), `${n} : l’état réel est écrit`);
      check(await p.locator('#dmMission img').count() === 0, `${n} : aucun code exécuté depuis le texte`);
      check(await p.isVisible('.dm-actions') === garde, `${n} : rappel et suppression ${garde ? 'présents' : 'absents'}`);
      await p.check('[data-check="e1"]'); await p.waitForTimeout(300);
      check(await p.isChecked('[data-check="e1"]') && ecrits === (garde ? 1 : 0), `${n} : case cochée${garde ? ' et gardée' : ', rien envoyé à la base'}`);
      const avance = await p.innerText('.dm-bar + p'); await p.check('[data-check="v-nom"]'); await p.waitForTimeout(200); check(await p.isChecked('[data-check="v-nom"]') && (await p.innerText('.dm-bar + p')) === avance, `${n} : le contrôle avant l’envoi ne change pas l’avancement`);
      if (garde) { const k = rappels.length; await p.click('[data-a="expire"]'); check(rappels.length === k, 'sans date : aucun rappel'); const an = new Date().getFullYear() + 2; await p.fill('#dmExpire', `${an}-06-15`); await p.click('[data-a="expire"]'); await p.waitForTimeout(300); check(rappels.length === k + 1 && JSON.stringify(rappels.at(-1)).includes(`${an}-03-15`), `rappel trois mois avant l’expiration ${JSON.stringify(rappels.at(-1))}`); if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/demarche.png`, fullPage: true }); }
      check(errors.length === 0, `${n} : aucune erreur` + (errors[0] ? ` (${errors[0]})` : '')); await p.close();
    }
  } catch (e) { fails++; console.log('  ✗ ' + e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} échoués`); process.exit(fails ? 1 : 0);
});
