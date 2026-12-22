-- AURA — bibliothèque libre : Wikiversité (leçons) et Wikilivres (manuels), sous licence CC BY-SA, téléchargés par le serveur.
-- Comme Wikisource, ces textes entrent en brouillon : la qualité des leçons varie, une relecture précède la publication.
alter table public.library_queue drop constraint if exists library_queue_projet_check;
alter table public.library_queue add constraint library_queue_projet_check
  check (projet in ('wikipedia', 'wikisource', 'wikiversity', 'wikibooks'));

create or replace function public.aura_library_request(p_lang text, p_titles text[], p_category text default 'autre', p_projet text default 'wikipedia')
returns integer language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare t text; n integer := 0;
begin
  if p_projet not in ('wikipedia', 'wikisource', 'wikiversity', 'wikibooks') then raise exception 'Projet inconnu'; end if;
  foreach t in array p_titles loop
    insert into public.library_queue (projet, lang, title, category) values (p_projet, p_lang, t, p_category)
      on conflict (projet, lang, title) do update set status = 'en_attente', request_id = null, category = excluded.category, detail = null;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.aura_library_ingest()
returns table(importes integer, introuvables integer, en_attente integer)
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare q record; r record; page jsonb; txt text; body text; sid uuid; sec record; para text; buf text; idx integer;
        ws boolean; brouillon boolean; ptitle text; purl text; nom text;
begin
  for q in select * from public.library_queue where status = 'en_attente' and request_id is not null loop
    select status_code, content into r from net._http_response where id = q.request_id;
    if not found then continue; end if;
    if r.status_code is distinct from 200 then
      update public.library_queue set status = 'erreur', detail = 'HTTP ' || coalesce(r.status_code::text, '?') where id = q.id; continue;
    end if;
    ws := q.projet = 'wikisource';
    brouillon := q.projet <> 'wikipedia';   -- seul Wikipédia est publié d'office ; le reste passe par une relecture
    nom := case q.projet when 'wikisource' then 'Wikisource' when 'wikiversity' then 'Wikiversité' when 'wikibooks' then 'Wikilivres' else 'Wikipédia' end;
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
              format('%s (%s)', nom, q.lang),
              purl, q.category, 'INT', now(), 3,
              case when brouillon then 'draft' else 'published' end,
              case when ws then 'Texte de Wikisource (domaine public ou licence libre indiquée sur la page) : vérifier la mention de licence avant publication'
                   else format('Texte de %s sous licence CC BY-SA 4.0 ; auteurs : contributeurs de %s', nom, nom) end,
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
    update public.library_queue set status = 'importe', detail = idx || ' passages' || case when brouillon then ' (brouillon à relire)' else '' end where id = q.id;
  end loop;
  return query select (count(*) filter (where status = 'importe'))::int, (count(*) filter (where status = 'introuvable'))::int, (count(*) filter (where status = 'en_attente'))::int from public.library_queue;
end $$;
