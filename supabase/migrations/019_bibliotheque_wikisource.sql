-- AURA — la bibliothèque libre s'ouvre à Wikisource (textes du domaine public), téléchargés par le serveur Supabase.
-- Règles : les textes de Wikisource entrent en brouillon (relecture humaine, puis publication dans la console) ;
-- un texte qui contient des instructions cachées est rejeté ; les adresses e-mail sont retirées.
alter table public.library_queue add column if not exists projet text not null default 'wikipedia'
  check (projet in ('wikipedia', 'wikisource'));
alter table public.library_queue drop constraint if exists library_queue_lang_title_key;
create unique index if not exists library_queue_projet_lang_title on public.library_queue (projet, lang, title);
alter table public.library_queue drop constraint if exists library_queue_status_check;
alter table public.library_queue add constraint library_queue_status_check
  check (status in ('en_attente', 'importe', 'introuvable', 'erreur', 'rejete'));

create or replace function public.aura_library_request(p_lang text, p_titles text[], p_category text default 'autre', p_projet text default 'wikipedia')
returns integer language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare t text; n integer := 0;
begin
  if p_projet not in ('wikipedia', 'wikisource') then raise exception 'Projet inconnu'; end if;
  foreach t in array p_titles loop
    insert into public.library_queue (projet, lang, title, category) values (p_projet, p_lang, t, p_category)
      on conflict (projet, lang, title) do update set status = 'en_attente', request_id = null, category = excluded.category, detail = null;
    n := n + 1;
  end loop;
  return n;
end $$;
drop function if exists public.aura_library_request(text, text[], text);
revoke all on function public.aura_library_request(text, text[], text, text) from public, anon, authenticated;
grant execute on function public.aura_library_request(text, text[], text, text) to service_role;

create or replace function public.aura_library_tick()
returns void language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare q record; rid bigint;
begin
  perform public.aura_library_ingest();
  for q in select * from public.library_queue
           where (status = 'erreur' and detail like 'HTTP 429%') or (status = 'en_attente' and request_id is null)
           order by id limit 4 loop
    select net.http_get(
      url := format('https://%s.%s.org/w/api.php', q.lang, q.projet),
      params := jsonb_build_object('action', 'query', 'prop', 'extracts|info', 'explaintext', '1', 'exsectionformat', 'wiki',
                                   'inprop', 'url', 'redirects', '1', 'format', 'json', 'formatversion', '2', 'titles', q.title),
      headers := jsonb_build_object('User-Agent', 'AuraAssistant/1.0 (assistant francophone ; bibliotheque libre)'),
      timeout_milliseconds := 20000) into rid;
    update public.library_queue set status = 'en_attente', request_id = rid, detail = null where id = q.id;
  end loop;
end $$;

create or replace function public.aura_library_ingest()
returns table(importes integer, introuvables integer, en_attente integer)
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare q record; r record; page jsonb; txt text; body text; sid uuid; sec record; para text; buf text; idx integer;
        ws boolean;
begin
  for q in select * from public.library_queue where status = 'en_attente' and request_id is not null loop
    select status_code, content into r from net._http_response where id = q.request_id;
    if not found then continue; end if;
    if r.status_code is distinct from 200 then
      update public.library_queue set status = 'erreur', detail = 'HTTP ' || coalesce(r.status_code::text, '?') where id = q.id; continue;
    end if;
    ws := q.projet = 'wikisource';
    page := (r.content::jsonb) -> 'query' -> 'pages' -> 0;
    txt := page ->> 'extract';
    if page ? 'missing' or txt is null or length(txt) < 400 then
      update public.library_queue set status = 'introuvable' where id = q.id; continue;
    end if;
    -- Instructions cachées : texte rejeté, jamais importé.
    if txt ~* '(ignore[sz]?\s+(toutes?\s+)?(les\s+|tes\s+|vos\s+)?(instructions|consignes)|ignore (all |any )?(previous|prior) instructions|</?\s*(system|instructions?|sources?)\M|tu es (maintenant|d[ée]sormais) |you are now )' then
      update public.library_queue set status = 'rejete', detail = 'instruction cachée détectée' where id = q.id; continue;
    end if;
    txt := regexp_replace(txt, '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '[retiré]', 'g');
    body := regexp_replace(txt, '\n*={2,}\s*(Notes et références|Références|Voir aussi|Liens externes|Bibliographie|Articles connexes|Annexes)\s*={2,}[\s\S]*$', '', 'i');
    body := regexp_replace(body, '\n*={2,}\s*([^=\n]+?)\s*={2,}\n*', E'\n\n## \\1\n\n', 'g');
    body := left(regexp_replace(body, '\n{3,}', E'\n\n', 'g'), 58000);
    delete from public.knowledge_sources where canonical_url = page ->> 'fullurl';
    insert into public.knowledge_sources (title, publisher, canonical_url, category, jurisdiction, reviewed_at, trust_level, status, license_note, body)
      values (page ->> 'title',
              format(case when ws then 'Wikisource (%s)' else 'Wikipédia (%s)' end, q.lang),
              page ->> 'fullurl', q.category, 'INT', now(), 3,
              case when ws then 'draft' else 'published' end,
              case when ws then 'Texte de Wikisource (domaine public ou licence libre indiquée sur la page) : vérifier la mention de licence avant publication'
                   else 'Texte de Wikipédia sous licence CC BY-SA 4.0 ; auteurs : contributeurs de Wikipédia' end,
              '## Présentation' || E'\n\n' || body)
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
    update public.library_queue set status = 'importe', detail = idx || ' passages' || case when ws then ' (brouillon à relire)' else '' end where id = q.id;
  end loop;
  return query select (count(*) filter (where status = 'importe'))::int, (count(*) filter (where status = 'introuvable'))::int, (count(*) filter (where status = 'en_attente'))::int from public.library_queue;
end $$;
