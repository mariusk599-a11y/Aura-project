# Banc d'essai d'Aura Core

Il mesure ce qu'Aura Core apporte à un modèle : mêmes questions, même modèle, trois configurations.

| Configuration | Contenu |
|---|---|
| A | Le modèle seul, avec la consigne générale |
| B | A, plus Aura Core : compréhension, plan, calcul, contrôle, correction |
| C | B, plus les compétences, la bibliothèque, l'encyclopédie et les actualités |

- **Modèle** : imposé à chaque étape, sans remplaçant. S'il ne répond pas, l'examen s'arrête ; ce n'est pas une faute.
- **Web** : coupé partout, pour garder les recherches des visiteurs.
- **Questions** : gardées dans la base (`app_settings`, clé `banc_questions`), jamais dans ce dépôt, jamais pour l'entraînement.
- **Note** : règles fixes écrites avec les questions, sans IA. Les questions marquées `relire` sont aussi lues par une personne.
- **Rythme** : une question par minute, 30 réponses par 24 heures au départ, 60 au plus. Trois passages, chacun dans un ordre différent.
- **Accès** : serveur seulement. Un visiteur ne peut pas choisir une configuration.
- **Traces** : un compte invité par question, effacé aussitôt. Résultats sous `banc_aura_1` à `banc_aura_3`.

Commandes, envoyées à `aura-examen` avec le secret du serveur :

```json
{"banc": {"passage": 1, "modele": {"fournisseur": "groq", "modele": "openai/gpt-oss-120b"}}}
{"banc": {"passage": 1}}
{"banc": {"passage": 1, "bilan": true}}
{"banc": {"passage": 1, "arreter": true}}
```

Dans l'ordre : commencer, reprendre, lire le bilan, arrêter.
