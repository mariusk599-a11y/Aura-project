// Corriger un Word dans son fichier d'origine : seuls les mots changent ; police, image, tableau, en-tête et corrections des autres restent. Téléphone.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const zlib = require('zlib');
const DIST = path.resolve(__dirname, '..', 'dist'), DOC = path.join(__dirname, 'documents'), TYPES = { '.js': 'text/javascript', '.html': 'text/html' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, q.url.split('?')[0]); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html'); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'text/html' }); r.end(fs.readFileSync(f)); });
let fails = 0, passes = 0; const check = (ok, m, d = '') => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}${ok ? '' : `\n${String(d).slice(0, 1200)}`}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
/** Fichiers d'une archive, lus par le répertoire central et vérifiés par leur somme de contrôle. */
const ouvrir = (o) => { const out = {}; let p = o.readUInt32LE(o.length - 6); for (let n = o.readUInt16LE(o.length - 12); n > 0; n--) { const ln = o.readUInt16LE(p + 28), nom = o.toString('utf8', p + 46, p + 46 + ln), d = o.readUInt32LE(p + 42), pris = o.readUInt32LE(p + 20), q = d + 30 + o.readUInt16LE(d + 26) + o.readUInt16LE(d + 28), brut = o.subarray(q, q + pris), t = o.readUInt16LE(p + 10) ? zlib.inflateRawSync(brut) : brut; if (zlib.crc32 && zlib.crc32(t) !== o.readUInt32LE(p + 16)) throw new Error(`somme fausse : ${nom}`); out[nom] = t; p += 46 + ln + o.readUInt16LE(p + 30) + o.readUInt16LE(p + 32); } return out; };
const FAUTES = [['les planteur', 'les planteurs'], ['des planteur', 'des planteurs'], ['a mangé', 'ont mangé'], ['sont rentrer', 'sont rentrés'], ['ont vendus', 'ont vendu'], ['pas diffusé', 'pas diffuser'], ['Quantité vendu', 'Quantité vendue'], ['prochaine réunions', 'prochaine réunion'], ["n'as pas", "n'a pas"], ['proposer par', 'proposé par'], ['vendredi prochaine', 'vendredi prochain']];
const corrige = (t) => FAUTES.reduce((x, [a, b]) => x.replace(new RegExp(`${a}(?!\\p{L})`, 'u'), b), t);
srv.listen(4236, async () => {
  const b = await chromium.launch(), S = process.env.SORTIE;
  try {
    const page = async (reponse = corrige) => {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: S ? 2 : 1, acceptDownloads: true }), p = await ctx.newPage(); p.setDefaultTimeout(9000); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(e.message)); p.questions = 0;
      await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } })); await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
      await ctx.route('**/functions/v1/**', (r) => { const c = r.request().postDataJSON?.() ?? {}; if (r.request().url().includes('aura-fiches') && c.message) p.questions++; return r.fulfill({ json: r.request().url().includes('aura-document') ? { textes: c.passages.map(reponse), a_verifier: [] } : {} }); });
      await p.goto('http://localhost:4236/'); await p.waitForTimeout(900); return p;
    };
    const prendre = async (p, s, nom) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(s)]), o = fs.readFileSync(await d.path()); if (S) fs.writeFileSync(path.join(S, nom), o); return { o, nom: d.suggestedFilename(), f: ouvrir(o) }; };
    const texte = (x) => x.toString().replace(/<w:p[ >]/g, '\n$&').replace(/<[^>]+>/g, '');
    const avant = ouvrir(fs.readFileSync(path.join(DOC, 'fautes.docx'))), p = await page();
    // Depuis la discussion : le fichier joint et « corrige les fautes ».
    await p.setInputFiles('#fileInput', path.join(DOC, 'fautes.docx')); await p.waitForSelector('.piece:not([aria-busy])'); await p.fill('#input', 'Corrige les fautes de ce document'); await p.press('#input', 'Enter');
    await p.waitForSelector('.doc-corrections li').catch(async () => check(false, 'corrections affichées', await p.innerText('body'))); const n = await p.locator('.doc-corrections li').count();
    check(n === 10 && p.questions === 0, `« corrige les fautes » avec un Word joint : corrigé dans le fichier, ${n} corrections montrées`, await p.innerText('#sheetBody')); if (S) await p.screenshot({ path: path.join(S, 'liste.png') });
    const net = await prendre(p, '[data-word="net"]', 'net.docx'), x = net.f['word/document.xml'].toString(), t = texte(x);
    check(/^fautes.*corrige.*\.docx$/.test(net.nom) && /Les planteurs ont mangé ensemble, puis ils sont rentrés chez eux\. Ils ont vendu 1 250 sacs\./.test(t) && /Quantité vendue/.test(t) && /prochaine réunion :/.test(t) && /n'a pas de solution déjà proposé par Awa/.test(t), 'Word corrigé : toutes les fautes, à leur place', t);
    check(/planteurs/.test(texte(net.f['word/header1.xml'])) && /diffuser/.test(texte(net.f['word/footer1.xml'])), 'en-tête et pied de page corrigés');
    check(/vendredi prochaine/.test(t), 'une date calculée par Word n’est pas touchée');
    const memes = Object.keys(avant).filter((k) => !/document|header1|footer1/.test(k) || /rels/.test(k)); check(Object.keys(net.f).join() === Object.keys(avant).join() && memes.every((k) => avant[k].equals(net.f[k])), `images, styles et réglages identiques, octet pour octet (${memes.length} fichiers)`);
    const forme = (d) => ['<w:rPr>', '<w:b/>', 'C00000', '<w:drawing', '<w:tbl>', '<w:tab/>', '<w:ins '].map((k) => d.toString().split(k).length - 1).join(); check(forme(x) === forme(avant['word/document.xml']), 'gras, couleur, image et tableau : inchangés', `${forme(x)} / ${forme(avant['word/document.xml'])}`);
    const vis = await prendre(p, '[data-word="visible"]', 'visible.docx'), v = vis.f['word/document.xml'].toString();
    const refuse = v.replace(/<w:ins [^>]*w:author="Aura"[\s\S]*?<\/w:ins>/g, '').replace(/w:delText/g, 'w:t'), accepte = v.replace(/<w:del [\s\S]*?<\/w:del>/g, '');
    check((v.match(/<w:del /g) ?? []).length >= 7 && texte(accepte) === t, 'corrections visibles : tout accepter donne le texte corrigé', texte(accepte)); check(/Les planteurs a mangé ensemble, puis ils sont rentrer chez eux/.test(texte(refuse)), 'corrections visibles : tout refuser rend l’original', texte(refuse)); check(/w:author="Awa"/.test(v), 'les corrections d’une autre personne sont gardées');
    await p.uncheck('[data-mot="2"]'); const mot = await p.locator('.doc-corrections li').nth(2).innerText(), moins = await prendre(p, '[data-word="net"]', 'moins.docx'); check(texte(moins.f['word/document.xml']) !== t && /9 corrections/.test(await p.innerText('[data-etat]')), 'une correction décochée n’est pas appliquée', mot);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !p.erreurs.length, 'téléphone : aucun débordement, aucune erreur', p.erreurs);
    // Un modèle qui réécrit, change un nombre ou ajoute du texte n'est pas suivi.
    const q = await page((z) => (/1 250/.test(z) ? z.replace('1 250', '1 520') : /Rapport/.test(z) ? 'Voici le texte corrigé pour vous, avec une longue explication inutile sur la grammaire française' : z)); await q.evaluate(() => document.querySelector('[data-panel="document"]').click()); await q.setInputFiles('#sheetBody input[type=file]', path.join(DOC, 'fautes.docx')); await q.click('[data-corriger]'); await q.waitForSelector('.doc-word');
    check(/Aucune faute/.test(await q.innerText('.doc-word')) && /2 passages n’ont pas pu être corrigés avec certitude/.test(await q.innerText('[data-etat]')), 'nombre changé ou texte réécrit : refusé et dit', await q.innerText('#sheetBody'));
  } catch (e) { check(false, e.message); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
