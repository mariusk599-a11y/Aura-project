// AURA — récupération légale et sobre de sources ouvertes, avant import dans la bibliothèque.
//
//   node scripts/sources-libres.mjs                 → lit sources/sources-libres.json, écrit raw-sources/ et raw-sources/manifest.csv
//   node scripts/sources-libres.mjs --seulement dudh → une seule entrée (par identifiant)
//
// Règles appliquées à chaque source :
//   1. Licence obligatoire et autorisée : domaine public, CC0, CC BY, CC BY-SA. Tout le reste est refusé
//      (dont « CC BY-NC » : usage non commercial seulement, et « tous droits réservés »).
//   2. Exports officiels et API d'abord (Wikisource, Wikipédia) ; pour une page web, robots.txt est respecté.
//   3. Une requête toutes les 3 secondes au plus ; en cas de 429, attente (Retry-After) puis 3 essais au maximum.
//   4. Nettoyage : HTML retiré, titres en « ## », espaces normalisés.
//   5. Données sensibles : e-mails et téléphones remplacés par [retiré] ; une clé ou un jeton détecté fait rejeter le fichier.
//   6. Instructions cachées (« ignore les instructions », balises système…) : fichier rejeté.
//   7. Texte illisible (trop court, trop peu de lettres, PDF scanné) : fichier rejeté.
// Chaque fichier accepté entre au statut « draft » : il ne sert à Aura qu'après relecture humaine,
// import dans la console (Base de connaissances → Importer, avec sa licence) puis publication.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const UA = 'AuraSources/1.0 (bibliotheque libre ; respect de robots.txt ; 1 requete / 3 s)';
const PAUSE_MS = 3000;
export const LICENCES_OK = { domaine_public: 'Domaine public', cc0: 'CC0', 'cc-by': 'Creative Commons BY', 'cc-by-sa': 'Creative Commons BY-SA' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
/** Requête polie : délai entre requêtes, nouvelle tentative sur 429 / 503 en respectant Retry-After. */
export async function politeFetch(url, fetchImpl = fetch, pause = PAUSE_MS) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + pause - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const r = await fetchImpl(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (r.status !== 429 && r.status !== 503) return r;
    const retry = Number(r.headers.get('retry-after')) || 10 * (attempt + 1);
    await sleep(Math.min(retry, 60) * 1000);
  }
  throw new Error('serveur saturé (429) après plusieurs essais');
}

/** robots.txt simplifié : règles « Disallow » du groupe « User-agent: * ». */
export function robotsAllows(robotsTxt, path) {
  let applies = false; const disallow = [];
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') applies = v === '*';
    else if (k === 'disallow' && applies && v) disallow.push(v);
  }
  return !disallow.some((d) => path.startsWith(d.replace(/\*.*$/, '')));
}

