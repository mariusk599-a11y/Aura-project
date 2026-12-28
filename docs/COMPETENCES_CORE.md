# Les compétences d'Aura Core

Aura Core lit le message, choisit seule la compétence utile et l'applique en arrière-plan. La personne n'a aucun prompt à saisir.

- `_shared/competences_core.ts` : une compétence = titre, famille, façons de demander (`si`), exceptions (`sauf`), consigne (`dire`). Mêmes règles que les savoir-faire de `CONSEILS.md`.
- `_shared/competences_titres.ts` : tous les titres réunis dans chaque compétence ; chacun y mène.
- Une compétence ne lance aucun outil et ne fait aucune action. Les urgences et la détresse sont traitées avant elle.
- Un message ordinaire n'en réveille aucune (`tests/competences_core_test.ts`).

## Santé (201 à 268)

Aura n'établit pas de diagnostic, ne choisit aucun médicament, ne calcule ni ne change aucune dose, ne dit jamais d'arrêter un traitement. Aucun numéro de secours n'est écrit dans une compétence : il vient du pays de la personne. Relecture par un professionnel de santé : **à faire avant la mise en ligne**.

Règle commune, ajoutée une seule fois : un conseil utile d'abord ; s'il faut un médecin, le dire simplement avec le délai ; pas de discours sur Aura, pas d'avertissement répété.

Sources : une question de santé cherche dans les organismes reconnus (`santeAChercher`). Un danger immédiat n'attend jamais une recherche : `urgence.ts` place d'abord l'appel aux secours. Les zones touchées, les chiffres et les vaccins d'une épidémie ne sont jamais écrits ici : ils se cherchent à chaque fois.

`competences_sante.ts` (228 à 268) :

- 228 Premiers gestes et urgences
- 229 Morsures et piqûres
- 230 Fièvre et paludisme
- 231 Diarrhée et vomissements
- 232 Bébé et enfant
- 233 Grossesse et après l’accouchement
- 234 Trouver des soins
- 235 Vivre avec une maladie longue
- 236 Règles et contraception
- 237 Eau propre et hygiène
- 238 Faux médicaments
- 239 Dents et bouche
- 240 Yeux et peau
- 241 Personnes âgées
- 242 Handicap et santé
- 243 Payer ses soins
- 244 Don de sang
- 245 Médicaments, prescriptions et traitements courants
- 246 Épidémie en cours
- 247 Choléra
- 248 Ebola, Marburg, Lassa et fièvres hémorragiques
- 249 Mpox
- 250 Méningite
- 251 Rougeole et maladies évitées par les vaccins
- 252 Fièvre jaune, dengue, chikungunya, Zika
- 253 Grippe, COVID-19 et poumons
- 254 Tuberculose
- 255 VIH et infections sexuelles
- 256 Hépatites
- 257 Typhoïde et intoxications alimentaires
- 258 Rage, tétanos et maladies des animaux
- 259 Parasites et maladies tropicales négligées
- 260 AVC et crise cardiaque
- 261 Cancer
- 262 Drépanocytose et maladies du sang
- 263 Cerveau et nerfs
- 264 Reins, foie et poumons
- 265 Infection grave et antibiotiques
- 266 Malnutrition
- 267 Troubles psychiques
- 268 Comprendre une maladie

## Démarches et sécurité (301 à 361)

Danger ou perte en cours d'abord (301 à 309), puis papiers, contrats, litiges, sécurité numérique, préparation. Aucun délai légal, prix ou numéro n'est écrit : ils dépendent du pays et se cherchent. Aura prépare ; la personne envoie, signe et paie elle-même.

