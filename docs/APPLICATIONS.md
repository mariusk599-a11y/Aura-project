# Créer une application dans la conversation

1. **Demande** (« crée-moi une application pour ma boutique ») : `_shared/applications.ts` → `etapeApplication`.
2. **Questions** : une par une, trois au plus, propres au projet. « Vas-y » ou une demande déjà détaillée passe directement au plan.
3. **Plan** en mots simples, bouton « Construire l'application ». Rien n'est fabriqué sans accord.
4. **Fabrication**
   - *Gestion* (ventes, stock, dépenses…) : le modèle n'écrit qu'une description JSON. `web/src/creer/definition.js` la contrôle (liens, formules, boucles), `web/src/creer/application.js` fabrique la page. L'accord ne consomme aucun appel d'IA. Une description fausse est renvoyée une fois au modèle, jamais affichée.
   - *Site ou outil particulier* : code HTML écrit d'après le plan accepté. Un jeu ou un langage précis garde le parcours direct.
5. **Retouche** : « ajoute le téléphone des clients ». Les identifiants sont conservés ; une table ou un champ qui disparaît sans avoir été demandé est refusé.

**Données** : gardées sur l'appareil (`localStorage`, clé `aura.application.<uid>`), jamais envoyées au serveur. L'application tourne dans un cadre isolé, sans compte ni Internet. Le fichier téléchargé démarre vide ; sauvegarde, restauration et export CSV sont dans le menu « ⋯ ».
Le prix du jour est retenu avec chaque ligne : changer un prix ne modifie pas les ventes passées.

**Limites** : pas de comptes, de paiement ni de données partagées entre plusieurs téléphones.

Tests : `supabase/functions/tests/applications_test.ts`, `tests/application.test.cjs`.
