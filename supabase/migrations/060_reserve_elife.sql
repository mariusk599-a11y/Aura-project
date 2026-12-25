-- Réserve d'apprentissage : résumés scientifiques grand public d'eLife (CC BY, conditions vérifiées le 25/12/2026).
insert into public.reserve_sources (id, nom, langue, licence, licence_url)
values ('elife', 'eLife', 'en', 'CC BY 4.0 (© auteurs, eLife Sciences Publications)', 'https://elifesciences.org/terms') on conflict (id) do nothing;
