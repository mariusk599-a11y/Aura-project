-- Candidatures : suivi par la personne (envoyée → réponse → entretien → résultat), avec date de relance.
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  offer_id uuid references public.job_offers(id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  company text check (length(company) <= 160),
  url text check (url is null or (url ~ '^https://' and length(url) <= 1000)),
  contact_email text check (contact_email is null or length(contact_email) <= 200),
  status text not null default 'envoyee' check (status in ('preparee', 'envoyee', 'relancee', 'entretien', 'offre', 'refus', 'abandon')),
  letter text check (letter is null or length(letter) <= 8000),
  notes text check (notes is null or length(notes) <= 2000),
  applied_at timestamptz not null default now(),
  follow_up_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists job_applications_user_idx on public.job_applications (user_id, applied_at desc);
alter table public.job_applications enable row level security;
drop policy if exists job_applications_own on public.job_applications;
create policy job_applications_own on public.job_applications for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.job_applications from anon;
grant select, insert, update, delete on public.job_applications to authenticated;

-- E-mail du matin : uniquement avec l'accord explicite de la personne ; lien de désinscription en un clic.
alter table public.profiles add column if not exists email_digest boolean not null default false;
alter table public.profiles add column if not exists digest_token uuid not null default gen_random_uuid();
alter table public.profiles add column if not exists digest_sent_at timestamptz;
grant update (email_digest) on public.profiles to authenticated;
