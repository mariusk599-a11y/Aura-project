// « Mets ça en version Word » : le document s'affiche dans la conversation et se télécharge vraiment, lisible, en Word et en PDF.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const page0 = fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'index.html'));
let fails = 0, passes = 0, seul = ''; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page0); });
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' }, B = '```';
const CV = `# MINA TOTO
**Electromechanical Maintenance Technician**
[Ville], Côte d’Ivoire | [Téléphone] | mina@example.org
*Open to international relocation*

## PROFESSIONAL SUMMARY
Technician with experience in industrial plant monitoring, preventive and corrective maintenance, instrumentation and safety procedures.

## TECHNICAL SKILLS
*   **Operations:** technical rounds, parameter logging, alarms.
*   **Maintenance:** fault finding, electromechanical repairs.

## WORK EXPERIENCE
**Maintenance Technician, Central plant, Abidjan** | April 2025 – Present
*   Conducts technical rounds & monitors <equipment>.
*   Performs lockout and tagout before each intervention.

## LANGUAGES
| Language | Level |
|---|---|
| French | Fluent |
| English | Basic |`;
srv.listen(4232, async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1, acceptDownloads: true }), p = await ctx.newPage(), errors = []; p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message));
    let reponse = '', n = 0, demande = '', tours = 0;
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } })); await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/functions/v1/**', (r) => { if (!r.request().url().includes('aura-fiches') || !r.request().postData()) return r.fulfill({ json: {} }); demande = JSON.parse(r.request().postData()).message; return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: reponse })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${++n}`, conversation_id: 'c1', cited: [], charged: 0, final_text: reponse })}\n\n` }); });
    const photo = async (nom) => { if (process.env.CAPTURE) { await p.waitForTimeout(250); await p.screenshot({ path: `${process.env.CAPTURE}/${nom}.png` }); } };
    const attendre = (k) => p.waitForFunction((x) => document.querySelectorAll('.msg-actions:not([hidden]) [data-act="copy"]').length >= x, k, { timeout: 8000 });
    const demander = async (q, t) => { reponse = t; await p.fill('#input', q); await p.click('#sendBtn'); await attendre(++tours); };
    await p.goto('http://localhost:4232/'); await p.waitForTimeout(1000);
    await demander('adapte ca en version word', `Voici votre fichier **Word**.\n\n${B}fichier\ndocx | MINA TOTO\n${CV}\n${B}`);
    const z = p.locator('.fichier'), t = await p.locator('#messages').innerText();
    check(await z.count() === 1 && /WORK EXPERIENCE/.test(t) && !/docx \||```/.test(t), 'le document se lit, sans aucun code'); check((await z.locator('.fichier-actions .btn').allInnerTexts()).join() === 'Télécharger Word,PDF', 'boutons Word et PDF visibles tout de suite');
    await z.locator('.fichier-tete').scrollIntoViewIfNeeded(); await photo('fichier');
    const prendre = async (clic) => { const [d] = await Promise.all([p.waitForEvent('download'), clic()]); const c = await d.path(); if (process.env.CAPTURE) fs.copyFileSync(c, `${process.env.CAPTURE}/${d.suggestedFilename()}`); return { nom: d.suggestedFilename(), o: fs.readFileSync(c).toString('latin1') }; };
    const w = await prendre(() => z.locator('[data-format="docx"]').click()); check(w.nom === 'MINA TOTO.docx' && w.o.startsWith('PK') && w.o.includes('word/document.xml'), 'un vrai fichier Word est téléchargé');
    const pdf = await prendre(() => z.locator('[data-format="pdf"]').click()); check(pdf.nom === 'MINA TOTO.pdf' && pdf.o.startsWith('%PDF'), 'un vrai PDF est téléchargé');
    check(await z.locator('mark').count() === 2 && /en jaune/.test(await z.innerText()), 'les passages à modifier sont en jaune');
    check((await z.locator('.fichier-styles .btn').allInnerTexts()).join() === 'Moderne,Sobre,Élégant' && await z.locator('.docu.moderne .docu-cote').count() === 1, 'un CV propose trois modèles, Moderne d’abord'); const tailles = new Set([w.o.length]);
    for (const s of ['sobre', 'elegant']) { await z.locator(`[data-style="${s}"].btn`).click(); check(await z.locator(`.docu.${s}`).count() === 1 && /WORK EXPERIENCE/.test(await z.innerText()), `aperçu ${s}`); await photo(s); const y = await prendre(() => z.locator('[data-format="docx"]').click()); tailles.add(y.o.length); }
    check(tailles.size === 3, 'chaque modèle donne un fichier Word différent'); await z.locator('[data-style="moderne"].btn').click();
    const m = await p.evaluate(() => ({ l: document.documentElement.scrollWidth, h: [...document.querySelectorAll('.fichier .btn')].map((x) => x.getBoundingClientRect().height) })); check(m.l <= 390 && m.h.every((h) => h >= 32), 'aucun débordement sur téléphone');
    await p.locator('[data-act="suite"]').last().click(); const w2 = await prendre(() => p.locator('.msg-suite [data-act="word"]').last().click()); check(w2.o === w.o || w2.o.length === w.o.length, 'le menu « ⋯ » donne aussi le document');
    await demander('un tableau de budget en excel', `Voici.\n\n${B}fichier\nxlsx | Budget\n| Poste | Montant |\n|---|---|\n| Loyer | 50000 |\n${B}`); const x = await prendre(() => p.locator('[data-format="xlsx"]').click()); check(x.nom === 'Budget.xlsx' && x.o.startsWith('PK'), 'un vrai fichier Excel est téléchargé');
    await demander('cv et lettre', `Voici.\n\n${B}fichier\ndocx | Mon CV\n${CV}\n${B}\n\n${B}fichier\ndocx | Ma lettre\nObjet : candidature\n\nMadame, Monsieur,\n${B}`); const l = await prendre(() => p.locator('.fichier').last().locator('[data-format="docx"]').click()); check(l.nom === 'Ma lettre.docx' && await p.locator('.msg').last().locator('.fichier').count() === 2, 'deux documents, chacun avec son fichier');
    await demander('piège', `${B}fichier\ndocx | <img src=x onerror=window.pirate=1>\n<script>window.pirate=1</script>\n${B}`); check(!(await p.evaluate(() => window.pirate)), 'un texte piégé reste du texte'); check(errors.length === 0, `aucune erreur JavaScript ${errors.join(' ')}`);
  } catch (e) { check(false, e.message.replace(/\s+/g, ' ').slice(0, 400)); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
