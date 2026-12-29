# Apparences d'Aura

- **Principe** : une seule architecture. Tous les modèles ont le même accueil (« Bonjour. Comment puis-je vous aider ? »), le même menu et les mêmes pages ; seul le style change (couleurs, écriture, formes, décor). Les fonctions sont dans le menu, « + » et les réglages, jamais étalées sur l'accueil. L'ancien accueil (`actuelle`) reste une page de secours, plus proposée dans la console.
- **Trois modèles** (28/12/2026) : Épuré, Dans la sphère, Météo réelle. Les autres n'étaient que des variantes : un ancien choix ouvre le modèle dont il venait (`RETIRES`). Les couleurs de la page simple se règlent dans l'Atelier.
- **Cinq nouveaux styles** (29/12/2026) : `claire`, `feuille`, `azur`, `soleil`, `messagerie`, en clair et en sombre. Couleurs, écriture et logo : fin de `style.css`. Dans les trois styles à feuille, `--fond` est le fond de couleur, `--encre-fond` son texte, `--mot` le mot en couleur ; `--bg` reste la feuille claire, donc toutes les pages gardent leurs contrastes. `accueil` (dans `apparences.js`) donne la grande phrase selon l'heure. Une question de 110 signes au plus reçoit la classe `court` et devient un titre. Écritures Figtree et Bricolage Grotesque (licence OFL), servies par Aura.
- **Mouvement** (`web/src/mouvement.js`, fin de `style.css`) : dans `claire`, `feuille` et `azur`, la question s'envole de la zone d'écriture, la réponse monte et passe par-dessus son titre, la question reste lisible en haut plus bas dans la réponse. Chaque effet répond à un geste ; tout s'arrête si l'appareil demande moins d'animations.
- **Rangées de cartes** (`web/src/rangees.js`) : trois titres « Option 1 », « Idée 2 »… qui se suivent deviennent des cartes côte à côte. La carte la plus proche du centre grandit et prend la couleur ; seule la personne les fait défiler. Des étapes, du code ou un tableau restent un texte normal ; la copie, l'écoute et le partage gardent le texte entier.
- **Choix** : l'administrateur seul, dans la console (« Apparence et mises à jour »), quand il le souhaite. Une mise à jour n'applique jamais un modèle.
- **Stockage** : `app_settings.apparence` = un modèle (`boule`) ou deux (`meteo+boule` : 6 h–19 h, puis 19 h–6 h, heure de l'appareil). `apparences_precedentes` garde les 20 derniers choix (privé). Lecture publique : migration 056.
- **Essai** : `localStorage.aura-apercu`, 30 minutes, visible dans ce navigateur seulement.
- **Code** : `web/src/apparences.js` (liste, mises à jour), `visage.js` (application, « + »), `decor.js` (WebGL, sans bibliothèque), fin de `style.css`.
- **Au choix de la personne** (Réglages) : « Travail affiché à part » (`aura-travail`) et « Étapes d'Aura » (`aura-etapes`), éteints au départ.
- **Lecture** : la sélection reste dans son message (`contenirSelection`), l'écran ne suit la réponse que si la personne est tout en bas (`defil`), deux flèches à droite, zone d'écriture réduite en remontant (`compacter`). Test : `node tests/lecture.test.cjs`.
- **Batterie** : 30 images/s au plus sur l'accueil, 16 pendant une conversation (le décor reste vivant), arrêt derrière une page ou en arrière-plan, finesse réduite puis repos de 15 s et plus si l'appareil est lent (il repart ensuite), dégradé si pas de carte graphique, immobile si l'appareil demande moins d'animations.
- **Ajouter un modèle** : une ligne dans `APPARENCES`, sa scène, sa miniature `web/assets/apparences/<id>.webp`, une entrée dans `MISES_A_JOUR`, puis `tests/apparences.test.cjs` (il essaie toutes les fonctions dans chaque modèle).
- **Images** : planètes et Voie lactée de Solar System Scope (CC BY 4.0, d'après la NASA), réduites ; crédit dans les réglages.
- **Assistant vocal** : sphère violette dans `oral.js` (scène `vocal` de `decor.js`), commune à toutes les apparences ; elle suit le niveau de la voix et l'état (écoute, réflexion, parole). Elle est réservée à cet écran : ni accueil, ni icône.
- **Tests en parallèle** : `PORT=4301 node tests/apparences.test.cjs boule` (un port par modèle).
- **Météo réelle** : `meteo`, ciel qui suit l'heure, avec nuages, grisaille, pluie, neige, brouillard ou orage. La ville vient du fuseau horaire de l'appareil ou du choix de la personne (`localStorage.aura-ville`) ; jamais de GPS. Relevé : `aura-fiches` `{ meteo: ville }` → `cielDe` (`_shared/meteo.ts`, Open-Meteo, 20 min gardées par ville sur le serveur, 25 min sur l'appareil). Sans relevé, le ciel suit seulement l'heure. Open-Meteo est gratuit pour un usage non commercial : à revoir avant une offre payante.
- **L'Établi** (`etabli` crème, `etabli-gris`) : `web/src/etabli.js`. Mêmes couleurs dans la console. Le travail choisi reste dans sa réponse (même élément, mêmes boutons) et s'affiche à part par position fixe : en haut sur téléphone, à droite sur grand écran. Nouveau type de travail = une ligne dans `TRAVAUX`.
- **Modèles retirés** : `nuages`, `aube`, `ciel` (28 décembre 2026). Un ancien choix enregistré ouvre `meteo` (`RETIRES` dans `apparences.js`).

## Atelier des formats

Console, rubrique « Atelier des formats » (`web/admin/atelier.js`). Il règle la présentation d'Aura, jamais ses réponses.

- **Recettes** : `web/src/formats.js`. Un modèle = une ligne dans `FORMATS` (couleurs et réglages de style) et sa miniature dans `web/assets/apparences`. L'architecture commune est `COMMUN` : `normaliser` l'impose, même à un ancien format enregistré. `etat` : `disponible`, `experimentation` ou `preparation` ; seuls les disponibles peuvent être appliqués.
- **Brouillon** : clé `apparence_formats` de `app_settings`, absente de la règle de lecture publique. Les 15 dernières versions restent disponibles.
- **Essai** : ce navigateur seulement, 30 minutes. L'aperçu de la console est la vraie page dans un cadre (`web/src/cadre.js`), avec des données d'exemple et sans connexion.
- **Publication** : clé `apparence`, après confirmation. Un format personnalisé est publié avec tous ses réglages ; les 20 publications précédentes peuvent être remises.
- **Retour à une ancienne version du code** : remettre d'abord un modèle simple en ligne, car l'ancien site ne sait pas lire un format personnalisé (il montre alors l'apparence d'origine).

## Espace de travail

Pages communes aux trois modèles : `web/src/espace.js`.

- **Recherche** : quatre types. Chacun écrit une vraie demande dans une nouvelle discussion et règle internet et fichiers pour ce seul message. Le plan d'une recherche détaillée vient de `taches.donnees.plan`.
- **Projets** : objectif, étapes, décisions, documents. Étapes (genre `tache`) et décisions dans `projet_elements` (migration 079, à appliquer **avant** la mise en ligne). L'avancement est la part des étapes faites. `consigneProjet` transmet à Aura au plus dix étapes restantes et dix décisions, comme des données et jamais comme des ordres.
- **Test** : `node tests/espace.test.cjs`.
- **Rédiger un document** : `web/src/rapports.js`. Sept modèles (activité, intervention, réunion, incident, quart, note, courrier) faits sur l'appareil, sans IA. Un champ vide est absent du document et signalé. Les actions d'un compte rendu peuvent devenir des étapes du projet. Test : `node tests/rapports.test.cjs`.

### Suivi d'exploitation (`web/src/exploitation.js`, migration 080)
Un site est un projet. La personne écrit ses paramètres et leurs limites ; Aura n'en propose aucune. Relevés à la main ou importés (CSV, Excel), courbe, Excel, rapport de quart prérempli.
Lecture et comparaison de chiffres seulement : aucune connexion aux automates, aucune commande d'équipement, aucune alarme en continu. Aucun modèle d'IA n'est appelé.
Un relevé ne se modifie pas : il se supprime et se refait. Deux relevés du même paramètre à la même heure : le premier est gardé et la personne est prévenue.

### Installer Aura (`web/manifest.webmanifest`, `web/src/installer.js`)
Le navigateur propose lui-même l'installation. Le bouton des Réglages n'apparaît que si elle est possible. Icônes : `web/assets/icones/`.

## Zone d'écriture, Excel et entrée en matière
- La zone d'écriture tient sur une ligne tant que le texte y tient (`autosize`, classe `ligne`), puis grandit. Au téléphone, une ligne : le choix du modèle est dans « + ».
- Excel n'est pas affiché sous les tableaux : « mets-le en Excel » (`tableauEnExcel`, tableau repris tel quel) ou le menu « ⋯ » de la réponse.
- `_shared/salut.ts` : pas de « Salut ! » avant une réponse quand la personne n'a pas salué.

## Images et vidéos en grand

Un appui sur une image (créée, trouvée ou envoyée) ou sur une vidéo envoyée l'ouvre en plein écran (`web/src/visionneuse.js`) : deux doigts ou un double appui pour zoomer, un glissement pour passer à la suivante, une flèche pour la garder. Une image garde sa forme dans la discussion.

Quand Aura a décrit plusieurs idées et que la personne veut les voir, elle crée une image distincte par idée, avec son nom (`idees` dans `_shared/medias.ts`, `variantes` dans `_shared/images.ts`).
