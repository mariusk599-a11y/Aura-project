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
