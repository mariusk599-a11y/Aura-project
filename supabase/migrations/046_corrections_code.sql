-- Nombre de corrections automatiques déjà faites sur le code d'une réponse (deux au plus).
alter table public.messages add column if not exists corrections smallint not null default 0 check (corrections between 0 and 2);
