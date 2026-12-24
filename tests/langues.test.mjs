// Langue d'un texte, découpage en phrases, langues du téléphone. Lancer : node tests/langues.test.mjs
import assert from 'node:assert/strict';
import { langueTexte, languesUsuelles, phrases } from '../web/src/langues.js';
for (const [t, l] of [['Je suis content de vous voir.', 'french'], ['How are you doing with this?', 'english'], ['Hola, ¿cómo está usted?', 'spanish'], ['Ich bin nicht müde, danke.', 'german'], ['مرحبا كيف حالك', 'arabic'], ['Привет, как дела', 'russian'], ['Paris', null], ['', null]]) assert.equal(langueTexte(t), l, t);
assert.deepEqual(phrases('Il fait 3.5 degrés. Ça va ? Oui'), ['Il fait 3.5 degrés.', 'Ça va ?', 'Oui']); assert.deepEqual(phrases('你好。再见。'), ['你好。', '再见。']); assert.deepEqual(phrases(''), []);
assert.deepEqual(languesUsuelles('', { languages: ['fr-FR', 'fr', 'en-US'] }), ['fr', 'en']); assert.deepEqual(languesUsuelles('es', { languages: ['fr-CI'] }), ['es', 'fr']); assert.deepEqual(languesUsuelles('', { language: '' }), ['fr']);
console.log('Langues : tout est correct.');
