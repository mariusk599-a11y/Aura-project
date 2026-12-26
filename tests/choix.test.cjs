// Choix dans la conversation : boutons sous la dernière réponse seulement, un appui envoie la réponse, « Modifier » laisse écrire.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: 'a@exemple.org', is_anonymous: false, aud: 'authenticated', role: 'authenticated' };
const MAIL = "**Voici l'e-mail. Il n'est pas encore envoyé.**\n\n**À :** paul@exemple.org\n**Objet :** Réunion de lundi\n\n> Bonjour Paul,\n> La réunion est lundi à 9 h.\n\nRépondez **oui** pour l'envoyer, **non** pour l'annuler, ou dites-moi quoi changer.", RAPPEL = "**Rappel à confirmer**\n\n« Lire », demain.\n\nRien n'est encore programmé. Répondez **oui** pour confirmer, ou **non** pour annuler.";
srv.listen(4288, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = [], envois = []; let reponse = MAIL; p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => { if (!r.request().url().includes('aura-fiches') || !r.request().postData()) return r.fulfill({ json: {} }); envois.push(JSON.parse(r.request().postData()).message); return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: reponse })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${envois.length}`, conversation_id: 'c1', cited: [], charged: 0, final_text: reponse, suggestions: {} })}\n\n` }); });
    await p.goto('http://localhost:4288/'); await p.waitForTimeout(900);
    const n = (x) => p.waitForFunction((k) => document.querySelectorAll('.msg.assistant .msg-actions:not([hidden])').length === k, x), visibles = () => p.locator('.choix-action button:visible').allInnerTexts();
    await p.fill('#input', 'Envoie un e-mail à paul@exemple.org'); await p.click('#sendBtn'); await n(1);
    check((await visibles()).join('|') === 'Envoyer|Envoyer et recevoir sa réponse|Modifier|Annuler', 'e-mail : quatre choix'); check(envois.length === 1, 'rien ne part sans appui'); if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE });
    await p.click('.choix-action >> text="Modifier"'); check(await p.inputValue('#input') === 'Change ' && envois.length === 1, '« Modifier » laisse écrire, sans envoyer');
    reponse = RAPPEL; await p.click('.choix-action button.primary'); await n(2); check(envois[1] === 'Oui, envoie', 'un appui répond à ma place'); check(await p.inputValue('#input') === 'Change ', 'le brouillon est gardé');
    check((await visibles()).join('|') === 'Confirmer|Annuler', 'les anciens boutons disparaissent'); await p.fill('#input', '');
    reponse = 'Quand dois-je vous rappeler « Acheter du pain » ? Redites-le-moi.'; await p.click('.choix-action:visible >> text="Annuler"'); await n(3); check(envois[2] === 'Non, annule' && (await visibles()).length === 4, 'moment manquant : proposé en boutons');
    reponse = 'Voici un e-mail pour votre patron. Répondez oui.'; await p.click('.choix-action:visible >> text="Demain à 9 h"'); await n(4); check(envois[3] === 'Rappelle-moi demain à 9 h : Acheter du pain' && !(await visibles()).length, 'réponse ordinaire : aucun bouton');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse'); check(!errors.length, `aucune erreur ${errors.join(' ')}`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
