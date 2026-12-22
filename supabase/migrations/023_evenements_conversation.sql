-- AURA — journal de sécurité : types d'événements des réponses rédigées par un modèle (réponse non sourcée, quota gratuit épuisé).
-- Ces événements étaient jusqu'ici refusés en silence par la contrainte d'origine.
alter table public.safety_events drop constraint if exists safety_events_kind_check;
alter table public.safety_events add constraint safety_events_kind_check
  check (kind in ('injection_suspectee', 'refus_modele', 'limite_debit', 'contenu_bloque', 'erreur_fournisseur', 'reponse_non_sourcee', 'quota_heberge'));
