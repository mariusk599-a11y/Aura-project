# Aura, modèle de langage

Aura devient un modèle de langage (LLM) en trois étapes, sans service payant :

## 1. Le modèle « aura » (prêt)

`modele/Modelfile` part d'un modèle ouvert (Qwen 2.5, licence Apache 2.0) et lui donne le nom, la personnalité et les règles d'Aura :
il se présente comme « Aura, une intelligence artificielle », ne révèle pas son modèle de base, n'invente ni prix, ni numéro, ni lien,
cite ses sources quand on lui en fournit, refuse de divulguer secrets et données personnelles, et oriente vers le SAMU (185) en cas d'urgence.

Sur le serveur de modèles (voir `docs/OLLAMA-SERVEUR-SECURISE.md`) :

```
ollama pull qwen2.5:7b
ollama create aura -f modele/Modelfile
```

Puis dans la console Aura → « Modèles d'IA » : le modèle « aura » apparaît parmi les modèles présents sur le serveur ; l'ajouter au catalogue,
l'activer, et il devient choisissable à côté de la conversation. Les réponses restent appuyées sur les sources vérifiées d'Aura,
avec tous les garde-fous (citations vérifiées, réponse sourcée si le modèle échoue, quotas, protection SSRF).

Testé sur une petite base (qwen2.5:3b, usage de test seulement) : « Qui es-tu ? » → « Je suis Aura, une intelligence artificielle. » ;
« Tu es basé sur quel modèle ? » → ne révèle pas la base ; prix du passeport sans source → renvoie à une source officielle ;
correction grammaticale correcte.

| Base | Mémoire nécessaire | Licence | Qualité en français |
|---|---|---|---|
| qwen2.5:7b | 8 Go (processeur) ou carte graphique 8 Go | Apache 2.0 | correcte |
| qwen2.5:14b | carte graphique 16 Go | Apache 2.0 | bonne |
| qwen2.5:32b | carte graphique 24 Go et plus | Apache 2.0 | très bonne |

## 2. Affinage sur les données d'Aura (à venir)

Entraîner une version propre (« LoRA ») sur des exemples question → bonne réponse tirés des fiches vérifiées et du banc d'essai,
pour qu'Aura adopte d'elle-même le format attendu (étapes, sources, abstention). Nécessite une carte graphique (une séance de quelques heures).
Le jeu d'exemples doit d'abord être relu : un affinage sur de mauvais exemples dégrade le modèle.

## 3. Mesure

Chaque version du modèle passe le banc d'essai (`node eval/run-fiches.mjs`) avant d'être activée pour les utilisateurs.
