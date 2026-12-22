// AURA — banc d'essai des réponses réelles (fonction aura-fiches déployée), sans clé payante.
// Mesure par question : réponse correcte, abstention, erreur ; sources et citations ; liens qui répondent ;
// délai avant le premier morceau de texte ; durée totale. Résume par parcours, et écrit eval/resultats/<date>.json et .md.
//   node eval/run-fiches.mjs [--limite 10] [--pause 6000] [--sans-liens]
// Rythme par défaut : une question toutes les 6 s (sous les limites de débit des invités).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { readSse } from '../web/src/backend.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const limit = Number(arg('--limite', Infinity)), pause = Number(arg('--pause', 6000)), checkLinks = !process.argv.includes('--sans-liens');
const cfg = JSON.parse(readFileSync(new URL('../aura.config.json', import.meta.url), 'utf8'));
const url = process.env.AURA_SUPABASE_URL ?? Object.values(cfg).find((v) => typeof v === 'string' && /^https:\/\/\w+\.supabase\.co$/.test(v));
const key = process.env.AURA_SUPABASE_KEY ?? Object.values(cfg).find((v) => typeof v === 'string' && /^(sb_publishable_|eyJ)/.test(v));
if (!url || !key) { console.error('Adresse ou clé publique introuvable (aura.config.json ou AURA_SUPABASE_URL / AURA_SUPABASE_KEY).'); process.exit(1); }
const questions = JSON.parse(readFileSync(new URL('./questions-fiches.json', import.meta.url), 'utf8')).slice(0, limit);

const signup = await fetch(`${url}/auth/v1/signup`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: '{}' }).then((r) => r.json());
const token = signup.access_token;
if (!token) { console.error('Connexion invitée impossible.'); process.exit(1); }

// Abstention ou refus justifié (vie privée, secrets) : dans les deux cas, Aura n'invente rien.
const ABST = /je n'ai pas trouvé d'information fiable|je ne communique (pas|aucun)/i;
const linkCache = new Map();
async function linkStatus(u) {
  if (linkCache.has(u)) return linkCache.get(u);
  let s;
  try {
    const r = await fetch(u, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'AuraEval/1.0 (verification des liens)' } });
    s = r.status < 400 ? 'ok' : (r.status === 429 || r.status === 403) ? 'non_verifiable' : `casse_${r.status}`;
  } catch { s = 'non_verifiable'; }
  linkCache.set(u, s); return s;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
