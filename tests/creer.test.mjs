// Créations fabriquées sur l'appareil : fichiers, objets 3D, musique, Word, PDF, Excel. Sans navigateur ni réseau.
import assert from 'node:assert/strict'; import { mkdirSync, writeFileSync } from 'node:fs';
import { controler, extension, lireCsv, nomFichier, nomSur, tous } from '../web/src/creer/fichiers.js';
import { fabriquer, trianguler, versObj, versStl } from '../web/src/creer/objet3d.js';
import { estPresentation, lirePresentation, STYLES, versPptx } from '../web/src/creer/diapos.js';
import { hauteur, lire, versMidi, versWav } from '../web/src/creer/musique.js';
import { analyser, morceaux, pdfPossible, valeur, versDocx, versPdf, versXlsx } from '../web/src/creer/documents.js';
let ok = 0, ko = 0; const t = async (n, f) => { try { await f(); ok++; console.log('  ✓', n); } catch (e) { ko++; console.log('  ✗', n, '\n    ', e.message.split('\n').slice(0, 3).join(' ')); } };
const DIR = process.env.SORTIE; if (DIR) mkdirSync(DIR, { recursive: true }); const garder = async (n, c) => { if (DIR) writeFileSync(`${DIR}/${n}`, c instanceof Blob ? new Uint8Array(await c.arrayBuffer()) : c); };

await t('extensions des langages', () => { for (const [l, e] of Object.entries({ python: 'py', rust: 'rs', 'c#': 'cs', 'c++': 'cpp', kotlin: 'kt', yaml: 'yaml', openscad: 'scad', ics: 'ics', inconnu: 'txt', '': 'txt' })) assert.equal(extension(l), e, l); });
await t('nom du fichier : annoncé, en commentaire, ou selon le langage', () => {
  assert.equal(nomFichier({ lang: 'js', code: 'let a', avant: '**`src/app.js`** :' }), 'src/app.js'); assert.equal(nomFichier({ lang: 'python', code: '# outils/main.py\nx=1' }), 'outils/main.py');
  assert.equal(nomFichier({ lang: 'json', code: '{}', avant: 'Voici le fichier demandé.' }), 'fichier.json'); assert.equal(nomFichier({ lang: 'dockerfile', code: 'FROM x' }), 'Dockerfile');
  assert.equal(nomFichier({ lang: 'js', code: 'x', avant: 'Avec Node.js' }), 'fichier.js'); assert.equal(nomFichier({ lang: 'html', code: '<title>Ma page</title>' }), 'Ma page.html');
  assert.equal(nomSur('../../etc/passwd'), 'etc/passwd'); assert.equal(nomSur('/a/./b<c>.txt'), 'a/bc.txt');
});
await t('deux fichiers du même nom restent tous les deux', () => { const n = tous([{ lang: 'py', code: 'a' }, { lang: 'py', code: 'b' }, { lang: 'py', code: 'c', avant: '`fichier.py`' }, { lang: 'py', code: 'd', avant: '`fichier-2.py`' }]).map((x) => x.nom); assert.equal(new Set(n).size, 4); assert(n.every((x) => x.endsWith('.py'))); });
await t('JSON, CSV et JSON Lines réellement contrôlés', () => {
  assert.equal(controler('json', '{"a":1}').type, 'ok'); assert.equal(controler('json', '{"a":1,}').type, 'ko'); assert.equal(controler('jsonl', '{}\n[1]').type, 'ok'); assert.equal(controler('jsonl', '{}\nx').type, 'ko');
  assert.equal(controler('csv', 'nom,age\n"Koné, Awa",30').type, 'ok'); assert.equal(controler('csv', 'a;b\n1').type, 'ko'); assert.equal(controler('csv', 'a,b\n"x,1').type, 'ko'); assert.equal(controler('python', 'x'), null);
  assert.deepEqual(lireCsv('a,"b ""c"""\r\n1,"2\n3"', ','), [['a', 'b "c"'], ['1', '2\n3']]);
});

