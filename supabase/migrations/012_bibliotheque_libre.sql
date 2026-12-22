-- AURA — bibliothèque libre de droits : articles complets de Wikipédia (licence CC BY-SA 4.0, attribution conservée),
-- récupérés par le serveur lui-même (pg_net) puis découpés en passages consultables par Aura.
-- Aucune donnée personnelle ; chaque passage garde le lien vers l'article et sa licence.
create table if not exists public.library_queue (
  id bigserial primary key,
  lang text not null default 'fr' check (lang ~ '^[a-z]{2,3}$'),
  title text not null,
  category text not null default 'autre',
  request_id bigint,
  status text not null default 'en_attente' check (status in ('en_attente', 'importe', 'introuvable', 'erreur')),
  detail text,
  created_at timestamptz not null default now(),
  unique (lang, title)
);
alter table public.library_queue enable row level security;  -- réservé au serveur

-- 1) Demande les articles (asynchrone) : une requête HTTP par titre, via pg_net.
create or replace function public.aura_library_request(p_lang text, p_titles text[], p_category text default 'autre')
returns integer language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare t text; n integer := 0; rid bigint;
begin
  foreach t in array p_titles loop
    insert into public.library_queue (lang, title, category) values (p_lang, t, p_category)
      on conflict (lang, title) do update set status = 'en_attente', category = excluded.category, detail = null;
    select net.http_get(
      url := format('https://%s.wikipedia.org/w/api.php', p_lang),
      params := jsonb_build_object('action', 'query', 'prop', 'extracts|info', 'explaintext', '1', 'exsectionformat', 'wiki',
                                   'inprop', 'url', 'redirects', '1', 'format', 'json', 'formatversion', '2', 'titles', t),
      headers := jsonb_build_object('User-Agent', 'AuraAssistant/1.0 (assistant francophone ; bibliotheque libre)'),
      timeout_milliseconds := 20000) into rid;
    update public.library_queue set request_id = rid where lang = p_lang and title = t;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 2) Transforme les réponses reçues en fiches publiées + passages (≈ 1 200 caractères, par section).
create or replace function public.aura_library_ingest()
returns table (importes integer, introuvables integer, en_attente integer)
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare q record; r record; page jsonb; txt text; body text; sid uuid; sec record; para text; buf text; idx integer; head text;
begin
  for q in select * from public.library_queue where status = 'en_attente' and request_id is not null loop
    select status_code, content into r from net._http_response where id = q.request_id;
    if not found then continue; end if;
    if r.status_code is distinct from 200 then
      update public.library_queue set status = 'erreur', detail = 'HTTP ' || coalesce(r.status_code::text, '?') where id = q.id; continue;
    end if;
    page := (r.content::jsonb) -> 'query' -> 'pages' -> 0;
    txt := page ->> 'extract';
    if page ? 'missing' or txt is null or length(txt) < 400 then
      update public.library_queue set status = 'introuvable' where id = q.id; continue;
    end if;
    -- Sections « == Titre == » → « ## Titre » ; on retire les sections sans intérêt (références, liens).
    body := regexp_replace(txt, '\n*={2,}\s*(Notes et références|Références|Voir aussi|Liens externes|Bibliographie|Articles connexes|Annexes)\s*={2,}[\s\S]*$', '', 'i');
    body := regexp_replace(body, '\n*={2,}\s*([^=\n]+?)\s*={2,}\n*', E'\n\n## \\1\n\n', 'g');
    body := left(regexp_replace(body, '\n{3,}', E'\n\n', 'g'), 58000);
    delete from public.knowledge_sources where canonical_url = page ->> 'fullurl';
    insert into public.knowledge_sources (title, publisher, canonical_url, category, jurisdiction, reviewed_at, trust_level, status, license_note, body)
      values (page ->> 'title', format('Wikipédia (%s)', q.lang), page ->> 'fullurl', q.category, 'INT', now(), 3, 'published',
              'Texte de Wikipédia sous licence CC BY-SA 4.0 ; auteurs : contributeurs de Wikipédia', '## Présentation' || E'\n\n' || body)
      returning id into sid;
    idx := 0;
    for sec in select coalesce(nullif(trim(substring(s from '^## ([^\n]+)')), ''), 'Présentation') as h, regexp_replace(s, '^## [^\n]*\n*', '') as t
               from regexp_split_to_table(E'\n' || '## Présentation' || E'\n\n' || body, E'\n(?=## )') s where length(trim(s)) > 0 loop
      buf := '';
      for para in select p from regexp_split_to_table(sec.t, E'\n+') p where length(trim(p)) > 0 loop
        if length(buf) + length(para) > 1200 and length(buf) > 200 then
          insert into public.knowledge_chunks (source_id, chunk_index, heading, content, token_count) values (sid, idx, sec.h, buf, length(buf) / 4);
          idx := idx + 1; buf := '';
        end if;
        buf := case when buf = '' then para else buf || E'\n' || para end;
      end loop;
      if length(buf) >= 60 then
        insert into public.knowledge_chunks (source_id, chunk_index, heading, content, token_count) values (sid, idx, sec.h, left(buf, 4000), length(buf) / 4);
        idx := idx + 1;
      end if;
    end loop;
    update public.library_queue set status = 'importe', detail = idx || ' passages' where id = q.id;
  end loop;
  return query select (count(*) filter (where status = 'importe'))::int, (count(*) filter (where status = 'introuvable'))::int, (count(*) filter (where status = 'en_attente'))::int from public.library_queue;
end $$;

revoke all on function public.aura_library_request(text, text[], text) from public, anon, authenticated;
revoke all on function public.aura_library_ingest() from public, anon, authenticated;
grant execute on function public.aura_library_request(text, text[], text), public.aura_library_ingest() to service_role;
