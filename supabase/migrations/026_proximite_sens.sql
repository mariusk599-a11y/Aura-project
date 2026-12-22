-- AURA — chaque passage trouvé est renvoyé avec sa proximité de sens (cosinus) avec la question : un passage retenu
-- sur un mot isolé mais éloigné par le sens (« crampes en courant » → « Électricité ») peut ainsi être écarté.
drop function if exists public.aura_match_chunks(text, vector, integer, smallint, text);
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
    select id, row_number() over (order by embedding <=> query_embedding) as rk
    from eligible where query_embedding is not null and embedding is not null
    order by embedding <=> query_embedding limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, s.id, s.title, s.publisher, s.canonical_url, c.heading, c.content, s.reviewed_at, s.trust_level,
         fu.score * (0.8 + s.trust_level * 0.05) as score,
         case when query_embedding is not null and c.embedding is not null then 1 - (c.embedding <=> query_embedding) end as similarity
  from fused fu join public.knowledge_chunks c on c.id = fu.id join public.knowledge_sources s on s.id = c.source_id
  order by score desc
  limit least(greatest(match_count, 1), 12);
$$;
revoke all on function public.aura_match_chunks(text, vector, integer, smallint, text) from public, anon, authenticated;
grant execute on function public.aura_match_chunks(text, vector, integer, smallint, text) to service_role;
