// Choix dans la conversation : boutons sous la dernière réponse seulement, un appui envoie la réponse, « Modifier » laisse écrire.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: 'a@exemple.org', is_anonymous: false, aud: 'authenticated', role: 'authenticated' };
const MAIL = "**Voici l'e-mail. Il n'est pas encore envoyé.**\n\n**À :** paul@exemple.org\n**Objet :** Réunion de lundi\n\n> Bonjour Paul,\n> La réunion est lundi à 9 h.\n\nJe l'envoie ?", RAPPEL = "**Rappel à confirmer**\n\n« Lire », demain.\n\nRien n'est encore programmé. Vous confirmez ?";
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
    check((await visibles()).join('|') === 'Envoyer|Modifier|Annuler', 'e-mail : trois choix'); check(envois.length === 1, 'rien ne part sans appui'); if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE });
    await p.click('.choix-action >> text="Modifier"'); check(await p.inputValue('#input') === 'Change ' && envois.length === 1, '« Modifier » laisse écrire, sans envoyer');
    reponse = RAPPEL; await p.click('.choix-action button.primary'); await n(2); check(envois[1] === 'Oui, envoie', 'un appui répond à ma place'); check(await p.inputValue('#input') === 'Change ', 'le brouillon est gardé');
    check((await visibles()).join('|') === 'Confirmer|Annuler', 'les anciens boutons disparaissent'); await p.fill('#input', '');
    reponse = 'Quand dois-je vous rappeler « Acheter du pain » ? Redites-le-moi.'; await p.click('.choix-action:visible >> text="Annuler"'); await n(3); check(envois[2] === 'Non, annule' && (await visibles()).length === 4, 'moment manquant : proposé en boutons');
    reponse = 'Voici un e-mail pour votre patron. Répondez oui.'; await p.click('.choix-action:visible >> text="Demain à 9 h"'); await n(4); check(envois[3] === 'Rappelle-moi demain à 9 h : Acheter du pain' && !(await visibles()).length, 'réponse ordinaire : aucun bouton');
    reponse = "**🎯 Votre objectif : Obtenir mon passeport**\n\n1. **Réunir les pièces**\n\nJe vous accompagne jusqu'au résultat ?"; await p.fill('#input', 'Je veux obtenir mon passeport avant mars'); await p.click('#sendBtn'); await n(5); check((await visibles()).join('|') === 'Commencer|Modifier|Non merci', 'objectif proposé : trois choix');
    reponse = "C'est parti.\n\n**Étape 1 sur 3 : Réunir les pièces**\n\nVérifiez la liste.\n\nOù en êtes-vous ?"; await p.click('.choix-action:visible >> text="Commencer"'); await n(6); check(envois[5] === 'Oui, commençons' && (await visibles()).join('|') === "C'est fait|Aide-moi|Je suis bloqué", 'étape : fait, aide ou bloqué'); if (process.env.CAPTURE2) await p.screenshot({ path: process.env.CAPTURE2 });
    reponse = 'Toutes les étapes sont faites.\n\nVotre objectif est-il atteint ?'; await p.click('.choix-action:visible >> text="Aide-moi"'); await n(7); check(envois[6] === 'Aide-moi pour cette étape : Réunir les pièces' && (await visibles()).join('|') === 'Oui, atteint|Pas encore', 'fin : seule la personne confirme');
    // Point du jour de l'administrateur : le code se tape dans la discussion, sans y être envoyé.
    let codeEnvoye = ''; await p.route('**/auth/v1/factors/**', (r) => { const v = r.request().url().endsWith('/verify'); if (v) codeEnvoye = JSON.parse(r.request().postData()).code; return v && codeEnvoye !== '123456' ? r.fulfill({ status: 422, json: { code: 'mfa_verification_failed', message: 'non' } }) : r.fulfill({ json: v ? { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user } : { id: 'ch', type: 'totp', expires_at: 9999999999 } }); });
    await p.unroute('**/auth/v1/**'); await p.route('**/auth/v1/user**', (r) => r.fulfill({ json: { ...user, factors: [{ id: 'f1', factor_type: 'totp', status: 'verified' }] } }));
    reponse = '**Votre point du jour**\n\n**Pour vous** : aucun rappel.\n\nPour voir aussi la console, entrez votre code à 6 chiffres.'; await p.fill('#input', 'Fais-moi le point'); await p.click('#sendBtn'); await n(8); check((await visibles()).join('|') === 'Entrer mon code', 'point du jour : code demandé');
    await p.click('.choix-action:visible >> text="Entrer mon code"'); await p.fill('#codeAdmin', '000000'); if (process.env.CAPTURE3) await p.screenshot({ path: process.env.CAPTURE3 }); await p.click('.code-admin button'); await p.waitForFunction(() => /incorrect/.test(document.querySelector('.code-admin [role="alert"]').textContent)); check(envois.length === 8, 'code faux : dit, rien n’est relancé');
    reponse = '**Votre point du jour**\n\n**À faire dans la console** : rien d’urgent.'; await p.fill('#codeAdmin', '123456'); await p.click('.code-admin button'); await n(9); check(envois[8] === 'Fais-moi le point' && !envois.some((x) => /123456|000000/.test(x)), 'code juste : demande relancée, code jamais dans la discussion');
    check(await p.locator('#pointAdmin').evaluate((e) => e.hidden), '« Mon point du jour » absent pour un compte ordinaire');
    // Conversation retrouvée : un lien l'ouvre, dans la page comme au chargement.
    const ID = '33333333-3333-4333-8333-333333333333', lues = []; p.on('request', (r) => { if (r.url().includes('/rest/v1/messages') && r.url().includes(ID)) lues.push(r.url()); });
    await p.evaluate((i) => { location.hash = `#c=${i}`; }, ID); await p.waitForTimeout(600); check(lues.length > 0 && !(await p.evaluate(() => location.hash)), 'lien vers une ancienne conversation : ouverte'); const k = lues.length;
    await p.unroute('**/rest/v1/**'); await p.route('**/rest/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/profiles') ? { role: 'admin', display_name: null } : [] }));
    await p.goto('about:blank'); await p.goto(`http://localhost:4288/#c=${ID}`); await p.waitForTimeout(1500); check(lues.length > k, 'même lien, au chargement');
    await p.goto('about:blank'); await p.goto('http://localhost:4288/'); await p.waitForTimeout(1200); check(await p.locator('#pointAdmin').isVisible(), 'administrateur : bouton visible à l’accueil'); if (process.env.CAPTURE4) await p.screenshot({ path: process.env.CAPTURE4 });
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse'); check(!errors.length, `aucune erreur ${errors.join(' ')}`);
  } catch (e) { fails++; console.log('  ✗', e.message.slice(0, 400)); }
  await b.close(); srv.close(); console.log(`\n${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
