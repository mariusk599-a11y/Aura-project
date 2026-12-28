-- Projet : pourquoi une décision a été prise et ce qui la ferait changer ; ce qui bloque une étape et l'aide nécessaire. Ajout seulement.
alter table public.projet_elements add column if not exists raison text check (length(raison) <= 300);
alter table public.projet_elements add column if not exists condition text check (length(condition) <= 300);
alter table public.projet_elements add column if not exists blocage text check (length(blocage) <= 300);
alter table public.projet_elements add column if not exists aide text check (length(aide) <= 300);
grant update (raison, condition, blocage, aide) on public.projet_elements to authenticated;
