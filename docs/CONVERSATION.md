# Conversation : lire, copier, tout télécharger

- **Afficher plus / moins** (`main.js`, `surveillerLongueur`, `plier`) : mon message est replié au-delà de 260 px ; une réponse de plus de 900 px peut l'être, mais une réponse neuve reste ouverte. À la réouverture, les longues réponses sont repliées sauf la dernière. Une réponse avec image, film, musique ou objet 3D reste entière.
- **Sous une réponse** : une seule ligne d'icônes (copier, partager, écouter, avis, tout télécharger sur la dernière réponse, « ⋯ »). « ⋯ » ouvre Garder, Word, PDF, ZIP, copie et téléchargement de toute la conversation. Mon message se copie d'un appui.
- **Zone d'écriture** : texte sur toute la largeur, boutons dessous.
- **Archive** (`tout.js`) : Word, PDF (si l'écriture le permet), texte, puis `Vos fichiers`, `Images`, `Vidéos`, `Documents` (Excel, PowerPoint), `Musiques`, `Objets 3D`, `Codes`. Fabriquée sur l'appareil, 300 Mo au plus.
- **Limites dites à la personne** : les fichiers envoyés lors d'une visite précédente et les vidéos ne sont pas gardés sur le serveur, donc absents de l'archive.
- **Test** : `tests/tout-telecharger.test.cjs` ouvre vraiment l'archive.
- **Conversation orale partout** (`oral.js`) : plein écran, ou barre au-dessus de la zone d'écriture (`placer`) ; la barre passe devant les panneaux (`flotter`). La taille choisie est retenue. Une question écrite pendant l'oral reçoit une réponse écrite et fait taire la voix ; le brouillon n'est jamais effacé.
- **Autre application au premier plan** : la mesure du son suit une horloge dans un « worker » (`horloge`, `ecoute.js`), car le téléphone ralentit les minuteries ordinaires. Micro fermé après 10 min de silence (3 min à l'écran), reprise au retour. Limite : le téléphone peut fermer la page ; un site ne peut pas s'afficher par-dessus les autres applications.