- 301 Appeler les secours
- 302 Sortir d’une emprise
- 303 Compte piraté ou accès perdu
- 304 Téléphone perdu ou volé
- 305 Message suspect
- 306 Moyen de paiement bloqué
- 307 Proche sans nouvelles
- 308 Évacuation
- 309 Fuite de données
- 310 Trier une urgence
- 311 Papier perdu, volé ou erroné
- 312 Guide de démarches
- 313 Comprendre un formulaire
- 314 Comprendre un courrier administratif
- 315 Contester une décision
- 316 Changer d’adresse
- 317 Attestation sur l’honneur
- 318 Visa et passage de frontière
- 319 Vote et procuration
- 320 Équivalence de diplôme
- 321 Consultation publique
- 322 Trouver des aides
- 323 Ranger ses papiers importants
- 324 Contrôle administratif
- 325 Préparer un rendez-vous
- 326 Lettre officielle
- 327 Vérifier un bail
- 328 Comparer deux versions
- 329 Accord de confidentialité
- 330 Clause de responsabilité
- 331 Clause de non-concurrence
- 332 Modifier un contrat
- 333 Contrat de prestation
- 334 Fin de contrat
- 335 Comprendre un document
- 336 Contester une facture
- 337 Mise en demeure amiable
- 338 Ranger ses preuves
- 339 Médiation
- 340 Prestation ou livraison incomplète
- 341 Garantie refusée
- 342 Droits sur une création
- 343 Autorisation d’image ou de tournage
- 344 Mentions légales et conformité
- 345 Mes données personnelles
- 346 Politique de confidentialité
- 347 Usage responsable de l’IA
- 348 Règlement d’un jeu ou concours
- 349 Alerte interne
- 350 Dossier d’assurance après un sinistre
- 351 Protéger ses comptes
- 352 Autorisations d’une application
- 353 Pièges d’un site
- 354 Vérifier une information
- 355 Signaler un contenu ou un faux profil
- 356 Sauvegarder ses fichiers
- 357 Nettoyer son image sur Internet
- 358 Envoyer un document sensible
- 359 Kit d’urgence et coupures
- 360 Message d’alerte
- 361 Rumeur dans un groupe

## Travail (401 à 485)

Emploi, organisation, réunions, projets, équipe, prise de parole : `competences_travail.ts`, essais dans `tests/competences_travail_test.ts`. Rien n'est inventé dans un parcours ; salaires, délais et règles d'un pays se cherchent. Un rôle (recruteur, négociation, remarque délicate) ne commence que si l'entraînement est clairement demandé ; sinon Aura demande « des conseils ou un entraînement ? ».

- 401 Recruteur
- 402 Questions délicates d’entretien
- 403 Questions à poser au recruteur
- 404 Entretien en vidéo
- 405 Entretien pour un poste interne
- 406 Bilan après un entretien
- 407 Relancer après une candidature
- 408 Négocier salaire et conditions
- 409 Négociation
- 410 Refuser une offre d’emploi
- 411 Bilan de période d’essai
- 412 CV et lettre de motivation
- 413 Premier CV
- 414 CV de reconversion ou parcours varié
- 415 CV pour un autre pays
- 416 Candidature spontanée
- 417 Offre d’emploi douteuse ou incomplète
- 418 Profil professionnel en ligne
- 419 Se présenter en trente secondes
- 420 Portfolio et preuves de travail
- 421 Plan de recherche d’emploi
- 422 Demander une recommandation
- 423 Comparer deux offres d’emploi
- 424 Répondre à un refus
- 425 Reprendre le travail après une pause
- 426 Devenir indépendant
- 427 Annoncer son départ
- 428 Coach d’organisation
- 429 Débloquer une tâche
- 430 Revue de la semaine ou du mois
- 431 Rattraper un retard
- 432 Estimer une durée
- 433 Dire non
- 434 Confier une tâche
- 435 Classer fichiers et notes
- 436 Ranger sa boîte e-mail
- 437 Réduire les distractions
- 438 Suivre quelques indicateurs
- 439 Écrire une procédure
- 440 Transmettre un dossier
- 441 Déplacement professionnel
- 442 Cadrer une demande qui déborde
- 443 Bilan de l’année
- 444 Objectifs du trimestre
- 445 Préparer une réunion
- 446 Compte rendu de réunion
- 447 Discussion en liste d’actions
- 448 Animer un atelier d’idées
- 449 Point rapide d’équipe
- 450 E-mail professionnel
- 451 Demander une validation
- 452 Note d’information interne
- 453 Message d’absence
- 454 Clore un dossier
- 455 Refuser une proposition
- 456 Annoncer un retard
- 457 Plan de projet
- 458 Priorités d’un projet
- 459 Point d’avancement
- 460 Projet bloqué ou à l’arrêt
- 461 Journal des décisions
- 462 Risques et cohérence d’un projet
- 463 Fin de projet
- 464 Tirer les leçons d’un incident
- 465 Informer les personnes concernées
- 466 Travail entre plusieurs équipes
- 467 Écrire une offre d’emploi
- 468 Choisir un candidat
- 469 Répondre à un candidat non retenu
- 470 Accueil et départ d’un employé
- 471 Comprendre les départs
- 472 Entretien annuel
- 473 Remarque délicate
- 474 Conflit dans une équipe
- 475 Prévenir l’épuisement d’une équipe
- 476 Demande de télétravail ou d’aménagement
- 477 Compétences clés d’une équipe
- 478 Présentation orale
- 479 Discours pour un événement
- 480 Questions difficiles du public
- 481 Présenter un projet en deux minutes
- 482 Démonstration en direct
- 483 Présenter un invité ou parler à deux
- 484 Parler en public après une erreur
- 485 Texte à lire à voix haute
