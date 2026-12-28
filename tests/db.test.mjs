// Test hors ligne des migrations Aura sur un vrai Postgres (PGlite + pgvector + unaccent + pgcrypto).
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite({ extensions: { vector, unaccent, pgcrypto, pg_trgm } });
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
let passed = 0;
const ok = (name) => { passed++; console.log('  ✓', name); };
async function as(role, uid, fn) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  try { return await fn(); } finally { await db.exec('reset role;'); }
}
async function fails(promise, re) {
  try { await promise; } catch (e) { if (re && !re.test(e.message)) throw new Error('Erreur inattendue : ' + e.message); return e.message; }
  throw new Error('Une erreur était attendue');
}

await db.exec(read('./shim_supabase.sql'));
await db.exec(read('../supabase/migrations/001_aura.sql'));
await db.exec(read('../supabase/migrations/002_stockage.sql'));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
  grant usage, select on all sequences in schema public to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to authenticated, service_role;`);
await db.exec(read('../supabase/migrations/003_metriques.sql'));
await db.exec(read('../supabase/migrations/004_administration.sql'));
await db.exec(read('../supabase/migrations/005_fiches.sql'));
await db.exec(read('../supabase/migrations/006_veille_actualites.sql'));
await db.exec(read('../supabase/migrations/008_pertinence_actualites.sql'));
await db.exec(read('../supabase/migrations/009_mots_generiques_actualites.sql'));
await db.exec(`grant select, insert, update, delete on public.news_feeds, public.news_items to service_role; grant select on public.news_feeds, public.news_items to anon, authenticated;`);
await db.exec(`grant select, insert, update, delete on public.app_settings, public.admin_log to service_role; grant select on public.app_settings to anon, authenticated;`);
ok('migrations 001 à 004 appliquées sans erreur');

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
await db.exec(`insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values
  ('${A}', 'a@test.ci', '{"display_name":"Awa"}', false), ('${B}', null, '{}', true);`);
const prof = await db.query('select id, display_name, is_anonymous, memory_enabled, proactive_enabled from public.profiles order by id');
assert.equal(prof.rows.length, 2); assert.equal(prof.rows[0].display_name, 'Awa'); assert.equal(prof.rows[1].is_anonymous, true);
assert.equal(prof.rows[0].memory_enabled, false); assert.equal(prof.rows[0].proactive_enabled, false);
ok('profil créé automatiquement ; mémoire et proactivité désactivées par défaut');

// Conversations et messages (écrits par le serveur)
const conv = (await db.query(`insert into public.conversations (user_id, title) values ($1, 'Passeport') returning id`, [A])).rows[0].id;
const msgs = [];
for (let i = 0; i < 6; i++) msgs.push((await db.query(`insert into public.messages (conversation_id, user_id, role, content) values ($1, $2, 'assistant', 'Réponse ' || $3) returning id`, [conv, A, i])).rows[0].id);
const seenA = await as('authenticated', A, () => db.query('select count(*)::int n from public.messages'));
const seenB = await as('authenticated', B, () => db.query('select count(*)::int n from public.messages'));
assert.equal(seenA.rows[0].n, 6); assert.equal(seenB.rows[0].n, 0);
ok('RLS : un utilisateur ne voit que ses propres messages');
await as('authenticated', A, () => fails(db.query(`insert into public.messages (conversation_id, user_id, role, content) values ($1, $2, 'assistant', 'faux')`, [conv, A]), /row-level security|permission/));
ok('RLS : le navigateur ne peut pas écrire de message (réservé au serveur)');

// Crédits
await as('authenticated', A, () => fails(db.query(`select public.aura_charge($1, 1, $2)`, [A, msgs[0]]), /permission denied/));
await as('anon', null, () => fails(db.query(`select public.aura_balance($1)`, [A]), /permission denied/));
ok('fonctions de crédits interdites au navigateur (anon et authenticated)');
const charge = async (m, c) => (await as('service_role', null, () => db.query(`select public.aura_charge($1, $2, $3) r`, [A, c, m]))).rows[0].r;
let r = await charge(msgs[0], 2); assert.equal(r.free_left, 1); assert.equal(r.from_free, 2);
r = await charge(msgs[0], 2); assert.equal(r.free_left, 1, 'double facturation');
ok('débit sur le quota gratuit, idempotent (une réponse facturée une seule fois)');
await fails(as('service_role', null, () => db.query(`select public.aura_charge($1, 2, $2)`, [A, msgs[1]])), /credits_insuffisants/);
const free = await db.query(`select free_used from public.daily_usage where user_id = $1`, [A]);
assert.equal(free.rows[0].free_used, 2, 'le débit refusé ne doit rien consommer');
ok('crédits insuffisants : refus sans consommation partielle');

// Paiement
await db.query(`insert into public.payments (user_id, plan_code, amount_xof, provider_reference) values ($1, 'pack_500', 500, 'AURA-T1')`, [A]);
await fails(as('service_role', null, () => db.query(`select public.aura_confirm_payment('AURA-T1', 100, 'X')`)), /montant_non_conforme/);
r = (await as('service_role', null, () => db.query(`select public.aura_confirm_payment('AURA-T1', 500, 'OM-1') r`))).rows[0].r;
assert.equal(r.credits, 12);
r = (await as('service_role', null, () => db.query(`select public.aura_confirm_payment('AURA-T1', 500, 'OM-1') r`))).rows[0].r;
assert.equal(r.already, true);
r = (await as('service_role', null, () => db.query(`select public.aura_balance($1) r`, [A]))).rows[0].r;
assert.equal(r.paid, 12);
ok('paiement : montant contrôlé, crédité une seule fois (12 crédits)');
r = await charge(msgs[1], 3); assert.equal(r.from_free, 1); assert.equal(r.from_paid, 2); assert.equal(r.paid, 10); assert.equal(r.free_left, 0);
ok('débit mixte : gratuit restant puis crédits payés');
await db.query(`insert into public.payments (user_id, plan_code, amount_xof, provider_reference) values ($1, 'pro_mois', 3500, 'AURA-T2')`, [A]);
await as('service_role', null, () => db.query(`select public.aura_confirm_payment('AURA-T2', 3500, 'W-9')`));
r = (await as('service_role', null, () => db.query(`select public.aura_balance($1) r`, [A]))).rows[0].r;
assert.equal(r.paid, 110); assert.ok(r.pro_until);
ok('abonnement Pro : 100 crédits + date de fin');
const ledgerB = await as('authenticated', B, () => db.query('select count(*)::int n from public.credit_ledger'));
assert.equal(ledgerB.rows[0].n, 0);
ok('RLS : grand livre et paiements invisibles pour un autre utilisateur');

// Débit limité
for (let i = 0; i < 3; i++) assert.equal((await as('service_role', null, () => db.query(`select public.aura_rate_ok($1, 3) r`, [B]))).rows[0].r, true);
assert.equal((await as('service_role', null, () => db.query(`select public.aura_rate_ok($1, 3) r`, [B]))).rows[0].r, false);
ok('limitation de débit : 4e requête de la minute refusée');

// Connaissances locales : recherche hybride
const emb = (i) => '[' + Array.from({ length: 1024 }, (_, k) => (k === i ? 1 : 0.001)).join(',') + ']';
const s1 = (await db.query(`insert into public.knowledge_sources (title, publisher, canonical_url, category, trust_level, status, reviewed_at)
  values ('Créer son entreprise', 'CEPICI', 'https://cepici.ci/creation-entreprise', 'entreprise', 5, 'published', now()) returning id`)).rows[0].id;
const s2 = (await db.query(`insert into public.knowledge_sources (title, publisher, category, trust_level, status) values ('Brouillon', 'X', 'entreprise', 5, 'draft') returning id`)).rows[0].id;
const s3 = (await db.query(`insert into public.knowledge_sources (title, publisher, category, trust_level, status, valid_until) values ('Périmé', 'X', 'entreprise', 5, 'published', '2020-01-01') returning id`)).rows[0].id;
await db.query(`insert into public.knowledge_chunks (source_id, chunk_index, heading, content, embedding) values
  ($1, 0, 'Guichet unique', 'La création d''une entreprise se fait au guichet unique du CEPICI, avec les statuts et une pièce d''identité.', $4),
  ($2, 0, 'Brouillon', 'Création entreprise brouillon non vérifié, ne doit jamais sortir.', $4),
  ($3, 0, 'Périmé', 'Création entreprise ancienne procédure périmée.', $4)`, [s1, s2, s3, emb(5)]);
const m1 = (await as('service_role', null, () => db.query(`select * from public.aura_match_chunks('creation entreprise', $1::extensions.vector, 5, 3::smallint, null)`, [emb(5)]))).rows;
assert.equal(m1.length, 1); assert.equal(m1[0].publisher, 'CEPICI');
ok('recherche hybride : sans accents, seules les sources publiées et à jour ressortent');
const m2 = (await as('service_role', null, () => db.query(`select * from public.aura_match_chunks('guichet unique', null, 5, 3::smallint, null)`))).rows;
assert.equal(m2.length, 1);
ok('recherche plein texte seule (sans vecteur) fonctionne');
await as('authenticated', A, () => fails(db.query(`select * from public.aura_match_chunks('x', null, 5, 3::smallint, null)`), /permission denied/));
const kc = await as('authenticated', A, () => db.query('select count(*)::int n from public.knowledge_chunks'));
assert.equal(kc.rows[0].n, 0);
ok('base de connaissances brute inaccessible au navigateur');

// Fichiers privés
const fA = (await db.query(`insert into public.files (user_id, name, mime_type, size_bytes, storage_path, status) values ($1::uuid, 'contrat.txt', 'text/plain', 100, $1::text || '/f1/contrat.txt', 'ready') returning id`, [A])).rows[0].id;
const fB = (await db.query(`insert into public.files (user_id, name, mime_type, size_bytes, storage_path, status) values ($1::uuid, 'secret.txt', 'text/plain', 100, $1::text || '/f2/secret.txt', 'ready') returning id`, [B])).rows[0].id;
await db.query(`insert into public.file_chunks (file_id, user_id, chunk_index, content, embedding) values ($1, $2, 0, 'Clause de préavis : un mois pour l''employé.', $5), ($3, $4, 0, 'Préavis secret de B.', $5)`, [fA, A, fB, B, emb(9)]);
const mine = (await as('service_role', null, () => db.query(`select * from public.aura_match_my_chunks($1, 'préavis', $2::extensions.vector, 5, null)`, [A, emb(9)]))).rows;
assert.equal(mine.length, 1); assert.equal(mine[0].file_name, 'contrat.txt');
ok('fichiers privés : la recherche ne renvoie que les fichiers de l\'utilisateur');
const fcA = await as('authenticated', A, () => db.query('select count(*)::int n from public.files'));
assert.equal(fcA.rows[0].n, 1);
await as('authenticated', A, () => fails(db.query(`insert into public.files (user_id, name, mime_type, size_bytes, storage_path) values ($1, 'x', 'text/plain', 1, 'x')`, [A]), /row-level security/));
ok('fichiers : lecture des siens uniquement, création réservée au serveur');

// Stockage
await db.exec(`insert into storage.buckets (id, name, public) values ('aura-files', 'aura-files', false) on conflict do nothing`);
await as('authenticated', A, () => db.query(`insert into storage.objects (bucket_id, name) values ('aura-files', $1)`, [`${A}/f9/a.txt`]));
await as('authenticated', A, () => fails(db.query(`insert into storage.objects (bucket_id, name) values ('aura-files', $1)`, [`${B}/f9/a.txt`]), /row-level security/));
const objB = await as('authenticated', B, () => db.query(`select count(*)::int n from storage.objects`));
assert.equal(objB.rows[0].n, 0);
ok('stockage : dépôt uniquement dans son propre dossier, aucun accès aux fichiers des autres');

// Projets, documents versionnés
const proj = (await as('authenticated', A, () => db.query(`insert into public.projects (user_id, name) values ($1, 'Site boutique') returning id`, [A]))).rows[0].id;
const doc = (await as('authenticated', A, () => db.query(`insert into public.documents (user_id, project_id, kind, language, title) values ($1, $2, 'code', 'html', 'index.html') returning id`, [A, proj]))).rows[0].id;
for (const c of ['<h1>v1</h1>', '<h1>v2</h1>']) await as('authenticated', A, () => db.query(`insert into public.document_versions (document_id, user_id, content, author) values ($1, $2, $3, 'assistant')`, [doc, A, c]));
const d = (await as('authenticated', A, () => db.query(`select current_version from public.documents where id = $1`, [doc]))).rows[0];
assert.equal(d.current_version, 2);
ok('documents : chaque enregistrement crée une nouvelle version (v1, v2)');
await as('authenticated', B, () => fails(db.query(`insert into public.document_versions (document_id, user_id, content, author) values ($1, $2, 'piratage', 'user')`, [doc, B]), /document_introuvable|row-level/));
await as('authenticated', B, () => fails(db.query(`insert into public.documents (user_id, project_id, kind, title) values ($1, $2, 'document', 'intrus')`, [B, proj]), /row-level security/));
ok('documents : impossible d\'écrire dans le document ou le projet d\'un autre');
await as('authenticated', A, () => fails(db.query(`update public.profiles set role = 'admin' where id = $1`, [A]), /permission denied/));
await as('authenticated', A, () => db.query(`update public.profiles set display_name = 'Awa K.' where id = $1`, [A]));
ok('profil : préférences modifiables, rôle admin impossible à s\'attribuer');

// Administration
const pub = await as('anon', null, () => db.query('select key from public.app_settings order by key'));
assert.deepEqual(pub.rows.map((r) => r.key), ['banner', 'free_per_day', 'maintenance']);
ok('réglages : seuls bandeau, maintenance et quota gratuit sont lisibles par l\'application');
await db.exec(read('../supabase/migrations/056_apparence.sql'));
await db.exec(`insert into public.app_settings (key, value) values ('apparence', '"boule"'), ('apparences_precedentes', '[]')`);
const vis = await as('anon', null, () => db.query(`select key from public.app_settings where key like 'apparence%'`));
assert.deepEqual(vis.rows.map((r) => r.key), ['apparence']);
await as('authenticated', A, () => fails(db.query(`update public.app_settings set value = '"x"' where key = 'apparence'`).then((r) => { if (!r.affectedRows) throw new Error('permission denied'); }), /permission denied/));
ok('apparence : lisible par le site, historique privé, modifiable par la console seulement');
await as('authenticated', B, () => fails(db.query('select public.aura_claim_admin()'), /Confirmez/));
await as('authenticated', A, () => fails(db.query('select public.aura_claim_admin()'), /Confirmez/));
await db.query(`update auth.users set email_confirmed_at = now() where id = $1`, [A]);
assert.equal((await as('authenticated', A, () => db.query('select public.aura_claim_admin() r'))).rows[0].r, 'ok');
const C = '44444444-4444-4444-8444-444444444444';
await db.query(`insert into auth.users (id, email, email_confirmed_at) values ($1, 'c@test.ci', now())`, [C]);
await as('authenticated', C, () => fails(db.query('select public.aura_claim_admin()'), /existe déjà/));
assert.equal((await db.query(`select role from public.profiles where id = $1`, [A])).rows[0].role, 'admin');
ok('premier administrateur : compte e-mail confirmé requis, un seul possible ensuite');
// Suivi des réponses : l'administrateur (A) voit ses conversations ; pour B, seulement l'échange que B a noté.
await db.exec(`alter table public.messages add column if not exists competence text`);
await db.exec(read('../supabase/migrations/057_suivi_reponses.sql'));
await db.exec(read('../supabase/migrations/058_reserve_apprentissage.sql'));
for (const role of ['anon', 'authenticated']) await as(role, null, async () => { for (const t of ['reserve_sources', 'reserve_textes']) await fails(db.query(`select 1 from public.${t}`), /permission denied/); });
await fails(db.query(`insert into public.reserve_textes (source_id, url, titre, contenu, publie_le) values ('nasa', 'javascript:x', 'Un titre', repeat('a', 500), now())`), /check/);
ok('réserve d’apprentissage : trois sources, fermée au public, adresses https seulement');
{
  const conv = async (u, t) => (await db.query(`insert into public.conversations (user_id, title) values ($1, $2) returning id`, [u, t])).rows[0].id;
  const dit = async (u, cv, role, content, min, intent = null, model = null) => (await db.query(`insert into public.messages (conversation_id, user_id, role, content, status, intent, model, created_at) values ($1,$2,$3,$4,'complete',$6,$7, now() - interval '1 hour' + make_interval(mins => $5)) returning id`, [cv, u, role, content, min, intent, model])).rows[0].id;
  const ca = await conv(A, 'Mon passeport'), cb = await conv(B, 'SECRET titre');
  await dit(A, ca, 'user', 'Prix du passeport ?', 1); const ma = await dit(A, ca, 'assistant', 'Dix francs.', 2, 'conversation:aucune_source', 'Aura (x)'); await dit(A, ca, 'user', 'Non, c’est faux', 3); await dit(A, ca, 'assistant', 'Pardon.', 4, 'conversation:', 'Aura (x)');
  await dit(B, cb, 'user', 'SECRET avant', 1); const mb0 = await dit(B, cb, 'assistant', 'SECRET réponse', 2, 'sans_ia:aucune_source'); await dit(B, cb, 'user', 'Ma question notée', 3); const mb = await dit(B, cb, 'assistant', 'Réponse notée', 4, 'conversation:', 'Aura (x)'); await dit(B, cb, 'user', 'SECRET après', 5);
  await db.query(`insert into public.feedback (message_id, user_id, rating, reason) values ($1, $2, -1, 'faux')`, [mb, B]);
  const srv = (q, p) => as('service_role', null, () => db.query(q, p)).then((r) => r.rows[0].r);
  const su = await srv('select public.aura_suivi($1, 30) r', [A]), la = su.liste.find((x) => x.id === ma), lb = su.liste.find((x) => x.id === mb);
  assert.ok(la.signal === 'contestee' && la.titre === 'Mon passeport' && la.position === 1 && la.total === 2 && la.question === 'Prix du passeport ?'); assert.ok(lb.signal === 'avis_negatif' && lb.titre === null && lb.position === 2);
  assert.ok(su.signaux.abstention >= 1 && !su.liste.some((x) => x.id === mb0) && !/SECRET/.test(JSON.stringify(su)));
  const de = (m) => srv('select public.aura_suivi_detail($1, $2) r', [A, m]); assert.equal((await de(ma)).messages.length, 4); const db1 = await de(mb);
  assert.ok(db1.messages.length === 2 && db1.messages[1].cible && !/SECRET/.test(JSON.stringify(db1))); assert.equal(await de(mb0), null);
  const jour = (await db.query('select * from public.aura_reponses_daily order by jour desc')).rows; assert.ok(jour.reduce((n, j) => n + Number(j.generees_modele), 0) >= 3);
  await as('authenticated', B, () => fails(db.query('select public.aura_suivi($1, 30)', [B]), /permission denied/)); await as('authenticated', B, () => fails(db.query('select * from public.aura_corrections'), /permission denied/));
  await db.query(`delete from public.conversations where id = any($1)`, [[ca, cb]]);
  ok('suivi des réponses : position exacte, signaux, et conversations des autres jamais montrées sans avis');
}
const users = (await as('service_role', null, () => db.query(`select * from public.aura_admin_users('test.ci', 10)`))).rows;
assert.ok(users.length >= 2);
await as('authenticated', A, () => fails(db.query(`select * from public.aura_admin_users(null, 10)`), /permission denied/));
ok('liste des utilisateurs : réservée au serveur d\'administration');

// Tableau de bord qualité
await db.query(`update public.messages set status = 'complete', used_web = true, latency_ms = 3000, cost_usd = 0.03, model = 'openai/gpt-oss-120b' where id = $1`, [msgs[0]]);
await db.query(`insert into public.message_sources (message_id, position, source_type, title, cited) values ($1, 1, 'web', 'Source', true)`, [msgs[0]]);
await db.query(`insert into public.feedback (message_id, user_id, rating) values ($1, $2, 1), ($3, $2, -1)`, [msgs[0], A, msgs[1]]);
const q = (await as('service_role', null, () => db.query('select * from public.aura_quality_daily'))).rows[0];
assert.equal(Number(q.reponses), 6); assert.equal(Number(q.pct_sourcees_avec_citation), 100); assert.equal(Number(q.pct_satisfaction), 50);
await as('authenticated', A, () => fails(db.query('select * from public.aura_quality_daily'), /permission denied/));
const rev = (await as('service_role', null, () => db.query('select * from public.aura_feedback_a_revoir'))).rows;
assert.equal(rev.length, 1);
ok('tableau qualité : citations, satisfaction, coûts — réservé à l\'équipe');
const spent = (await as('service_role', null, () => db.query('select public.aura_spent_today() v'))).rows[0].v;
assert.equal(Number(spent), 0.03);
await as('authenticated', A, () => fails(db.query('select public.aura_spent_today()'), /permission denied/));
ok('dépense du jour calculée (plafond du gratuit), réservée au serveur');

// Veille d'actualités : recoupement entre médias
const feeds = (await db.query(`select id, publisher from public.news_feeds order by publisher`)).rows;
assert.equal(feeds.length, 4);
const [f1, f2, f3] = feeds.map((f) => f.id);
await db.query(`insert into public.news_items (feed_id, url, title, summary, published_at) values
  ($1, 'https://a.ci/1', 'Côte d''Ivoire : le gouvernement annonce la gratuité des pièces d''état civil', 'Annonce officielle.', now() - interval '3 hours'),
  ($2, 'https://b.fr/1', 'Côte d''Ivoire : le gouvernement annonce la gratuité des pièces d''état civil', 'Reprise.', now() - interval '2 hours'),
  ($3, 'https://c.fr/1', 'Football : victoire des Éléphants en match amical', 'Sport.', now() - interval '1 hours')`, [f1, f2, f3]);
assert.equal((await as('service_role', null, () => db.query('select public.aura_news_recluster() n'))).rows[0].n, 2);
const news = (await as('service_role', null, () => db.query(`select title, corroboration from public.aura_match_news('gratuite etat civil', 14, 5)`))).rows;
assert.equal(news.length, 2); assert.equal(news[0].corroboration, 2);
const foot = (await as('service_role', null, () => db.query(`select corroboration from public.aura_match_news('elephants match', 14, 5)`))).rows;
assert.equal(foot[0].corroboration, 1);
const strict = (await as('service_role', null, () => db.query(`select title from public.aura_match_news('gratuite or football', 14, 5)`))).rows;
assert.equal(strict.length, 0, 'un article qui ne contient qu\'un des deux mots est écarté');
const one = (await as('service_role', null, () => db.query(`select title from public.aura_match_news('football', 14, 5)`))).rows;
assert.equal(one.length, 1, 'question à un seul mot : un mot suffit');
const generic = (await as('service_role', null, () => db.query(`select title from public.aura_match_news('dernières or nouvelles or football', 14, 5)`))).rows;
assert.equal(generic.length, 1, 'les mots génériques ne comptent pas : « football » suffit');
assert.equal((await as('anon', null, () => db.query('select count(*)::int n from public.news_items'))).rows[0].n, 3);
await as('anon', null, () => fails(db.query(`insert into public.news_items (feed_id, url, title, published_at) values ($1, 'https://x', 'faux titre', now())`, [f1]), /row-level security|permission/));
await as('authenticated', A, () => fails(db.query(`select * from public.aura_match_news('x', 14, 5)`), /permission denied/));
ok('veille : même sujet chez 2 médias = recoupé (2), sujet isolé = 1 ; lecture publique, écriture serveur');

// Documents envoyés dans une conversation : gardés pour la personne seule
await db.exec(read('../supabase/migrations/061_pieces_jointes.sql'));
await db.exec(read('../supabase/migrations/062_droits_ecriture.sql'));
const piece = async (u, nom) => { const c = (await db.query(`insert into public.conversations (user_id, title) values ($1, 'pièce') returning id`, [u])).rows[0].id; await as('service_role', null, () => db.query(`insert into public.pieces_jointes (user_id, conversation_id, nom, texte) values ($1, $2, $3, 'texte')`, [u, c, nom])); return c; };
const pA = await piece(A, 'a.docx'), pA2 = await piece(A, 'a2.docx'); await piece(B, 'b.docx');
const nPieces = async (u) => (await db.query(`select count(*)::int n from public.pieces_jointes where user_id = $1`, [u])).rows[0].n;
assert.deepEqual((await as('authenticated', A, () => db.query('select nom from public.pieces_jointes order by nom'))).rows.map((r) => r.nom), ['a.docx', 'a2.docx']);
await as('authenticated', A, () => db.query('delete from public.pieces_jointes where nom = $1', ['b.docx'])); assert.equal(await nPieces(B), 1);
await as('authenticated', A, () => db.query('delete from public.pieces_jointes where nom = $1', ['a2.docx'])); assert.equal(await nPieces(A), 1);
await as('authenticated', A, () => fails(db.query(`insert into public.pieces_jointes (user_id, conversation_id, nom, texte) values ($1, $2, 'x', 'x')`, [A, pA2]), /permission denied|row-level/));
await as('anon', null, () => fails(db.query('select * from public.pieces_jointes'), /permission denied/));
await as('authenticated', A, () => db.query('delete from public.conversations where id = $1', [pA])); assert.equal(await nPieces(A), 0);
await piece(A, 'a3.docx');
ok('documents envoyés : lus et effacés par leur seul propriétaire, écrits par le serveur, effacés avec la conversation');

// Examen de nuit : résultats réservés au serveur, un seul examen à la fois (les tâches planifiées n'existent pas dans ce test)
await db.exec(read('../supabase/migrations/063_examen_de_nuit.sql').split('select cron.')[0]);
await db.exec(read('../supabase/migrations/064_reecritures.sql').split('select cron.')[0]);
// Journal des corrections : fermé aux deux comptes et aux visiteurs, sans doublon, effacé avec la conversation, 90 jours au plus.
const convJ = async (u) => (await db.query(`insert into public.conversations (user_id, title) values ($1, 'essai') returning id`, [u])).rows[0].id, [jA, jB] = [await convJ(A), await convJ(B)];
const noterJ = (id, c, date = 'now()') => as('service_role', null, () => db.query(`insert into public.reecritures (rewrite_id, conversation_id, original_text, rewritten_text, verification_status, created_at) values ($1, $2, 'a', 'b', 'accepted', ${date}) on conflict (rewrite_id) do nothing`, [id, c]));
const lignesJ = async () => (await as('service_role', null, () => db.query('select rewrite_id from public.reecritures order by 1'))).rows.map((x) => x.rewrite_id);
await noterJ('rw_a', jA); await noterJ('rw_a', jA); await noterJ('rw_b', jB); await noterJ('rw_vieux', jB, `now() - interval '91 days'`); assert.deepEqual(await lignesJ(), ['rw_a', 'rw_b', 'rw_vieux']);
for (const [role, qui] of [['authenticated', A], ['authenticated', B], ['anon', null]]) for (const q of ['select * from public.reecritures', `insert into public.reecritures (rewrite_id, conversation_id, original_text, rewritten_text, verification_status) values ('x', '${jA}', 'a', 'b', 'accepted')`, `update public.reecritures set original_text = 'x'`, 'delete from public.reecritures', 'select public.aura_purge_reecritures()']) await as(role, qui, () => fails(db.query(q), /permission denied/));
await fails(noterJ('rw_orphelin', null), /null value/);
assert.equal((await as('service_role', null, () => db.query('select public.aura_purge_reecritures() n'))).rows[0].n, 1);
await as('authenticated', A, () => db.query('delete from public.conversations where id = $1', [jA])); assert.deepEqual(await lignesJ(), ['rw_b']);
await db.query('delete from public.conversations where id = $1', [jB]); assert.deepEqual(await lignesJ(), []);
ok('journal des corrections : invisible aux comptes A et B, sans doublon, purgé à 90 jours, effacé avec la conversation');
// Mesures des modèles : totaux par jour, sans rien d'une personne, hors de portée des comptes.
await db.exec(read('../supabase/migrations/065_mesures_modeles.sql').split('select cron.')[0]); await db.exec(read('../supabase/migrations/065_mesures_modeles.sql').split('select cron.')[0]);
const mes = (m) => as('service_role', null, () => db.query('select public.aura_mesurer($1::jsonb)', [JSON.stringify({ metier: 'code', fournisseur: 'groq', modele: 'openai/gpt-oss-120b', premier: 400, total: 2000, entree: 100, sortie: 50, cout: 0, ...m })]));
await mes({ issue: 'ok' }); await mes({ issue: 'ok', premier: 600 }); await mes({ issue: 'quota', premier: null }); await mes({ issue: 'inconnu' }); await mes({ issue: 'ok', fournisseur: 'openai', cout: 0.25 });
await db.query(`insert into public.examens (serie, etat, lignes) values (0, 'termine', '[{"modele":"Groq · openai/gpt-oss-120b","ok":true},{"modele":"Groq · openai/gpt-oss-120b","ok":false},{"modele":null,"ok":null}]')`);
const lu = (await as('service_role', null, () => db.query('select public.aura_mesures(7) r'))).rows[0].r, g = lu.lignes.find((l) => l.fournisseur === 'groq');
assert.deepEqual([g.ok, g.quota, g.premier_ms, lu.lignes.length, Number(lu.depense_jour)], [2, 1, 1000, 2, 0.25]); assert.deepEqual(lu.notes, [{ modele: 'openai/gpt-oss-120b', notees: 2, justes: 1 }]);
for (const [role, qui] of [['authenticated', A], ['anon', null]]) for (const q of ['select * from public.mesures_modeles', `select public.aura_mesurer('{}')`, 'select public.aura_mesures(7)', 'select public.aura_purge_mesures()']) await as(role, qui, () => fails(db.query(q), /permission denied/));
await db.query(`update public.mesures_modeles set jour = jour - 91 where fournisseur = 'openai'`); assert.equal((await as('service_role', null, () => db.query('select public.aura_purge_mesures() n'))).rows[0].n, 1);
await db.query('delete from public.examens'); ok('mesures des modèles : additionnées par jour, notes des examens jointes, purge à 90 jours, invisibles aux comptes');
// Tâches programmées et missions longues : chacun voit les siennes ; seul le serveur les crée, dans les limites.
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/066_taches.sql').split('select cron.')[0]);
const creerT = async (qui, l) => (await as('service_role', null, () => db.query('select public.aura_tache_creer($1, $2::jsonb) r', [qui, JSON.stringify({ genre: 'programmee', titre: 'T', consigne: 'Résume', cadence: 'jour', minutes: 420, ...l })]))).rows[0].r;
const idsT = []; for (let i = 0; i < 6; i++) idsT.push(await creerT(A, { prochaine: '2020-01-01T07:00:00Z' })); assert.equal(idsT[5].refus, 'nombre'); assert.ok(idsT[4].id);
await creerT(B, { genre: 'longue' }); await creerT(B, { genre: 'longue' }); assert.equal((await creerT(B, { genre: 'longue' })).refus, 'jour');
const nT = async (qui) => (await as('authenticated', qui, () => db.query('select count(*)::int n from public.taches'))).rows[0].n; assert.deepEqual([await nT(A), await nT(B)], [5, 2]);
for (const [role, qui] of [['authenticated', A], ['anon', null]]) for (const q of [`insert into public.taches (user_id, genre, titre, consigne) values ('${A}', 'longue', 'x', 'xxx')`, `update public.taches set prochaine = now()`, 'select * from public.aura_taches_prendre(2)', `select public.aura_tache_creer('${A}', '{}')`]) await as(role, qui, () => fails(db.query(q), /permission denied/));
await as('anon', null, () => fails(db.query('select * from public.taches'), /permission denied/));
const pauseT = async (qui, id, p) => (await as('authenticated', qui, () => db.query('select public.aura_tache_pause($1, $2) r', [id, p]))).rows[0].r;
assert.deepEqual([await pauseT(B, idsT[0].id, true), await pauseT(A, idsT[0].id, true), await pauseT(A, idsT[0].id, true)], [false, true, false]); assert.equal(await pauseT(A, idsT[0].id, false), true);
const repris = (await db.query('select prochaine p from public.taches where id = $1', [idsT[0].id])).rows[0].p; assert.ok(repris > new Date() && repris - new Date() <= 86400e3 && repris.getUTCHours() === 7);
const prises = []; for (let i = 0; i < 4; i++) prises.push((await as('service_role', null, () => db.query('select id from public.aura_taches_prendre(2)'))).rows.length); assert.deepEqual(prises, [2, 2, 2, 0]);
await db.query(`update public.taches set verrou = now() - interval '6 minutes' where user_id = $1`, [B]); assert.equal((await as('service_role', null, () => db.query('select id from public.aura_taches_prendre(5)'))).rows.length, 2);
await as('authenticated', B, () => db.query('delete from public.taches')); assert.deepEqual([await nT(A), await nT(B)], [5, 0]);
const convT = (await db.query(`insert into public.conversations (user_id, title) values ($1, 'x') returning id`, [A])).rows[0].id; await db.query('update public.taches set conversation_id = $1 where id = $2', [convT, idsT[1].id]); await as('authenticated', A, () => db.query('delete from public.conversations where id = $1', [convT])); assert.equal(await nT(A), 4);
for (let i = 0; i < 2; i++) { await db.exec(read('../supabase/migrations/067_actualites_regions.sql')); await db.exec(read('../supabase/migrations/068_actualites_themes.sql')); await db.exec(read('../supabase/migrations/069_actualites_cent_fils.sql').split('select cron.')[0]); }
await as('anon', null, () => fails(db.query('select public.aura_purge_nouvelles()'), /permission denied/)); await db.query('select public.aura_news_recluster(4), public.aura_purge_nouvelles()');
 assert.ok((await db.query(`select count(*)::int n from public.news_feeds where url like '%/rss%' and enabled`)).rows[0].n >= 16);
await db.query('delete from public.taches'); ok('tâches : limites, réservation sans doublon, reprise à une date future, invisibles et inaccessibles aux autres');
// Actions de l'administrateur : prises une seule fois, par lui seul ; personne n'y touche depuis le navigateur.
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/070_actions_admin.sql'));
const proposerA = async (qui, vieux = false) => (await as('service_role', null, () => db.query(`insert into public.actions_admin (user_id, genre, contenu, created_at) values ($1, 'courriel', '{"a":"x"}', now() - $2::interval) returning id`, [qui, vieux ? '2 days' : '0']))).rows[0].id;
const prendreA = async (id, qui) => (await as('service_role', null, () => db.query('select id from public.aura_action_prendre($1, $2)', [id, qui]))).rows.length;
const roleAvant = (await db.query('select role from public.profiles where id = $1', [A])).rows[0].role; const idA = await proposerA(A); await db.query(`update public.profiles set role = 'user' where id = $1`, [A]); assert.equal(await prendreA(idA, A), 0);
await db.query(`update public.profiles set role = 'admin' where id = $1`, [A]); assert.deepEqual([await prendreA(idA, B), await prendreA(idA, A), await prendreA(idA, A), await prendreA(await proposerA(A, true), A)], [0, 1, 0, 0]);
for (const [role, qui] of [['authenticated', A], ['anon', null]]) for (const q of ['select * from public.actions_admin', `update public.actions_admin set etat = 'faite'`, `select * from public.aura_action_prendre('${idA}', '${A}')`]) await as(role, qui, () => fails(db.query(q), /permission denied/));
await db.query('update public.profiles set role = $2 where id = $1', [A, roleAvant]); await db.query('delete from public.actions_admin'); ok('actions de l’administrateur : une seule exécution, un jour pour confirmer, inaccessibles aux comptes');
// Traces techniques : numéro unique, invisibles aux comptes, sans texte trop long, effacées avec la conversation ou après 30 jours.
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/072_traces.sql').split('select cron.')[0]);
const [tA, tB] = [await convJ(A), await convJ(B)], tracer = (c, d) => as('service_role', null, () => db.query('select public.aura_tracer($1, gen_random_uuid(), $2) id', [c, d])).then((r) => r.rows[0].id), dT = { canal: 'oral', issue: 'repondu', appels: [] };
const an = new Date().getUTCFullYear(), numT = [await tracer(tA, dT), await tracer(tB, dT), await tracer(tB, { ...dT, canal: 'ecrit' })]; assert.deepEqual(numT, [1, 2, 3].map((n) => `AURA-TRACE-${an}-00000${n}`));
await fails(tracer(tA, { ...dT, canal: 'autre' }), /check/); await fails(tracer(tA, { ...dT, x: 'a'.repeat(13000) }), /check/);
for (const [role, qui] of [['authenticated', A], ['authenticated', B], ['anon', null]]) for (const q of ['select * from public.traces', 'delete from public.traces', `select public.aura_tracer('${tA}', null, '{}')`, 'select public.aura_purge_traces()', `select nextval('public.traces_numero')`]) await as(role, qui, () => fails(db.query(q), /permission denied/));
await db.query(`update public.traces set created_at = now() - interval '31 days' where id = $1`, [numT[1]]); assert.equal((await as('service_role', null, () => db.query('select public.aura_purge_traces() n'))).rows[0].n, 1);
await db.query('delete from public.conversations where id = any($1)', [[tA, tB]]); assert.equal((await db.query('select count(*)::int n from public.traces')).rows[0].n, 0);
ok('traces : numéro unique, fermées aux comptes A et B, purgées à 30 jours, effacées avec la conversation');
// Plafonds du mois : comptés ensemble sans dépassement, un refus n'est pas compté, rien de visible pour les comptes ; les mesures gardent leurs données.
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/073_plafonds_mois.sql').split('select cron.')[0]);
const moisC = async (u, max, site) => (await as('service_role', null, () => db.query('select public.aura_compter_mois($1, $2, $3) r', [u, max, site]))).rows[0].r, moisB = async () => (await as('service_role', null, () => db.query('select public.aura_bilan_mois() r'))).rows[0].r;
assert.deepEqual([await moisC(A, 2, 3), await moisC(A, 2, 3), await moisC(A, 2, 3)], [{ ok: true, personne: 1, site: 1 }, { ok: true, personne: 2, site: 2 }, { ok: false, raison: 'personne' }]);
assert.deepEqual([await moisC(B, 9, 3), await moisC(B, 9, 3)], [{ ok: true, personne: 1, site: 3 }, { ok: false, raison: 'site' }]); assert.deepEqual(await moisB(), { total: 3, personnes: 2, record: 2 });
await as('service_role', null, () => fails(db.query('select public.aura_compter_mois($1, 0, 5)', [A]), /plafond_invalide/));
for (const [role, qui] of [['authenticated', A], ['anon', null]]) for (const q of ['select * from public.usages_mois', 'update public.usages_mois set n = 0', `select public.aura_compter_mois('${A}', 5, 5)`, 'select public.aura_bilan_mois()', 'select public.aura_purge_usages_mois()', `select public.aura_mesurer('{}')`, 'select public.aura_mesures(7)']) await as(role, qui, () => fails(db.query(q), /permission denied/));
await mes({ issue: 'ok', entree: 2000, cache: 1500, cout: 0.5 }); await mes({ issue: 'ok', entree: 10, cache: 99 }); const lu73 = (await as('service_role', null, () => db.query('select public.aura_mesures(7) r'))).rows[0].r, g73 = lu73.lignes.find((l) => l.fournisseur === 'groq');
assert.deepEqual([g73.ok, g73.en_cache, Number(lu73.depense_mois) >= 0.5], [4, 1510, true]);
await db.query(`update public.usages_mois set mois = mois - 200`); assert.equal((await as('service_role', null, () => db.query('select public.aura_purge_usages_mois() n'))).rows[0].n, 3);
ok('plafonds du mois : personne et site respectés, refus non compté, fermés aux comptes ; texte réutilisé et dépense du mois mesurés');
// Accès croisés : B ne peut rien accrocher à ce qui appartient à A, et chacun garde ses propres liens.
for (const m of ['033_emploi.sql', '035_candidatures.sql']) await db.exec(read(`../supabase/migrations/${m}`).split('select cron.')[0]);
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/074_acces_croises.sql'));
{ const cA = await convJ(A), cB = await convJ(B), mA = (await db.query(`insert into public.messages (conversation_id, user_id, role, content) values ($1, $2, 'assistant', 'r') returning id`, [cA, A])).rows[0].id;
  const avis = (u, m) => as('authenticated', u, () => db.query(`insert into public.feedback (message_id, user_id, rating) values ($1, $2, 1)`, [m, u])), docX = (u, c) => as('authenticated', u, () => db.query(`insert into public.documents (user_id, conversation_id, kind, title) values ($1, $2, 'document', 'croisé') returning id`, [u, c])), rapX = (u, c) => as('authenticated', u, () => db.query(`insert into public.reminders (user_id, title, due_at, conversation_id) values ($1, 'Rappel croisé', now() + interval '1 day', $2) returning id`, [u, c]));
  await fails(avis(B, mA), /row-level security/); await avis(A, mA);
  for (const f of [docX, rapX]) { await fails(f(B, cA), /row-level security/); await f(A, cA); await f(B, null); const id = (await f(B, cB)).rows[0].id, t = f === docX ? 'documents' : 'reminders'; await as('authenticated', B, () => fails(db.query(`update public.${t} set conversation_id = $1 where id = $2`, [cA, id]), /row-level security/)); }
  const oA = (await db.query(`insert into public.job_offers (user_id, title, url, source) values ($1, 'Offre', 'https://exemple.org/croise', 'x') returning id`, [A])).rows[0].id, cand = (u, o) => as('authenticated', u, () => db.query(`insert into public.job_applications (user_id, offer_id, title) values ($1, $2, 'Candidature')`, [u, o]));
  await fails(cand(B, oA), /row-level security/); await cand(A, oA); await cand(B, null);
  await db.query('delete from public.job_applications where title = $1', ['Candidature']); await db.query('delete from public.job_offers where id = $1', [oA]); await db.query(`delete from public.documents where title = 'croisé'`); await db.query(`delete from public.reminders where title = 'Rappel croisé'`); await db.query('delete from public.conversations where id = any($1)', [[cA, cB]]); }
ok('accès croisés : avis, candidature, document et rappel refusés sur ce qui appartient à un autre, toujours permis sur le sien');
// Discussion compactée : lue par le serveur seul, jetée dès qu'un ancien message change, effacée avec la conversation.
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/075_discussions_compactees.sql'));
{ const c = await convJ(A), msg = async (n) => (await db.query(`insert into public.messages (conversation_id, user_id, role, content, created_at) values ($1, $2, 'user', $3, now() - interval '1 hour' + $4 * interval '1 minute') returning id`, [c, A, 'm' + n, n])).rows[0].id, ids = [];
  for (let n = 1; n <= 6; n++) ids.push(await msg(n));
  const resumer = () => as('service_role', null, () => db.query(`insert into public.discussions_compactees (conversation_id, texte, jusqu_a, messages) select $1, '- résumé', created_at, 4 from public.messages where id = $2`, [c, ids[3]])), lire = async () => (await as('service_role', null, () => db.query('select messages, apres from public.aura_resume_fil($1)', [c]))).rows;
  await resumer(); assert.deepEqual(await lire(), [{ messages: 4, apres: 2 }]);
  await db.query(`update public.messages set content = 'récent' where id = $1`, [ids[5]]); await db.query('update public.messages set latency_ms = 5 where id = $1', [ids[0]]); assert.equal((await lire()).length, 1);
  await db.query(`update public.messages set content = 'changé' where id = $1`, [ids[1]]); assert.equal((await lire()).length, 0);
  await resumer(); await db.query(`update public.messages set status = 'streaming' where id = $1`, [ids[2]]); assert.equal((await lire()).length, 0);
  await resumer(); await db.query('delete from public.messages where id = $1', [ids[0]]); assert.equal((await lire()).length, 0);
  for (const [role, qui] of [['authenticated', A], ['authenticated', B], ['anon', null]]) for (const q of ['select * from public.discussions_compactees', 'delete from public.discussions_compactees', `select * from public.aura_resume_fil('${c}')`]) await as(role, qui, () => fails(db.query(q), /permission denied/));
  await resumer(); await db.query('delete from public.conversations where id = $1', [c]); assert.equal((await db.query('select count(*)::int n from public.discussions_compactees')).rows[0].n, 0); }
ok('discussion compactée : résumé fermé aux comptes, périmé au moindre ancien message changé, effacé avec la conversation');
// Objectifs suivis et appareils à prévenir : un seul objectif actif, adresses de notification reconnues seulement, clé jamais lisible par un compte.
await db.exec(`create schema if not exists vault; create table if not exists vault.decrypted_secrets (name text, decrypted_secret text); create or replace function vault.create_secret(s text, n text) returns void language sql as $$ insert into vault.decrypted_secrets values (n, s) $$;`);
// Cette base d'essai n'a pas toutes les tables : l'effacement complet est essayé dans effacement.test.sh, ici l'ancienne fonction est remise ensuite.
const effaceAvant = (await db.query(`select pg_get_functiondef(oid) f from pg_proc where proname = 'aura_delete_my_data'`)).rows[0].f;
for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/071_objectifs_notifications.sql'));
const convO = async (qui) => (await db.query(`insert into public.conversations (user_id, title) values ($1, 'o') returning id`, [qui])).rows[0].id, cO = await convO(A), cO2 = await convO(A);
const objO = (c, etat) => as('service_role', null, () => db.query(`insert into public.objectifs (user_id, conversation_id, but, reussi, etapes, etat) values ($1, $2, 'But', 'Fini', '[]', $3)`, [A, c, etat]));
await objO(cO, 'actif'); await objO(cO2, 'propose'); await as('service_role', null, () => fails(db.query(`insert into public.objectifs (user_id, conversation_id, but, reussi, etapes, etat) values ($1, $2, 'But', 'Fini', '[]', 'actif')`, [A, cO2]), /duplicate key|objectifs_un_actif/));
const FCM = 'https://fcm.googleapis.com/fcm/send/', poserO = (qui, a) => as('authenticated', qui, () => db.query('select public.aura_appareil_poser($1)', [a])), nO = async (qui) => (await db.query('select count(*)::int n from public.appareils where user_id = $1', [qui])).rows[0].n;
for (let i = 0; i < 7; i++) await poserO(A, FCM + i); assert.equal(await nO(A), 5); await poserO(B, `${FCM}6`); assert.deepEqual([await nO(A), await nO(B)], [4, 1]);
for (const a of ['https://127.0.0.1/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.pirate.org/x', 'https://pirate.org/https://fcm.googleapis.com/']) await as('authenticated', A, () => fails(db.query('select public.aura_appareil_poser($1)', [a]), /violates check/));
await as('authenticated', A, () => db.query('select public.aura_appareil_retirer($1)', [`${FCM}6`])); assert.equal(await nO(B), 1);
assert.equal((await as('service_role', null, () => db.query(`select public.aura_push_cle('{"publique":"PUB","jwk":{"d":"SECRET"}}') c`))).rows[0].c.publique, 'PUB'); assert.equal((await as('service_role', null, () => db.query(`select public.aura_push_cle('{"publique":"AUTRE"}') c`))).rows[0].c.publique, 'PUB');
assert.equal((await as('authenticated', A, () => db.query('select public.aura_push_publique() c'))).rows[0].c, 'PUB');
for (const [role, qui] of [['authenticated', A], ['anon', null]]) for (const q of ['select * from public.objectifs', `update public.objectifs set etat = 'atteint'`, 'select * from public.appareils', 'select public.aura_push_cle()']) await as(role, qui, () => fails(db.query(q), /permission denied/));
await as('anon', null, () => fails(db.query(`select public.aura_appareil_poser('${FCM}9')`), /permission denied/));
await db.exec(effaceAvant);
await db.query('delete from public.conversations where id = any($1)', [[cO, cO2]]); assert.equal((await db.query('select count(*)::int n from public.objectifs')).rows[0].n, 0); await db.query('delete from public.appareils');
ok('objectifs et notifications : un seul objectif suivi, adresses sûres, clé secrète, rien de visible chez les autres');
for (const [role, qui] of [['authenticated', A], ['anon', null]]) { await as(role, qui, () => fails(db.query('select * from public.examens'), /permission denied/)); await as(role, qui, () => fails(db.query('insert into public.examens (serie) values (0)'), /permission denied/)); }
await as('service_role', null, () => db.query('insert into public.examens (serie) values (0)'));
await as('service_role', null, () => fails(db.query('insert into public.examens (serie) values (1)'), /duplicate key|examens_un_seul/));
await as('service_role', null, () => db.query(`update public.examens set etat = 'termine'`)); await as('service_role', null, () => db.query('insert into public.examens (serie) values (1)'));
ok('examen de nuit : lu et écrit par le serveur seul, un à la fois');

// Droits d'écriture : ni un compte ni un visiteur ne touche aux paiements, crédits, réglages ou rôles.
for (const [role, qui] of [['authenticated', B], ['anon', null]]) for (const q of [
  `insert into public.credit_ledger (user_id, delta, reason, idempotency_key) values ('${B}', 999, 'purchase', 'triche')`, `update public.payments set status = 'paid'`, `delete from public.payments`,
  `insert into public.app_settings (key, value) values ('triche', '1')`, `update public.app_settings set value = '1'`, `update public.plans set price_xof = 0`, `update public.profiles set role = 'admin' where id = '${B}'`,
  `insert into public.profiles (id, role) values ('${B}', 'admin')`, `truncate public.memories`, `delete from public.admin_log`,
]) await as(role, qui, () => fails(db.query(q), /permission denied/));
await as('authenticated', B, () => db.query(`update public.profiles set display_name = 'B' where id = $1`, [B]));
assert.equal((await db.query(`select display_name n, role r from public.profiles where id = $1`, [B])).rows[0].n, 'B');
ok('droits : paiements, crédits, réglages et rôles hors de portée ; chacun règle toujours son profil');

// Mémoire, rappels, effacement
await as('authenticated', A, () => db.query(`insert into public.memories (user_id, content) values ($1, 'Je suis enseignante à Bouaké')`, [A]));
await as('authenticated', A, () => db.query(`insert into public.reminders (user_id, title, due_at, origin) values ($1, 'Déposer le dossier CNPS', now() + interval '2 days', 'suggested')`, [A]));
assert.equal((await as('authenticated', B, () => db.query('select count(*)::int n from public.memories'))).rows[0].n, 0);
await as('authenticated', B, () => db.query(`update public.memories set content = 'piégé'`)); await as('authenticated', A, () => db.query(`update public.memories set content = 'Je suis enseignante à Korhogo'`));
assert.equal((await db.query('select content c from public.memories where user_id = $1', [A])).rows[0].c, 'Je suis enseignante à Korhogo');
ok('mémoire et rappels : visibles et modifiables par leur seul propriétaire');
// Tâches et décisions des projets.
{
  await db.exec(read('../supabase/migrations/079_projet_elements.sql')); await db.exec(read('../supabase/migrations/079_projet_elements.sql')); for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/082_projet_precisions.sql'));
  const refuse = async (qui, sql, v) => assert.ok(await as('authenticated', qui, () => db.query(sql, v)).then((r) => r.affectedRows === 0, () => true), sql), nb = async () => (await db.query('select count(*)::int n from public.projet_elements')).rows[0].n, ajout = 'insert into public.projet_elements (user_id, project_id, genre, texte) values ($1, $2, $3, $4)';
  const [pr] = (await as('authenticated', A, () => db.query(`insert into public.projects (user_id, name) values ($1, 'Atelier') returning id`, [A]))).rows;
  await as('authenticated', A, () => db.query(ajout, [A, pr.id, 'tache', 'Prévoir le budget'])); await as('authenticated', A, () => db.query(ajout, [A, pr.id, 'decision', 'Louer plutôt qu’acheter']));
  await refuse(B, ajout, [B, pr.id, 'tache', 'intrus']); await refuse(B, ajout, [A, pr.id, 'tache', 'intrus']); await refuse(A, ajout, [A, pr.id, 'autre', 'genre inconnu']);
  assert.equal((await as('authenticated', B, () => db.query('select * from public.projet_elements'))).rows.length, 0); await refuse(B, 'update public.projet_elements set fait = true'); await refuse(B, 'delete from public.projet_elements'); await refuse(A, 'update public.projet_elements set user_id = $1', [B]); assert.equal(await nb(), 2);
  await as('authenticated', A, () => db.query(`update public.projet_elements set fait = true where genre = 'tache'`)); assert.equal((await db.query('select count(*)::int n from public.projet_elements where fait')).rows[0].n, 1);
  ok('tâches et décisions de projet : lues et modifiées par leur seul propriétaire, jamais dans le projet d’un autre');
}
// Suivi d'exploitation : sites, paramètres et relevés.
{
  for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/080_exploitation.sql'));
  const moi = (sql, v) => as('authenticated', A, () => db.query(sql, v)), refuse = async (qui, sql, v) => assert.ok(await as('authenticated', qui, () => db.query(sql, v)).then((r) => r.affectedRows === 0, () => true), sql);
  const [pr] = (await moi(`insert into public.projects (user_id, name) values ($1, 'Station') returning id`, [A])).rows, P = 'insert into public.exploitation_parametres (user_id, project_id, nom, mini, maxi) values ($1, $2, $3, $4, $5) returning id', R = `insert into public.exploitation_releves (user_id, parametre_id, valeur, mesure_le) values ($1, $2, $3, '2026-12-28T08:00Z') on conflict (parametre_id, mesure_le) do nothing returning id`;
  const [pa] = (await moi(P, [A, pr.id, 'Pression', 4, 8])).rows; await refuse(A, P, [A, pr.id, 'Inversé', 8, 4]); await refuse(B, P, [B, pr.id, 'intrus', null, null]);
  assert.equal((await moi(R, [A, pa.id, 6.2])).rows.length, 1); assert.equal((await moi(R, [A, pa.id, 7])).rows.length, 0); await refuse(B, R.replace('08:00', '09:00'), [B, pa.id, 1]); await refuse(A, R.replace('08:00', '10:00'), [A, pa.id, 'Infinity']); await refuse(A, 'update public.exploitation_releves set valeur = 1'); await refuse(A, 'update public.exploitation_parametres set project_id = $1', [pr.id]);
  for (const t of ['exploitation_parametres', 'exploitation_releves']) { assert.equal((await as('authenticated', B, () => db.query(`select * from public.${t}`))).rows.length, 0); await refuse(B, `delete from public.${t}`); await assert.rejects(as('anon', null, () => db.query(`select * from public.${t}`))); }
  ok('suivi d’exploitation : privé, relevé jamais remplacé en silence, valeurs impossibles refusées');
}
// Expérience de recherche : des nombres par site, réservés au serveur.
{
  await db.exec(read('../supabase/migrations/077_preuves.sql').split('select cron.schedule')[0]);
  await db.exec(read('../supabase/migrations/081_experience_sites.sql')); await db.exec(read('../supabase/migrations/081_experience_sites.sql'));
  const m = (await db.query('select id from public.messages limit 1')).rows[0].id, P = (url, raison, etat, lue, jours = 0) => db.query(`insert into public.preuves (message_id, url, titre, origine, rang, raison, etat, lue, cree_le) values ($1,$2,'t','web','C',$3,$4,$5, now() - $6 * interval '1 day')`, [m, url, raison, etat, lue, jours]);
  await P('https://www.un-exemple.org/a', '', 'utilisee', true); await P('https://UN-exemple.org/b?x=1', '', 'retenue', true); await P('https://un-exemple.org/c', 'média reconnu, page non lisible', 'retenue', false); await P('https://un-exemple.org/vieux', '', 'utilisee', true, 70); await P('https://autre.org/', '', 'retenue', true);
  assert.deepEqual((await db.query(`select * from public.aura_experience_sites(array['un-exemple.org'])`)).rows, [{ hote: 'un-exemple.org', lues: 2, refus: 1, citees: 1 }]);
  for (const q of ['authenticated', 'anon']) await assert.rejects(as(q, q === 'anon' ? null : A, () => db.query(`select * from public.aura_experience_sites(array['autre.org'])`)));
  ok('expérience de recherche : lues, refusées et citées par site, 60 jours, réservée au serveur');
}
// Sujets à ajouter : comptés sans personne ni message, réservés au serveur.
{
  for (let i = 0; i < 2; i++) await db.exec(read('../supabase/migrations/083_sujets_a_ajouter.sql'));
  const noter = (x) => as('service_role', null, () => db.query('select public.aura_noter_sujet($1)', [x]));
  await noter('créer : cabane, bois'); await noter('créer : cabane, bois'); await noter('réparer : panier'); await assert.rejects(noter('x'.repeat(81)));
  assert.deepEqual((await db.query('select sujet, demandes, etat from public.aura_sujets order by demandes desc')).rows, [{ sujet: 'créer : cabane, bois', demandes: 2, etat: 'nouveau' }, { sujet: 'réparer : panier', demandes: 1, etat: 'nouveau' }]);
  assert.deepEqual((await db.query(`select column_name c from information_schema.columns where table_name = 'aura_sujets' order by 1`)).rows.map((x) => x.c), ['demandes', 'dernier', 'etat', 'premier', 'sujet']);
  await db.query(`update public.aura_sujets set etat = 'garde', dernier = current_date - 200 where demandes = 2`); await db.query(`update public.aura_sujets set dernier = current_date - 91 where demandes = 1`); await noter('planifier : verger');
  assert.deepEqual((await db.query('select sujet from public.aura_sujets order by 1')).rows.map((x) => x.sujet), ['créer : cabane, bois', 'planifier : verger']);
  for (const [q, u] of [['authenticated', A], ['anon', null]]) { await assert.rejects(as(q, u, () => db.query('select * from public.aura_sujets'))); await assert.rejects(as(q, u, () => db.query(`select public.aura_noter_sujet('intrus')`))); }
  ok('sujets à ajouter : comptés sans personne ni message, anciens effacés, réservés au serveur');
}
await as('authenticated', A, () => db.query('select public.aura_delete_my_data()')); assert.equal((await db.query('select count(*)::int n from public.projet_elements')).rows[0].n, 0); for (const t of ['exploitation_parametres', 'exploitation_releves']) assert.equal((await db.query(`select count(*)::int n from public.${t}`)).rows[0].n, 0);
for (const t of ['conversations', 'messages', 'projects', 'documents', 'files', 'memories', 'reminders']) {
  assert.equal((await db.query(`select count(*)::int n from public.${t} where user_id = $1`, [A])).rows[0].n, 0, t);
}
assert.equal((await db.query(`select count(*)::int n from public.files where user_id = $1`, [B])).rows[0].n, 1);
assert.equal(await nPieces(A), 0); assert.equal(await nPieces(B), 1);
ok('droit à l\'effacement : toutes les données de A supprimées, celles de B intactes');

console.log(`\n${passed} vérifications réussies.`);
