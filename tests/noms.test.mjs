// Noms choisis dans la discussion : bien écrits même quand la transcription les entend autrement.
// Lancer : node tests/noms.test.mjs
import assert from 'node:assert/strict';
import { contexteNoms, corrigerNoms, nomsDiscussion, nomsEpeles, son } from '../web/src/noms.js';
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ✓', nom); };
const fil = [{ texte: 'Propose un nom technique' }, { texte: 'Je te propose « Kornex », un nom à la fois technique et unique.' }], noms = nomsDiscussion(fil);
ok('le nom proposé est retenu', () => assert.deepEqual(noms, ['Kornex']));
ok('« Cornex », « Conex », « Kornecs » deviennent le nom choisi', () => {
  assert.equal(son('Cornex'), son('KORNEX'));
  assert.equal(corrigerNoms("Crée le logo Cornex qui sera affiché dessus", noms), 'Crée le logo Kornex qui sera affiché dessus');
  assert.equal(corrigerNoms("Conex, c'est pas mal", noms), "Kornex, c'est pas mal");
  assert.equal(corrigerNoms('Kornecs me plaît', noms), 'Kornex me plaît');
});
ok('un nom épelé est rassemblé, et son écriture gagne', () => {
  assert.deepEqual(nomsEpeles('No K O R N E X.'), ['KORNEX']);
  assert.equal(corrigerNoms('On va aller sur Cornex K O R N E X, comme tu l’as dit.', noms), 'On va aller sur KORNEX KORNEX, comme tu l’as dit.');
  assert.equal(corrigerNoms('Korh N X.', noms), 'Kornex.');
  assert.deepEqual(nomsDiscussion([...fil, { texte: 'C O R N E X' }]), ['CORNEX']);
});
ok('les autres mots ne changent pas', () => {
  for (const t of ['Annexe le document', 'Je suis connecté au réseau', 'Le contexte est clair', 'Connexion perdue', 'Corneille a écrit Le Cid', 'Quel est le prix du riz à Bouaké ?', 'Mon ami Conan arrive', 'Cornex avec un C']) assert.equal(corrigerNoms(t, noms), t);
  assert.equal(corrigerNoms('Important : la mairie de Man', nomsDiscussion([{ texte: 'IMPORTANT : ABIDJAN' }])), 'Important : la mairie de Man');
  assert.equal(corrigerNoms('Conex me plaît', []), 'Conex me plaît');
  assert.equal(corrigerNoms('Marin est venu', nomsDiscussion([{ texte: '« Martin »' }])), 'Marin est venu');
});
ok('les noms sont soufflés à l’écoute, en dernier', () => { assert.equal(contexteNoms('On parle du logo.', noms), 'On parle du logo. Kornex.'); assert.equal(contexteNoms('', []), ''); assert(contexteNoms('a'.repeat(900), noms).length < 400); });
console.log(`\n${n} vérifications réussies.`);
