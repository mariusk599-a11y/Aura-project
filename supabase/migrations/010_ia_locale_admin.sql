-- AURA — l'IA sur l'appareil se pilote depuis la console d'administration.
-- « off » : proposée à personne ; « admins » : visible seulement des administrateurs (essais) ; « everyone » : proposée à tous.
insert into public.app_settings (key, value) values ('local_ai', '"admins"') on conflict (key) do nothing;

-- L'application doit lire ce réglage (non sensible) pour savoir si elle affiche l'option.
drop policy if exists app_settings_public on public.app_settings;
create policy app_settings_public on public.app_settings for select to anon, authenticated
  using (key in ('banner', 'maintenance', 'free_per_day', 'local_ai'));
