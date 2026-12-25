# Apparences d'Aura

- **Principe** : le visage change, les fonctions restent. Même page, mêmes boutons ; les apparences simplifiées rangent le reste dans « + » et dans le menu.
- **Choix** : l'administrateur seul, dans la console (« Apparence et mises à jour »), quand il le souhaite. Une mise à jour n'applique jamais un modèle.
- **Stockage** : `app_settings.apparence` = un modèle (`boule`) ou deux (`nuages+boule` : 6 h–19 h, puis 19 h–6 h, heure de l'appareil). `apparences_precedentes` garde les 20 derniers choix (privé). Lecture publique : migration 056.
- **Essai** : `localStorage.aura-apercu`, 30 minutes, visible dans ce navigateur seulement.
- **Code** : `web/src/apparences.js` (liste, mises à jour), `visage.js` (application, « + »), `decor.js` (WebGL, sans bibliothèque), fin de `style.css`.
- **Batterie** : 30 images/s au plus, arrêt hors de l'accueil et en arrière-plan, finesse réduite puis image fixe si l'appareil est lent, dégradé si pas de carte graphique, immobile si l'appareil demande moins d'animations.
- **Ajouter un modèle** : une ligne dans `APPARENCES`, sa scène, sa miniature `web/assets/apparences/<id>.webp`, une entrée dans `MISES_A_JOUR`, puis `tests/apparences.test.cjs` (il essaie toutes les fonctions dans chaque modèle).
- **Images** : planètes et Voie lactée de Solar System Scope (CC BY 4.0, d'après la NASA), réduites ; crédit dans les réglages.
- **Assistant vocal** : sphère violette dans `oral.js` (scène `vocal` de `decor.js`), commune à toutes les apparences ; elle suit le niveau de la voix et l'état (écoute, réflexion, parole). Elle est réservée à cet écran : ni accueil, ni icône.
- **Obsidienne** : voiles violets sans sphère, dessin original (`FS_OBSIDIENNE` dans `decor.js`), aucune image extérieure. Quatre raccourcis de l'accueil d'origine restent visibles, en deux colonnes ; tout le reste est dans « + » et le menu. Toujours sombre.
- **Tests en parallèle** : `PORT=4301 node tests/apparences.test.cjs boule` (un port par modèle).
