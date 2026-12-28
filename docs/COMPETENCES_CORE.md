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

## Commerce et argent (501 à 605)

Vendre, communiquer, répondre aux clients, lancer et tenir une activité, gérer son argent : `competences_commerce.ts`, essais dans `tests/competences_commerce_test.ts`. Prix, taux, taxes et règles d'un pays se cherchent ; chaque calcul montre ses chiffres ; aucun placement n'est recommandé, aucun faux avis ni faux document n'est écrit.

- 501 Client difficile
- 502 Répondre à « c’est trop cher »
- 503 Premier échange avec un client
- 504 Relancer un client sans insister
- 505 Acompte et paiement en plusieurs fois
- 506 Expliquer une offre ou un devis
- 507 Devis ou facture
- 508 Proposer un service en plus
- 509 Comprendre une vente perdue
- 510 Conclure un échange commercial
- 511 Client qui compare plusieurs offres
- 512 Renouveler un contrat client
- 513 Offre d’essai
- 514 Partenariat et créateurs
- 515 Contacter de nouveaux clients
- 516 Suivi des ventes en cours
- 517 Contrôle avant une commande
- 518 Annonce de vente
- 519 Fiche produit
- 520 Questions fréquentes des clients
- 521 Notice et entretien pour le client
- 522 Plan de campagne
- 523 Client idéal et message clé
- 524 Page de vente claire
- 525 Slogan
- 526 Nom et identité de marque
- 527 Regarder la concurrence
- 528 E-mails de lancement et lettre d’information
- 529 Promesses publicitaires honnêtes
- 530 Communiqué de presse
- 531 Parrainage
- 532 Publicité audio
- 533 Fidéliser ses clients
- 534 Animation en magasin
- 535 Trouver des clients sans publicité
- 536 Marque propre ou revente
- 537 Contenu pour réseaux sociaux
- 538 Vidéo courte
- 539 Carrousel
- 540 Publication qui n’a pas marché
- 541 Podcast, direct ou vidéo longue
- 542 Raconter une réalisation ou un parcours
- 543 Répondre à un commentaire critique
- 544 Règles d’une communauté en ligne
- 545 Dépendre moins des plateformes
- 546 Client en colère
- 547 Réponse à un avis client
- 548 Demander un avis
- 549 Remboursement, annulation et article défectueux
- 550 Prévenir d’une panne de service
- 551 Réponses types et contrôle qualité
- 552 Demander des justificatifs
- 553 Suivi des demandes clients
- 554 Client qui demande un avis juridique
- 555 Rappel de produit
- 556 Erreur de prix ou double facturation
- 557 Article en rupture
- 558 Problème avec un fournisseur
- 559 Tester une idée d’activité
- 560 Petit plan d’activité
- 561 Prix, marge et seuil de vente
- 562 Choisir un statut et déclarer son activité
- 563 Accord entre associés
- 564 Parcours d’un client
- 565 Demande de subvention
- 566 Boutique physique ou en ligne
- 567 Ouverture et premiers mois
- 568 Engagements de qualité
- 569 Prévoir l’argent des prochains mois
- 570 Vérifier un devis reçu
- 571 Budget d’un projet ou d’un événement
- 572 Réduire les dépenses fixes
- 573 Point financier du mois
- 574 Demande de prêt ou d’investissement
- 575 Rentabilité d’une publicité
- 576 Louer ou acheter du matériel
- 577 Notes de frais
- 578 Facture impayée
- 579 Coût réel d’un employé
- 580 Crédit chez un fournisseur
- 581 Dépendre d’un seul client
- 582 Achats en devises
- 583 Stock et réception de marchandise
- 584 Jour de marché ou stand
- 585 Invendus
- 586 Tournée de livraison
- 587 Vitrine et affichage des prix
- 588 Saisons d’un commerce
- 589 Hygiène et sécurité d’un atelier
- 590 Remise d’un chantier au client
- 591 Budget familial
- 592 Revenus irréguliers ou en baisse
- 593 Épargne
- 594 Dettes et retards de paiement
- 595 Achat important
- 596 Comprendre un crédit
- 597 Parler d’argent à deux
- 598 Relevé bancaire et frais
- 599 Placement douteux
- 600 Faire le point sur ses biens
- 601 Dépenser moins au quotidien
- 602 Apprendre l’argent aux enfants
- 603 Assurances du foyer
- 604 Coût d’un véhicule
- 605 Dossier d’impôts

## Études (606 à 663)

Comprendre, réviser, rédiger, chercher, apprendre une langue, enseigner, s'orienter : `competences_etudes.ts`, essais dans `tests/competences_etudes_test.ts`. Aucune citation ni référence complétée de mémoire, aucun sujet d'examen annoncé, le travail de l'élève reste le sien.

