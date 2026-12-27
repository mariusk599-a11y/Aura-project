// Tableaux dans une réponse : aucun mot coupé sur téléphone, « <br> » jamais lu, page jamais élargie.
// Constaté le 27/12/2026 : « Fa-mill-e », « Inte-l » sur un écran de téléphone.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) throw new Error(m); console.log('✓', m); };
(async () => {
  const { renderMarkdown } = await import(path.resolve(__dirname, '../web/src/markdown.js'));
  const md = '| Famille | Constructeur | Segments principaux | Points forts |\n|---|---|---|---|\n| **Threadripper** | Intel | Grand public, stations de travail | Bonnes performances, support rapide des nouvelles instructions |\n| **Couleurs** | A \\| B | Un<br>Deux <script>x</script> |';
  const { html } = renderMarkdown(md, 0);
  ok(!/&lt;br/.test(html) && html.includes('Un<br>Deux') && !html.includes('<script>'), 'retour à la ligne rendu, le reste échappé');
  ok(html.includes('A | B') && (html.match(/<td>/g) || []).length === 8, 'barre échappée gardée, case manquante laissée vide');
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  for (const w of [320, 360, 412, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.setContent('<html><body></body></html>'); await p.addStyleTag({ content: fs.readFileSync(path.join(__dirname, '../web/src/style.css'), 'utf8') });
    const r = await p.evaluate((h) => {
      document.body.innerHTML = `<div class="msg assistant"><div class="body">${h}</div></div>`;
      // Un mot coupé occupe plusieurs lignes : on mesure chaque mot.
      const coupes = []; const lire = document.createTreeWalker(document.querySelector('table'), NodeFilter.SHOW_TEXT);
      while (lire.nextNode()) for (const m of lire.currentNode.data.matchAll(/\p{L}+/gu)) { const g = document.createRange(); g.setStart(lire.currentNode, m.index); g.setEnd(lire.currentNode, m.index + m[0].length); if (new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size > 1) coupes.push(m[0]); }
      return { coupes, page: document.documentElement.scrollWidth };
    }, html);
    ok(!r.coupes.length && r.page <= w, `écran de ${w} : aucun mot coupé ${r.coupes.join(', ')}, page de ${r.page}`); await p.close();
  }
  await b.close();
})().catch((e) => { console.error('✗', e.message); process.exit(1); });