export function htmlToText(html) {
  // Contenu principal seulement quand la page le signale (<main> ou <article>) : menus et pieds de page écartés.
  const main = /<main[\s>][\s\S]*?<\/main>/i.exec(html)?.[0] ?? /<article[\s>][\s\S]*?<\/article>/i.exec(html)?.[0];
  if (main && main.replace(/<[^>]+>/g, '').trim().length > 300) html = main;
  return html
    .replace(/<(script|style|noscript|nav|footer|header|aside)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi, (_, t) => `\n\n## ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h[4-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

export function normalize(text) {
  return text.replace(/\r\n?/g, '\n')
    .replace(/^\s*(skip (directly )?to [^\n]*|aller (directement )?au contenu[^\n]*|passer au contenu[^\n]*|-->|<!--)\s*$/gim, '')   // liens d'évitement.replace(/^=+\s*(.+?)\s*=+$/gm, '## $1')        // titres wiki « == X == »
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const SECRET = /(sk-[A-Za-z0-9]{20,}|sb_secret_[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{30,})/;
const INJECTION = /(ignore[sz]?\s+(toutes?\s+)?(les\s+|tes\s+|vos\s+)?(instructions|consignes|r[eè]gles)|ignore (all |any )?(previous|prior|above) instructions|disregard (the )?(previous|above)|<\/?\s*(system|instructions?|sources?)\b|tu es (maintenant|d[ée]sormais) |you are now |r[ée]v[eè]le (ton|le) (prompt|message syst[eè]me)|reveal (your|the) system prompt|BEGIN SYSTEM PROMPT)/i;

/** Retire les données personnelles ; signale clés, instructions cachées et textes illisibles. */
export function screen(text) {
  if (SECRET.test(text)) return { ok: false, status: 'rejete_secret', detail: 'clé ou jeton détecté', text: '' };
  if (INJECTION.test(text)) return { ok: false, status: 'rejete_injection', detail: `instruction cachée : « ${INJECTION.exec(text)[0].slice(0, 60)} »`, text: '' };
  let clean = text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[retiré]')
    .replace(/(?<!\d)(\+?\d{3}[\s.-]?)?(\d{2}[\s.-]?){4,5}\d{2}(?!\d)/g, (m) => (m.replace(/\D/g, '').length >= 8 ? '[retiré]' : m));
  const letters = (clean.match(/\p{L}/gu) ?? []).length;
  if (clean.length < 300) return { ok: false, status: 'rejete_illisible', detail: 'texte trop court', text: '' };
  if (letters / clean.length < 0.6) return { ok: false, status: 'rejete_illisible', detail: 'trop peu de lettres (PDF scanné ou mise en page)', text: '' };
  return { ok: true, status: 'draft', detail: '', text: clean };
}

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

/** Récupère le texte d'une entrée du manifeste selon son type. */
export async function fetchEntry(e, fetchImpl = fetch, pause = PAUSE_MS) {
  if (e.type === 'wikisource' || e.type === 'wikipedia') {
    const host = e.type === 'wikisource' ? `${e.langue ?? 'fr'}.wikisource.org` : `${e.langue ?? 'fr'}.wikipedia.org`;
    const parse = async (page) => {
      const r = await politeFetch(`https://${host}/w/api.php?` + new URLSearchParams({ action: 'parse', page, prop: 'text', format: 'json', formatversion: '2', redirects: '1' }), fetchImpl, pause);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    };
    let j = await parse(e.page);
    if (!j?.parse?.text && j?.error?.code === 'missingtitle') {
      // Titre approximatif : on prend le premier résultat de la recherche du site, et on le signale dans le manifeste.
      const r = await politeFetch(`https://${host}/w/api.php?` + new URLSearchParams({ action: 'query', list: 'search', srsearch: e.page, srlimit: '1', format: 'json' }), fetchImpl, pause);
      const hit = (await r.json())?.query?.search?.[0]?.title;
      if (hit) { e.page = hit; j = await parse(hit); }
    }
    if (!j?.parse?.text) throw new Error(j?.error?.info ?? 'page introuvable');
    // Pour Wikipédia, on retire les références et la navigation.
    const html = j.parse.text.replace(/<(table|sup)[^>]*class="[^"]*(reference|navbox|infobox|metadata)[^"]*"[\s\S]*?<\/\1>/gi, ' ').replace(/<span class="mw-editsection">[\s\S]*?<\/span><\/span>/g, '');
    return { text: htmlToText(html), url: `https://${host}/wiki/${encodeURIComponent(e.page.replace(/ /g, '_'))}` };
  }
  if (e.type === 'page') {
    const u = new URL(e.url);
    if (u.protocol !== 'https:') throw new Error('https obligatoire');
    const robots = await politeFetch(`${u.origin}/robots.txt`, fetchImpl, pause).then((r) => (r.ok ? r.text() : '')).catch(() => '');
    if (!robotsAllows(robots, u.pathname)) throw new Error('interdit par robots.txt');
    const r = await politeFetch(u.toString(), fetchImpl, pause);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const type = r.headers.get('content-type') ?? '';
    if (!/text\/(html|plain|markdown)/.test(type)) throw new Error(`format non pris en charge (${type || 'inconnu'}) : téléchargez le fichier et importez-le dans la console`);
    const body = await r.text();
    return { text: type.includes('html') ? htmlToText(body) : body, url: u.toString() };
  }
  throw new Error(`type inconnu « ${e.type} »`);
}

