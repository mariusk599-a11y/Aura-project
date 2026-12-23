-- AURA — vecteurs de sens : chaque passage garde le nom du modèle qui l'a calculé (bge-m3 de Cloudflare ou voyage-3.5-lite),
-- la recherche ne compare une question qu'aux passages du même modèle, et utilise enfin l'index HNSW
-- (avant : distance calculée sur tous les passages publiés, ≈ 4,5 s par question).
alter table public.knowledge_chunks add column if not exists embedding_model text;
alter table public.file_chunks add column if not exists embedding_model text;
update public.knowledge_chunks set embedding_model = 'bge-m3' where embedding is not null and embedding_model is null;
update public.file_chunks set embedding_model = 'bge-m3' where embedding is not null and embedding_model is null;

drop function if exists public.aura_match_chunks(text, vector, integer, smallint, text);
create function public.aura_match_chunks(query_text text, query_embedding vector, match_count integer default 6, min_trust smallint default 3,
                                         p_category text default null, p_model text default null)
returns table(chunk_id uuid, source_id uuid, title text, publisher text, url text, heading text, content text, reviewed_at timestamptz,
              trust_level smallint, score double precision, similarity double precision)
language sql stable security definer set search_path to 'public', 'extensions', 'pg_temp' as $function$
  with q as (select websearch_to_tsquery('public.fr_unaccent', query_text) as tsq),
  full_text as (
    select c.id, row_number() over (order by
        ts_rank_cd(c.fts, q.tsq)
        + case when to_tsvector('public.fr_unaccent', s.title) @@ q.tsq then 1.0 else 0 end
        + case when to_tsvector('public.fr_unaccent', coalesce(c.heading, '')) @@ q.tsq then 0.3 else 0 end
        + case when s.trust_level >= 4 then 0.5 else 0 end desc) as rk
    from public.knowledge_chunks c join public.knowledge_sources s on s.id = c.source_id, q
    where c.fts @@ q.tsq and s.status = 'published' and s.trust_level >= min_trust
      and (s.valid_until is null or s.valid_until >= current_date) and (p_category is null or s.category = p_category)
    order by rk limit 30
  ),
  nearest as (   -- index HNSW : les plus proches par le sens, puis filtre des fiches publiées
    select c.id, c.source_id, c.embedding <=> query_embedding::halfvec(1024) as d
    from public.knowledge_chunks c
    where query_embedding is not null and c.embedding is not null and (p_model is null or c.embedding_model = p_model)
    order by c.embedding <=> query_embedding::halfvec(1024) limit 80
  ),
  semantic as (
    select n.id, row_number() over (order by n.d) as rk
    from nearest n join public.knowledge_sources s on s.id = n.source_id
    where s.status = 'published' and s.trust_level >= min_trust
      and (s.valid_until is null or s.valid_until >= current_date) and (p_category is null or s.category = p_category)
    order by n.d limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, s.id, s.title, s.publisher, s.canonical_url, c.heading, c.content, s.reviewed_at, s.trust_level,
         fu.score * (0.8 + s.trust_level * 0.05) as score,
         case when query_embedding is not null and c.embedding is not null and (p_model is null or c.embedding_model = p_model)
              then 1 - (c.embedding <=> query_embedding::halfvec(1024)) end as similarity
  from fused fu join public.knowledge_chunks c on c.id = fu.id join public.knowledge_sources s on s.id = c.source_id
  order by score desc
  limit least(greatest(match_count, 1), 12);
$function$;
revoke all on function public.aura_match_chunks(text, vector, integer, smallint, text, text) from public, anon, authenticated;
grant execute on function public.aura_match_chunks(text, vector, integer, smallint, text, text) to service_role;

drop function if exists public.aura_match_my_chunks(uuid, text, vector, integer, uuid);
create function public.aura_match_my_chunks(p_user uuid, query_text text, query_embedding vector, match_count integer default 5,
                                            p_project uuid default null, p_model text default null)
returns table(chunk_id uuid, file_id uuid, file_name text, content text, score double precision)
language sql stable security definer set search_path to 'public', 'extensions', 'pg_temp' as $function$
  with eligible as (
    select c.id, c.file_id, c.content, c.embedding, c.embedding_model, c.fts
    from public.file_chunks c join public.files f on f.id = c.file_id
    where c.user_id = p_user and f.user_id = p_user and f.status = 'ready'
      and (p_project is null or f.project_id = p_project)
  ),
  full_text as (
    select id, row_number() over (order by ts_rank_cd(fts, websearch_to_tsquery('public.fr_unaccent', query_text)) desc) as rk
    from eligible where fts @@ websearch_to_tsquery('public.fr_unaccent', query_text) limit 30
  ),
  semantic as (
    select id, row_number() over (order by embedding <=> query_embedding) as rk
    from eligible where query_embedding is not null and embedding is not null and (p_model is null or embedding_model = p_model)
    order by embedding <=> query_embedding limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, fi.id, fi.name, c.content, fu.score
  from fused fu join public.file_chunks c on c.id = fu.id join public.files fi on fi.id = c.file_id
  order by fu.score desc limit least(greatest(match_count, 1), 10);
$function$;
revoke all on function public.aura_match_my_chunks(uuid, text, vector, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.aura_match_my_chunks(uuid, text, vector, integer, uuid, text) to service_role;
