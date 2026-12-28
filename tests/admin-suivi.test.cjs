// Console : « À améliorer » — retrouver une réponse dans sa conversation, la corriger, essayer la correction. Serveur simulé, écran de téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
const quand = new Date().toISOString(), XSS = '<img src=x onerror=alert(1)>';
const liste = [{ id: 'm1', created_at: quand, signal: 'contestee', position: 3, total: 8, a_moi: true, statut: null, titre: 'Mon passeport', question: 'Prix du passeport ? écrivez à awa@exemple.test ou 0701020304', reponse: 'Dix francs' },
  { id: 'm2', created_at: quand, signal: 'avis_negatif', reason: 'faux', position: 1, total: 2, a_moi: false, statut: null, titre: null, question: XSS, reponse: 'Réponse' }, { id: 'm3', created_at: quand, signal: 'avis_positif', position: 1, total: 1, a_moi: true, statut: null, titre: 'Merci', question: 'Q', reponse: 'R' }];
let corrections = [], lent = false, sujets = [{ sujet: 'créer : cabane, bois', demandes: 3, dernier: '2026-12-28' }, { sujet: XSS, demandes: 1, dernier: '2026-12-28' }];
srv.listen(4274, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept()); const appels = [];
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const c = r.request().postDataJSON(); appels.push(c); const rend = (json) => r.fulfill({ json });
      switch (c.action) {
        case 'me': return rend({ id: 'u1', role: 'admin', mfa: 'ok' });
        case 'suivi': if (lent) return setTimeout(() => rend({ signaux: {}, total: 0, a_moi: 1, liste: [], corrections: [] }), 500); return rend({ signaux: { contestee: 1, avis_negatif: 1, avis_positif: 1, lente: 16 }, total: 50, a_moi: 9, liste, corrections });
        case 'unanswered_list': return rend([{ question: 'Prix du ciment ?', count: 4, last: quand }]);
        case 'sujets_lire': return rend(sujets);
        case 'sujet_choix': sujets = sujets.filter((x) => x.sujet !== c.sujet); return rend({ ok: true });
        case 'quality_report': return rend({ days: [{ jour: '2026-12-25', reponses: 50, sourcees: 20, generees_modele: 45, abstentions: 2, echecs: 0, latence_mediane_ms: 1500, latence_p95_ms: 6000, avis_utiles: 1, avis_negatifs: 1 }], reasons: {} });
        case 'suivi_detail': return rend({ piste: 'Aura avait de bonnes sources, mais la réponse ne les cite pas.', preuves: [{ url: 'https://exemple.test/b', titre: 'Page officielle', origine: 'web', rang: 'A', raison: 'organisme officiel', etat: 'retenue', motif: null, lue: true }, { url: 'javascript:alert(2)', titre: '<img src=x onerror=alert(1)>', origine: 'web', rang: 'E', raison: '', etat: 'ecartee', motif: 'site trompeur', lue: false }], a_moi: true, titre: 'Mon passeport', position: 3, total: 8, latence_ms: 2100, modele: 'Aura (x)', competence: null, sources: [{ titre: 'Piège', url: 'javascript:alert(1)' }, { titre: 'Officiel', url: 'https://exemple.test/a' }], messages: [{ role: 'user', texte: 'Avant', le: quand }, { role: 'user', texte: XSS, le: quand }, { role: 'assistant', texte: 'Dix francs', le: quand, cible: true }, { role: 'user', texte: 'Non, c’est faux', le: quand }] });
        case 'correction_enregistrer': corrections = [{ id: 'c1', question: c.question, formulations: c.formulations, consigne: c.consigne, actif: true, usages: 0, dernier_usage: null }]; if (c.message_id) liste.find((x) => x.id === c.message_id).statut = 'corrigee'; return rend({ id: 'c1' });
        case 'suivi_statut': liste.find((x) => x.id === c.message_id).statut = c.statut === 'ignoree' ? 'ignoree' : null; return rend({ ok: true });
        case 'correction_actif': corrections[0].actif = c.actif; return rend({ ok: true });
        case 'correction_supprimer': corrections = []; return rend({ ok: true });
        case 'correction_essai': return rend({ correction: /passeport/i.test(c.question) ? corrections[0] : null });
        default: return rend({ ok: true });
      }
    });
    const photo = (n) => process.env.CAPTURE && p.screenshot({ path: `${process.env.CAPTURE}-${n}.png`, fullPage: true });
    await p.goto('http://localhost:4274/admin#feedback'); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('[data-m="m1"]', { timeout: 8000 });
    check(/2 réponses à relire/.test(await p.innerText('#suPriorites')) && /ciment/.test(await p.innerText('#suPriorites')), 'par quoi commencer : priorités claires'); await photo('1');
    check(/Mon passeport.*réponse 3 sur 8/.test((await p.innerText('[data-m="m1"]')).replace(/\s+/g, ' ')), 'la conversation et l’endroit exact sont indiqués');
    check(/autre personne/.test(await p.innerText('[data-m="m2"]')) && await p.locator('#view img, main img').count() === 0, 'autre personne : pas de titre ; texte piégé inoffensif');
    await p.click('[data-m="m1"] [data-su="voir"]'); await p.waitForSelector('.su-msg.cible'); check(await p.locator('.su-msg').count() === 4 && /à revoir/.test(await p.innerText('.su-msg.cible')), 'la réponse est montrée dans sa conversation');
    check(await p.locator('.su-zone > p a').count() === 1 && await p.locator('.su-zone > p a').getAttribute('href') === 'https://exemple.test/a', 'sources : lien piégé retiré'); const pv = (await p.innerText('.su-preuves')).replace(/\s+/g, ' '); check(/Où chercher : Aura avait de bonnes sources/.test(pv) && /non citées \(1\) A Page officielle · organisme officiel · page ouverte/.test(pv) && /Écartées \(1\) E .*site trompeur/.test(pv) && await p.locator('.su-preuves a').count() === 1 && await p.locator('.su-preuves img').count() === 0, 'preuves : trouvées, gardées, écartées et piste, sans lien piégé'); await photo('2');
    await p.click('[data-m="m1"] [data-su="corriger"]'); const pre = await p.inputValue('.su-form [name="question"]'); check(/passeport/.test(pre) && !/@|0701/.test(pre), 'question préremplie sans e-mail ni téléphone');
    await p.fill('.su-form [name="consigne"]', 'Le timbre coûte 40 000 F.'); await p.click('.su-form .primary'); await p.waitForSelector('[data-c="c1"]'); check(appels.some((a) => a.action === 'correction_enregistrer' && a.message_id === 'm1') && await p.locator('[data-m="m1"]').count() === 0, 'corrigée : elle quitte la liste à revoir');
    await p.fill('#suEssai input', 'combien coûte le passeport'); await p.click('#suEssai .btn'); await p.waitForFunction(() => /suivra la correction/.test(document.querySelector('#suEssaiR').textContent)); await p.fill('#suEssai input', 'le riz'); await p.click('#suEssai .btn'); await p.waitForFunction(() => /comme d’habitude/.test(document.querySelector('#suEssaiR').textContent)); check(true, 'essai : on voit si la correction s’applique');
    await p.click('[data-m="m2"] [data-su="rien"]'); await p.waitForFunction(() => /Rien à revoir/.test(document.querySelector('#suListe').textContent)); await p.click('[data-su="filtre"][data-v="traitees"]'); check(await p.locator('#suListe .su-rep').count() === 2, 'les réponses traitées restent consultables');
    await p.click('[data-c="c1"] [data-su="pause"]'); await p.waitForFunction(() => /En pause/.test(document.querySelector('#suCorrections').textContent)); await p.click('[data-c="c1"] [data-su="supprimer"]'); await p.waitForFunction(() => /Aucune correction/.test(document.querySelector('#suCorrections').textContent)); check(true, 'mettre en pause, supprimer');
    await p.click('[data-q="0"] [data-su="repondre"]'); check(await p.inputValue('[data-q="0"] [name="question"]') === 'Prix du ciment ?', 'une question sans réponse se corrige aussi'); await photo('3');
    check(/créer : cabane, bois.*3 fois · 28\/12\/2026/.test((await p.innerText('#suSujets')).replace(/\s+/g, ' ')) && await p.locator('#suSujets img').count() === 0, 'compétences à ajouter : sujet, nombre de demandes, texte piégé inoffensif');
    await p.click('#suSujets .su-rep:first-child [data-su="garder"]'); await p.waitForFunction(() => document.querySelectorAll('#suSujets .su-rep').length === 1); await p.click('#suSujets [data-su="ecarter"]'); await p.waitForFunction(() => /Aucun sujet/.test(document.querySelector('#suSujets').textContent)); const ch = appels.filter((a) => a.action === 'sujet_choix'); check(ch.length === 2 && ch[0].garder === true && ch[1].garder === false, 'garder ou écarter : seul l’administrateur décide');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement sur téléphone');
    lent = true; await p.click('#nav [data-tab="feedback"]'); await p.waitForSelector('#suListe', { state: 'attached' }); await p.click('#nav [data-tab="plans"]'); await p.waitForTimeout(900);
    check(!/Cannot|null|À améliorer/.test(await p.innerText('#main')), 'onglet quitté pendant son chargement : aucune erreur dans l’onglet suivant'); check(!errors.length, `aucune erreur (${errors.join(' | ')})`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
