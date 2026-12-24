// Code testé : l'espace d'essai exécute réellement Python, JavaScript et HTML, isolé du compte et du réseau. Aucun appel au vrai serveur.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dist = path.resolve(__dirname, '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = http.createServer((q, r) => {   // mêmes en-têtes que vercel.json
  const p = q.url.split('?')[0]; const f = path.join(dist, p === '/' ? 'index.html' : p); const ok = fs.existsSync(f) && fs.statSync(f).isFile();
  r.writeHead(ok ? 200 : 404, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless', 'x-content-type-options': 'nosniff', ...(p.startsWith('/python/') ? { 'access-control-allow-origin': '*' } : {}) }); r.end(ok ? fs.readFileSync(f) : '');
});
let fails = 0, passes = 0; const check = (ok, m) => { ok ? passes++ : fails++; console.log(`  ${ok ? '✓' : '✗'} ${m}`); };
const user = { id: '1', email: null, is_anonymous: true, aud: 'authenticated', role: 'authenticated' };
const bloc = (l, c) => `Voici.\n\n\`\`\`${l}\n${c}\n\`\`\`\n`;
srv.listen(4203, async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.CAPTURE ? 2 : 1 });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => { if (!/setting 'textContent'/.test(e.message)) errors.push(e.message); });   // sauf la faute volontaire de la page essayée
    let reponse = '', correction = null, corrections = [], n = 0, dehors = 0;
    for (const ev of ['requestfinished', 'requestfailed']) p.on(ev, (q) => { if (/interdit\.example/.test(q.url()) && q.failure()?.errorText !== 'csp') dehors++; });   // « csp » : refusée avant l'envoi
    await ctx.route('**/auth/v1/**', (r) => r.fulfill({ json: { access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } }));
    await ctx.route('**/rest/v1/**', (r) => r.fulfill({ json: [] }));
    await ctx.route('**/functions/v1/**', (r) => {
      if (r.request().method() === 'GET') return r.fulfill({ status: 204 });   // réveil
      const q = r.request(); if (!q.url().includes('aura-fiches')) return r.fulfill({ json: {} });
      const d = q.postDataJSON();
      if (d.correction) { corrections.push(d.correction); return correction ? r.fulfill({ json: { texte: correction } }) : r.fulfill({ status: 429, json: { error: 'La correction automatique n’est plus disponible aujourd’hui.' } }); }
      return r.fulfill({ contentType: 'text/event-stream', body: `event: delta\ndata: ${JSON.stringify({ text: reponse })}\n\nevent: done\ndata: ${JSON.stringify({ message_id: `m${++n}`, conversation_id: 'c1', cited: [], charged: 0 })}\n\n` });
    });
    await p.goto('http://localhost:4203/'); await p.waitForTimeout(1200);
    const demander = async (texte, question = 'écris un programme', corrige = null) => {
      reponse = texte; correction = corrige; corrections = [];
      const avant = await p.locator('#messages figure.code').count();
      await p.fill('#input', question); await p.click('#sendBtn');
      await p.waitForFunction((k) => document.querySelectorAll('#messages figure.code').length > k, avant);
      const z = p.locator('#messages .essai').last();
      await p.waitForFunction(() => { const e = [...document.querySelectorAll('#messages .essai')].at(-1); return e && !e.hidden && !e.classList.contains('cours'); }, null, { timeout: 40000 }).catch(() => {});
      return { type: ((await z.getAttribute('class')) ?? '').replace('essai', '').trim(), t: (await z.textContent()) ?? '' };
    };
    const vu = (nom, r, type, re) => check(r.type === type && re.test(r.t), `${nom}${r.type === type && re.test(r.t) ? '' : ` → ${r.type} : ${r.t.slice(0, 200)}`}`);

    vu('JavaScript juste', await demander(bloc('javascript', 'const f = (n) => n * 2;\nconsole.log(f(4));\nconsole.assert(f(2) === 4);\nconsole.assert(f(0) === 0);')), 'ok', /sans erreur · 2 vérifications réussies.*8/s);
    vu('JavaScript faux, corrigé puis réessayé', await demander(bloc('javascript', 'const f = (n) => n + 2;\nconsole.log(f(4));\nconsole.assert(f(3) === 6, "double");'), 'écris', bloc('javascript', 'const f = (n) => n * 2;\nconsole.log(f(4));\nconsole.assert(f(3) === 6, "double");')), 'ok', /Corrigé par Aura \(1 erreur trouvée\)/);
    check(corrections.length === 1 && /Vérification échouée : double/.test(corrections[0].erreur) && corrections[0].bloc === 0, 'l’erreur réelle est envoyée à la correction');
    check(/n \* 2/.test(await p.locator('#messages figure.code').last().textContent()), 'le code affiché est le code corrigé');
    const faux = bloc('js', 'const a = 1;\nconsole.log(a);\ninconnue();');
    vu('toujours faux après deux corrections : dit clairement', await demander(faux, 'écris', faux), 'ko', /pas réussi à la corriger en deux essais/);
    check(corrections.length === 2, 'deux corrections au plus');
    vu('correction indisponible : erreur montrée', await demander(faux), 'ko', /plus disponible aujourd’hui.*inconnue is not defined/s);
    vu('boucle sans fin arrêtée', await demander(bloc('js', 'let i = 0;\nwhile (true) {\n  i++;\n}')), 'ko', /ne s’arrête pas/);
    vu('réseau coupé (fetch)', await demander(bloc('js', 'const r = await fetch("https://interdit.example/x");\nconsole.log(r.status);\nconsole.log("fini");')), 'non', /accès à Internet/);
    vu('code de page web non jugé', await demander(bloc('js', 'const b = document.querySelector("b");\nb.textContent = "x";\nconsole.log(b);')), 'non', /page web/);
    vu('module Node non jugé', await demander(bloc('js', 'const fs = require("fs");\nconst t = 1;\nconsole.log(fs, t);')), 'non', /fs/);
    vu('page web juste, avec stockage local', await demander(bloc('html', '<!doctype html><html><head><title>T</title></head>\n<body><p id="a"></p><script>\nlocalStorage.setItem("k","1");document.getElementById("a").textContent=localStorage.getItem("k");\n</script></body></html>')), 'ok', /sans erreur/);
    vu('page web fautive', await demander(bloc('html', '<!doctype html><html><head></head>\n<body><script>\ndocument.getElementById("rien").textContent="x";\n</script></body></html>')), 'ko', /null/);
    vu('page isolée du compte', await demander(bloc('html', '<!doctype html><html><head></head>\n<body><script>\nlet vu="";try{vu=top.document.title}catch{vu="BLOQUE"}\nif(vu!=="BLOQUE")throw new Error("ouvert");new Image().src="https://interdit.example/i.png";\n</script></body></html>')), 'ok', /sans erreur/);

    vu('TypeScript exécuté', await demander(bloc('typescript', 'interface P { n: number }\nexport const d = (p: P): number => p.n * 2;\nconsole.log(d({ n: 4 }));\nconsole.assert(d({ n: 1 }) === 2);')), 'ok', /1 vérification réussie \(types non contrôlés\).*8/s);
    vu('TypeScript faux signalé', await demander(bloc('ts', 'const d = (n: number): number => n + 2;\nconsole.log(d(4));\nconsole.assert(d(3) === 6);')), 'ko', /Vérification échouée/);
    vu('SQL exécuté', await demander(bloc('sql', "CREATE TABLE c (nom TEXT, ville TEXT);\nINSERT INTO c VALUES ('Awa','Abidjan'),('Yao','Abidjan'),('Eli','Man');\nSELECT ville, COUNT(*) AS n FROM c GROUP BY ville ORDER BY n DESC;")), 'ok', /ville \| n\s*Abidjan \| 2/);
    vu('SQL faux signalé', await demander(bloc('sql', 'CREATE TABLE c (nom TEXT);\nINSERT INTO c VALUES (1, 2);\nSELECT * FROM c;')), 'ko', /1 columns but 2 values/);
    vu('SQL d’un autre moteur non jugé', await demander(bloc('sql', 'CREATE TABLE c (id INT AUTO_INCREMENT PRIMARY KEY)\nENGINE=InnoDB;\nSELECT * FROM c;')), 'non', /MySQL/);
    vu('langage sans moteur : dit clairement', await demander(bloc('rust', 'fn main() {\n    let a = 1;\n    let b = 2;\n    println!("{}", a + b);\n}')), 'non', /ne peut pas encore exécuter ce langage/);
    vu('Python juste', await demander(bloc('python', 'def moyenne(l):\n    return sum(l) / len(l) if l else 0\n\nprint("é", moyenne([10, 20]))\nassert moyenne([10, 20]) == 15\nassert moyenne([]) == 0')), 'ok', /2 vérifications réussies.*é 15/s);
    if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}/code-ok.png` });
    vu('Python faux, corrigé', await demander(bloc('python', 'def m(l):\n    return sum(l) / len(l)\nprint(m([1]))\nassert m([]) == 0'), 'écris', bloc('python', 'def m(l):\n    return sum(l) / len(l) if l else 0\nprint(m([1]))\nassert m([]) == 0')), 'ok', /Corrigé par Aura/);
    check(/ZeroDivisionError/.test(corrections[0]?.erreur) && !/_pyodide/.test(corrections[0]?.erreur), 'l’erreur Python est précise, sans détails du moteur');
    vu('variables neuves à chaque essai', await demander(bloc('python', 'try:\n    m\n    raise SystemExit(3)\nexcept NameError:\n    print("neuf")')), 'ok', /neuf/);
    vu('module absent non jugé', await demander(bloc('python', 'import requests\nr = requests.get("https://interdit.example")\nprint(r)')), 'non', /requests/);
    vu('programme interactif non jugé', await demander(bloc('python', 'nom = input("Nom ? ")\nprint("Bonjour")\nprint(nom)')), 'non', /tapiez une réponse/);
    vu('unittest accepté', await demander(bloc('python', 'import unittest\nclass T(unittest.TestCase):\n    def test_a(self):\n        self.assertEqual(1 + 1, 2)\nif __name__ == "__main__":\n    unittest.main()')), 'ok', /sans erreur/);
    vu('unittest qui échoue : signalé', await demander(bloc('python', 'import unittest\nclass T(unittest.TestCase):\n    def test_a(self):\n        self.assertEqual(1 + 1, 3)\nif __name__ == "__main__":\n    unittest.main()')), 'ko', /2 != 3/);
    vu('dataclass et sys.exit(0) acceptés', await demander(bloc('python', 'import sys\nfrom dataclasses import dataclass\n@dataclass\nclass P:\n    x: int\nprint(P(3))\nsys.exit(0)')), 'ok', /P\(x=3\)/);
    vu('Python ne peut pas joindre le réseau', await demander(bloc('python', 'import js\nfrom pyodide.http import pyfetch\nr = await pyfetch("https://interdit.example/py")\nprint(r)')), 'ko', /Failed to fetch|Error/);
    vu('boucle Python arrêtée', await demander(bloc('python', 'i = 0\nwhile True:\n    i += 1')), 'ko', /ne s’arrête pas/);
    vu('le moteur repart après un arrêt', await demander(bloc('python', 'a = 1\nb = 2\nprint(a + b)')), 'ok', /3/);
    check(dehors === 0, 'aucune requête n’est sortie de l’espace d’essai');

    reponse = bloc('python', 'x = [1, 2]\ny = x[5]\nprint(y)');
    await p.fill('#input', 'pourquoi ce code échoue ?\nx = [1, 2]\ny = x[5]\nprint(y)'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    check(await p.locator('#messages .essai').last().isHidden(), 'le code envoyé par la personne n’est pas modifié tout seul');
    await p.evaluate(() => Object.defineProperty(navigator, 'connection', { configurable: true, value: { type: 'cellular', effectiveType: '4g' } }));
    vu('connexion mobile : Python attend un appui', await demander(bloc('python', 'a = 1\nb = 2\nprint(a - b)')), 'non', /Appuyez sur « Tester »/);
    await p.locator('#messages [data-act="essayer"]').last().click(); await p.waitForFunction(() => [...document.querySelectorAll('#messages .essai')].at(-1).classList.contains('ok'), null, { timeout: 30000 }).catch(() => {});
    check(/sans erreur/.test(await p.locator('#messages .essai').last().textContent()), 'le bouton « Tester » lance l’essai');
    check((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'rien ne dépasse sur téléphone');
    check(errors.length === 0, `aucune erreur dans la page${errors.length ? ` : ${errors[0]}` : ''}`);
  } catch (e) { fails++; console.log('  ✗', e.message); }
  await b.close(); srv.close(); console.log(`${passes} réussis, ${fails} en échec.`); process.exit(fails ? 1 : 0);
});