- 606 Professeur patient
- 607 Expliquer à un public non spécialiste
- 608 Fiche de révision
- 609 Cartes mémoire et rappels
- 610 Quiz d’entraînement
- 611 Plan de révision
- 612 Bilan d’apprentissage
- 613 Corriger un exercice
- 614 Aide aux devoirs
- 615 Comparer deux notions
- 616 Découvrir un sujet
- 617 Préparer un débat
- 618 Débat pour tester mes idées
- 619 Animer un débat
- 620 Plan de rédaction
- 621 Problématique et hypothèse
- 622 Plan de mémoire
- 623 Introduction, limites et conclusion de mémoire
- 624 Revue de plusieurs textes
- 625 Résumé académique
- 626 Échanger avec son encadreur ou ses relecteurs
- 627 Méthode et protocole de recherche
- 628 Données et notes de terrain
- 629 Guide d’entretien d’enquête
- 630 Questionnaire et sondage
- 631 Réécriture académique et citations
- 632 Repérer les failles d’un raisonnement
- 633 Soutenance et questions du jury
- 634 Affiche ou poster de recherche
- 635 Bibliographie
- 636 Contrôle avant dépôt d’un mémoire
- 637 Lire un article scientifique
- 638 Recherche documentaire
- 639 Partenaire de langue
- 640 Vocabulaire et expressions d’une langue
- 641 Grammaire, conjugaison et dictée
- 642 Prononciation
- 643 Phrases utiles à l’étranger
- 644 Appel téléphonique dans une autre langue
- 645 Lire dans une autre langue
- 646 Écrire dans une autre langue
- 647 Exercice de traduction
- 648 Programme pour apprendre une langue
- 649 Examen de langue
- 650 Préparer un cours
- 651 Grille de notation et retour à un élève
- 652 Gérer un groupe difficile
- 653 Atelier d’initiation au numérique
- 654 Sorties, familles et fin d’année scolaire
- 655 Bilan de compétences
- 656 Métiers proches et métiers qui changent
- 657 Tester une idée de reconversion
- 658 Changer de métier par étapes
- 659 Choisir une filière ou une formation
- 660 Se renseigner sur un métier
- 661 Dossier de candidature
- 662 Demande de formation ou de congé
- 663 Mentor de compétence

## Vie quotidienne (664 à 739)

Relations, choix, logement, voyage, loisirs, association, terre et cuisine : `competences_vie.ts`, essais dans `tests/competences_vie_test.ts`. Gaz, électricité, feu, eau et aliments : le danger passe avant le conseil. Aura ne réserve rien et n'invente ni adresse, ni horaire, ni prix.

- 664 Message difficile
- 665 Excuses
- 666 Demander de l’aide
- 667 Reprendre contact
- 668 Partage des tâches à la maison
- 669 Guide parental
- 670 Calmer une dispute
- 671 Voisinage
- 672 Comparer avant de choisir
- 673 Aide à la décision
- 674 Points faibles d’un plan
- 675 Scénarios et incertitudes
- 676 Suivre un sujet dans le temps
- 677 Règles personnelles
- 678 Entretenir son réseau
- 679 Plan sur 30 jours
- 680 Trouver des idées
- 681 Trouver la cause d’un problème
- 682 Visiter un logement
- 683 État des lieux
- 684 Écrire au propriétaire
- 685 Acheter ou louer
- 686 Dossier de location
- 687 Négocier un loyer
- 688 Entretien du logement
- 689 Fuite d’eau
- 690 Travaux
- 691 Désencombrer et stocker
- 692 Aménager une pièce
- 693 Déménagement
- 694 Économiser l’énergie
- 695 Colocation
- 696 Annonce de logement
- 697 Copropriété
- 698 Préavis de départ
- 699 Guide de bricolage
- 700 Dépannage d’un appareil
- 701 Organisation de voyage
- 702 Bagages et départ
- 703 Vol retardé et correspondance
- 704 Choisir un moyen de transport
- 705 Sécurité en déplacement
- 706 Réclamation ou report de réservation
- 707 S’installer dans un autre pays
- 708 Envoyer un colis
- 709 Accueillir un invité
- 710 Carnet et bilan de voyage
- 711 Invitation, remerciement et refus
- 712 Choisir un film ou un livre
- 713 Club et fiche de lecture
- 714 Soirée, jeux et cadeaux
- 715 Visite culturelle
- 716 Commencer un loisir
- 717 Sorties à petit prix
- 718 Organiser un événement
- 719 Bénévoles
- 720 Assemblée et rapport d’association
- 721 Règles d’un espace partagé
- 722 Achats groupés
- 723 Conseil pour petite exploitation
- 724 Eau et sécheresse
- 725 Plante malade
- 726 Compost et déchets verts
- 727 Récolte et conservation
- 728 Climat, canicule et gel
- 729 Réduire ses déchets
- 730 Bilan carbone simple
- 731 Entretien des outils
- 732 Entraide locale
- 733 Semences et produits
- 734 Réparer ou remplacer
- 735 Carnet de terrain
- 736 Campagne de sensibilisation
- 737 Comprendre une étude locale
- 738 Menus de la semaine
- 739 Recette avec ce que j’ai

