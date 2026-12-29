# Voix d'Aura

1. **Écouter** (`web/src/ecoute.js`, `micro.js`, `vad.js`) : UN micro reste ouvert pendant toute la conversation orale. Le son est enregistré directement, sans repasser par le moteur audio ; un enregistreur prêt d'avance garde le début de la phrase. Fin de phrase : 0,8 s de silence (1,2 s si presque rien n'a été dit). Avant le 24/12/2026, le micro était rouvert à chaque phrase et coupé pendant qu'Aura réfléchissait ou parlait. Mesure (Whisper large-v3-turbo, 7 phrases, 2 voix de synthèse) : 1 % de mots faux sur la phrase entière, 7 % si 0,2 s manque au début, 17 % si 0,4 s manque ; bruit moyen 4 %, son de téléphone 1 %.
   - **Tour de parole** (`oral.js`, `repondre`) : une voix entendue fait taire Aura aussitôt. Ce qui a été dit décide ensuite : bruit, « hm », « d'accord » ou écho → elle redit sa phrase ; « attends », « stop » → elle écoute ; autre chose → nouvelle réponse, avec ce que la personne avait entendu (`interrompu`). Si Aura n'avait encore rien dit, la suite complète la phrase et remplace la première moitié (`remplace`).
   - **Écho** : le micro est pris tel quel sur tous les appareils (l'anti-écho peut abîmer les mots) ; Aura apprend un niveau d'écho appris pendant les 2,5 premières secondes où Aura parle ; il faut parler 1,7 fois plus fort. Une transcription qui répète Aura est jetée ; après cinq fois, ou si le micro devient muet parce qu'Aura parle, il est fermé pendant qu'elle parle (ancien fonctionnement : on ne peut alors plus l'interrompre).
   - **Aucun bouton** pour couper Aura ou le micro (demande du 24/12/2026) : parler suffit. Restent le ton et la croix pour quitter. Après trois minutes sans un mot, le micro se ferme ; toucher le cercle reprend.
   - **Quand ne pas répondre** : « attends », un « hm » ou « bien sûr » hors question, un début de phrase (« ah, tu sais… ») ; la suite est attendue et ajoutée.
   - **Son brut** : la réduction de bruit du navigateur est désactivée, car des études la trouvent nuisible à la transcription (arXiv 2512.17562, 2603.04710, prépublications). Les fiabilités sont journalisées sans le texte (`aura-ecoute`).
   - **Noms locaux** : une courte liste (`NOMS_LOCAUX`) aide à écrire Bouaké, Yopougon, etc.
2. **Voix ou bruit** (`voixPresente`) : avant l'envoi, le son doit contenir une vibration de voix. Raison : sur un simple souffle, le service de transcription a inventé « Merci. » avec une fiabilité (-0,2) meilleure que pour un vrai « Merci. » (-0,4) ; aucun seuil côté serveur ne peut donc les séparer. Mesures du 24/12/2026 : 121 mots ou phrases reconnus sur 124 (voix de synthèse), 0 bruit accepté sur 121.
3. **Langue** (`_shared/ecoute.ts`, `_shared/langue.ts`) : les mots de la personne décident, jamais le réglage de son téléphone. Aura commence en français (langue du site). Une demande (« parle-moi en français ») passe avant tout. Une langue inattendue et peu nette est réécoutée dans la langue de la conversation.
4. **Répondre** (`web/src/oral.js`) : la réponse est lue phrase par phrase pendant qu'elle s'écrit, avec la voix de la langue de chaque phrase.

5. **Vitesse** (`aura-fiches/fiches.ts`) : les recherches ont un délai total de 0,35 s à l'oral (par mots seulement) et 1,3 s à l'écrit (davantage pour une démarche officielle ou une actualité). Passé ce délai, Aura répond avec ce qu'elle sait. Le test `demo_test.ts` bloque la base 6 s et mesure le temps.
6. **Écran** : aucun texte sur le travail interne (réflexion, recherche, téléchargement, mesures du micro, méthode utilisée).

7. **Près de la base** : `supabaseRegion` (`aura.config.json`) fait tourner les réponses à Paris, à côté de la base, où que soit la personne. En cas de panne de cette région (502, 504), l'appel repart vers la plus proche. L'autorisation du navigateur est gardée 2 h (`Access-Control-Max-Age`), et les fonctions sont réveillées à l'ouverture de l'écran oral ou de la zone de saisie, sans quota.

Limites connues : Groq annonce 100 transcriptions par jour et par modèle dans son offre gratuite. Quand ses deux modèles sont saturés, la phrase passe par le même type de modèle chez Cloudflare (`aura-media-secours` dans les journaux). Le filtre de voix coupe sous 120 Hz et au-dessus de 3400 Hz, pour la détection seulement : l'enregistrement envoyé n'est pas modifié.

## Voix du monde

L'écran « Voix » montre d'abord les voix de la langue de la conversation (Côte d'Ivoire, puis France, puis les autres pays), ensuite celles du reste du monde par continent. La langue parlée reste automatique : choisir une voix hindi veut dire « quand Aura parle hindi, elle prend cette voix ». Le bouton ▶ fait entendre une voix sans la choisir. La vitesse va de 0,7 à 1,5 (`aura-vitesse`).

Deux sortes de voix : celles du téléphone, dont la liste dépend de l'appareil, et les voix naturelles Piper (`web/src/voix.js`), téléchargées une fois (63 à 77 Mo) depuis le catalogue officiel `rhasspy/piper-voices`, à une version fixe (`web/voix/worker.js`).

**Licences, d'après la fiche de chaque voix.**
- Domaine public, CC0, CC BY, CC BY-SA, Apache 2.0, MIT ou Unlicense : toutes, sauf les suivantes. Les licences CC BY et CC BY-SA demandent de citer les auteurs : le catalogue et ses fiches (`MODEL_CARD`) sont sur https://huggingface.co/rhasspy/piper-voices.
- AGPL v3 : `fr_FR-tom`.
- **À régler avant une offre payante** : `tr_TR-dfki` (usage non commercial) ; `zh_CN-huayan`, `sw_CD-lanfrica` (licence non précisée) ; `hi_IN-rohan` (licence de l'IIT Madras, document inaccessible le 24/12/2026).
- Retirées le 24/12/2026 et remplacées (`REMPLACEES`) : `en_US-hfc_female`, `en_US-ryan` (non commercial), `ar_JO-kareem`, `ru_RU-irina` (licence non précisée), `it_IT-riccardo` (absente du catalogue officiel), `nl_NL-mls` (incompréhensible au contrôle).

**Absences connues** : pas de voix naturelle pour l'Océanie, ni pour le japonais, le coréen, le thaï, l'hébreu et l'indonésien (licence non commerciale ou écriture non prise en charge par le moteur). Les voix du téléphone les couvrent quand elles sont installées. Aucune voix naturelle n'a l'accent ivoirien.

**Contrôle** : chaque voix a été fabriquée dans Chromium, puis transcrite par Whisper large-v3-turbo pour vérifier la langue et les mots. Cela ne juge pas la beauté de la voix : seule une personne qui parle la langue le peut.

**Moteur** : le phonémiseur (18 Mo) est chargé une seule fois par ouverture, puis lu en mémoire. La bibliothèque le redemandait à chaque phrase, et la protection de Vercel finissait par répondre 403 (constaté sur le vrai site le 24/12/2026).

## Diagnostic du 24/12/2026 (essai réel, 11 échanges)
| Défaut constaté | Cause | Correction |
|---|---|---|
| Réponses banales | 10 réponses sur 11 par le plus petit modèle : chaque grand modèle gratuit de Groq est limité à 100 demandes par jour et 8 000 jetons par minute | Consignes orales courtes (`systemOral`), historique réduit, grand modèle de Cloudflare essayé avant le petit (3,5 s au plus) ; quota restant journalisé (`aura-quota`) |
| « Bonjour ! » en pleine conversation, vous puis tu | Consignes d'accueil sans l'échange en cours | `filOral` : échange commencé, tutoiement constant |
| Mêmes questions et mêmes conseils répétés | Rien ne lui rappelait ce qu'elle avait déjà demandé | Questions déjà posées rappelées à chaque réponse |
| Cours sur React au lieu d'aider | Demande de création traitée comme une question technique | Dire oui, demander l'usage ou proposer une première version |
| Réponse à « Déjà… » ou à une phrase coupée | Fin de phrase jugée au silence seulement | `amorce`, `inachevee` (langues.js) |

## Amélioration du 29/12/2026
| Défaut constaté | Cause | Correction |
|---|---|---|
| Réponse tardive | Une phrase déjà comprise, jugée « en suspens », attendait 4,5 s, et chaque bruit prolongeait cette attente (7 s mesurées) | `attenteSuite` (oral.js) : 0,9 s après une longue phrase, 1,8 s après une courte, 3,5 s quand il manque vraiment un mot (« aller à… ») ; un son a 1,5 s pour s'avérer être une voix, puis il ne fait plus attendre. Si la personne reprend, sa suite est ajoutée |
| Salut tardif | 3,5 s de silence avant le salut | 1,8 s (`SALUT_MS`) |
| Mots mal compris | Une phrase peu nette n'était entendue que par un modèle | L'autre modèle réécoute (`deuxEcoutes`, 3 s au plus) ; la version la plus sûre est gardée et l'autre part avec la question (`autre_ecoute`) |
| Assistant peu compétent | À l'oral, tous les savoir-faire étaient écartés, sauf les alertes de danger | Deux savoir-faire au plus par demande (`PLACE_VOIX`, `MAX_VOIX` dans `conseils.ts`) ; un danger passe seul et d'abord |

La seconde écoute ne part que pour une phrase peu nette : elle compte dans le quota gratuit de l'autre modèle. Le journal `aura-ecoute` indique seulement si elle a eu lieu (`relue`), jamais le texte. Reste à confirmer : l'effet réel sur un vrai téléphone.
