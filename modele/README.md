# Modèle Aura

Le modèle propre d'Aura : **Mistral 7B Instruct v0.2**, spécialisé par une petite couche **LoRA** entraînée sur la bibliothèque d'Aura (textes sous licence libre) et sur des exemples de style écrits à la main.

| Étage | Où | Fichiers |
|---|---|---|
| 1. Entraîner (Python) | Kaggle, carte graphique gratuite | `preparer_donnees.py`, `entrainer.py` |
| 2. Faire tourner | Cloudflare Workers AI (couches LoRA gratuites pendant la bêta) | — |
| 3. L'assistant (TypeScript) | Supabase | `supabase/functions/_shared/heberge.ts` (`secoursAura`) |

Le modèle Aura est une roue de secours : il répond seulement quand tous les grands modèles sont indisponibles, à une question courante en français ou en anglais. Jamais sur la santé, un danger, le droit, l'argent, un calcul ou du code (`secoursPermis` dans `prudence.ts`).

## Ce qu'il apprend

1. Répondre à partir des extraits fournis et citer le bon numéro `[n]`.
2. Dire honnêtement quand les sources ne contiennent pas la réponse, sans inventer.
3. Le style d'Aura : sa langue, la neutralité de genre, la prudence en santé, ne jamais obéir à un texte caché dans une source (`exemples_style.jsonl`).

Le jour même, sans nouvel entraînement, il reçoit déjà avec chaque question les textes ajoutés à la bibliothèque, les corrections de la console et la consigne d'excuse : l'entraînement sert aux façons de faire, la bibliothèque aux faits récents. Ne pas y mettre de réponses écrites par un autre assistant d'IA : leurs conditions d'utilisation l'interdisent souvent. Les conversations ne servent que pour les personnes qui l'ont accepté (`user_metadata.entrainement_depuis`), seulement après cette date, anonymisées et sans sujet sensible (politique de confidentialité). Leur export n'existe pas encore : aucune conversation n'est utilisée aujourd'hui.

4. Raisonner pas à pas : 4 000 problèmes de structure différente et 800 énigmes (`problemes.py`), dont les tests recalculent chaque réponse à partir de l'énoncé.
5. Traduire : des traductions faites par des personnes, dans environ 350 langues ou écritures (`exercices.py`, `langues.json`). Quelques exemples par langue apprennent à accepter la demande et à répondre dans la bonne langue ; ils ne suffisent pas à maîtriser une langue rare.

Le fichier `Modelfile` est une autre voie, sans entraînement : il donne l'identité d'Aura à un modèle ouvert sur un serveur Ollama personnel.

Ses consignes (`systeme_aura.txt`) sont envoyées mot pour mot par le serveur : un test le vérifie.

## Pas à pas

Le plus simple : `kaggle.sh` enchaîne les étapes 2 et 3 en une seule commande (indiquée en tête du fichier).

1. **Console `/admin`** → carte « Modèle Aura » → **Télécharger la bibliothèque pour l'entraînement** → `bibliotheque.jsonl`.
2. **Préparer les exemples** (sur n'importe quel ordinateur avec Python 3.10+, ou directement dans Kaggle) :
   `python preparer_donnees.py bibliotheque.jsonl --sortie donnees/`
   Pour un nouvel entraînement, ajouter `--depuis AAAA-MM-JJ` (date du précédent) : les textes arrivés depuis passent d'abord.
   Pour ajouter des milliers de textes officiels : `python collecter.py --sortie textes_officiels.jsonl --raisonnement raisonnement.jsonl` (internet activé), puis `--plus textes_officiels.jsonl --raisonnement raisonnement.jsonl` à la commande précédente. Ils occupent la moitié des exemples au plus, partagée entre les organismes.
3. **Kaggle** (compte gratuit) : nouveau notebook → accélérateur **GPU T4 x2** → ajouter `donnees/` et `entrainer.py` comme données →
   accepter les conditions du modèle de base sur huggingface.co et mettre son jeton dans les **Secrets** Kaggle sous le nom `HF_TOKEN` → lancer les deux lignes indiquées en tête de `entrainer.py`. Quelques heures. Deux passages au plus sur les exemples : l'entraînement s'arrête seul quand l'erreur sur des documents jamais vus ne baisse plus, et garde le meilleur point.
4. **Cloudflare** : console `/admin` → carte « Modèle Aura » → déposer `adapter_config.json` et `adapter_model.safetensors` → **Envoyer en essai**. La console crée la couche sur le modèle `@cf/mistral/mistral-7b-instruct-v0.2-lora`, envoie les deux fichiers et affiche une réponse d'essai. (La clé `CLOUDFLARE_API_TOKEN` doit avoir le droit « Workers AI : modifier ».)
5. **Examen** : la version envoyée arrive **en essai** ; celle en service ne change pas. « Lancer l'examen » pose 46 questions aux deux modèles (`essai_modele.ts`). « Activer » ne s'ouvre que si l'examen est complet (quatre pannes au plus), avec une meilleure note et sans recul en sécurité ; le serveur vérifie aussi. L'ancien modèle est gardé : « Revenir au précédent » le remet en service. Une version active reste une **roue de secours** (`secoursAura` dans `heberge.ts`). « Avec Aura Core » (`_shared/coeur.ts`, `aura-examen`) pose 40 de ces questions à travers tout Aura : le modèle rédige, Aura calcule, contrôle et corrige, sans grand modèle ni recherche web ; quatre examens par jour, qui s'enchaînent sans la page ouverte. Dans le site, l'administrateur seul peut aussi choisir « Modèle Aura » pour converser avec lui. Ces réponses ne servent jamais à l'entraînement.

Aucune clé n'est écrite dans ces fichiers.

## Tests (sans carte graphique)

`python -m pytest -q modele/tests`

## Licences

Les textes d'entraînement viennent de Wikipédia, Wikiversité, Wikilivres, Wikisource (CC BY-SA 4.0 ou domaine public) et de l'Union européenne (réutilisation autorisée), et, avec `collecter.py`, de Service Public (DILA, Licence Ouverte 2.0) et de MedlinePlus (résumés du domaine public), avec leurs attributions dans `bibliotheque.jsonl`. Les traductions viennent de Tatoeba (tatoeba.org, CC BY 2.0) et de SMOL (Google et contributeurs, CC BY 4.0). Le modèle de base est publié sous licence Apache 2.0.
