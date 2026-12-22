-- AURA — place disque (offre gratuite 500 Mo) : vecteurs de sens en demi-précision (halfvec, taille et index divisés par deux,
-- qualité de recherche quasi identique) ; articles encyclopédiques limités à leurs 10 premiers passages (12 000 caractères).
drop index if exists public.knowledge_chunks_embedding_idx;
alter table public.knowledge_chunks alter column embedding type halfvec(1024) using embedding::halfvec(1024);
delete from public.knowledge_chunks c using public.knowledge_sources s
  where s.id = c.source_id and s.publisher ~ '^Wikipédia' and c.chunk_index >= 10;
create index knowledge_chunks_embedding_idx on public.knowledge_chunks using hnsw (embedding halfvec_cosine_ops);

create or replace function public.aura_match_chunks(query_text text, query_embedding vector, match_count integer default 6, min_trust smallint default 3, p_category text default null)
returns table(chunk_id uuid, source_id uuid, title text, publisher text, url text, heading text, content text, reviewed_at timestamptz, trust_level smallint, score double precision, similarity double precision)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  with q as (select websearch_to_tsquery('public.fr_unaccent', query_text) as tsq),
  eligible as (
    select c.id, c.source_id, c.heading, c.content, c.embedding, c.fts, s.title, s.trust_level
    from public.knowledge_chunks c join public.knowledge_sources s on s.id = c.source_id
    where s.status = 'published' and s.trust_level >= min_trust
      and (s.valid_until is null or s.valid_until >= current_date)
      and (p_category is null or s.category = p_category)
  ),
  full_text as (
    select e.id, row_number() over (order by
        ts_rank_cd(e.fts, q.tsq)
        + case when to_tsvector('public.fr_unaccent', e.title) @@ q.tsq then 1.0 else 0 end
        + case when to_tsvector('public.fr_unaccent', coalesce(e.heading, '')) @@ q.tsq then 0.3 else 0 end
        + case when e.trust_level >= 4 then 0.5 else 0 end desc) as rk
    from eligible e, q where e.fts @@ q.tsq
    order by rk          -- sans ce tri, « limit 30 » gardait 30 passages quelconques, pas les 30 meilleurs
    limit 30
  ),
  semantic as (
    select id, row_number() over (order by embedding <=> query_embedding::halfvec(1024)) as rk
    from eligible where query_embedding is not null and embedding is not null
    order by embedding <=> query_embedding::halfvec(1024) limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, s.id, s.title, s.publisher, s.canonical_url, c.heading, c.content, s.reviewed_at, s.trust_level,
         fu.score * (0.8 + s.trust_level * 0.05) as score,
         case when query_embedding is not null and c.embedding is not null then 1 - (c.embedding <=> query_embedding::halfvec(1024)) end as similarity
  from fused fu join public.knowledge_chunks c on c.id = fu.id join public.knowledge_sources s on s.id = c.source_id
  order by score desc
  limit least(greatest(match_count, 1), 12);
$$;
revoke all on function public.aura_match_chunks(text, vector, integer, smallint, text) from public, anon, authenticated;
grant execute on function public.aura_match_chunks(text, vector, integer, smallint, text) to service_role;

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
      -- Bandeau de licence et sommaire numéroté de Wikisource : retirés.
      txt := regexp_replace(regexp_replace(regexp_replace(txt, '[^\n]*Public domain[^\n]*\n?', '', 'g'),
               '(^|\n)\s*DP-[A-Z-]+\s*(\n|$)', '\1', 'g'), '[^\n]*Sommaire\s*:[^\n]*\n?', '', 'g');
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
    body := left(regexp_replace(body, '\n{3,}', E'\n\n', 'g'), case when q.projet = 'wikipedia' then 12000 else 58000 end);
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

