# Voix d'Aura

1. **Écouter** (`web/src/micro.js`, `vad.js`) : le micro s'ouvre au toucher ; la fin de phrase est détectée après 0,8 s de silence (1,2 s si presque rien n'a été dit).
2. **Voix ou bruit** (`voixPresente`) : avant l'envoi, le son doit contenir une vibration de voix. Raison : sur un simple souffle, le service de transcription a inventé « Merci. » avec une fiabilité (-0,2) meilleure que pour un vrai « Merci. » (-0,4) ; aucun seuil côté serveur ne peut donc les séparer. Mesures du 24/12/2026 : 121 mots ou phrases reconnus sur 124 (voix de synthèse), 0 bruit accepté sur 121.
3. **Langue** (`_shared/ecoute.ts`, `_shared/langue.ts`) : les mots de la personne décident, jamais le réglage de son téléphone. Aura commence en français (langue du site). Une demande (« parle-moi en français ») passe avant tout. Une langue inattendue et peu nette est réécoutée dans la langue de la conversation.
4. **Répondre** (`web/src/oral.js`) : la réponse est lue phrase par phrase pendant qu'elle s'écrit, avec la voix de la langue de chaque phrase.

5. **Vitesse** (`aura-fiches/fiches.ts`) : les recherches ont un délai total de 0,35 s à l'oral (par mots seulement) et 1,3 s à l'écrit (davantage pour une démarche officielle ou une actualité). Passé ce délai, Aura répond avec ce qu'elle sait. Le test `demo_test.ts` bloque la base 6 s et mesure le temps.
6. **Écran** : aucun texte sur le travail interne (réflexion, recherche, téléchargement, mesures du micro, méthode utilisée).

7. **Près de la base** : `supabaseRegion` (`aura.config.json`) fait tourner les réponses à Paris, à côté de la base, où que soit la personne. En cas de panne de cette région (502, 504), l'appel repart vers la plus proche. L'autorisation du navigateur est gardée 2 h (`Access-Control-Max-Age`), et les fonctions sont réveillées à l'ouverture de l'écran oral ou de la zone de saisie, sans quota.

Limites connues : Groq annonce 100 transcriptions par jour et par modèle dans son offre gratuite. Quand ses deux modèles sont saturés, la phrase passe par le même type de modèle chez Cloudflare (`aura-media-secours` dans les journaux). Le filtre de voix coupe sous 120 Hz et au-dessus de 3400 Hz, pour la détection seulement : l'enregistrement envoyé n'est pas modifié.
