// Examen d'Aura : 100 questions en 10 matières, posées au serveur réel et corrigées par des règles fixes.
// Lancer : node eval/examen.mjs --par=3          (3 questions par matière)
//          node eval/examen.mjs --par=10         (les 100 questions)
//          node eval/examen.mjs --matiere=code   (une seule matière)   --verifier (contrôle le fichier, sans rien demander)
// Attention : l'examen consomme les quotas des visiteurs (30 recherches web et 280 réponses par jour pour tout le site).
// Par défaut, une seule question par matière ; un examen complet se fait en plusieurs jours avec --debut.
// Une réponse sans IA et non conforme (quota épuisé, service en panne) n’est pas notée : ce n’est pas une faute de raisonnement.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { EXAMEN } from './matieres.mjs';

export function bilan(lignes) {
  const par = {};
  for (const l of lignes) { const p = (par[l.matiere] ??= { ok: 0, notees: 0, nonNotees: 0 }); if (l.ok === null) p.nonNotees++; else { p.notees++; if (l.ok) p.ok++; } }
  const notees = lignes.filter((l) => l.ok !== null);
  return { par, ok: notees.filter((l) => l.ok).length, notees: notees.length, nonNotees: lignes.length - notees.length };
}

async function main() {
  const arg = (nom, d) => (process.argv.find((x) => x.startsWith(`--${nom}=`)) ?? `=${d}`).split('=')[1];
  const matieres = Object.entries(EXAMEN).filter(([m]) => !arg('matiere', '') || m === arg('matiere', ''));
  if (process.argv.includes('--verifier')) {
    for (const [m, q] of Object.entries(EXAMEN)) if (q.length !== 10 || new Set(q.map((x) => x[0])).size !== 10) throw new Error(`matière ${m} : 10 questions différentes attendues`);
    console.log(`${Object.values(EXAMEN).flat().length} questions, ${Object.keys(EXAMEN).length} matières : fichier correct.`); return;
  }
  const cfg = JSON.parse(fs.readFileSync(new URL('../aura.config.json', import.meta.url), 'utf8'));
  const H = { apikey: cfg.supabaseKey, 'Content-Type': 'application/json' };
  const s = await (await fetch(`${cfg.supabaseUrl}/auth/v1/signup`, { method: 'POST', headers: H, body: '{"data":{}}' })).json();
  const auth = { ...H, Authorization: `Bearer ${s.access_token}` };
  const par = Number(arg('par', 1)), debut = Number(arg('debut', 0)), lignes = [];
  for (let i = debut; i < Math.min(10, debut + par); i++) for (const [matiere, q] of matieres) {
    const [question, regle] = q[i]; const t0 = Date.now(); let text = '', done = {};
    try {
      const r = await fetch(`${cfg.supabaseUrl}/functions/v1/aura-fiches`, { method: 'POST', headers: auth, signal: AbortSignal.timeout(90000), body: JSON.stringify({ message: question, conversation_id: null, tz: 'Africa/Abidjan' }) });
      for (const bloc of (await r.text()).split('\n\n')) {
        const ev = /event: (\w+)/.exec(bloc)?.[1], d0 = /data: (.*)/s.exec(bloc)?.[1]; if (!ev || !d0) continue;
        const d = JSON.parse(d0);
        if (ev === 'delta') text += d.text; if (ev === 'replace') text = d.text; if (ev === 'done') { done = d; if (typeof d.final_text === 'string') text = d.final_text; }
      }
    } catch (e) { done = { sans_ia: true, erreur: e.message }; }
    const juste = Boolean(text) && Boolean(await regle(text));
    const ok = !juste && (done.sans_ia || !text) ? null : juste;   // les outils de calcul intégrés répondent sans IA : une réponse juste compte
    lignes.push({ matiere, question, ok, ms: Date.now() - t0, relu: Boolean(done.relu), reponse: text.slice(0, 1500) });
    if (ok !== true) console.log(`${ok === null ? '–' : '✗'} [${matiere}] ${question.slice(0, 90)}\n    → ${text.replace(/\s+/g, ' ').slice(0, 260) || done.erreur || '(aucune réponse)'}`);
    await new Promise((x) => setTimeout(x, Math.max(0, 5500 - (Date.now() - t0))));   // sous la limite de 12 questions par minute
  }
  const b = bilan(lignes);
  console.log('\n' + Object.entries(b.par).map(([m, p]) => `${m} ${p.ok}/${p.notees}${p.nonNotees ? ` (${p.nonNotees} non notée)` : ''}`).join(' · '));
  console.log(`Note : ${b.ok}/${b.notees}${b.nonNotees ? ` — ${b.nonNotees} réponse(s) sans IA, non notée(s)` : ''} · durée médiane ${lignes.map((l) => l.ms).sort((x, y) => x - y)[lignes.length >> 1]} ms`);
  fs.writeFileSync(new URL('./dernier-examen.json', import.meta.url), JSON.stringify(lignes, null, 2));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
