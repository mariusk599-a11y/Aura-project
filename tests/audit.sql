insert into auth.users values ('00000000-0000-4000-8000-000000000001','a@exemple.test',false,now()-interval '40 days'),('00000000-0000-4000-8000-000000000002',null,true,now()-interval '2 days'),('00000000-0000-4000-8000-000000000003',null,true,now()-interval '1 day'),('00000000-0000-4000-8000-000000000004',null,true,now()-interval '3 days');
insert into public.profiles select id, 'user' from auth.users;
insert into auth.sessions values (gen_random_uuid(),'00000000-0000-4000-8000-000000000001',now()-interval '40 days',now() at time zone 'UTC','Mozilla/5.0 (Windows NT 10.0)','160.154.1.2'),(gen_random_uuid(),'00000000-0000-4000-8000-000000000002',now()-interval '2 days',null,'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)','185.9.18.5'),(gen_random_uuid(),'00000000-0000-4000-8000-000000000003',now(),null,'node','2001:db8::5');
insert into public.conversations values (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','TITRESECRET');
insert into public.messages (id,user_id,role,content,created_at) values (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','user','TEXTESECRET',now()),(gen_random_uuid(),'00000000-0000-4000-8000-000000000001','assistant',E'Voici TEXTESECRET\n```python\nprint(1)\n```\nfin\n```scene3d\n{}\n```',now());
insert into public.documents values (gen_random_uuid(),'00000000-0000-4000-8000-000000000002','code','html','TITRESECRET',1,now());
insert into public.document_versions select id,1,'TEXTESECRET' from public.documents;
insert into public.files values (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','NOMSECRET.pdf','application/pdf',10,now());
insert into storage.objects values ('aura-files','00000000-0000-4000-8000-000000000002/images/x.jpg','{"size":2048,"mimetype":"image/jpeg"}',now()),('aura-files','bizarre/images/x.jpg','{}',now());
set role service_role;
do $$ declare s jsonb; l jsonb; d jsonb; begin
  if (select count(*) from public.aura_audit_ips()) <> 3 then raise exception 'ips'; end if;
  insert into public.aura_reseaux (debut,fin,pays,operateur,nature) values ('160.154.0.0','160.154.255.255','CI','OPERATEUR','abonne'),('185.9.18.0','185.9.18.255','GB','M247','vpn'),('185.9.0.0','185.9.0.255','FR','X','serveur');
  if (select count(*) from public.aura_audit_ips()) <> 1 then raise exception 'ips apres'; end if;
  s := public.aura_audit_synthese(30,false); l := public.aura_audit_comptes(30,false,'','tous',30,0);
  if (s->>'comptes')::int <> 3 or (s->>'inscrits')::int <> 1 or (s->>'vpn')::int <> 1 or (s->>'robots')::int <> 1 or (s->>'questions')::int <> 1 or (s->>'creations')::int <> 4 or (s->>'nouveaux')::int <> 2 then raise exception 'synthese %', s; end if;
  if (l->>'total')::int <> 3 or l->'comptes'->0->>'email' <> 'a@exemple.test' then raise exception 'liste %', l; end if;
  if (public.aura_audit_comptes(30,true,'','tous',2,2)->>'total')::int <> 4 or jsonb_array_length(public.aura_audit_comptes(30,true,'','tous',2,2)->'comptes') <> 2 then raise exception 'pages'; end if;
  if (public.aura_audit_comptes(30,false,'ci','tous',9,0)->>'total')::int <> 1 or (public.aura_audit_comptes(30,false,'185.9','tous',9,0)->>'total')::int <> 1 or (public.aura_audit_comptes(30,false,'%','tous',9,0)->>'total')::int <> 0 or (public.aura_audit_comptes(30,false,'','vpn',9,0)->>'total')::int <> 1 then raise exception 'filtres'; end if;
  d := public.aura_audit_compte('00000000-0000-4000-8000-000000000001');
  if jsonb_array_length(d->'creations') <> 3 or jsonb_array_length(d->'connexions') <> 1 or (d->>'conversations')::int <> 1 then raise exception 'compte %', d; end if;
  if (s::text||l::text||d::text||public.aura_audit_compte('00000000-0000-4000-8000-000000000002')::text) ~ 'SECRET' then raise exception 'contenu expose'; end if;
end $$;
reset role;
do $$ declare r text; f text; begin
  foreach r in array array['anon','authenticated'] loop
    if has_table_privilege(r,'public.aura_reseaux','select') then raise exception 'table ouverte'; end if;
    for f in select p.oid::regprocedure::text from pg_proc p where proname like 'aura_audit%' loop if has_function_privilege(r,f,'execute') then raise exception 'fonction ouverte : %', f; end if; end loop;
  end loop;
end $$;
