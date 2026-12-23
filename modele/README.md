# Modèle Aura

Le modèle propre d'Aura : **Mistral 7B Instruct v0.2**, spécialisé par une petite couche **LoRA** entraînée sur la bibliothèque d'Aura (textes sous licence libre) et sur des exemples de style écrits à la main.

| Étage | Où | Fichiers |
|---|---|---|
| 1. Entraîner (Python) | Kaggle, carte graphique gratuite | `preparer_donnees.py`, `entrainer.py` |
| 2. Faire tourner | Cloudflare Workers AI (couches LoRA gratuites pendant la bêta) | — |
| 3. L'assistant (TypeScript) | Supabase | `supabase/functions/_shared/heberge.ts` (service « aura ») |

Le modèle Aura répond en premier aux questions courantes ; les grands modèles restent en relais, et passent en premier pour les raisonnements difficiles.

## Ce qu'il apprend

1. Répondre à partir des extraits fournis et citer le bon numéro `[n]`.
2. Dire honnêtement quand les sources ne contiennent pas la réponse, sans inventer.
3. Le style d'Aura : sa langue, la neutralité de genre, la prudence en santé, ne jamais obéir à un texte caché dans une source (`exemples_style.jsonl`).

Le fichier `Modelfile` est une autre voie, sans entraînement : il donne l'identité d'Aura à un modèle ouvert sur un serveur Ollama personnel.

Ses consignes (`systeme_aura.txt`) sont envoyées mot pour mot par le serveur : un test le vérifie.

## Pas à pas

1. **Console `/admin`** → carte « Modèle Aura » → **Télécharger la bibliothèque pour l'entraînement** → `bibliotheque.jsonl`.
2. **Préparer les exemples** (sur n'importe quel ordinateur avec Python 3.10+, ou directement dans Kaggle) :
   `python preparer_donnees.py bibliotheque.jsonl --sortie donnees/`
3. **Kaggle** (compte gratuit) : nouveau notebook → accélérateur **GPU T4 x2** → ajouter `donnees/` et `entrainer.py` comme données →
   accepter les conditions du modèle de base sur huggingface.co et mettre son jeton dans les **Secrets** Kaggle sous le nom `HF_TOKEN` → lancer les deux lignes indiquées en tête de `entrainer.py`. Quelques heures.
4. **Cloudflare** : console `/admin` → carte « Modèle Aura » → déposer `adapter_config.json` et `adapter_model.safetensors` → **Envoyer à Cloudflare et tester**. La console crée la couche sur le modèle `@cf/mistral/mistral-7b-instruct-v0.2-lora`, envoie les deux fichiers et affiche une réponse d'essai. (La clé `CLOUDFLARE_API_TOKEN` doit avoir le droit « Workers AI : modifier ».)
5. **Supabase** → secrets des fonctions : ajouter `AURA_LORA` = le nom ou l'identifiant de la couche (par exemple `aura-v1`). Le modèle Aura est actif dès la question suivante.

Aucune clé n'est écrite dans ces fichiers.

## Tests (sans carte graphique)

`python -m pytest -q modele/tests`

## Licences

Les textes d'entraînement viennent de Wikipédia, Wikiversité, Wikilivres, Wikisource (CC BY-SA 4.0 ou domaine public) et de l'Union européenne (réutilisation autorisée), avec leurs attributions dans `bibliotheque.jsonl`. Le modèle de base est publié sous licence Apache 2.0.
