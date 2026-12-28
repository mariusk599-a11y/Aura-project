-- Chaque minute, aura-vecteurs cherche les passages sans vecteur. Sans index, PostgreSQL relisait toute la table
-- (267 Mo, 4 s en moyenne, jusqu'à 8 s et des erreurs 500) pour ne rien trouver le plus souvent. Additif : aucune donnée changée.
create index if not exists knowledge_chunks_a_calculer on public.knowledge_chunks (id)
  where embedding_v is null or embedding_model is null or embedding_model <> 'voyage-4-lite';
