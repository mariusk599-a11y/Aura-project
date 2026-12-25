-- Le site lit l'apparence choisie par l'administrateur (un simple nom de modèle, rien de sensible).
-- L'écriture reste réservée à la console ; l'historique (« apparences_precedentes ») n'est pas public.
drop policy if exists app_settings_public on public.app_settings;
create policy app_settings_public on public.app_settings for select to anon, authenticated
  using (key in ('banner', 'maintenance', 'free_per_day', 'local_ai', 'apparence'));
