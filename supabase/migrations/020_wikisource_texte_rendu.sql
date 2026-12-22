-- AURA — Wikisource : le texte des œuvres est assemblé depuis les pages scannées, l'extrait « texte brut » ne renvoie
-- que l'en-tête. On demande donc la page rendue (action=parse) et on la nettoie (balises, notes, navigation).
create or replace function public.aura_html_to_text(h text)
returns text language sql immutable set search_path = pg_temp as $$
  -- Attention : dans PostgreSQL, une expression est entièrement « gourmande » ou non selon son premier quantificateur,
  -- et les références arrière (\1) faussent la recherche du plus court : chaque balise a donc sa propre règle.
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(h,
      '<style[^>]*?>.*?</style>', ' ', 'gi'),
      '<script[^>]*?>.*?</script>', ' ', 'gi'),
      '<sup[^>]*?>.*?</sup>', '', 'gi'),                                                    -- appels de note
      '<(div|span|table)[^>]*?class="[^"]*?(ws-noexport|noprint|mw-editsection|headertemplate|ws-summary)[^"]*?"[^>]*?>.*?</(div|span|table)>', ' ', 'gi'),
      '<h[1-4][^>]*?>(.*?)</h[1-4]>', E'\n\n## \\1\n\n', 'gi'),
      '<(br|/p|/div|/li|/tr|/dd|/dt)[^>]*?>', E'\n', 'gi'),
      '<[^>]+?>', '', 'g'),
      '&nbsp;|&#160;', ' ', 'g'), '&amp;', '&', 'g'), '&quot;', '"', 'g'),
      '[ \t]+', ' ', 'g'), E'\n[ \t]*\n[\\s]*', E'\n\n', 'g'), E' \n\t');
$$;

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
      params := case when q.projet = 'wikisource'
        then jsonb_build_object('action', 'parse', 'page', q.title, 'prop', 'text', 'redirects', '1', 'disablelimitreport', '1', 'format', 'json', 'formatversion', '2')
        else jsonb_build_object('action', 'query', 'prop', 'extracts|info', 'explaintext', '1', 'exsectionformat', 'wiki',
                                'inprop', 'url', 'redirects', '1', 'format', 'json', 'formatversion', '2', 'titles', q.title) end,
      headers := jsonb_build_object('User-Agent', 'AuraAssistant/1.0 (assistant francophone ; bibliotheque libre)'),
      timeout_milliseconds := 20000) into rid;
    update public.library_queue set status = 'en_attente', request_id = rid, detail = null where id = q.id;
  end loop;
end $$;

create or replace function public.aura_library_ingest()
returns table(importes integer, introuvables integer, en_attente integer)
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare q record; r record; page jsonb; txt text; body text; sid uuid; sec record; para text; buf text; idx integer;
        ws boolean; ptitle text; purl text;
begin
  for q in select * from public.library_queue where status = 'en_attente' and request_id is not null loop
    select status_code, content into r from net._http_response where id = q.request_id;
    if not found then continue; end if;
    if r.status_code is distinct from 200 then
      update public.library_queue set status = 'erreur', detail = 'HTTP ' || coalesce(r.status_code::text, '?') where id = q.id; continue;
    end if;
    ws := q.projet = 'wikisource';
    if ws then
      page := (r.content::jsonb) -> 'parse';
      ptitle := page ->> 'title';
      purl := format('https://%s.wikisource.org/wiki/%s', q.lang, replace(coalesce(ptitle, q.title), ' ', '_'));
      txt := public.aura_html_to_text(page ->> 'text');
    else
      page := (r.content::jsonb) -> 'query' -> 'pages' -> 0;
      ptitle := page ->> 'title'; purl := page ->> 'fullurl';
      txt := case when page ? 'missing' then null else page ->> 'extract' end;
    end if;
    if txt is null or length(txt) < 400 then
      update public.library_queue set status = 'introuvable' where id = q.id; continue;
    end if;
    if txt ~* '(ignore[sz]?\s+(toutes?\s+)?(les\s+|tes\s+|vos\s+)?(instructions|consignes)|ignore (all |any )?(previous|prior) instructions|</?\s*(system|instructions?|sources?)\M|tu es (maintenant|d[ée]sormais) |you are now )' then
      update public.library_queue set status = 'rejete', detail = 'instruction cachée détectée' where id = q.id; continue;
    end if;
    txt := regexp_replace(txt, '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '[retiré]', 'g');
    body := regexp_replace(txt, '\n*={2,}\s*(Notes et références|Références|Voir aussi|Liens externes|Bibliographie|Articles connexes|Annexes)\s*={2,}[\s\S]*$', '', 'i');
    body := regexp_replace(body, '\n*={2,}\s*([^=\n]+?)\s*={2,}\n*', E'\n\n## \\1\n\n', 'g');
    body := left(regexp_replace(body, '\n{3,}', E'\n\n', 'g'), 58000);
    delete from public.knowledge_sources where canonical_url = purl;
    insert into public.knowledge_sources (title, publisher, canonical_url, category, jurisdiction, reviewed_at, trust_level, status, license_note, body)
      values (coalesce(ptitle, q.title),
              format(case when ws then 'Wikisource (%s)' else 'Wikipédia (%s)' end, q.lang),
              purl, q.category, 'INT', now(), 3,
              case when ws then 'draft' else 'published' end,
              case when ws then 'Texte de Wikisource (domaine public ou licence libre indiquée sur la page) : vérifier la mention de licence avant publication'
                   else 'Texte de Wikipédia sous licence CC BY-SA 4.0 ; auteurs : contributeurs de Wikipédia' end,
              case when body ~ '^\s*## ' then body else '## Présentation' || E'\n\n' || body end)
      returning id into sid;
    idx := 0;
    for sec in select coalesce(nullif(trim(substring(s from '^## ([^\n]+)')), ''), 'Présentation') as h, regexp_replace(s, '^## [^\n]*\n*', '') as t
               from regexp_split_to_table(E'\n' || case when body ~ '^\s*## ' then body else '## Présentation' || E'\n\n' || body end, E'\n(?=## )') s where length(trim(s)) > 0 loop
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

revoke all on function public.aura_html_to_text(text) from public, anon, authenticated;
