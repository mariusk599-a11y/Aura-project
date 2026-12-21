// Tests des règles de l'IA locale : quand elle intervient, et ce qu'on lui permet.
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { protocol: 'https:' };
const { localPrompt, keepValidCitations, unfaithfulParts } = await import('../web/src/local-ai.js');
let n = 0; const ok = (m) => { n++; console.log('  ✓', m); };

const SRC = [{ n: 1 }, { n: 2 }];
const server = "> **Aura sans IA** — réponse composée…\n\n## Fiches vérifiées\n\n**Démarches**\nLe portail regroupe les démarches. [1]\n\nCes informations proviennent de sources citées : vérifiez.";
const g = localPrompt({ question: 'Passeport ?', kind: 'demarche', sources: SRC, serverText: server, intent: 'fiches', model: 'standard' });
assert.equal(localPrompt({ question: 'Passeport ?', kind: 'demarche', sources: SRC, serverText: server, intent: 'fiches', model: 'leger' }), null, 'modèle léger : jamais utilisé');
assert.ok(g && g.grounded);
assert.match(g.messages[0].content, /UNIQUEMENT sur les extraits/);
assert.match(g.messages[1].content, /^Extraits vérifiés :\n## Fiches vérifiées/);
assert.ok(!g.messages[1].content.includes('Aura sans IA'), 'en-tête retiré');
assert.ok(!g.messages[1].content.includes('Ces informations proviennent'), 'pied de page retiré');
ok('question sourcée : l’IA ne reçoit que les extraits et l’ordre de ne rien inventer');

assert.equal(localPrompt({ question: 'Prix du ciment ?', kind: 'aide', sources: [], serverText: 'x', intent: 'aucune_source' }), null);
assert.equal(localPrompt({ question: 'Bonjour', kind: 'aide', sources: SRC, serverText: server, intent: 'accueil' }), null);
assert.equal(localPrompt({ question: 'Loyer 75000\nTransport 30000', kind: 'budget', sources: [], serverText: 'tableau', intent: 'outil' }), null);
ok('sans source, accueil ou calcul : l’IA locale n’intervient pas (aucune réponse de mémoire)');

const w = localPrompt({ question: 'Rédige une lettre de congé', kind: 'courrier', sources: [], serverText: 'modèle', intent: 'outil' });
assert.equal(localPrompt({ question: 'Rédige une lettre de congé', kind: 'courrier', sources: [], serverText: 'modèle', intent: 'outil', model: 'leger' }), null);
assert.ok(w && !w.grounded); assert.match(w.messages[0].content, /N’invente aucun fait/);
assert.equal(localPrompt({ question: 'Résume', kind: 'resume', sources: [], serverText: '', intent: 'outil' }), null, 'résumé sans texte fourni : rien');
ok('lettre et correction : rédaction autorisée, avec champs [Nom] et sans fait inventé');

assert.equal(keepValidCitations('Vrai [1]. Inventé [7]. Autre [2] .', 2), 'Vrai [1]. Inventé. Autre [2].');
ok('numéros de source inventés retirés');
const extraits = "Pour cette démarche, consultez d’abord les portails officiels : **Démarches des particuliers** (état civil, identité, justice, travail) [1] ; **Fonction publique** (concours, carrière) [3].";
const invente = "Pour une demande de passeport, il est recommandé de consulter le site web du Ministère de l'Éducation Nationale, qui a une liste détaillée des démarches à suivre. Vous pouvez également contacter votre conseiller médical.";
const bad = unfaithfulParts(invente, extraits, 'Quelles sont les démarches pour un passeport ?');
assert.ok(bad.includes('aucune source citée') && bad.includes('Ministère') && bad.includes('Éducation'), JSON.stringify(bad));
ok('réponse inventée lors du test réel (« Ministère de l’Éducation nationale ») : rejetée');
const fidele = "Pour un passeport, consultez d’abord le portail des démarches des particuliers, qui couvre l’état civil et l’identité [1]. Les concours relèvent de la Fonction publique [3].";
assert.deepEqual(unfaithfulParts(fidele, extraits, 'Quelles sont les démarches pour un passeport ?'), []);
ok('reformulation fidèle aux extraits et citée : acceptée');
assert.deepEqual(unfaithfulParts('Le délai est de 15 jours [1].', 'Le délai est de 10 jours [1].', 'délai ?'), ['15']);
ok('chiffre modifié (15 au lieu de 10) : rejeté');
assert.deepEqual(unfaithfulParts('1. Consultez le portail [1].\n2. Préparez les pièces [1].\n### 3. Délai', 'Consultez le portail des pièces. délai [1]', 'passeport'), []);
ok('numéros de liste ignorés');
console.log(`\n${n} vérifications réussies.`);
