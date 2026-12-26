// Tour de parole : ce que veut dire ce qui est entendu pendant qu'Aura parle, et le seuil au-dessus de son propre écho.
// Lancer : node tests/ecoute-tour.test.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const r = await build({ entryPoints: ['web/src/ecoute.js'], bundle: true, write: false, format: 'esm' });
const { acquiesce, demandeSilence, estEcho, gardeInit, gardeStep, sansAura, vraieInterruption } = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ✓', nom); };
ok('« hm », « oui », « d’accord » ne prennent pas la parole', () => { for (const t of ['Hm.', 'Hm hm.', 'Oui.', 'Oui oui', 'D’accord.', 'OK, ok', 'Je vois.', 'C’est ça.']) assert(acquiesce(t), t); });
ok('une vraie phrase la prend, même courte', () => { for (const t of ['Non.', 'Oui mais combien ?', 'Pourquoi ?', 'D’accord, et après ?', 'Bouaké', 'Je vois un problème']) assert(!acquiesce(t), t); });
ok('« attends », « stop », « tais-toi » : Aura se tait', () => { for (const t of ['Attends.', 'Attends, attends.', 'Non, attends !', 'Stop.', 'Arrête-toi.', 'Tais-toi', 'Chut', 'Attendez une seconde', 'Wait']) assert(demandeSilence(t), t); });
ok('« attends, je voulais dire… » reste une vraie phrase', () => { for (const t of ['Attends, je voulais parler du riz', 'Arrête de fumer, comment faire ?', 'Non', 'Stop, explique autrement']) assert(!demandeSilence(t), t); });
const DIT = 'Choisissez un quartier passant. Demandez ensuite l’accord de la mairie.';
ok('son propre écho est reconnu, même un peu déformé', () => { for (const t of ['un quartier passant', 'Demandez ensuite l’accord de la mairie', 'demandez ensuite l’accord de la Marie']) assert(estEcho(t, DIT), t); });
ok('une réponse de la personne n’est pas un écho', () => { for (const t of ['Un quartier.', 'La mairie', 'Et si la mairie refuse ?', 'Quel quartier tu me conseilles ?']) assert(!estEcho(t, DIT), t); });
ok('les mots d’Aura sont retirés de la phrase de la personne', () => {
  const dit = 'Je comprends ce que tu dis et comment tu parles.';
  assert.equal(sansAura('Je comprends ce que tu dis. Et le prix du riz ?', dit).texte, 'Et le prix du riz ?');
  assert.equal(sansAura('Emmanuel Mac Je n’ai pas bien compris.', 'Emmanuel Macron est le président.').texte, 'Je n’ai pas bien compris.');
  assert.equal(sansAura('Et si la mairie refuse ?', DIT, 4).texte, 'Et si la mairie refuse ?');
});
ok('Aura ne se tait que pour une vraie voix', () => {
  for (const t of ['Choisissez un quartier', 'hm hm', '', 'quartier passant demandez']) assert(!vraieInterruption(t, DIT), t);
  for (const t of ['Attends.', 'Non, parle-moi du riz', 'quartier passant attends je veux autre chose']) assert(vraieInterruption(t, DIT), t);
  assert(!vraieInterruption('parle-moi du riz', DIT, false), 'mal entendu');
});
const jouer = (g, niveaux) => niveaux.findIndex((s) => gardeStep(g, s, 0.003));
const parole = (n, fort) => Array.from({ length: n }, (_, i) => fort * [0.4, 1, 0.8, 0.9, 0.3, 0.7][i % 6]);
ok('écho seul, qui démarre en retard : jamais d’interruption', () => assert.equal(jouer(gardeInit(), [...Array(17).fill(0.001), ...parole(200, 0.02)]), -1));
ok('écho puis personne plus forte : interruption en moins d’une demi-seconde', () => { const g = gardeInit(); assert.equal(jouer(g, parole(80, 0.02)), -1); const i = jouer(g, parole(30, 0.08)); assert(i >= 0 && i * 60 <= 500, `${i * 60} ms`); });
ok('écho déjà connu : on peut la couper dès le début, et l’écho seul ne suffit pas', () => { assert(jouer(gardeInit(0.02), parole(12, 0.08)) >= 0); assert.equal(jouer(gardeInit(0.02), parole(60, 0.02)), -1); });
ok('un choc bref n’interrompt pas', () => { const g = gardeInit(0.002); jouer(g, Array(60).fill(0.001)); assert.equal(jouer(g, [0.3, 0.1, 0.02, ...Array(20).fill(0.001)]), -1); });
console.log(`${n} réussis.`);
