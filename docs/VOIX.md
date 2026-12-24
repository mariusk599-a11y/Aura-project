# Voix d'Aura

1. **Écouter** (`web/src/micro.js`, `vad.js`) : le micro s'ouvre au toucher ; la fin de phrase est détectée après 1 s de silence (1,5 s si presque rien n'a été dit).
2. **Voix ou bruit** (`voixPresente`) : avant l'envoi, le son doit contenir une vibration de voix. Raison : sur un simple souffle, le service de transcription a inventé « Merci. » avec une fiabilité (-0,2) meilleure que pour un vrai « Merci. » (-0,4) ; aucun seuil côté serveur ne peut donc les séparer. Mesures du 24/12/2026 : 121 mots ou phrases reconnus sur 124 (voix de synthèse), 0 bruit accepté sur 121.
3. **Langue** (`_shared/ecoute.ts`) : une phrase nette fixe la langue. Sur un mot isolé, Aura réécoute dans la langue de la personne (celle du téléphone, puis celle de la conversation). La langue n'est ni affichée, ni gardée d'une conversation à l'autre.
4. **Répondre** (`web/src/oral.js`) : la réponse est lue phrase par phrase pendant qu'elle s'écrit, avec la voix de la langue de chaque phrase.

Limite connue : le service gratuit de transcription accepte un nombre limité de phrases par minute pour tout le site ; Aura réessaie une fois après 2,5 s.
