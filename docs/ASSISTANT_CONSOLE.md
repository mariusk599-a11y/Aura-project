# Assistant de la console

Écran « Assistant » de la console d'administration (`web/admin/assistant.js`, `_shared/assistant_console.ts`, action `assistant` d'`aura-admin`). Celui de la discussion reste à sa place ; celui-ci s’y ajoute. On lui parle ou on lui écrit. Les demandes simples ci-dessous sont traitées sans modèle de langage ; le reste est une conversation (`_shared/assistant_dialogue.ts`), avec les modèles gratuits d'Aura.

- « Fais-moi le point » : ce qui demande une action, en nombres, avec le bouton de l'écran.
- « C'est quoi un quota ? », « Ouvre les réglages ».
- « Cherche passeport » : fiches, compétences, médias.
- « Ouvre le compte awa@exemple.com » : il demande d'abord l'accord, donné au doigt. Il montre l'inscription, l'abonnement et l'activité, jamais les conversations. Chaque accès est noté au journal ; sans trace, rien n'est montré.

- « Corrigeons ensemble », puis « Suivant » : il montre une réponse à revoir et propose une correction, une réparation du programme ou de la classer. Chaque champ se modifie ; rien n'est enregistré sans un appui.

Une correction change ce qu'Aura répond à une question. Une panne, une lenteur ou un mot mal compris demande un changement du programme : l'assistant le note dans « À améliorer › À réparer dans le programme », il ne modifie jamais le code.

Mémoire : les échanges sont gardés 90 jours (`assistant_echanges`), propres à chaque administrateur, effaçables d'un bouton. Adresses et numéros en sont retirés, et le détail d'un compte consulté n'y entre pas.

Interdits, côté serveur : ouvrir un compte administrateur, lire ou envoyer à un modèle la conversation d'une autre personne, enregistrer sans accord. La console exige le rôle administrateur et le code à 6 chiffres.
À la voix, le son passe par le service de transcription du site et compte dans la part orale du jour. La réponse est lue par la voix du téléphone. Français seulement.