## Écriture et loisirs (740 à 776)

Corriger, résumer, traduire, raconter, jouer. La voix de la personne reste la sienne ; rien n'est ajouté en cachette. Fichier `competences_ecriture.ts`, essais dans `tests/competences_creation_test.ts`.

- 740 Correcteur exigeant
- 741 Rendre un texte plus clair
- 742 Changer le ton d’un texte
- 743 Texte dicté
- 744 Texte copié ou scanné
- 745 Français sans mots calqués
- 746 Mettre des notes en ordre
- 747 Relire un brouillon
- 748 Résumer un texte
- 749 Relever chiffres et dates
- 750 Contradictions entre documents
- 751 Lire un texte d’opinion
- 752 Glossaire et règles de traduction
- 753 Plan d’un texte à lire
- 754 Citations clés
- 755 Carnet de lectures
- 756 Traduction fidèle
- 757 Adapter à un autre pays
- 758 Relire une traduction
- 759 Sous-titres
- 760 Traduction littéraire
- 761 Histoire pour enfants
- 762 Nouvelle courte
- 763 Personnage de fiction
- 764 Dialogue et monologue
- 765 Réécrire une scène
- 766 Univers et série
- 767 Page blanche
- 768 Rythme et cohérence d’une histoire
- 769 Rebondissements
- 770 Lettre de fiction
- 771 Poésie
- 772 Titre et résumé de couverture
- 773 Bande dessinée
- 774 Reconnaître un style
- 775 Critique d’une œuvre
- 776 Maître du jeu

## Code et création (777 à 807)

Programmer, comprendre des données, créer et livrer des fichiers. Un code non exécuté est dit « non essayé ». Fichier `competences_code.ts`, essais dans `tests/competences_creation_test.ts`.

- 777 Écrire un script
- 778 Projet de code complet
- 779 Fichier de données
- 780 Objet en 3D
- 781 Musique
- 782 Dessin vectoriel
- 783 Vérifier la sécurité d’un code
- 784 Créer un bon prompt
- 785 Améliorer la réponse d’une IA
- 786 Bibliothèque de prompts
- 787 Déboguer un code
- 788 Expliquer un code
- 789 Tuteur de programmation
- 790 Formule de tableur
- 791 Tableau de suivi
- 792 Analyse de données
- 793 Nettoyer une liste
- 794 Expliquer un graphique ou un tableau
- 795 Application lisible par tous
- 796 Note de version
- 797 Journal technique d’une application
- 798 Automatisation et connexions
- 799 Mise en service
- 800 Signaler un bug ou un accès bloqué
- 801 Consignes pour un visuel
- 802 Visuel clair et lisible
- 803 Tournage et montage
- 804 Décrire une image
- 805 Photographier un produit
- 806 Présenter un projet créatif
- 807 Livrer et contrôler des fichiers

## Entraînement : le rôle commence seul

`_shared/entrainement.ts`. Demande claire (« Entraîne-moi à un entretien ») : le rôle prend le titre de la compétence et tient toute la conversation. Demande floue (« J'ai un entretien demain ») : quelques conseils, puis « Voulez-vous des conseils ou un entraînement ? », sans rôle. Le mot « bilan » termine. Pendant l'exercice, les réponses de la personne ne partent pas en recherche ; un danger passe avant le jeu.

## Compétences à ajouter

`_shared/sujets.ts`, table `aura_sujets`. Quand aucune compétence ne correspond à un travail demandé, Aura note un verbe et trois mots au plus, tous pris dans le vocabulaire des compétences : ni message, ni compte, ni conversation, ni heure. Santé, intimité, violence, croyances et justice ne sont jamais notées. Effacé après 90 jours. Dans la console, « À améliorer », l'administrateur garde ou écarte ; gardé, le sujet rejoint les travaux à faire. Aura n'ajoute rien seule. Limite : un mot absent du vocabulaire n'est pas noté.
