-- AURA — cadence polie envers Wikipédia : 4 articles par minute, reprise automatique des refus temporaires (429).
create or replace function public.aura_library_tick()
returns void language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare q record; rid bigint;
begin
  perform public.aura_library_ingest();
  for q in select * from public.library_queue
           where (status = 'erreur' and detail like 'HTTP 429%') or (status = 'en_attente' and request_id is null)
           order by id limit 4 loop
    select net.http_get(
      url := format('https://%s.wikipedia.org/w/api.php', q.lang),
      params := jsonb_build_object('action', 'query', 'prop', 'extracts|info', 'explaintext', '1', 'exsectionformat', 'wiki',
                                   'inprop', 'url', 'redirects', '1', 'format', 'json', 'formatversion', '2', 'titles', q.title),
      headers := jsonb_build_object('User-Agent', 'AuraAssistant/1.0 (assistant francophone ; bibliotheque libre)'),
      timeout_milliseconds := 20000) into rid;
    update public.library_queue set status = 'en_attente', request_id = rid, detail = null where id = q.id;
  end loop;
end $$;
revoke all on function public.aura_library_tick() from public, anon, authenticated;
grant execute on function public.aura_library_tick() to service_role;

-- Les nouvelles demandes passent par la file (sans rafale).
create or replace function public.aura_library_request(p_lang text, p_titles text[], p_category text default 'autre')
returns integer language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare t text; n integer := 0;
begin
  foreach t in array p_titles loop
    insert into public.library_queue (lang, title, category) values (p_lang, t, p_category)
      on conflict (lang, title) do update set status = 'en_attente', request_id = null, category = excluded.category, detail = null;
    n := n + 1;
  end loop;
  return n;
end $$;

select cron.schedule('aura-bibliotheque', '* * * * *', $$select public.aura_library_tick()$$);
