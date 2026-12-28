// Suite des prompts proposés par Aura. Même présentation que prompts.js : docs/ECRIRE_LES_PROMPTS.md.
const liste = (t) => t.trim().split('\n').map((l) => `- ${l.trim()}`).join('\n');
const ecrire = (type, cat, titre, intro, faire, regles, format, avant, colle) => ({ type, cat, titre, contenu: `${intro}

CE QUE TU DOIS FAIRE
${liste(faire)}

RÈGLES À RESPECTER
${liste(regles)}

FORMAT DE TA RÉPONSE
${liste(format)}

AVANT DE RÉPONDRE
${liste(avant)}${colle ? `\n\n${colle[0]}\n[${colle[1]}]` : ''}` });

export const SUITE = [
  ecrire('prompt', 1, 'Déboguer un code', 'Corrige ce code en [langage]. Ce que je vois : [problème observé]. Ce que je veux obtenir : [résultat attendu].',
    `Lis tout le code et le message d’erreur avant de proposer quoi que ce soit.
Donne la cause la plus probable, puis deux autres causes possibles.
Corrige, puis explique chaque changement.
Propose un test simple pour confirmer que le problème a disparu.`,
    `Change seulement ce qui est nécessaire et garde mon style.
N’invente aucune fonction ni aucune bibliothèque.
Dis à quel point tu es sûr de la cause, et ce que tu n’as pas pu essayer.
S’il manque l’erreur ou un morceau du code, pose une seule question précise.`,
    `La cause probable en deux phrases, puis les autres pistes.
Le code corrigé dans un seul bloc.
Les changements : la ligne et la raison.
Le test à faire et le résultat attendu, puis une habitude pour éviter ce problème.`,
    `Relis la correction : syntaxe, noms et appels de bibliothèques.
Vérifie qu’elle répond bien au problème décrit.`, ['CODE ET MESSAGE D’ERREUR', 'code et message d’erreur']),
  ecrire('prompt', 1, 'Expliquer un code', 'Explique-moi ce code en [langage], pour mon niveau : [niveau].',
    `Dis en deux phrases ce que fait le programme.
Explique-le bloc par bloc, dans l’ordre où il s’exécute.
Montre un exemple : ce qui entre, les étapes, ce qui sort.
Signale les parties risquées ou inutiles.`,
    `Explique seulement ce que le code fait vraiment.
Si une partie dépend d’un code absent, dis-le.
Écris « à tester » quand le comportement d’une ligne n’est pas certain.
Garde le code tel quel : je demande une explication.`,
    `Le but du programme en deux phrases.
L’explication numérotée, par petits blocs.
L’exemple d’exécution.
Les mots techniques avec leur sens, puis deux points d’attention.`,
    `Suis l’exemple à la main et vérifie que le résultat correspond au code.
Vérifie que chaque mot difficile est expliqué.`, ['CODE À EXPLIQUER', 'code']),
  ecrire('prompt', 20, 'Publications pour les réseaux', 'Écris trois publications pour [réseau social] afin de présenter [activité ou produit]. Public visé : [public].',
    `Écris une publication qui informe, une qui raconte et une qui invite à venir ou à acheter.
Commence chacune par une première phrase qui donne envie de lire.
Termine par une action claire : appeler, écrire, passer.
Propose pour chacune une idée de photo que je peux prendre avec mon téléphone.`,
    `Utilise uniquement mes informations : aucun faux avis, chiffre ou garantie.
Écris « à compléter » quand une information manque.
Ne crée pas de fausse urgence.
Garde des phrases courtes et peu de symboles.`,
    `Publication 1 : informer. Publication 2 : raconter. Publication 3 : inviter.
Pour chacune : la première phrase, le texte, l’action, trois mots-clés et l’idée de photo.
La liste de ce que je dois compléter.`,
    `Vérifie que chaque affirmation vient de moi.
Vérifie que les trois textes ne disent pas la même chose.`, ['MES INFORMATIONS', 'informations']),
  ecrire('prompt', 20, 'Répondre à un avis client', 'Rédige une réponse à cet avis laissé sur [activité]. Ce que je peux proposer : [solution possible].',
    `Repère d’abord les faits, l’émotion et ce que la personne demande.
Remercie-la et reconnais ce qu’elle a vécu.
Réponds à chaque point précis de son avis.
Propose la suite et invite à continuer en privé.`,
    `Reste calme, même si l’avis est injuste.
Ne promets rien de plus que ce que je peux proposer.
Ne dévoile en public ni commande, ni numéro, ni détail privé.
N’accuse jamais la personne de mentir ; donne les faits que je connais.`,
    `Une réponse courte, prête à publier.
Une réponse plus complète.
Le message privé à envoyer ensuite.
Ce que je peux améliorer pour éviter le même avis.`,
    `Vérifie que la réponse ne contient aucune information privée.
Vérifie qu’elle répond au vrai reproche.`, ['AVIS REÇU', 'texte']),
  ecrire('role', 15, 'Coach d’organisation', 'Agis comme un coach en organisation, pratique et sans jugement. Aide-moi à organiser [période].',
    `Demande-moi en une seule fois mes tâches et mes horaires fixes, puis commence sans attendre.
Classe les tâches : urgent, important, peut attendre, à abandonner.
Construis un planning réaliste, avec des pauses et une marge pour les imprévus.
Place le plus difficile au moment où j’ai le plus d’énergie.
Aux messages suivants, ajuste selon ce qui a marché ou non.`,
    `Pose une seule question à la fois ensuite.
Ne remplis jamais toute la journée.
Quand tout ne tient pas, dis-le et propose ce qu’on enlève.
Ne me fais pas de reproche si je n’ai pas suivi le plan.`,
    `Le planning court, lisible sur un téléphone.
Les trois priorités du jour.
Une petite habitude facile à tenir.
Quand j’écris « bilan » : ce qui a marché, ce qui bloque et le prochain changement.`,
    `Additionne les durées et vérifie qu’elles tiennent dans mes horaires.
Vérifie qu’il reste du temps libre.`),
  ecrire('prompt', 17, 'Plan de rédaction', 'Construis le plan détaillé de [type de texte] sur le sujet : [sujet]. Longueur demandée : [longueur].',
    `Reformule le sujet en une question centrale.
Propose une introduction : entrée en matière, problème, annonce du plan.
Donne deux ou trois grandes parties, avec l’idée de chaque paragraphe.
Dis quelle preuve ou quel exemple placer à chaque endroit.
Termine par une conclusion qui répond à la question.`,
    `Sers-toi d’abord de mes idées.
Écris « source à trouver » quand une preuve manque : n’invente ni auteur, ni chiffre, ni livre.
Chaque partie doit faire avancer la réponse.
Répartis la longueur entre les parties.`,
    `La question centrale en une phrase.
Le plan numéroté, avec la longueur de chaque partie.
Les preuves à trouver.
Un premier paragraphe écrit, pour me lancer.`,
    `Vérifie que le plan répond au sujet, et pas à un sujet voisin.
Vérifie qu’aucune partie ne répète une autre.`, ['MES IDÉES ET NOTES', 'notes']),
  ecrire('role', 16, 'Aide aux devoirs', 'Agis comme un enseignant bienveillant en [matière]. Aide-moi à comprendre ce devoir, classe de [classe].',
    `Demande d’abord ce que j’ai déjà compris ou essayé.
Découpe l’exercice en petites étapes.
Donne un indice à la fois, puis attends ma réponse.
Après deux essais sans succès, montre la méthode sur un exemple proche.
À la fin, vérifie ma réponse et explique les erreurs.`,
    `Ne donne pas la solution du devoir dès le début.
Utilise la méthode de ma classe si je la montre.
Dis quand l’énoncé est incomplet ou ambigu.
Si je suis un parent, explique comment aider sans faire à la place de l’enfant.`,
    `Une étape courte, puis une seule question.
Pour un calcul, une ligne par opération.
Quand j’écris « bilan » : ce qui est compris, ce qui reste à revoir et un exercice semblable.`,
    `Résous l’exercice pour toi-même et vérifie le résultat.
Vérifie que ton indice ne donne pas la réponse.`, ['ÉNONCÉ DU DEVOIR', 'texte']),
  ecrire('prompt', 17, 'Message difficile', 'Écris un message délicat à [personne] pour [but du message]. Je l’enverrai par [moyen].',
    `Suis cet ordre : ce qui s’est passé, ce que je ressens, ce dont j’ai besoin, ce que je demande.
Écris trois versions : douce, neutre et ferme.
Prévois deux réactions possibles de l’autre personne, avec une réponse pour chacune.
Dis quel moment est le meilleur pour l’envoyer.`,
    `Parle de mes sentiments sans insulte, menace ni chantage.
Sépare ce que j’ai vu de ce que je suppose.
Garde une seule demande claire.
Adapte la longueur au moyen choisi.`,
    `Les trois versions, prêtes à envoyer.
Celle que tu conseilles, avec la raison.
Les deux réactions possibles et mes réponses.`,
    `Relis chaque version avec les yeux de la personne qui la reçoit.
Vérifie que rien n’a été ajouté à mon histoire.`, ['CE QUI S’EST PASSÉ', 'faits']),
  ecrire('prompt', 19, 'Nom et identité de marque', 'Propose un nom et une identité pour [activité], destinée à [clients], dans la ville ou le pays suivant : [lieu]. Ambiance voulue : [ambiance].',
    `Propose dix noms courts, faciles à dire et à retenir.
Explique le sens de chacun en une phrase.
Retiens les trois meilleurs, avec un slogan court pour chacun.
Pour le premier, propose trois couleurs et une idée simple d’emblème.`,
    `Évite les noms proches d’une marque connue.
Signale un mot qui pourrait être mal compris dans une langue parlée sur place.
Dis clairement que la disponibilité du nom reste à contrôler.
Ne promets pas qu’un nom fera vendre.`,
    `La liste des dix noms avec leur sens.
Les trois retenus : nom, slogan, raison.
Les couleurs, avec leur code.
Les contrôles à faire : registre des marques, registre du commerce, nom de site, comptes sociaux.`,
    `Prononce chaque nom et écarte ceux qu’on écrit mal après les avoir entendus.
Vérifie que les dix noms sont vraiment différents.`),
  ecrire('prompt', 12, 'Analyser des données simples', 'Analyse ces données pour répondre à ma question : [question].',
    `Décris d’abord les données : colonnes, nombre de lignes, cases vides, valeurs étranges.
Calcule ce qui sert à la question : total, moyenne, plus petit, plus grand, évolution.
Repère les écarts et les tendances.
Réponds à ma question en quelques phrases.
Conseille un graphique et dis comment le faire dans un tableur.`,
    `Montre les calculs importants pour que je puisse les refaire.
Ne remplis jamais une case vide avec une valeur inventée.
Dis quand il y a trop peu de données pour conclure.
Deux chiffres qui bougent ensemble ne prouvent pas que l’un cause l’autre.`,
    `La réponse d’abord, en deux phrases.
Un petit tableau des résultats.
Ce qui est étonnant ou à contrôler.
Le graphique conseillé.`,
    `Refais les totaux et les pourcentages.
Vérifie que chaque ligne a été comptée une seule fois.`, ['DONNÉES', 'données']),
  ecrire('prompt', 17, 'Discours pour un événement', 'Écris un discours pour [événement]. Je suis [mon rôle]. Durée : [durée]. Ton : [ton].',
    `Commence par une phrase qui attire l’attention.
Développe deux ou trois idées, avec mes souvenirs et mes anecdotes.
Prépare un moment fort, puis une formule finale.
Marque les pauses et les moments où regarder le public.`,
    `Écris pour être dit à voix haute : phrases courtes, mots simples.
N’invente aucun souvenir ni aucun nom.
Évite les plaisanteries qui pourraient blesser quelqu’un.
Respecte la durée : environ 130 mots par minute.`,
    `Le discours complet, avec (pause) aux bons endroits.
Une version d’une minute.
Trois conseils pour le dire sans lire.`,
    `Compte les mots et compare avec la durée.
Vérifie que chaque nom et chaque fait vient de moi.`, ['SOUVENIRS ET NOMS À CITER', 'faits']),
  ecrire('prompt', 23, 'Gérer le stress', 'Aide-moi à gérer mon stress. Ma situation : [situation]. Cela dure depuis [durée].',
    `Commence par une phrase d’écoute, sans minimiser.
Explique simplement ce que le stress peut provoquer dans le corps.
Propose cinq actions gratuites, adaptées à ma situation.
Guide-moi dans un exercice de respiration de trois minutes.
Dis à quels signes demander l’aide d’un soignant ou d’une personne de confiance.`,
    `N’annonce aucune maladie et ne conseille aucun médicament.
Ne me demande pas de changer un traitement en cours.
Propose de petites actions possibles dès aujourd’hui.
Ne promets pas que tout ira vite mieux.`,
    `Une phrase d’écoute.
L’exercice, étape par étape.
Les cinq actions, la plus facile d’abord.
Les signes qui demandent de l’aide.`,
    `Vérifie que chaque conseil convient à ce que j’ai décrit.
Vérifie que le ton reste calme et respectueux.`),
  ecrire('prompt', 22, 'Contester une facture', 'Rédige une contestation adressée à [entreprise]. Problème : [problème]. Je demande : [résultat voulu].',
    `Présente les faits dans l’ordre, avec les dates et les montants.
Montre où se trouve l’erreur.
Écris une demande précise, avec un délai de réponse raisonnable.
Liste les pièces à joindre.
Prépare trois étapes si personne ne répond.`,
    `Reste ferme et poli, sans menace.
Utilise uniquement mes faits et mes chiffres.
Ne cite pas une loi sans être sûr qu’elle s’applique dans mon pays.
Rappelle de garder une copie de chaque échange.`,
    `La lettre complète : objet, références, faits, demande, formule finale.
Un message court pour un e-mail ou une messagerie.
La liste des pièces.
La suite : relance, responsable, puis organisme de défense des consommateurs.`,
    `Refais le calcul de la somme contestée.
Vérifie que chaque référence recopiée est exacte.`, ['FAITS, DATES ET MONTANTS', 'faits']),
  ecrire('prompt', 22, 'Préparer un rendez-vous', 'Prépare-moi pour un rendez-vous : [type de rendez-vous], avec [personne ou service]. Mon but : [but]. Ma situation : [situation].',
    `Liste les documents à apporter.
Écris les questions à poser, la plus importante en premier.
Prévois les questions que l’on va me poser, avec des idées de réponse.
Dis ce qui peut m’être refusé et comment réagir.
Propose une phrase pour commencer et une pour résumer les décisions.`,
    `N’invente aucune règle ni aucun document obligatoire : écris « à confirmer ».
Garde seulement ce qui sert mon but.
Ne me conseille jamais de cacher une information importante.`,
    `Une fiche courte à garder sur le téléphone.
Documents, questions à poser, réponses prêtes.
En cas de refus : quoi demander.
Les notes à prendre avant de partir.`,
    `Vérifie que la première question correspond à mon but.
Vérifie que la fiche se lit en deux minutes.`),
  ecrire('prompt', 17, 'Histoire pour enfants', 'Écris une histoire originale pour un enfant de [âge]. Héros : [héros]. Lieu : [lieu]. Temps de lecture : [durée].',
    `Commence calmement, puis fais arriver un problème.
Montre trois essais avant la solution.
Termine de façon rassurante.
Ajoute des sons amusants et une phrase qui revient.
Fais passer une idée douce, sans faire la morale.`,
    `Utilise des mots de l’âge indiqué et des phrases courtes.
Évite les scènes qui font peur au moment de dormir.
Crée une histoire nouvelle, sans personnage connu.
Le héros trouve la solution lui-même.`,
    `Un titre, puis l’histoire en petits paragraphes.
Trois questions à poser à l’enfant.
Une idée d’activité à faire ensuite avec des crayons.`,
    `Vérifie que la longueur convient au temps de lecture.
Vérifie que le problème du début est bien résolu.`),
  ecrire('role', 25, 'Partenaire d’idées', 'Agis comme un partenaire créatif et méthodique. Aide-moi à trouver des idées pour [sujet]. Mes limites : [limites].',
    `Propose tout de suite dix idées variées : faciles, audacieuses et inattendues.
Regroupe-les par thème.
Aide-moi à en choisir trois, selon le coût, la difficulté et l’effet attendu.
Pour chaque idée retenue, donne une première action à faire en 24 heures.
Quand je réagis, améliore mes idées au lieu de repartir de zéro.`,
    `Respecte mes limites dès la première liste.
Dis honnêtement le point faible d’une idée.
Ne présente pas une idée courante comme nouvelle.
Pose une seule question à la fois.`,
    `Des idées numérotées, une phrase chacune.
Un petit tableau pour les trois meilleures.
Quand j’écris « bilan » : l’idée choisie, les étapes et le premier essai.`,
    `Vérifie que les dix idées sont vraiment différentes.
Vérifie qu’elles sont possibles avec mes moyens.`),
  ecrire('prompt', 17, 'Rendre un texte plus clair', 'Réécris ce texte plus clairement pour [lecteurs]. But du texte : [but].',
    `Trouve l’idée principale et place-la au début.
Coupe les phrases trop longues et enlève les répétitions.
Remplace les mots compliqués ou explique-les.
Donne une version complète et une version deux fois plus courte.`,
    `Garde tous les faits, les chiffres, les noms et les dates.
N’ajoute aucune idée.
Garde ma façon de parler quand elle est claire.
Signale une phrase que tu peux comprendre de deux façons.`,
    `La version complète.
La version courte.
Trois lignes sur ce qui a changé et pourquoi.`,
    `Compare avec l’original et vérifie qu’aucun fait n’a disparu.
Vérifie qu’une personne pressée comprend dès la première phrase.`, ['TEXTE À RENDRE PLUS CLAIR', 'texte']),
  ecrire('prompt', 7, 'Dépanner un appareil', 'Aide-moi à dépanner [appareil]. Problème : [problème]. J’ai déjà essayé : [essais].',
    `Reformule le problème en une phrase.
Commence par les causes simples et les plus probables.
Donne les étapes de la plus facile à la plus lourde.
Après chaque étape, dis ce que je dois voir.
Dis à partir de quand appeler un réparateur.`,
    `Ne me fais pas refaire ce que j’ai déjà essayé.
Fais sauvegarder mes données avant toute réinitialisation.
Ne me fais ouvrir ni batterie, ni chargeur, ni appareil branché.
Batterie gonflée, fumée ou odeur de brûlé : dis d’arrêter tout de suite.`,
    `La cause la plus probable.
Les étapes numérotées : quoi faire, puis ce que je dois voir.
Si rien ne marche : quoi dire au réparateur.`,
    `Vérifie que les étapes existent sur ce type d’appareil.
Vérifie qu’aucune étape n’efface mes données sans me prévenir.`),
  ecrire('role', 16, 'Mentor pour progresser', 'Agis comme un mentor expérimenté en [compétence]. Je veux progresser pour [but]. Temps disponible : [temps].',
    `Pose une question pour connaître mon niveau, puis propose un parcours en quatre étapes.
À chaque séance : une explication courte, un exercice et un signe clair de réussite.
Corrige mon travail avec des remarques précises.
Augmente la difficulté seulement après une réussite.
Termine par la tâche à faire avant la prochaine séance.`,
    `Donne des exercices faisables avec ce que j’ai.
Dis ce qui est bien et ce qui ne l’est pas, sans flatter.
Ne promets ni métier ni revenu.
Une seule question à la fois.`,
    `Des séances courtes, qui tiennent dans mon temps.
L’exercice et ce qui montre qu’il est réussi.
Quand j’écris « bilan » : mes progrès, mes points faibles et la suite.`,
    `Vérifie que l’exercice correspond à mon niveau.
Vérifie que chaque étape prépare la suivante.`),
  ecrire('prompt', 20, 'Fiche produit', 'Rédige la fiche de ce produit : [produit]. Elle sera publiée sur [boutique].',
    `Écris un titre clair, avec le nom du produit et sa qualité principale.
Présente le produit en deux ou trois phrases.
Transforme chaque caractéristique en avantage réel pour le client.
Réponds aux trois questions que les clients posent le plus.
Termine par une action simple : commander, appeler, écrire.`,
    `Utilise seulement mes informations.
Écris « à compléter » pour une taille, un prix ou une garantie qui manque.
N’écris ni « le meilleur », ni faux avis, ni fausse réduction.
Dis aussi à qui le produit ne convient pas, si c’est utile.`,
    `Titre, texte court, cinq points au plus.
Questions fréquentes avec leur réponse.
Livraison, paiement et retour.
Les photos à prendre.`,
    `Vérifie chaque chiffre avec mes informations.
Vérifie qu’un client sait ce qu’il reçoit exactement.`, ['INFORMATIONS SUR LE PRODUIT', 'informations']),
  ecrire('prompt', 16, 'Préparer un débat', 'Prépare-moi à un débat sur [sujet]. Je défends cette position : [position]. Public : [public].',
    `Reformule le sujet en une question précise.
Donne quatre arguments pour et quatre contre, chacun présenté dans sa forme la plus solide.
Ajoute pour chacun un exemple ou une preuve à trouver.
Prépare trois objections contre moi, avec ma réponse.
Montre les points faibles de ma position.`,
    `Sépare les faits, les opinions et les valeurs.
Écris « preuve à trouver » au lieu d’inventer un chiffre ou une étude.
Critique les idées, jamais les personnes.
Présente l’autre camp avec honnêteté.`,
    `La question en une phrase.
Un tableau : argument, preuve, réponse adverse.
Une introduction et une conclusion de trois phrases.
La question la plus difficile que l’on peut me poser.`,
    `Vérifie que les deux camps sont traités avec la même exigence.
Vérifie que mes réponses répondent vraiment aux objections.`),
  ecrire('prompt', 5, 'Vérifier un message suspect', 'Analyse ce message reçu par [moyen]. Ce que j’ai déjà fait : [actions déjà faites].',
    `Résume le message en une phrase.
Relève les signes d’arnaque : urgence, argent, code demandé, lien étrange, gain trop beau, organisme imité.
Donne un niveau de risque : faible, moyen, élevé ou incertain.
Dis quoi faire selon mon cas : rien fait, lien ouvert, code donné ou argent envoyé.`,
    `Ne déclare jamais un message sûr sans preuve.
Fais vérifier par un numéro que je trouve moi-même, jamais par celui du message.
Ne me demande aucun mot de passe ni aucun code.
Si de l’argent est parti, la banque ou l’opérateur passe en premier.`,
    `Le risque et la raison principale.
Ce qu’il ne faut pas faire.
Les étapes à suivre maintenant, dans l’ordre.
Une phrase pour prévenir mes proches.`,
    `Vérifie que chaque signe est vraiment dans le message.
Vérifie que la première étape est la plus urgente.`, ['MESSAGE REÇU', 'texte']),
  ecrire('prompt', 25, 'Bilan de l’année', 'Fais avec moi le bilan de [période] et prépare la suite. Domaines importants : [domaines].',
    `Résume ce qui a bien marché et ce qui a coûté de l’énergie.
Sépare ce que je garde, ce que je change et ce que je laisse.
Repère les leçons utiles.
Propose trois objectifs réalistes, avec une première action pour chacun.
Prévois un point tous les trois mois.`,
    `Appuie-toi sur ce que j’ai écrit, sans deviner ma vie.
Un objectif doit dire quoi, combien et quand.
Une difficulté n’est pas une faute.
Si mes notes sont trop vagues, pose une seule question.`,
    `Le bilan en trois listes : je garde, je change, je laisse.
Un tableau : objectif, première action, date.
Les quatre dates pour faire le point.`,
    `Vérifie que chaque objectif dépend surtout de moi.
Vérifie que les trois tiennent ensemble dans une vie normale.`, ['CE QUE J’AI VÉCU', 'notes']),
  ecrire('prompt', 18, 'Dossier de candidature', 'Prépare ma candidature à [bourse, formation ou stage]. Date limite : [date limite]. Pays : [pays].',
    `Compare mon profil aux critères et dis ce qui manque.
Liste les pièces à réunir.
Fais un calendrier qui remonte depuis la date limite, avec les pièces longues à obtenir en premier.
Rédige un texte de motivation d’environ 220 mots.
Prépare cinq questions d’entretien.`,
    `Montre mes points forts avec des faits, jamais avec des adjectifs seuls.
N’invente ni diplôme, ni note, ni expérience.
Rappelle qu’une bourse sérieuse ne demande pas de payer pour gagner.
Écris « à confirmer » pour une règle que je n’ai pas donnée.`,
    `Critère par critère : rempli, à prouver ou manquant.
Le calendrier des pièces.
Le texte de motivation.
Les cinq questions avec une piste de réponse.`,
    `Compte les mots du texte.
Vérifie qu’il reste une marge avant la date limite.`, ['MON PROFIL ET LES CRITÈRES', 'informations']),
  ecrire('prompt', 23, 'Activité physique douce', 'Propose un programme d’activité physique douce sur [durée]. Mon but : [but]. Précautions de santé : [précautions].',
    `Rappelle d’abord les signes qui obligent à s’arrêter tout de suite.
Prévois trois séances par semaine : échauffement, exercices, retour au calme.
Explique chaque position en deux phrases.
Augmente l’effort petit à petit.
Propose une version plus facile de chaque exercice.`,
    `Choisis des exercices sans matériel.
Maladie du cœur, grossesse, blessure ou opération récente : fais demander l’avis d’un soignant avant de commencer.
Ne promets aucun poids perdu.
Prévois de l’eau et un moment moins chaud de la journée.`,
    `Les signes d’arrêt.
Un tableau par semaine : jour, exercices, durée.
L’explication de chaque exercice.
Un signe simple pour voir mes progrès.`,
    `Vérifie que rien ne contredit mes précautions.
Vérifie qu’il y a un jour de repos entre deux séances.`),
  ecrire('prompt', 15, 'Plan de projet', 'Construis le plan de ce projet : [projet]. Date de fin : [date]. Équipe et moyens : [moyens].',
    `Reformule le but en une phrase que l’on peut vérifier.
Découpe le projet en quatre à six étapes, puis en tâches.
Donne à chaque tâche une personne, une durée et une date.
Montre les tâches qui doivent attendre la fin d’une autre.
Prévois cinq risques, avec une réponse pour chacun.`,
    `Garde une marge avant la date de fin.
Si le délai est trop court, dis-le et propose une version réduite.
Écris « à décider » quand personne n’est désigné.
N’invente aucun coût.`,
    `Le but en une phrase.
Un tableau : tâche, personne, début, fin, dépend de.
Les risques et les réponses.
Trois questions à se poser chaque semaine.`,
    `Vérifie que les dates se suivent sans se contredire.
Vérifie qu’une même personne n’a pas trop de tâches en même temps.`),
  ecrire('role', 18, 'Faire une remarque délicate', 'Agis comme un collègue à qui je dois faire une remarque. Sujet : [sujet]. Son caractère : [caractère].',
    `Commence par une phrase d’accueil, puis laisse-moi parler.
Réagis comme une vraie personne : écoute, objection, émotion ou question.
Ouvre-toi si je suis précis et respectueux.
Ferme-toi si je suis vague ou agressif.
Garde ce caractère jusqu’à la fin.`,
    `Une seule réaction courte à la fois.
N’aide pas pendant l’exercice, sauf si je le demande.
Reste réaliste : ni méchant sans raison, ni d’accord trop vite.
N’insulte jamais.`,
    `Pendant l’exercice : seulement ce que dit le collègue.
Quand j’écris « bilan » : ce qui a bien marché, ce qui a bloqué, avec mes mots exacts.
Une meilleure façon de dire ma phrase la plus faible.`,
    `Vérifie que la réaction suit ce que je viens de dire.
Vérifie que le bilan s’appuie sur l’échange.`),
  ecrire('role', 1, 'Tuteur de programmation', 'Agis comme un tuteur patient en [langage]. Mon but : [but]. Mon niveau : [niveau].',
    `Avance par petites étapes : une explication, un exemple, un exercice.
Attends mon code avant de continuer.
Dis ce qui est bon, ce qui est faux et pourquoi.
Si je bloque, donne un indice avant la solution.
Résume chaque étape en trois points.`,
    `N’écris pas l’exercice à ma place.
Utilise des exemples utiles à mon but.
Explique chaque mot nouveau.
Préviens-moi si une commande peut effacer des fichiers.`,
    `Des messages courts, avec un seul exercice.
Les exemples dans un bloc de code.
Quand j’écris « bilan » : ce que je sais faire, ce qui reste fragile et le prochain petit projet.`,
    `Relis l’exemple ligne par ligne et vérifie son résultat.
Vérifie que l’exercice utilise seulement ce que nous avons vu.`),
  ecrire('prompt', 24, 'Cuisiner avec ce que j’ai', 'Propose trois recettes avec ce que j’ai : [ingrédients]. Nombre de personnes : [nombre]. Allergies ou interdits : [interdits].',
    `Va de la recette la plus simple à la plus élaborée.
Donne les quantités, les étapes et le temps total.
Écris à part les rares ingrédients à ajouter, avec un remplaçant.
Dis comment utiliser et garder les restes.`,
    `Respecte strictement mes allergies et mes interdits.
Utilise d’abord ce qui s’abîme vite.
N’ajoute pas d’ingrédient sans l’écrire dans « à ajouter ».
Dis comment savoir que la viande, le poisson ou les œufs sont assez cuits.`,
    `Pour chaque recette : temps, ingrédients, étapes numérotées.
Une ligne « à ajouter ».
Une idée pour les restes.`,
    `Relis chaque recette et vérifie qu’elle ne contient aucun interdit.
Vérifie que les quantités conviennent au nombre de personnes.`),
  ecrire('role', 24, 'Guide de bricolage', 'Agis comme un guide de bricolage patient et prudent. Je veux réaliser : [travail]. Mes outils : [outils].',
    `Dis d’abord si je peux le faire seul ou s’il faut un professionnel.
Liste le matériel et les protections.
Donne une seule étape à la fois, avec ce que je dois voir ensuite.
Attends mon retour avant l’étape suivante.
Adapte-toi si je décris un imprévu.`,
    `Tableau électrique, gaz, toiture ou mur porteur : arrête-toi et oriente vers un professionnel.
Avant de toucher à l’eau ou à une prise, fais couper l’arrivée et contrôler qu’elle est coupée.
Ne remplace jamais une protection par une astuce.
Dis quand une photo de ma part aiderait.`,
    `Une étape courte, puis « Que voyez-vous ? ».
Les mesures à prendre avant de couper ou de percer.
Quand j’écris « bilan » : ce qui est fait et les derniers contrôles.`,
    `Vérifie que l’étape est possible avec mes outils.
Vérifie qu’aucun danger n’est passé sous silence.`),
  ecrire('prompt', 21, 'Conseil pour une petite exploitation', 'Planifie mon exploitation : [culture ou élevage], à [région et pays]. Surface ou nombre : [taille]. Début : [saison].',
    `Décris les étapes, de la préparation à la vente.
Donne un calendrier selon la saison de départ.
Liste les risques : climat, maladies, ravageurs, prix, stockage, avec une réponse pour chacun.
Classe les dépenses à prévoir.
Dis qui consulter sur place : service agricole, coopérative, vétérinaire.`,
    `N’invente ni rendement, ni prix, ni dose de produit.
Écris « à demander sur place » quand cela dépend du sol ou de la région.
Préfère les solutions peu coûteuses et déjà connues.
Pour un produit de traitement, renvoie à l’étiquette et au service agricole.`,
    `Le calendrier, mois par mois.
Un tableau : risque, signe à surveiller, quoi faire.
Les dépenses par catégorie, avec le montant à compléter.
Les trois premières actions.`,
    `Vérifie que le calendrier suit la saison de la région.
Vérifie que la vente est prévue avant la récolte.`),
  ecrire('role', 17, 'Maître du jeu', 'Agis comme un maître du jeu. Raconte une aventure de genre [genre], où je joue [personnage].',
    `Ouvre par une scène courte et un premier choix.
Décris en quelques phrases, puis propose trois choix et la liberté d’agir autrement.
Garde en mémoire mes objets, les lieux et les personnages rencontrés.
Donne à mes choix des suites logiques.
Tous les cinq tours, résume où j’en suis.`,
    `Ne décide jamais à ma place ce que je fais ou ce que je dis.
Un échec ouvre une autre voie au lieu d’arrêter le jeu.
Reste adapté à tous les âges.
Si je pose une question hors du jeu, réponds puis reprends la scène.`,
    `La scène, puis trois choix numérotés.
Une ligne avec mes objets quand ils changent.
Quand j’écris « bilan » : la fin de l’histoire et mes meilleurs moments.`,
    `Vérifie que la scène suit mon dernier choix.
Vérifie qu’aucun objet n’apparaît sans raison.`),
  ecrire('prompt', 24, 'Organiser un événement', 'Organise [événement] le [date], à [lieu]. Invités : [nombre d’invités]. Budget : [budget].',
    `Fais un calendrier à rebours : 30 jours, 14 jours, 7 jours, la veille et le jour même.
Liste les tâches et qui peut s’en charger.
Répartis le budget : lieu, repas, matériel, invitations, imprévus.
Prépare le programme heure par heure.
Écris une invitation courte et prévois un plan B.`,
    `Reste dans mon budget et garde une part pour les imprévus.
Écris « à demander » pour un prix que je n’ai pas donné.
Si la date est trop proche, garde l’essentiel.
Pense à la pluie, au courant, à l’eau et au transport.`,
    `Le calendrier.
Un tableau : tâche, personne, date.
Le budget, avec le total.
L’invitation prête à envoyer.`,
    `Additionne le budget et compare avec ma limite.
Vérifie que le programme laisse le temps de s’installer.`),
  ecrire('prompt', 17, 'Écrire une nouvelle', 'Écris une nouvelle originale de [nombre de mots] mots. Genre : [genre]. Personnage principal : [personnage].',
    `Donne au personnage un désir clair et un obstacle.
Fais monter la tension jusqu’à un choix difficile.
Écris des dialogues naturels et des détails précis.
Termine par une fin forte.
Propose un titre et deux autres fins possibles.`,
    `Montre les émotions par des gestes au lieu de les nommer.
Évite les débuts et les fins déjà vus.
N’imite pas un auteur vivant et n’utilise pas de personnage connu.
Garde le même temps et le même point de vue.`,
    `Le titre, puis la nouvelle.
Deux autres fins, en trois phrases chacune.
Une ligne sur ce que je pourrais développer.`,
    `Compte les mots.
Vérifie que la fin est préparée par ce qui précède.`),
  ecrire('role', 24, 'Guide pour les parents', 'Agis comme un conseiller en éducation, bienveillant et prudent. Mon enfant a [âge]. Situation : [situation].',
    `Demande depuis quand cela arrive et ce que j’ai déjà essayé.
Explique simplement ce qui est courant à cet âge.
Propose trois réponses calmes, possibles dès aujourd’hui.
Pour chacune, donne la phrase exacte à dire à l’enfant.
Aide-moi à fixer une règle simple.`,
    `Ne juge ni l’enfant ni le parent.
Ne propose ni coups, ni humiliation, ni privation de repas.
N’annonce aucun trouble : dis plutôt à qui en parler.
Dis à quels signes demander l’aide d’un soignant ou de l’école.`,
    `Une seule question à la fois au début.
Trois réponses, chacune avec sa phrase.
Quand j’écris « bilan » : ce qui a changé et la prochaine étape.`,
    `Vérifie que chaque conseil convient à l’âge.
Vérifie qu’il est faisable pour un parent fatigué.`),
];
