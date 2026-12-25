# Conversation : lire, copier, tout télécharger

- **Afficher plus / moins** (`main.js`, `surveillerLongueur`, `plier`) : mon message est replié au-delà de 260 px ; une réponse de plus de 900 px peut l'être, mais une réponse neuve reste ouverte. À la réouverture, les longues réponses sont repliées sauf la dernière. Une réponse avec image, film, musique ou objet 3D reste entière.
- **Sous la conversation** (`#finFil`) : « Copier la conversation » et « Tout télécharger ». Le second existe aussi dans le volet de partage et depuis le menu.
- **Archive** (`tout.js`) : Word, PDF (si l'écriture le permet), texte, puis `Vos fichiers`, `Images`, `Vidéos`, `Documents` (Excel, PowerPoint), `Musiques`, `Objets 3D`, `Codes`. Fabriquée sur l'appareil, 300 Mo au plus.
- **Limites dites à la personne** : les fichiers envoyés lors d'une visite précédente et les vidéos ne sont pas gardés sur le serveur, donc absents de l'archive.
- **Test** : `tests/tout-telecharger.test.cjs` ouvre vraiment l'archive.
