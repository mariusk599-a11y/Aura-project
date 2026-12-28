// Devis à l'écran d'un téléphone : remplir, calculer, télécharger, partager ; taille du texte. Serveur simulé.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
srv.listen(4307, async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1, acceptDownloads: true }), p = await ctx.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); let appels = 0;
    await ctx.addInitScript(() => { window.partages = []; navigator.share = async (d) => { window.partages.push(d.text); }; });
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/functions/v1/**', (r) => { if (r.request().method() === 'POST') appels++; return r.request().method() === 'GET' ? r.fulfill({ status: 204 }) : r.fulfill({ contentType: 'text/event-stream', body: 'event: delta\ndata: {"text":"Le **ciel** est bleu [1]."}\n\nevent: done\ndata: {"message_id":"m1"}\n\n' }); });
    await p.goto('http://localhost:4307/'); await p.waitForTimeout(1000);
    const photo = async (n) => { if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/${n}.png` }); };
    const ouvrir = async () => { await p.click('#menuBtn'); await p.click('[data-panel="facture"]'); await p.waitForSelector('#faNumero'); };
    const deborde = () => p.evaluate(() => { const s = document.querySelector('#sheetBody'); return document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth + 1; });
    await ouvrir(); check(/^DEV-\d{4}-0001$/.test(await p.inputValue('#faNumero')), 'numéro de devis proposé'); await photo('devis-1');
    await p.click('[data-f="creer"]'); check(/votre nom/.test(await p.textContent('#faErreur')), 'un oubli est expliqué simplement');
    await p.fill('#faV_nom', 'Koné <img src=x onerror=alert(1)> BTP'); await p.fill('#faC_nom', 'Awa'); await p.fill('[data-l="0"][data-k="d"]', 'Carrelage'); await p.fill('[data-l="0"][data-k="q"]', '25'); await p.fill('[data-l="0"][data-k="p"]', '7 500');
    await p.click('[data-f="ajouter"]'); check(await p.inputValue('#faV_nom') !== '' && await p.inputValue('[data-l="0"][data-k="p"]') === '7 500', 'ajouter une ligne ne perd rien');
    await p.fill('[data-l="1"][data-k="d"]', 'Pose'); await p.fill('[data-l="1"][data-k="p"]', '62.500'); await p.fill('#faRemise', '10'); await p.fill('#faTaxe', '18'); await p.fill('#faAcompte', '50');
    check(await p.textContent('#faTotal') === 'Total : 265 500 FCFA', `total calculé pendant la saisie (${await p.textContent('#faTotal')})`); check(!(await deborde()), 'aucun débordement du formulaire'); check(await p.evaluate(() => getComputedStyle(document.querySelector('#sheetBody .fa-ligne')).display) === 'grid', 'chaque ligne du devis garde sa présentation'); await photo('devis-2');
    await p.click('[data-f="creer"]'); const doc = await p.textContent('.fa-doc'); check(/265 500 FCFA/.test(doc) && /132 750 FCFA/.test(doc) && /Awa/.test(doc), 'le devis est complet'); check(await p.locator('.fa-doc img').count() === 0, 'un nom piégé reste du texte'); check(!(await deborde()) && await p.evaluate(() => [...document.querySelectorAll('.fa-doc .table-wrap')].every((t) => t.scrollWidth <= t.clientWidth + 1)), 'aucun débordement du devis, tableau entier visible'); await photo('devis-3');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-f="pdf"]')]); check(/^Devis DEV-.*\.pdf$/.test(d.suggestedFilename()) && fs.readFileSync(await d.path()).toString('latin1', 0, 5) === '%PDF-', `PDF téléchargé (${d.suggestedFilename()})`); if (process.env.CAPTURE) await d.saveAs(`${process.env.CAPTURE}/devis.pdf`);
    await p.click('[data-f="partager"]'); const s = await p.evaluate(() => window.partages[0]); check(/Total à payer : 265 500 FCFA/.test(s) && !/\|---|##/.test(s), 'partage lisible');
    await p.click('[data-f="modifier"]'); check(/0001$/.test(await p.inputValue('#faNumero')), 'modifier garde le numéro'); check(await p.evaluate(() => !/Awa/.test(localStorage.getItem('aura-facture'))), 'le client n’est pas gardé sur l’appareil');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); await ouvrir(); check(/0002$/.test(await p.inputValue('#faNumero')) && /Koné/.test(await p.inputValue('#faV_nom')), 'devis suivant : nouveau numéro, vos informations déjà remplies');
    await p.click('[data-f="type"][data-v="facture"]'); check(/^FAC-\d{4}-0001$/.test(await p.inputValue('#faNumero')), 'les factures ont leur propre suite de numéros'); check(appels === 0, 'aucun appel au serveur, aucun quota utilisé');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.fill('#input', 'Pourquoi le ciel est bleu ?'); await p.click('#sendBtn'); await p.waitForSelector('[data-act="partager"]'); const avant = await p.locator('.msg.assistant .body').last().evaluate((e) => e.querySelector('p').getBoundingClientRect().height);
    await p.click('[data-act="partager"]'); await p.click('[data-pt="envoyer"]'); await p.waitForFunction(() => window.partages.length > 1); await p.click('dialog.partage [data-fin]'); check(await p.evaluate(() => window.partages[1]) === 'Le *ciel* est bleu.', 'une réponse se partage sans numéros de source');
    await p.click('#menuBtn'); await p.click('#drawer [data-panel="settings"]'); await p.selectOption('#setTaille', '1.3'); check(!(await deborde()), 'grand texte : aucun débordement des réglages'); await photo('taille'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const apres = await p.locator('.msg.assistant .body').last().evaluate((e) => e.querySelector('p').getBoundingClientRect().height); check(apres > avant * 1.2, 'le texte des réponses grandit'); await photo('taille-2');
    await ouvrir(); check(!(await deborde()), 'grand texte : aucun débordement du devis'); await p.reload(); await p.waitForTimeout(800); check(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--taille').trim()) === '1.3', 'la taille choisie est gardée');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n').slice(0, 4).join(' ')); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
