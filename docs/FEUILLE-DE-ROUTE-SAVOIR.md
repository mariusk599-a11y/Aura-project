# Aura — feuille de route « savoir universel, vérifié et indépendant »

Ce document répond à la demande : tous les modèles d'IA, des modèles vérifiés, la recherche web sur des sources sûres avec les meilleurs moteurs, l'actualité vérifiée en temps réel, dictionnaires et encyclopédies dans toutes les langues, l'indépendance et le raisonnement. Il distingue ce qui est **fait**, ce qui est **prêt à brancher** dès que vous avez les clés, et les **limites honnêtes**.

## Fait et en ligne (gratuit, sans clé)

| Brique | Ce qu'elle fait |
|---|---|
| **Encyclopédie** | Wikipédia (300+ langues, licence CC BY-SA) interrogée à chaque question générale ; résumé officiel de l'article, cité avec son lien ; article hors sujet écarté ; question en anglais → Wikipédia anglaise |
| **Veille d'actualités** | AIP (agence officielle ivoirienne), RFI Afrique, Jeune Afrique, Le Monde Afrique relevés **toutes les 30 minutes** (pg_cron) ; articles de plus de 30 jours supprimés |
| **Vérification par recoupement** | Un sujet publié par ≥ 2 médias distincts est marqué « ✅ recoupé » ; source officielle « 🏛️ » ; source unique « ⚠️ à confirmer ». Contrôlé sur données réelles : 4 sujets recoupés, aucun faux rapprochement |
| **Pertinence** | Un article doit contenir au moins deux mots importants de la question ; les mots génériques (« dernières », « nouvelles »…) ne comptent pas |
| **Accueil complet** | « Bonjour » → présentation d'Aura et titres du jour vérifiés |
| **Console « Veille »** | Ajouter, modifier, désactiver une source, régler sa fiabilité, relever immédiatement, voir les derniers articles |

## Prêt à brancher (il faut les clés des fournisseurs)

1. **Tous les modèles d'IA.**
   - Aura appelle déjà Claude : Opus 5.5 par défaut, Sonnet 5.5 en option, Haiku 5.5 pour le routage.
   - Prochaine étape : un catalogue de modèles géré dans la console, par fournisseur. Chaque modèle a un nom, un prix, et peut être activé ou désactivé.
   - Les fournisseurs visés : Anthropic, OpenAI, Google Gemini, Mistral, DeepSeek, Meta Llama, ainsi qu'OpenRouter, qui donne accès à des centaines de modèles avec une seule clé.
   - L'utilisateur choisit son modèle dans l'application, et le prix en crédits suit le coût réel.
2. **Modèles vérifiés (assistants Aura).** Vous créez dans la console des assistants spécialisés : « Conseiller RH CI », « Professeur de maths », « Juriste OHADA »…
   - Chacun a ses consignes, son modèle, ses sources autorisées (fiches, web, actualités) et ses exemples de questions.
   - Statuts : brouillon → **vérifié** (après tests et relecture humaine) → retiré.
   - Seuls les assistants vérifiés apparaissent dans l'application.
3. **Recherche web sur des sources sûres.**
   - Moteurs possibles : Brave et Tavily (déjà intégrés), Perplexity Sonar (recherche + synthèse citée), Exa (recherche par le sens).
   - Aura interroge un moteur, passe au suivant en cas d'échec, fusionne les résultats et les classe selon une **liste de domaines de confiance** gérée dans la console : sites .gouv.ci, OHADA, CNPS, organisations internationales, agences de presse, encyclopédies.
   - Les domaines douteux sont bloqués.
4. **Dictionnaires.** Wiktionnaire (définitions, étymologie, traductions dans des milliers de langues, licence libre). Il limite le nombre de requêtes depuis notre serveur de test et sera branché avec un cache et un identifiant de robot conforme à ses règles.

## Limites honnêtes

- **« Toutes les informations, vérifiées en temps réel. »** Aucune IA ne peut garantir la vérité.
  - Aura fait ce qui est vérifiable : citer chaque source, dater, croiser plusieurs médias, privilégier les sources officielles, signaler ce qui n'est pas confirmé.
  - Les fiches de démarches restent relues par un humain.
- **« Tous les dictionnaires et encyclopédies de la Terre. »** Beaucoup sont protégés par le droit d'auteur : Larousse, Britannica, dictionnaires commerciaux.
  - Aura utilise les ressources **libres** (Wikipédia, Wiktionnaire, Wikidata) et les sources officielles.
  - Pour d'autres ouvrages, il faut un accord de licence avec l'éditeur.
- **« Une IA indépendante. »** Entraîner un grand modèle coûte des millions de dollars.
  - L'indépendance réaliste, c'est de ne dépendre d'aucun fournisseur unique (catalogue multi-modèles, repli automatique), de garder votre base, vos sources et vos réglages chez vous.
  - À terme, Aura pourra aussi faire tourner un **modèle ouvert hébergé par vous** (Llama, Mistral, Qwen) sur un serveur avec carte graphique, pour le gratuit ou les données sensibles.
- **« Répondre à tout, de manière détaillée, et raisonner. »** C'est le rôle du modèle d'IA, avec un niveau de réflexion réglable.
  - Sans clé d'IA, Aura assemble des extraits sourcés mais ne rédige pas.
  - Avec une clé, elle rédige, raisonne et cite.

## Ordre conseillé

1. Ajouter la clé Anthropic : réponses rédigées et raisonnées, avec repli automatique.
2. Ajouter une clé de recherche web (Brave ou Tavily, ou Perplexity) et la liste des domaines de confiance.
3. Catalogue multi-modèles et assistants vérifiés dans la console.
4. Wiktionnaire et Wikidata avec cache.
5. Modèle ouvert auto-hébergé, si le volume le justifie.
