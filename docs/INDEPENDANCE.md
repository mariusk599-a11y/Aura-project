# Aura indépendante — sans aucune clé d'API

Objectif : Aura fonctionne sans dépendre d'aucun fournisseur payant d'IA ni de recherche.

## Ce qui tourne aujourd'hui sans aucune clé

| Brique | Où elle tourne | Coût |
|---|---|---|
| Base de données, comptes, fichiers, console | Supabase (votre projet) | offre gratuite |
| Fiches vérifiées | Votre base Supabase | 0 |
| Encyclopédie | Wikipédia (libre, CC BY-SA) | 0 |
| Actualités vérifiées par recoupement | Fils RSS publics relevés par votre serveur | 0 |
| Outils (budget, lettre, cours, panne, résumé, page web) | Votre serveur et l'appareil de l'utilisateur | 0 |
| **IA de rédaction** | **Dans le navigateur de l'utilisateur** (Qwen 2.5, modèle ouvert sous licence Apache 2.0) | 0 |
| Site | Vercel (offre gratuite) | 0 |

## L'IA sur l'appareil

**Pilotage réservé à l'administrateur.** Dans la console (`/admin` → Réglages → « IA sur l'appareil des utilisateurs »), vous choisissez qui peut l'activer :
- personne ;
- administrateurs seulement (réglage par défaut, pour essayer) ;
- tous les utilisateurs.

Les utilisateurs standard ne voient qu'une option simple, « Rédaction améliorée », sans nom de modèle ni détail technique. Ces détails (modèle, taille, carte graphique ou processeur, motif d'un rejet) ne s'affichent qu'aux administrateurs.

- **Activation.** Dans Réglages → « IA sur votre appareil » : modèle Qwen 2.5 de 1,5 milliard de paramètres (environ 1 Go). Le modèle léger (0,5 milliard) a été essayé puis écarté : ses lettres étaient incohérentes et il inventait des organismes.

  Le modèle est téléchargé **une seule fois** (le Wi-Fi est conseillé), puis gardé dans le navigateur. Il fonctionne ensuite même hors connexion.
- **Matériel utilisé.** Le modèle utilise la carte graphique quand le navigateur le permet (WebGPU), sinon le processeur.
- **Indépendance.** Le moteur (ONNX Runtime) est servi par le site Aura lui-même (dossier `/ia/`), pas par un service tiers. Seuls les fichiers du modèle viennent de Hugging Face, au premier téléchargement.

### Ce qu'elle a le droit de faire (règles codées et testées)

1. **Reformuler** une réponse **à partir des extraits sourcés** (fiches, Wikipédia, actualités), en citant [n]. Les numéros de source inventés sont retirés automatiquement.
2. **Rédiger** une lettre ou corriger un texte, en laissant des champs [Nom], [Date] pour ce qu'elle ne sait pas.
3. **Résumer** un texte fourni par l'utilisateur.

### Ce qu'elle ne fait pas

- Elle ne répond pas de mémoire à une question de fait.
- Elle n'intervient pas sur les calculs, comme le budget.

Les essais l'ont montré : sans source, un petit modèle invente. Par exemple, sur la photosynthèse, il a affirmé de la « chlorophylle bleue » et de l'« air comprimé ». D'où cette règle stricte.

### Mesures réelles

| Mesure | Résultat |
|---|---|
| Matériel du test | Processeur seul, sans carte graphique |
| Chargement du modèle une fois téléchargé | ≈ 25 s |
| Lettre courte (modèle standard, Node) | ≈ 35 s |

Sur un téléphone récent avec WebGPU, c'est généralement plus rapide ; sur un téléphone ancien, plus lent.

## Étape suivante : votre propre serveur d'IA (quand vous le voudrez)

Pour des réponses de bien meilleure qualité, rédigées et raisonnées, sans clé et sans dépendre d'une entreprise :

1. **Le matériel.** Il faut un ordinateur avec une carte graphique d'au moins 8 Go de mémoire (environ 250 000 à 500 000 FCFA d'occasion), ou un serveur loué avec carte graphique.
2. **Installer Ollama** (gratuit, libre), puis un modèle ouvert. Pour le français, par exemple :
   - `ollama pull qwen2.5:7b`
   - ou `ollama pull mistral` (modèle conçu en France).
3. **Le rendre joignable** de façon sécurisée, par exemple avec Cloudflare Tunnel (gratuit).
4. **Brancher Aura dessus.** Il suffira d'ajouter une adresse (pas une clé) dans les secrets de Supabase. Aura utilisera alors votre serveur pour tous les utilisateurs, y compris les téléphones trop faibles pour l'IA locale.

Supabase prépare aussi un service d'IA hébergé pour les fonctions Edge (accès anticipé sur inscription). Il pourra remplacer l'étape 1 sans clé supplémentaire.

## Limites honnêtes

- Un modèle de 0,5 à 1,5 milliard de paramètres reste loin des grands modèles en ligne pour le raisonnement complexe. Sa valeur est d'être gratuit, privé et indépendant.
- Le premier téléchargement est lourd. Proposez-le en Wi-Fi : l'application l'indique.

## Vos modèles d'IA, sur votre serveur (catalogue de l'administrateur)

Les utilisateurs ne téléchargent rien. Vous installez les modèles **une fois** sur votre serveur, et ils les choisissent à côté de la conversation (nom seulement).

1. **Sur l'ordinateur serveur** (Windows, Mac ou Linux, allumé en permanence, 16 Go de mémoire ou plus ; une carte graphique de 8 Go ou plus rend les réponses bien plus rapides) : installez Ollama depuis ollama.com.
2. **Rendez-le joignable en https** avec Cloudflare Tunnel (gratuit), par exemple à l'adresse `https://modeles.votredomaine.com`, et protégez-le par un mot de passe : par exemple un proxy qui exige l'en-tête `Authorization: Bearer <votre mot de passe>`, ou Cloudflare Access.
3. **Console `/admin` → Modèles d'IA** : enregistrez l'adresse et le mot de passe, puis cliquez « Enregistrer et tester ».
4. **Téléchargez** les modèles voulus depuis la console (par exemple Aura Pro = `qwen2.5:7b`, Aura Mistral = `mistral`). Donnez-leur un nom affiché, cochez « Proposé », puis enregistrez.
5. Les utilisateurs voient alors un menu de choix à côté de la zone de saisie. Ils ne peuvent ni télécharger ni supprimer un modèle.

Garanties :
- chaque réponse s'appuie d'abord sur les sources vérifiées (fiches, Wikipédia, actualités recoupées) ;
- tout nom ou chiffre absent des sources est signalé « À vérifier » ;
- si votre serveur est éteint, Aura donne la réponse sourcée sans IA.
