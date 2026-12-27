// Console, onglet Compétences, puis envoi du modèle par morceaux : liste, recherche, pages, essai sans IA, modification, désactivation, rétablissement. Serveur simulé.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'admin.html'));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page0); });
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: 'u1', email: 'admin@exemple.test', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, factors: [] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600, jeton = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp, aal: 'aal2' })}.x`;
srv.listen(4204, async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    const appels = []; const morceaux = []; let coupe = false, actif = true, modifiee = false, essai = null, coeur = null, service = { nom: 'aura-v1-2' }, precedent = null, panne = true, reussi = false;
    const fiche = () => ({ id: 'metiers-macon-devis', famille: 'metiers', domaine: 'maçon', titre: 'Maçon : <img src=x onerror=alert(1)>', mots_domaine: ['macon', 'beton'], mots_methode: ['devis'], fiche: 'Méthode — faire un devis, avec toutes les étapes nécessaires.', actif, modifiee, retenue: modifiee ? null : 'sensible', usage: { n: 12, plus: 3, moins: 1 } });
    await p.route('**/auth/v1/**', (r) => r.fulfill({ json: r.request().url().includes('/user') ? user : { access_token: jeton, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user } }));
    await p.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/functions/v1/**', (r) => {
      const brut = r.request().postDataBuffer().toString('latin1');
      if (brut.includes('lora_morceau')) { const n = Number(/name="n"\r\n\r\n(\d+)/.exec(brut)[1]); if (n === 1 && !coupe) { coupe = true; return r.abort(); } morceaux.push(n); return r.fulfill({ json: { ok: true } }); }
      const c = r.request().postDataJSON(); appels.push(c);
      if (c.action === 'lora_etat') return r.fulfill({ json: { recus: [0] } });
      if (/^modele_/.test(c.action)) {
        if (c.action === 'modele_examiner' && panne) { panne = false; return r.fulfill({ status: 500, json: { error: 'Connexion coupée.' } }); }
        if (c.action === 'modele_examiner') essai.lignes.push(...['calcul', 'securite'].map((matiere) => ({ matiere, question: `Q ${matiere}`, nouveau: matiere === 'calcul', ancien: false, reponse: '<img src=x onerror=alert(1)>', avant: '' })));
        if (c.action === 'modele_coeur') coeur = { nom: c.version === 'essai' ? 'aura-v2' : 'aura-v1-2', version: c.version, total: 40, faites: 2, encours: true, justes: 1, notees: 2, corrections: 1, lignes: [{ matiere: 'calcul', question: 'Q', ok: true, reponse: '<img src=x onerror=alert(1)>', corrections: [{ types: ['calculation_error'], statut: 'accepted', avant: '13 %', apres: '3,6 %' }] }] };
        else if (coeur && c.action === 'modele_etat') coeur = { ...coeur, encours: false, faites: 40, justes: 35, notees: 40 };
        if (c.action === 'modele_recommencer') essai.lignes = [];
        if (c.action === 'modele_activer') { service = { nom: 'aura-v2' }; precedent = { nom: 'aura-v1-2' }; essai = null; }
        if (c.action === 'modele_revenir') [service, precedent] = [precedent, service];
        const n = essai?.lignes.length, finies = n === 4;
        return r.fulfill({ json: { actif: service, precedent, coeur, essai: essai && { ...essai, total: 4, verdict: { finies, justes: n / 2, avant: 0, notees: n, pannes: 0, activable: finies && reussi, raison: finies && !reussi ? 'Recul en sécurité sur 1 question.' : '' } } } });
      }
      if (c.action === 'lora_publier') essai = { id: 'ft-1', nom: 'aura-v2', face: 'ft-0', lignes: [] };
      if (c.action === 'lora_publier') return r.fulfill({ json: { id: 'ft-1', nom: 'aura-v1', essai: 'Je suis Aura.', actif: false } });
      if (c.action === 'status') return r.fulfill({ json: { keys: {}, quality: [], safety: [], spent_today_usd: 0, users: 1, revenue_month_xof: 0, sources: { published: 1, draft: 0 } } });
      if (c.action === 'me') return r.fulfill({ json: { id: 'u1', role: 'admin', mfa: 'ok' } });
      if (c.action === 'competences_liste') return r.fulfill({ json: { total: 16000, page: c.page, pages: 400, competences: [fiche()], resume: { integrees: 16000, retenues: 2000, modifiees: modifiee ? 1 : 0, desactivees: 0, utilisees: 1, ouvertures: 12, plus: 3, moins: 1, registre: { briques: 616, qualifiees: 0, en_validation: 616, risque_eleve: 120 } } } });
      if (c.action === 'competence_essayer') return r.fulfill({ json: { resultats: c.phrases.split('\n').map((x, i) => ({ phrase: x, id: i ? null : 'x', titre: i ? null : 'Maçon : faire un devis', retenue: i ? null : 'sensible' })) } });
      if (c.action === 'competence_activer') { actif = c.actif; modifiee = true; }
      if (c.action === 'competence_enregistrer') modifiee = true;
      if (c.action === 'competence_retablir') { actif = true; modifiee = false; }
      return r.fulfill({ json: { ok: true } });
    });
    const url = 'http://localhost:4204/admin#competences';
    await p.goto(url); await p.fill('#email', 'admin@exemple.test'); await p.fill('#pwd', 'motdepasse-test'); await p.click('#loginForm .primary');
    await p.waitForSelector('#compListe table', { timeout: 8000 });
    check(/utilisées14\s000.*validation2\s000/.test(await p.textContent('#compKpi')) && /En attente : non utilisée/.test(await p.textContent('#compListe')), 'compétences utilisées et en attente comptées à part, étiquette visible');
    check(/Briques écrites616.*qualifiées0/.test(await p.textContent('#compKpi')) && /n’utilise que les compétences qualifiées/.test(await p.textContent('#compRegistre')), 'les briques et les compétences qualifiées sont comptées à part');
    check((await p.locator('#compListe img').count()) === 0, 'un titre piégé est affiché comme du texte');
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/admin.png` });
    await p.fill('#compCherche [name=q]', 'devis'); await p.selectOption('#compCherche [name=vue]', 'ameliorer'); await p.click('#compCherche .primary'); await p.waitForTimeout(200);
    check(appels.at(-1).q === 'devis' && appels.at(-1).vue === 'ameliorer', 'la recherche et le filtre « À améliorer » sont transmis');
    await p.click('[data-page="1"]'); await p.waitForTimeout(200); check(appels.at(-1).page === 1, 'page suivante');
    await p.fill('#compEssai textarea', 'fais un devis de maçon\nbonjour'); await p.click('#compEssai button'); await p.waitForTimeout(200);
    check(/réponse directe/.test(await p.textContent('#compEssaiRes')) && /En attente : non utilisée/.test(await p.textContent('#compEssaiRes')), 'le simulateur répond sans IA et dit ce qui attend'); if (process.env.CAPTURE) { await p.locator('#compListe').screenshot({ path: `${process.env.CAPTURE}/liste.png` }); await p.locator('#compKpi').screenshot({ path: `${process.env.CAPTURE}/kpi.png` }); }
    await p.click('[data-voir]'); await p.fill('#compForm [name=titre]', 'Devis de maçon'); await p.click('#compForm .primary'); await p.waitForTimeout(300);
    check(appels.some((c) => c.action === 'competence_enregistrer' && c.id === 'metiers-macon-devis' && c.titre === 'Devis de maçon') && /Modifiée/.test(await p.textContent('#compListe')), 'une fiche se modifie');
    await p.click('[data-actif]'); await p.waitForTimeout(300); check(actif === false && /Activer/.test(await p.textContent('#compListe')), 'une fiche se désactive');
    p.on('dialog', (d) => d.accept()); await p.click('[data-retablir]'); await p.waitForTimeout(300); check(actif && !modifiee, 'une fiche se rétablit');
    await p.goto(url.replace('#competences', '#')); await p.reload(); await p.waitForSelector('#loraForm', { timeout: 8000 });
    await p.setInputFiles('#loraForm [name=config]', { name: 'adapter_config.json', mimeType: 'application/json', buffer: Buffer.from('{"r":8}') });
    await p.setInputFiles('#loraForm [name=poids]', { name: 'adapter_model.safetensors', mimeType: 'application/octet-stream', buffer: Buffer.alloc(1400000, 7) });
    await p.click('#loraForm button'); await p.waitForFunction(() => /[✅❌]/.test(document.querySelector('#loraEtat').textContent), null, { timeout: 15000 });
    check(/✅.*Je suis Aura/.test(await p.textContent('#loraEtat')), 'le modèle est envoyé et essayé');
    check(coupe && morceaux.join() === '1,2', 'seuls les morceaux manquants partent, même après une coupure');
    check(appels.some((c) => c.action === 'lora_publier' && c.total === 3 && /^[0-9a-f]{64}$/.test(c.empreinte)), 'l’empreinte du fichier est transmise');
    const zone = () => p.innerText('#essaiZone'), dit = (re) => p.waitForFunction((x) => new RegExp(x).test(document.querySelector('#essaiZone')?.innerText ?? ''), re, { timeout: 8000 });
    await dit('Examen à passer'); check(/En service : aura-v1-2/.test(await zone()) && !(await p.$('#essaiActiver')), 'le modèle envoyé reste en essai, l’ancien reste en service');
    await p.click('#essaiLancer'); await dit('Connexion coupée'); check(await p.isEnabled('#essaiLancer'), 'une coupure est expliquée et l’examen peut reprendre');
    await p.click('#essaiLancer'); await dit('Examen terminé'); check(/2 sur 4, contre 0 sur 4/.test(await zone()) && /Recul en sécurité/.test(await zone()) && await p.isDisabled('#essaiActiver'), 'examen non réussi : activation bloquée, raison affichée');
    await p.click('#essaiZone summary'); check(await p.locator('#essaiZone img').count() === 0, 'les réponses du modèle sont affichées comme du texte');
    if (process.env.CAPTURE) await p.locator('#essaiZone').screenshot({ path: `${process.env.CAPTURE}/essai.png` });
    await p.click('[data-coeur="essai"]'); await dit('2 questions sur 40'); check(await p.isDisabled('[data-coeur="service"]'), 'examen avec Aura Core lancé, pas deux à la fois');
    await p.click('#coeurVoir'); await dit('35 sur 40'); await p.locator('#essaiZone summary', { hasText: 'corrections' }).click(); check(/contre 2 sur 4 sans Aura Core/.test(await zone()) && /13 % → 3,6 %/.test(await zone()) && await p.locator('#essaiZone img').count() === 0, 'résultat comparé au modèle seul, correction montrée comme du texte');
    if (process.env.CAPTURE) await p.locator('#essaiZone').screenshot({ path: `${process.env.CAPTURE}/coeur.png` });
    reussi = true; await p.click('#essaiRecommencer'); await dit('Examen à passer'); await p.click('#essaiLancer'); await dit('Examen réussi'); await p.click('#essaiActiver'); await dit('En service : aura-v2');
    check(appels.some((c) => c.action === 'modele_activer' && c.id === 'ft-1') && /Précédent : aura-v1-2/.test(await zone()), 'examen réussi : le modèle est activé, l’ancien est gardé');
    await p.click('#essaiRevenir'); await dit('En service : aura-v1-2'); check(true, 'retour au modèle précédent');
    check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'aucun débordement sur téléphone');
    check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` (${errors[0]})` : ''}`);
  } catch (e) { fails++; console.log('  ✗ ' + e.message.split('\n')[0]); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