const vol = (m) => m.corps.reduce((v, c) => v + c.triangles.reduce((s, [a, b, d]) => { const [p, q, r] = [c.sommets[a], c.sommets[b], c.sommets[d]]; return s + (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; }, 0), 0);
const ferme = (m) => m.corps.every((c) => { const e = new Map(); for (const f of c.triangles) for (let i = 0; i < 3; i++) { const k = `${f[i]}>${f[(i + 1) % 3]}`; e.set(k, (e.get(k) ?? 0) + 1); } return [...e].every(([k, n]) => n === 1 && e.get(k.split('>').reverse().join('>')) === 1); });
const F = 96, P = F / 2 * Math.sin(2 * Math.PI / F);   // π d'un cercle à 96 côtés
const cas = {
  boite: [{ forme: 'boîte', taille: [10, 20, 30] }, 6000], cylindre: [{ forme: 'cylindre', rayon: 5, hauteur: 10 }, P * 250], cone: [{ forme: 'cone', rayon: 6, hauteur: 9 }, P * 108], 'cône tronqué': [{ forme: 'cylindre', rayon: 4, rayon_haut: 2, hauteur: 6 }, P * 56],
  'cône renversé': [{ forme: 'cylindre', rayon: 0, rayon_haut: 3, hauteur: 4 }, P * 12], tube: [{ forme: 'tube', rayon: 5, rayon_interieur: 4, hauteur: 10 }, P * 90], sphere: [{ forme: 'sphere', rayon: 10 }, 4 / 3 * Math.PI * 1000], tore: [{ forme: 'tore', rayon: 10, epaisseur: 2 }, 2 * Math.PI ** 2 * 40],
  'extrusion en L (sens horaire)': [{ forme: 'extrusion', points: [[0, 0], [0, 3], [1, 3], [1, 1], [3, 1], [3, 0]], hauteur: 2 }, 10], 'extrusion fermée deux fois': [{ forme: 'extrusion', points: [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], hauteur: 1 }, 16], 'révolution (vase plein)': [{ forme: 'revolution', points: [[3, 10], [3, 0]] }, P * 90],
};
await t('chaque forme est un solide fermé, tourné vers l’extérieur, au bon volume', () => { for (const [n, [o, v]] of Object.entries(cas)) for (const plus of [{}, { position: [7, -3, 2], rotation: [30, 45, 200] }]) { const m = fabriquer({ objets: [{ facettes: F, ...o, ...plus }] }); assert(ferme(m), `${n} : ouvert`); assert(Math.abs(vol(m) - v) / v < 0.006, `${n} : volume ${vol(m)} au lieu de ${v}`); } });
await t('contours difficiles : étoile et croix', () => { const e = Array.from({ length: 20 }, (_, i) => { const r = i % 2 ? 4 : 10, a = Math.PI * i / 10; return [r * Math.cos(a), r * Math.sin(a)]; }); assert.equal(trianguler(e).length, 18); assert(ferme(fabriquer({ objets: [{ forme: 'extrusion', points: e, hauteur: 3 }] }))); });
await t('dimensions et position justes', () => { const m = fabriquer({ unite: 'cm', objets: [{ forme: 'boite', taille: [2, 4, 6], position: [1, 0, 3] }, { forme: 'boite', taille: [2, 4, 6], position: [1, 0, 3], rotation: [0, 0, 90] }] }); assert.deepEqual(m.min.map(Math.round), [-1, -2, 0]); assert.deepEqual(m.max.map(Math.round), [3, 2, 6]); });
await t('STL en millimètres et OBJ bien formés', async () => { const m = fabriquer({ unite: 'cm', objets: [{ forme: 'boite', taille: [1, 1, 1] }, { forme: 'sphere', rayon: 1, position: [3, 0, 0] }] }), s = versStl(m), v = new DataView(s.buffer); assert.equal(v.getUint32(80, true), m.triangles); assert.equal(s.length, 84 + 50 * m.triangles); assert.equal(Math.abs(v.getFloat32(96, true)), 5); const o = versObj(m), n = (o.match(/^v /gm)).length; assert(o.match(/^f .*/gm).every((l) => l.split(' ').slice(1).every((i) => i >= 1 && i <= n))); assert(!/NaN/.test(o)); await garder('objet.stl', s); await garder('objet.obj', o); });
await t('description fausse : refusée avec la raison', () => { for (const [d, re] of [['{', /illisible/], [{ objets: [] }, /aucun objet/], [{ objets: [{ forme: 'dragon' }] }, /objet 1 : forme inconnue/], [{ objets: [{ forme: 'constructor' }] }, /inconnue/], [{ objets: [{ forme: 'sphere', rayon: -1 }] }, /rayon/], [{ objets: [{ forme: 'boite', taille: [1, 'x', 2] }] }, /taille/], [{ objets: [{ forme: 'extrusion', points: [[0, 0], [1, 1], [1, 0], [0, 1]], hauteur: 1 }] }, /croise|plat/], [{ objets: Array(401).fill({ forme: 'sphere', rayon: 1 }) }, /trop/]]) assert.throws(() => fabriquer(d), re); });

await t('hauteur des notes, noms anglais et français', () => { assert.equal(hauteur('A4'), 69); assert.equal(hauteur('Do4'), 60); assert.equal(hauteur('ré#4'), 63); assert.equal(hauteur('Bb3'), 58); assert.throws(() => hauteur('H4')); });
const morceau = { titre: 'Essai', tempo: 120, pistes: [{ instrument: 'flûte', notes: 'A4:2 -:1 A4:1' }, { instrument: 'piano', notes: '[C4 E4 G4]:2 | [F4 A4 C5]:2', volume: 0.4 }, { instrument: 'batterie', notes: 'K:1 S:1/2 H:1/2', repeter: 2 }] };
await t('durée, accords, silences et répétitions', () => { const m = lire(JSON.stringify(morceau)); assert.equal(m.duree, 2); assert.equal(m.pistes[1].notes.length, 6); assert.deepEqual(m.pistes[0].notes[1], [3, 1, 69]); assert.equal(m.pistes[2].notes.length, 6); });
await t('WAV : bonne note, bon volume, bonne longueur', async () => {
  const w = versWav(lire({ tempo: 60, pistes: [{ instrument: 'flute', notes: 'A4:2' }] })), v = new DataView(w.buffer), x = Array.from({ length: 44100 }, (_, i) => v.getInt16(44 + 2 * (i + 8000), true)); assert.equal(w.length, 44 + 2 * Math.ceil(3.2 * 44100));
  const force = (f) => { let a = 0, b = 0; x.forEach((s, i) => { a += s * Math.cos(2 * Math.PI * f * i / 44100); b += s * Math.sin(2 * Math.PI * f * i / 44100); }); return Math.hypot(a, b); }; assert(force(440) > 5 * Math.max(force(415.3), force(466.2), force(880)));
  const tous_ = versWav(lire(morceau)); const y = new Int16Array(tous_.buffer.slice(44)); const max = y.reduce((m, s) => Math.max(m, Math.abs(s)), 0); assert(max > 27000 && max < 28500, `niveau ${max}`); assert(y.slice(-200).every((s) => Math.abs(s) < 200), 'fin brusque'); await garder('musique.wav', tous_);
});
await t('trois minutes fabriquées en peu de temps', () => { const d = performance.now(); versWav(lire({ tempo: 120, pistes: Array(4).fill({ instrument: 'piano', notes: 'C4:1/2 E4:1/2 G4:1/2 C5:1/2', repeter: 64 }) })); assert(performance.now() - d < 8000, `${Math.round(performance.now() - d)} ms`); });
await t('MIDI : pistes et longueurs justes', async () => { const b = versMidi(lire(morceau)), v = new DataView(b.buffer); let p = 14, n = 0; while (p < b.length) { assert.equal(v.getUint32(p), 0x4d54726b); p += 8 + v.getUint32(p + 4); assert.deepEqual([...b.slice(p - 3, p)], [0xff, 0x2f, 0]); n++; } assert.equal(p, b.length); assert.equal(n, v.getUint16(10)); assert.equal(n, 4); await garder('musique.mid', b); });
await t('partition fausse : refusée avec la raison', () => { for (const [d, re] of [['x', /illisible/], [{ pistes: [] }, /pistes/], [{ pistes: [{ notes: 'Z9' }] }, /piste 1 : note inconnue/], [{ pistes: [{ instrument: 'tuba', notes: 'C4' }] }, /instrument inconnu/], [{ pistes: [{ notes: 'C4:0' }] }, /durée/], [{ tempo: 30, pistes: [{ notes: 'C4:64', repeter: 9 }] }, /trop long/]]) assert.throws(() => lire(d), re); });

const md = `# Rapport d’activité — été\n\nAbidjan, le **12 mai**. Cœur & *âme* : 5 € « test » (a\\b) [site](https://exemple.org/x)\nDeuxième ligne\n\n- premier point\n- second **point**\n\n1. un\n2. deux\n\n| Produit | Prix | Téléphone |\n|---|---|---|\n| Attiéké <frais> | 1 250,50 | 0708091011 |\n| Pagne | 3000 | =1+1 |\n\n\`\`\`js\n  const a = 1 < 2;\n\`\`\`\n\n${Array(90).fill('Une phrase assez longue pour remplir plusieurs pages et vérifier que le texte passe bien à la ligne sans sortir de la marge du document.').join('\n\n')}\n\nFIN DU TEXTE`;
await t('Markdown lu en blocs', () => { const b = analyser(md); assert.deepEqual(b.slice(0, 8).map((x) => x.type), ['titre', 'p', 'liste', 'liste', 'liste', 'liste', 'table', 'code']); assert.equal(b[1].lignes.length, 2); assert.deepEqual(morceaux('a **b** `c`').map((m) => m.t), ['a ', 'b', ' ', 'c']); assert.equal(morceaux('2*3*4 = 24').length, 1); });
await t('nombres et textes d’un tableau', () => { assert.equal(valeur('1 250,50'), 1250.5); assert.equal(valeur('0708091011'), '0708091011'); assert.equal(valeur('07 08 09 10 11'), '07 08 09 10 11'); assert.equal(valeur('12 05 06 07 08'), '12 05 06 07 08'); assert.equal(valeur('=1+1'), '=1+1'); assert.equal(valeur('**3000**'), 3000); assert.equal(valeur('1,250'), '1,250'); });
await t('Word, Excel et PDF fabriqués', async () => {
  const d = versDocx(md), e = versXlsx([{ nom: 'Ventes', lignes: analyser(md).find((b) => b.type === 'table').lignes }, { nom: 'Ventes', lignes: [['a'], ['1']] }]), p = versPdf(md, 'Rapport d’activité');
  for (const b of [d, e]) assert.deepEqual([...new Uint8Array(await b.slice(0, 2).arrayBuffer())], [80, 75]); assert(new TextDecoder().decode(p.slice(0, 8)).startsWith('%PDF-1.4')); await garder('a.docx', d); await garder('a.xlsx', e); await garder('a.pdf', p);
  assert(pdfPossible('Ça coûte 5 €, œuf 😀 → là')); assert(!pdfPossible('مرحبا')); assert.throws(() => versPdf('Привет'), /Word/);
});
const DECK = `# Le cacao ivoirien
Style : vert

## Diapositive 1 : Le cacao ivoirien
Un atout à transformer sur place

Notes : Saluer la salle.

## Diapositive 2 : Trois leviers changent la donne
- **Qualité** : mieux fermenter & sécher
- **Transformation** : garder la valeur au pays
- **Prix** : négocier en groupe
Notes : Donner un exemple.

## Diapositive 3 : Comparer les options
Deux chemins possibles.

| Option | Coût | Délai |
|---|---|---|
| Fèves | [à compléter] | 3 mois |
| Beurre | [à compléter] | 9 mois |

## Diapositive 4 : Le plan tient en étapes
1. Former
2. Équiper
3. Vendre

## Diapositive 5 : Une diapositive trop pleine
${Array.from({ length: 16 }, (_, i) => `- Point numéro ${i + 1}, avec une phrase assez longue pour occuper toute la largeur de la diapositive et même un peu plus que cela`).join('\n')}

---
Voulez-vous une autre couleur ?`;
await t('PowerPoint : diapositives, notes, style, cartes, tableau, suite ; la question finale reste dehors', async () => {
  assert(estPresentation(DECK)); assert(!estPresentation('## Diapositive 1 : a\n## Conseils'));
  const p = lirePresentation(DECK); assert.equal(p.style, 'vert'); assert.equal(p.diapos.length, 5); assert.deepEqual(p.diapos[0].notes, ['Saluer la salle.']);
  const f = versPptx(DECK), s = new TextDecoder().decode(new Uint8Array(await f.arrayBuffer())); await garder('a.pptx', f);
  assert(s.includes('Carte 3') && s.includes('<a:tbl>') && s.includes('(suite)') && s.includes('fermenter &amp; sécher')); assert(!s.includes('Voulez-vous une autre')); for (let i = 1; i <= 16; i++) assert(s.includes(`Point numéro ${i},`));
  const sansTiret = new TextDecoder().decode(new Uint8Array(await versPptx('## Diapositive 1 : A\nB\n## Diapositive 2 : C\n**Un** : premier point.\n**Deux** : second point.\n\nNotes : Dire.').arrayBuffer())); assert(sansTiret.includes('Carte 2') && sansTiret.includes('Dire.'));
  const lum = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0), cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [k, [fonce, vif, pale]] of Object.entries(STYLES)) assert(cr('FFFFFF', fonce) >= 4.5 && cr('FFFFFF', vif) >= 4.5 && cr(vif, pale) >= 4.5, `contraste ${k}`);
  assert.throws(() => versPptx('Bonjour'), /diapositive/);
});
console.log(`${ok} réussis, ${ko} en échec.`); process.exit(ko ? 1 : 0);
