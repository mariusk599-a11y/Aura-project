-- AURA — vecteurs compacts : Voyage en 512 dimensions dans embedding_v (halfvec 512, index HNSW), deux fois moins de place
-- que les vecteurs Cloudflare (1024). La recherche choisit la colonne selon le modèle utilisé pour la question.
alter table public.knowledge_chunks add column if not exists embedding_v halfvec(512);
alter table public.file_chunks add column if not exists embedding_v halfvec(512);
create index if not exists knowledge_chunks_embedding_v_idx on public.knowledge_chunks using hnsw (embedding_v halfvec_cosine_ops);
create index if not exists file_chunks_embedding_v_idx on public.file_chunks using hnsw (embedding_v halfvec_cosine_ops);

drop function if exists public.aura_match_chunks(text, vector, integer, smallint, text, text);
create function public.aura_match_chunks(query_text text, query_embedding vector, match_count integer default 6, min_trust smallint default 3,
                                         p_category text default null, p_model text default null)
returns table(chunk_id uuid, source_id uuid, title text, publisher text, url text, heading text, content text, reviewed_at timestamptz,
              trust_level smallint, score double precision, similarity double precision)
language plpgsql stable security definer set search_path to 'public', 'extensions', 'pg_temp' as $function$
declare compact boolean := query_embedding is not null and vector_dims(query_embedding) = 512;
        q512 halfvec(512); q1024 halfvec(1024);
begin
  if query_embedding is not null then
    if compact then q512 := query_embedding::halfvec(512); else q1024 := query_embedding::halfvec(1024); end if;
  end if;
  return query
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
  near512 as (
    select c.id, c.source_id, c.embedding_v <=> q512 as d from public.knowledge_chunks c
    where q512 is not null and c.embedding_v is not null and (p_model is null or c.embedding_model = p_model)
    order by c.embedding_v <=> q512 limit 80
  ),
  near1024 as (
    select c.id, c.source_id, c.embedding <=> q1024 as d from public.knowledge_chunks c
    where q1024 is not null and c.embedding is not null and (p_model is null or c.embedding_model = p_model)
    order by c.embedding <=> q1024 limit 80
  ),
  semantic as (
    select n.id, n.d, row_number() over (order by n.d) as rk
    from (select * from near512 union all select * from near1024) n join public.knowledge_sources s on s.id = n.source_id
    where s.status = 'published' and s.trust_level >= min_trust
      and (s.valid_until is null or s.valid_until >= current_date) and (p_category is null or s.category = p_category)
    order by n.d limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score, v.d
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, s.id, s.title, s.publisher, s.canonical_url, c.heading, c.content, s.reviewed_at, s.trust_level,
         (fu.score * (0.8 + s.trust_level * 0.05))::double precision as score,
         case when fu.d is not null then (1 - fu.d)::double precision end as similarity
  from fused fu join public.knowledge_chunks c on c.id = fu.id join public.knowledge_sources s on s.id = c.source_id
  order by 10 desc
  limit least(greatest(match_count, 1), 12);
end $function$;
revoke all on function public.aura_match_chunks(text, vector, integer, smallint, text, text) from public, anon, authenticated;
grant execute on function public.aura_match_chunks(text, vector, integer, smallint, text, text) to service_role;

drop function if exists public.aura_match_my_chunks(uuid, text, vector, integer, uuid, text);
create function public.aura_match_my_chunks(p_user uuid, query_text text, query_embedding vector, match_count integer default 5,
                                            p_project uuid default null, p_model text default null)
returns table(chunk_id uuid, file_id uuid, file_name text, content text, score double precision)
language plpgsql stable security definer set search_path to 'public', 'extensions', 'pg_temp' as $function$
declare q512 halfvec(512); q1024 vector(1024);
begin
  if query_embedding is not null then
    if vector_dims(query_embedding) = 512 then q512 := query_embedding::halfvec(512); else q1024 := query_embedding::vector(1024); end if;
  end if;
  return query
  with eligible as (
    select c.id, c.file_id, c.content, c.embedding, c.embedding_v, c.embedding_model, c.fts
    from public.file_chunks c join public.files f on f.id = c.file_id
    where c.user_id = p_user and f.user_id = p_user and f.status = 'ready'
      and (p_project is null or f.project_id = p_project)
  ),
  full_text as (
    select e.id, row_number() over (order by ts_rank_cd(e.fts, websearch_to_tsquery('public.fr_unaccent', query_text)) desc) as rk
    from eligible e where e.fts @@ websearch_to_tsquery('public.fr_unaccent', query_text) limit 30
  ),
  semantic as (
    select e.id, row_number() over (order by case when q512 is not null then e.embedding_v <=> q512 else e.embedding <=> q1024 end) as rk
    from eligible e
    where (p_model is null or e.embedding_model = p_model)
      and ((q512 is not null and e.embedding_v is not null) or (q1024 is not null and e.embedding is not null))
    order by case when q512 is not null then e.embedding_v <=> q512 else e.embedding <=> q1024 end limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, fi.id, fi.name, c.content, fu.score::double precision
  from fused fu join public.file_chunks c on c.id = fu.id join public.files fi on fi.id = c.file_id
  order by fu.score desc limit least(greatest(match_count, 1), 10);
end $function$;
revoke all on function public.aura_match_my_chunks(uuid, text, vector, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.aura_match_my_chunks(uuid, text, vector, integer, uuid, text) to service_role;
