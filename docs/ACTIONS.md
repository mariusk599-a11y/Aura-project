# Ce qu'Aura peut faire : trois niveaux

| Niveau | Actions |
|---|---|
| Seule | chercher, lire, écrire, calculer, créer fichiers et images |
| Après accord | programmer une tâche ou un rappel (Premium ou administrateur), envoyer un e-mail (administrateur) |
| Jamais | payer, publier, supprimer des données, contourner une protection |

## Déroulement pour l'administrateur
1. Le serveur (`_shared/actions_admin.ts`) reconnaît la demande, sans modèle, et vérifie le rôle.
2. L'action est enregistrée comme **proposée** (table `actions_admin`, migration `070_actions_admin.sql`) et montrée en entier.
3. Tout se passe dans la conversation : « oui » juste après la proposition, « non » pour annuler. Un e-mail peut être corrigé avant (« plus court », « change l'objet »). « Oui, avec réponses » donne aussi l'adresse de l'administrateur au destinataire. Les choix sont des boutons sous la réponse (`web/src/choix.js`). Un modèle peut écrire le texte, jamais choisir le destinataire ni envoyer.
4. `aura_action_prendre` réserve l'action : une seule exécution, dans la journée. L'exécuteur refuse tout outil `modifie` sans administrateur et confirmation.
5. Le résultat est vrai : fait (avec la référence du service), refusé, ou inconnu si le service n'a pas répondu.

Limites : une personne par e-mail, sans pièce jointe, 20 e-mails par jour. « Remis au service d'envoi » ne prouve pas que le message est lu, ni qu'il a évité les indésirables. Demandes comprises en français seulement. La confirmation repose sur la session ouverte dans l'application : verrouiller son téléphone.

Tests : `actions_admin_test.ts`, `db.test.mjs`.
