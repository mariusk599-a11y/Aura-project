// Voix des personnages et musiques d'accompagnement d'un film.
import test from 'node:test'; import assert from 'node:assert/strict';
import { distribuer, musiqueDe } from '../web/src/film-voix.js';
const film = (o) => ({ langue: 'français', scenes: [{ narration: 'x' }], ...o }), dit = (...n) => [{ repliques: n.map((qui) => ({ qui, texte: 'x' })) }];
test('narrateur seul : la voix demandée', () => {
  assert.match(distribuer(film({ narrateur: { type: 'homme' } }))[''].id, /tom/); assert.match(distribuer(film({}))[''].id, /siwis/);
  assert.ok(distribuer(film({ narrateur: { type: 'homme', ton: 'grave' } }))[''].hauteur < 1);
});
test('plusieurs personnages : voix toutes différentes, un seul téléchargement en français', () => {
  const v = distribuer(film({ personnages: ['Awa', 'Mina', 'Koffi', 'Léo'].map((nom, i) => ({ nom, voix: { type: ['femme', 'femme', 'homme', 'garcon'][i] } })), scenes: dit('Narrateur', 'AWA', 'Mina', 'Koffi', 'Leo') }));
  assert.deepEqual(Object.keys(v).sort(), ['', 'awa', 'koffi', 'leo', 'mina']);
  assert.equal(new Set(Object.values(v).map((x) => `${x.id} ${x.hauteur.toFixed(2)}`)).size, 5); assert.equal(new Set(Object.values(v).map((x) => x.id.split('#')[0])).size, 1);
  assert.ok(v.leo.hauteur > v.koffi.hauteur);
});
test('langue sans voix : null, et langue à une seule voix : hauteur ajustée', () => {
  assert.equal(distribuer(film({ langue: 'japonais' })), null); assert.ok(distribuer(film({ langue: 'allemand' }))[''].hauteur > 1.1);
});
test('musiques : chaque ambiance donne un son ; aucune ou inconnue, rien', () => {
  for (const h of ['joyeuse', 'douce', 'epique', 'triste', 'mystere']) assert.ok(musiqueDe(h).size > 200000, h);
  for (const h of ['aucune', 'perso', undefined, 'toString']) assert.equal(musiqueDe(h), null);
});
