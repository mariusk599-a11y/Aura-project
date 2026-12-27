# Assistant de la console

Écran « Assistant » de la console d'administration (`web/admin/assistant.js`, `_shared/assistant_console.ts`, action `assistant` d'`aura-admin`). Celui de la discussion reste à sa place ; celui-ci s’y ajoute. On lui parle ou on lui écrit. Lecture seule, sans modèle de langage.

- « Fais-moi le point » : ce qui demande une action, en nombres, avec le bouton de l'écran.
- « C'est quoi un quota ? », « Ouvre les réglages ».
- « Cherche passeport » : fiches, compétences, médias.
- « Ouvre le compte awa@exemple.com » : il demande d'abord l'accord, donné au doigt. Il montre l'inscription, l'abonnement et l'activité, jamais les conversations. Chaque accès est noté au journal ; sans trace, rien n'est montré.

Interdits, côté serveur : ouvrir un compte administrateur, lire une conversation, modifier quoi que ce soit. La console exige le rôle administrateur et le code à 6 chiffres.
À la voix, le son passe par le service de transcription du site et compte dans la part orale du jour. La réponse est lue par la voix du téléphone. Français seulement.
