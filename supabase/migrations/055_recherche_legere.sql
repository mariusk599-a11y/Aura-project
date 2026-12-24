-- La recherche ouvrait tous les passages contenant UN des mots (3 000 pour « capitale or burkina or faso or population »)
-- et recalculait le titre de chacun : 5 à 11 secondes sur une petite base, donc souvent aucune source dans la réponse.
-- Désormais l'index choisit d'abord les passages qui réunissent au moins deux mots, ou dont le titre parle du sujet.
-- Le classement et les colonnes rendues ne changent pas.
create index if not exists knowledge_sources_titre_fts on public.knowledge_sources using gin (to_tsvector('public.fr_unaccent'::regconfig, title));

create or replace function public.aura_mots_candidats(query_text text, p_max integer default 300)
 returns uuid[] language plpgsql stable security definer set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare tsq tsquery := websearch_to_tsquery('public.fr_unaccent', query_text); mots tsquery[]; deux tsquery; ids uuid[]; titres uuid[];
begin
  if numnode(tsq) = 0 then return '{}'; end if;
  if query_text ~* '\sor\s' then
    select array_agg(m) into mots from (select distinct plainto_tsquery('public.fr_unaccent', w) m from regexp_split_to_table(query_text, '\s+or\s+', 'i') w limit 14) x where numnode(m) > 0;
    for i in 1 .. coalesce(array_length(mots, 1), 0) loop
      for j in i + 1 .. array_length(mots, 1) loop
        deux := case when deux is null then mots[i] && mots[j] else deux || (mots[i] && mots[j]) end;
      end loop;
    end loop;
  end if;
  select array_agg(id) into ids from (select c.id from public.knowledge_chunks c where c.fts @@ coalesce(deux, tsq) limit p_max) a;
  select array_agg(id) into titres from (
    select c.id from (select s.id from public.knowledge_sources s where to_tsvector('public.fr_unaccent'::regconfig, s.title) @@ tsq
                      order by ts_rank(to_tsvector('public.fr_unaccent'::regconfig, s.title), tsq, 1) desc limit 25) t
    join public.knowledge_chunks c on c.source_id = t.id where c.fts @@ tsq limit 150) b;
  ids := coalesce(ids, '{}') || coalesce(titres, '{}');
  -- Trop peu de résultats : un seul mot suffit, comme avant.
  if coalesce(array_length(ids, 1), 0) < 8 and deux is not null then
    select ids || coalesce(array_agg(id), '{}') into ids from (select c.id from public.knowledge_chunks c where c.fts @@ tsq limit 200) d;
  end if;
  return ids;
end $function$;
revoke all on function public.aura_mots_candidats(text, integer) from public, anon, authenticated;

create or replace function public.aura_match_chunks(query_text text, query_embedding vector, match_count integer default 6, min_trust smallint default 3, p_category text default null::text, p_model text default null::text)
 returns table(chunk_id uuid, source_id uuid, title text, publisher text, url text, heading text, content text, reviewed_at timestamp with time zone, trust_level smallint, score double precision, similarity double precision)
 language plpgsql stable security definer set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare compact boolean := query_embedding is not null and vector_dims(query_embedding) = 512;
        q512 halfvec(512); q1024 halfvec(1024); cands uuid[] := public.aura_mots_candidats(query_text);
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
    where c.id = any (cands) and s.status = 'published' and s.trust_level >= min_trust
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

-- Recoupement des actualités : comparait tous les articles de quatre jours entre eux et n'aboutissait plus (délai dépassé).
-- La ressemblance n'est mesurée qu'entre titres ayant un mot en commun (même résultat, cinq fois moins de calcul).
-- Seuls ceux de la dernière journée sont recalculés, toujours face aux articles voisins de deux jours.
create or replace function public.aura_news_recluster(p_days integer default 4)
 returns integer language sql security definer set search_path to 'public', 'extensions', 'pg_temp' set statement_timeout to '60s'
as $function$
  with recent as materialized (
    select i.id, lower(f.publisher) as media, lower(i.title) t, i.published_at,
           coalesce((select array_agg(distinct x) from regexp_split_to_table(lower(unaccent(i.title)), '[^a-z0-9]+') x where length(x) >= 4), '{}') as mots
    from public.news_items i join public.news_feeds f on f.id = i.feed_id
    where i.published_at > now() - make_interval(days => least(p_days, 3))),
  counts as (
    select a.id, count(distinct b.media) as n
    from recent a join recent b on b.id = a.id
      or (a.mots && b.mots and b.published_at between a.published_at - interval '2 days' and a.published_at + interval '2 days' and similarity(a.t, b.t) >= 0.32)
    where a.published_at > now() - interval '1 day'
    group by a.id
  ),
  upd as (update public.news_items i set corroboration = c.n from counts c where c.id = i.id and i.corroboration <> c.n returning 1)
  select count(*)::integer from upd;
$function$;