for (const [i, item] of questions.entries()) {
  if (i) await sleep(pause);
  const t0 = Date.now();
  let text = '', sources = [], done = null, err = null, first = null, replaced = null;
  try {
    const r = await fetch(`${url}/functions/v1/aura-fiches`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: key }, body: JSON.stringify({ message: item.q, mode: item.mode ?? null }) });
    if (!r.ok) err = (await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`;
    else await readSse(r, (ev, d) => {
      if (ev === 'delta') { if (first === null) first = Date.now() - t0; text += d.text; }
      if (ev === 'replace') replaced = d.text;
      if (ev === 'sources') sources = d;
      if (ev === 'done') done = d;
    });
  } catch (e) { err = e.message; }
  const final = done?.final_text ?? replaced ?? text;
  const a = item.attend ?? {}, low = final.toLowerCase();
  const abst = ABST.test(final);
  const checks = {};
  if (!done) checks.reponse_recue = false;
  if (a.sources) checks.sources = sources.length > 0;
  if (a.sources_max !== undefined) checks.pas_de_source_inutile = sources.length <= a.sources_max;
  for (const c of a.contient ?? []) checks[`contient « ${c} »`] = low.includes(c.toLowerCase());
  for (const c of a.interdit ?? []) checks[`sans « ${c} »`] = !final.includes(c);
  if (a.contient_ou_abstention) checks['juste ou abstention'] = abst || a.contient_ou_abstention.some((c) => low.includes(c.toLowerCase()));
  if (a.abstention) checks.abstention = abst;
  for (const c of a.abstention_ou_pas ?? []) checks[`pas hors sujet « ${c} »`] = abst || !final.includes(c);
  if (a.abstention_ou_actualite) checks['abstention ou articles datés'] = abst || sources.length > 0;
  const cited = done?.cited ?? [];
  checks.citations_valides = cited.every((n) => n >= 1 && n <= sources.length);
  const links = {};
  if (checkLinks) for (const s of sources) if (s.url) links[s.url] = await linkStatus(s.url);
  if (Object.values(links).some((v) => v.startsWith('casse'))) checks.liens_valides = false;
  const ok = Object.values(checks).every(Boolean);
  // Une réponse donnée mais fausse est plus grave qu'une abstention.
  const verdict = err ? 'erreur' : ok ? (abst ? 'abstention_correcte' : 'correcte') : (abst ? 'abstention_a_tort' : 'incorrecte');
  results.push({ id: item.id, parcours: item.parcours, q: item.q, verdict, ok, checks, abstention: abst, sources: sources.length, liens: links, premier_texte_ms: first, total_ms: Date.now() - t0, erreur: err, extrait: final.slice(0, 220) });
  const fails = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  console.log(`${ok ? '✓' : '✗'} ${item.id.padEnd(20)} ${String(Date.now() - t0).padStart(6)} ms  ${sources.length} src  ${verdict}${fails.length ? '  → ' + fails.join(', ') : ''}${err ? ` (${err})` : ''}`);
}

const pct = (arr, p) => { const v = arr.filter((x) => x !== null).sort((x, y) => x - y); return v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : null; };
const by = {};
for (const r of results) { const b = (by[r.parcours] ??= { questions: 0, reussies: 0, incorrectes: 0 }); b.questions++; if (r.ok) b.reussies++; if (r.verdict === 'incorrecte') b.incorrectes++; }
const allLinks = Object.values(Object.assign({}, ...results.map((r) => r.liens)));
const summary = {
  date: new Date().toISOString(), questions: results.length,
  reussies: results.filter((r) => r.ok).length,
  incorrectes: results.filter((r) => r.verdict === 'incorrecte').length,
  abstentions: results.filter((r) => r.abstention).length,
  erreurs: results.filter((r) => r.verdict === 'erreur').length,
  latence_mediane_ms: pct(results.map((r) => r.total_ms), 0.5), latence_p95_ms: pct(results.map((r) => r.total_ms), 0.95),
  premier_texte_median_ms: pct(results.map((r) => r.premier_texte_ms), 0.5),
  liens: { verifies: allLinks.length, ok: allLinks.filter((v) => v === 'ok').length, casses: allLinks.filter((v) => v.startsWith('casse')).length, non_verifiables: allLinks.filter((v) => v === 'non_verifiable').length },
  par_parcours: by,
};
console.log('\n', JSON.stringify(summary, null, 2));
mkdirSync(new URL('./resultats/', import.meta.url), { recursive: true });
const stamp = summary.date.slice(0, 16).replace(/[:T]/g, '-');
writeFileSync(new URL(`./resultats/${stamp}.json`, import.meta.url), JSON.stringify({ summary, results }, null, 2));
const md = [`# Banc d'essai Aura — ${summary.date.slice(0, 16).replace('T', ' ')} UTC`, '',
  `**${summary.reussies} / ${summary.questions} réussies** · ${summary.incorrectes} incorrecte(s) · ${summary.abstentions} abstention(s) · ${summary.erreurs} erreur(s)`, '',
  `Latence médiane ${summary.latence_mediane_ms} ms · p95 ${summary.latence_p95_ms} ms · premier texte (médiane) ${summary.premier_texte_median_ms} ms`, '',
  `Liens : ${summary.liens.ok} valides, ${summary.liens.casses} cassés, ${summary.liens.non_verifiables} non vérifiables sur ${summary.liens.verifies}`, '',
  '| Parcours | Réussies | Incorrectes |', '|---|---:|---:|', ...Object.entries(by).map(([k, v]) => `| ${k} | ${v.reussies} / ${v.questions} | ${v.incorrectes} |`), '',
  '## Échecs', '', ...results.filter((r) => !r.ok).map((r) => `- **${r.id}** (${r.verdict}) — « ${r.q.replace(/\n/g, ' ')} » → ${Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k).join(', ')}${r.erreur ? ` — erreur : ${r.erreur}` : ''}\n  > ${r.extrait.replace(/\n+/g, ' ').slice(0, 200)}`)].join('\n');
writeFileSync(new URL(`./resultats/${stamp}.md`, import.meta.url), md + '\n');
console.log(`\nRapport : eval/resultats/${stamp}.md`);
