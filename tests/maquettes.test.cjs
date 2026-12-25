// Les maquettes dessinées par Aura, vues dans un vrai navigateur : chaque style visible, lisible, sans débordement.
const { chromium } = require('playwright'), path = require('path'), { pathToFileURL } = require('url');
let ok = 0, ko = 0; const check = (c, t, d = '') => { c ? ok++ : ko++; console.log(`  ${c ? '✓' : '✗'} ${t}${c ? '' : ` ${d}`}`); };
const long = { titre: "Tableau de bord d'administration", soustitre: 'Bonjour, voici ce qui demande votre attention ce matin.', initiales: 'AB', chiffres: [['Utilisateurs actifs', '12 480', '+8 % cette semaine'], ['Réponses vérifiées', '96,4 %', 'stable'], ['Demandes en attente', '37', '−12 depuis hier'], ['Temps de réponse', '1,8 s', '−0,3 s'], ['Alertes', '2', 'à regarder']].map(([libelle, valeur, note]) => ({ libelle, valeur, note })),
  graphique: { titre: 'Conversations par jour', points: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((nom, i) => ({ nom, valeur: [42, 58, 51, 77, 69, 30, 24][i] })) },
  liste: { titre: 'Dernières activités', lignes: [['Fiche « Passeport » relue', 'Il y a 12 minutes', 'Validée'], ['Nouvelle source ajoutée', 'Il y a une heure', 'À vérifier'], ['Quota du jour bientôt atteint', 'Il y a 2 heures', 'Attention'], ['Sauvegarde terminée', 'Cette nuit', 'Terminé']].map(([titre, detail, etat]) => ({ titre, detail, etat })) },
  champ: 'Rechercher une fiche', boutons: ['Ajouter une fiche', 'Exporter'], navigation: ['Accueil', 'Fiches', 'Rapports', 'Réglages'] };
(async () => {
  const { STYLES, lireMaquette, dessinerMaquette } = await import(pathToFileURL(path.join(__dirname, '../supabase/functions/_shared/maquettes.ts')));
  const b = await chromium.launch(), bases = Object.keys(STYLES);
  for (const lot of [bases.slice(0, 3), bases.slice(3)]) for (const largeur of [360, 1280]) {
    const p = await b.newPage({ viewport: { width: largeur, height: 760 } }), err = []; p.on('pageerror', (x) => err.push(x.message));
    await p.setContent(dessinerMaquette(lireMaquette(JSON.stringify({ ...long, styles: lot.map((base) => ({ base })) }), 3)));
    for (let i = 0; i < 3; i++) {
      await p.locator('[data-s]').nth(i).click({ timeout: 3000 });
      const v = await p.evaluate(() => {
        const lum = (c) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const rgb = (s) => { const n = s.match(/[\d.]+/g).map(Number); return { c: n.slice(0, 3), a: n[3] ?? 1 }; };
        const faibles = [];
        for (const el of document.querySelectorAll('h1,h2,p,.av,.kpi span,.kpi strong,.kpi small,.barres div,li b,.detail,.etat,.btn,.bas button')) {
          const chaine = []; for (let x = el; x; x = x.parentElement) { const f = rgb(getComputedStyle(x).backgroundColor); if (f.a > .5) { chaine.push(f.c); break; } }
          const fond = chaine[0] ?? [255, 255, 255], [a, z] = [lum(rgb(getComputedStyle(el).color).c), lum(fond)].sort((q, w) => w - q), r = (a + .05) / (z + .05);
          if (r < 4.5) faibles.push(`${el.className || el.tagName} ${r.toFixed(1)}`);
        }
        const petits = [...document.querySelectorAll('button,input')].filter((x) => x.getBoundingClientRect().height < 44).length;
        return { style: document.body.dataset.style, large: document.documentElement.scrollWidth, faibles: [...new Set(faibles)], petits };
      });
      check(v.style === String(i + 1) && v.large <= largeur && !v.faibles.length && !v.petits, `${lot[i]} à ${largeur} px : visible, lisible, sans débordement`, JSON.stringify(v));
      if (process.env.CAPTURE) await p.screenshot({ path: `${process.env.CAPTURE}-${lot[i]}-${largeur}.png` });
    }
    check(!err.length, `aucune erreur (${lot.join(', ')}, ${largeur} px)`, err.join(' | ')); await p.close();
  }
  await b.close(); console.log(`${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
})();