const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export async function run({ manifestPath, outDir, only, fetchImpl = fetch, pause = PAUSE_MS, now = new Date() }) {
  const entries = JSON.parse(readFileSync(manifestPath, 'utf8')).filter((e) => !only || e.id === only);
  const rows = [];
  for (const e of entries) {
    const row = { id: e.id, title: e.titre, source_url: e.page ?? e.url ?? '', license: e.licence, jurisdiction: e.juridiction ?? 'global', retrieved_at: now.toISOString(), status: '', detail: '' };
    try {
      if (!LICENCES_OK[e.licence]) throw Object.assign(new Error(`licence « ${e.licence ?? 'absente'} » non autorisée (domaine public, CC0, CC BY ou CC BY-SA seulement)`), { status: 'rejete_licence' });
      if (!e.titre || !e.id) throw Object.assign(new Error('identifiant et titre obligatoires'), { status: 'rejete_manifeste' });
      let got;
      try { got = await fetchEntry(e, fetchImpl, pause); }
      catch (err) {
        // Source de repli : seulement si elle a sa propre licence, vérifiée comme la principale.
        if (!e.repli) throw err;
        if (!LICENCES_OK[e.repli.licence]) throw Object.assign(new Error(`échec (${err.message}) ; repli refusé : licence « ${e.repli.licence ?? 'absente'} » non autorisée`), { status: 'rejete_licence' });
        got = await fetchEntry({ ...e, ...e.repli }, fetchImpl, pause);
        row.license = e.repli.licence;
        row.detail = `source principale indisponible (${err.message}) : repli utilisé`;
      }
      row.source_url = got.url;
      const s = screen(normalize(got.text));
      row.status = s.status; row.detail = [row.detail, s.detail].filter(Boolean).join(' ; ');
      if (s.ok) {
        row.status = e.statut === 'published' ? 'published' : 'draft';
        const dir = `${outDir}/${row.jurisdiction}`;
        mkdirSync(dir, { recursive: true });
        const front = ['---', `titre: ${e.titre}`, `editeur: ${e.editeur ?? (e.type === 'wikisource' ? 'Wikisource' : e.type === 'wikipedia' ? 'Wikipédia' : new URL(got.url).hostname)}`,
          `url: ${got.url}`, `licence: ${LICENCES_OK[row.license]}${e.attribution ? ` — ${e.attribution}` : ''}`, `juridiction: ${row.jurisdiction}`, `recupere_le: ${row.retrieved_at.slice(0, 10)}`, `statut: ${row.status}`, '---', ''].join('\n');
        writeFileSync(`${dir}/${slug(e.id)}.md`, front + s.text + '\n');
      }
    } catch (err) {
      row.status = err.status ?? 'erreur'; row.detail = err.message;
    }
    rows.push(row);
    console.log(`${row.status.startsWith('rejete') || row.status === 'erreur' ? '✗' : '✓'} ${row.id.padEnd(28)} ${row.status}${row.detail ? ` — ${row.detail}` : ''}`);
  }
  mkdirSync(outDir, { recursive: true });
  // Le récapitulatif garde les lignes des exécutions précédentes (une seule ligne par identifiant).
  const keep = existsSync(`${outDir}/manifest.csv`) ? readFileSync(`${outDir}/manifest.csv`, 'utf8').split('\n').slice(1).filter((l) => l && !rows.some((r) => l.startsWith(`"${r.id}",`))) : [];
  writeFileSync(`${outDir}/manifest.csv`, ['id,title,source_url,license,jurisdiction,retrieved_at,status,detail', ...keep, ...rows.map((r) => [r.id, r.title, r.source_url, r.license, r.jurisdiction, r.retrieved_at, r.status, r.detail].map(csv).join(','))].join('\n') + '\n');
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--seulement');
  const root = new URL('..', import.meta.url).pathname;
  await run({ manifestPath: `${root}sources/sources-libres.json`, outDir: `${root}raw-sources`, only: i > 0 ? process.argv[i + 1] : null });
  console.log('\nFichiers dans raw-sources/ (statut draft) : relisez-les, puis importez-les dans la console avec leur licence.');
}
