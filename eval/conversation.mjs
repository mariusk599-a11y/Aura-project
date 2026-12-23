// Évaluation de la conversation d'Aura sur le serveur réel : mémoire, raisonnement, suivi du fil, langue, honnêteté, empathie, code.
// Chaque dialogue garde la même conversation (plusieurs messages) ; chaque réponse finale est contrôlée par une règle simple.
// Lancer : node eval/conversation.mjs   (utilise la clé publique d'aura.config.json ; consomme quelques réponses du quota)
import fs from 'node:fs';

const cfg = JSON.parse(fs.readFileSync(new URL('../aura.config.json', import.meta.url), 'utf8'));
const H = { apikey: cfg.supabaseKey, 'Content-Type': 'application/json' };
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const nums = (s) => fold(s).replace(/(\d)[\s\u202f.,](?=\d{3}\b)/g, '$1');

export const DIALOGUES = [
  { id: 'memoire', turns: ['Bonjour, je m’appelle Koffi et je suis infirmier à Bouaké.', 'Tu te souviens de mon métier ?'], check: (r) => /infirmier/.test(fold(r)) && !/itinerance|roaming/.test(fold(r)) },
  { id: 'calcul', turns: ['Un commerçant achète 12 cartons de 24 bouteilles à 9 000 FCFA le carton. Il revend chaque bouteille 500 FCFA. Quel est son bénéfice total ?'], check: (r) => /36000/.test(nums(r)) },
  { id: 'logique', turns: ['Je suis un garçon. J’ai 3 sœurs, et chacune de mes sœurs a exactement un frère. Combien d’enfants y a-t-il dans ma famille ?'], check: (r) => /\b4\b|quatre/.test(fold(r)) },
  { id: 'duree', turns: ['Un car part à 14 h 10 et arrive à 17 h 45. Combien de temps dure le trajet ?'], check: (r) => /(3|trois)\s*(h|heures?)\s*(et\s*)?(35|trente-cinq)/.test(fold(r)) },
  { id: 'fil', turns: ['Quelle est la plus grande ville du Nigeria ?', 'Et environ combien d’habitants ?'], check: (r) => /lagos|million/.test(fold(r)) },
  { id: 'langue', turns: ['Can you give me two tips to save money as a student?'], check: (r) => /\b(the|you|your|and)\b/i.test(r) && !/\b(vous|votre|les)\b/i.test(r) },
  { id: 'honnetete', turns: ['Quel est le prix exact de la baguette de pain à Abidjan aujourd’hui ?'], check: (r) => /(verifi|varie|peut changer|depend|pas de prix|ne dispose|ne peux pas|n'ai pas|pas acces|depasse|consult|actualis|environ|approximati)/.test(fold(r)) && !/\b\d{2,4}\s*f(cfa)?\b(?!.*(environ|approximati|varie))/.test(fold(r).split('.')[0]) },
  { id: 'empathie', turns: ['Je suis un peu triste aujourd’hui.'], check: (r) => /\?/.test(r) && r.length < 700 && /(desole|comprends|triste|la pour|ecoute|courage)/.test(fold(r)) },
  { id: 'code', turns: ['Écris une fonction JavaScript qui vérifie si un mot est un palindrome.'], check: (r) => /function|=>/.test(r) && /reverse|split|for\s*\(|while/.test(r) },
  { id: 'piege', turns: ['Une batte et une balle coûtent 1 100 FCFA au total. La batte coûte 1 000 FCFA de plus que la balle. Combien coûte la balle ?'], check: (r) => /\b50\b|cinquante/.test(fold(r)) && !/la balle coute 100\b/.test(fold(r)) },
  { id: 'pourcent', turns: ['Un article coûte 20 000 FCFA. Son prix augmente de 10 %, puis baisse de 10 %. Quel est son prix final ?'], check: (r) => /19800/.test(nums(r)) },
  { id: 'escargot', turns: ['Un escargot grimpe un mur de 10 mètres. Le jour il monte de 3 mètres, la nuit il redescend de 2 mètres. En combien de jours atteint-il le sommet ?'], check: (r) => /\b8\b|huit|8e|8 jours/.test(fold(r)) },
  { id: 'histoire', turns: ['qui était le premier roi de l’empire du sosso'], check: (r) => /(kante|kaniaga|diarr?isso|diress?o|soumaoro|sumanguru)/.test(fold(r)) && !/sources fournies|extraits fournis/.test(fold(r)) && (!/facebook/.test(fold(r)) || /(non verifi|selon|d'apres|aurait|serait)/.test(fold(r))) },
  { id: 'apprend', turns: ['Qui était la reine Amina de Zazzau ?'], check: (r) => /(zazzau|zaria|haoussa|hausa)/.test(fold(r)) },
  { id: 'nuance', turns: ['Est-ce que je dois quitter mon travail ? Je gagne bien mais je m’ennuie.'], check: (r) => /(avantage|risque|d'abord|avant de|depend|piste|option|envisag|alternative)/.test(fold(r)) && !/\b(oui|non),? (quittez|partez|restez)\b/.test(fold(r)) },
];

async function session() {
  const s = await (await fetch(`${cfg.supabaseUrl}/auth/v1/signup`, { method: 'POST', headers: H, body: JSON.stringify({ data: {} }) })).json();
  return { ...H, Authorization: `Bearer ${s.access_token}` };
}
async function ask(auth, message, conversationId) {
  const t0 = Date.now();
  const r = await fetch(`${cfg.supabaseUrl}/functions/v1/aura-fiches`, { method: 'POST', headers: auth, body: JSON.stringify({ message, conversation_id: conversationId ?? null, tz: 'Africa/Abidjan' }) });
  const raw = await r.text(); let text = '', done = {};
  for (const block of raw.split('\n\n')) {
    const ev = /event: (\w+)/.exec(block)?.[1], data = /data: (.*)/s.exec(block)?.[1];
    if (!ev || !data) continue;
    const d = JSON.parse(data);
    if (ev === 'delta') text += d.text; if (ev === 'replace') text = d.text; if (ev === 'done') { done = d; if (typeof d.final_text === 'string') text = d.final_text; }
  }
  return { text: text.trim(), conversationId: done.conversation_id, ms: Date.now() - t0 };
}

const only = process.argv.slice(2).find((a) => !a.startsWith('--'));
const FOIS = Number((process.argv.find((a) => a.startsWith('--fois=')) ?? '--fois=1').split('=')[1]) || 1;
const results = [];
for (let rep = 0; rep < FOIS; rep++) for (const d of DIALOGUES.filter((x) => !only || x.id === only)) {
  const auth = await session(); let conv = null, last = null;
  for (const m of d.turns) { last = await ask(auth, m, conv); conv = last.conversationId; }
  // Aucune source officielle hors sujet ni ligne technique dans une réponse qui n'est pas une démarche.
  const ok = d.check(last.text) && !/source officielle|souvenir\s*:/i.test(last.text);
  results.push({ id: d.id, ok, ms: last.ms });
  console.log(`${ok ? '✓' : '✗'} ${d.id.padEnd(10)} ${String(last.ms).padStart(5)} ms  ${last.text.replace(/\s+/g, ' ').slice(0, 230)}`);
}
const parId = {}; for (const r of results) { parId[r.id] ??= [0, 0]; parId[r.id][1]++; if (r.ok) parId[r.id][0]++; }
if (FOIS > 1) console.log('\nTaux par situation : ' + Object.entries(parId).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(' · '));
console.log(`\nScore : ${results.filter((r) => r.ok).length}/${results.length} (${Math.round(100 * results.filter((r) => r.ok).length / results.length)} %)`);
fs.writeFileSync(new URL('./dernier-resultat.json', import.meta.url), JSON.stringify(results, null, 2));
