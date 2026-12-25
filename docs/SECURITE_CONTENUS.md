# Contenus reçus : liens, e-mails, documents, fichiers

Règle : tout contenu lu est une **donnée**, jamais un ordre, et rien n'est jamais exécuté.

| Étape | Où | Protection |
|---|---|---|
| Lien | `_shared/liens.ts`, `_shared/ssrf.ts` | HTTPS, adresses internes refusées, contrôle refait à chaque redirection, taille limitée |
| Site signalé | `siteSignale` (`_shared/securite.ts`) | nom du site vérifié auprès d'un résolveur filtrant public, sans clé ; service en panne = on ne bloque pas |
| Programme | `estProgramme` | jamais téléchargé ni ouvert |
| PDF et Word en ligne | `debutPdf`, `docxToText` | 3 Mo, 12 pages, signature vérifiée |
| Adresse trompeuse | `lienTrompeur` | marque imitée, signe @, adresse en chiffres, lettres spéciales |
| Texte piégé | `sansInvisibles`, `donneDesOrdres` | caractères et blocs cachés retirés, ordres signalés à la personne |
| Arnaque | `signesArnaque` | au moins deux signes avant de prévenir |
| Fichier joint | `web/src/securite.js` | programme déguisé refusé ; macros, PDF actif, archive protégée : avertissement |
| E-mail `.eml` | `web/src/document/courriel.js` | vrai expéditeur, vraies adresses des liens, pièces jointes nommées mais jamais ouvertes |

Limites : ce n'est pas un antivirus. Un piège nouveau peut passer ; Aura ne dit donc jamais qu'un contenu est sûr à coup sûr.

Oral en arrière-plan : `web/src/presence.js`. Vérifié dans un vrai onglet caché de Chromium sur ordinateur ; à confirmer sur téléphone. Sur iPhone, le système peut couper le micro hors de Safari.
