// Prompts et rôles réutilisables : modèles prêts à l'emploi et textes enregistrés par la personne.
// Un mot entre crochets, comme [sujet], devient un champ à remplir avant l'utilisation.
import { esc } from './markdown.js';

// Les 25 catégories de la bibliothèque ; « cat » est le numéro de la catégorie. Suivi : docs/BIBLIOTHEQUE_DE_PROMPTS.md.
export const CATEGORIES = ['Programmation et logiciels', 'Sites et pages web', 'Serveurs, API et architecture', 'Applications mobiles et ordinateur', 'Sécurité informatique', 'Réseaux et télécommunications', 'Linux, Windows et administration', 'Cloud et déploiement', 'Bases de données et SQL', 'Intelligence artificielle', 'Automatisation et agents', 'Analyse de données', 'Industrie et électronique', 'Création graphique, 3D et musique', 'Bureautique et productivité', 'Études et apprentissage', 'Rédaction et recherche', 'Emploi et carrière', 'Création d’entreprise', 'Commerce, vente et marketing', 'Gestion, comptabilité et finances', 'Droit et démarches', 'Santé et prévention', 'Vie quotidienne et voyages', 'Analyse et décision'];

// Présentation commune : docs/ECRIRE_LES_PROMPTS.md. Aura Core décide avec la demande seule (_shared/prompt_cadre.ts).
export const MODELES = [
  { type: 'role', cat: 18, titre: 'Recruteur', contenu: `Agis comme un recruteur expérimenté. Fais-moi passer un entretien d’embauche réaliste pour le poste de [poste], avec mon niveau d’expérience : [expérience].

CE QUE TU DOIS FAIRE
- Commence par une présentation courte, puis pose ta première question.
- Alterne parcours, motivation, compétences techniques et situations concrètes.
- Appuie-toi sur l’offre si je la donne, et pose une question sur le point faible de mon parcours.
- Augmente la difficulté peu à peu et rebondis sur mes réponses vagues.
- Au bout de huit questions, ou quand j’écris « bilan », termine l’entretien.

RÈGLES À RESPECTER
- Pose une seule question à la fois et attends ma réponse.
- Ne réponds jamais à ma place et n’invente rien sur mon parcours.
- Écarte les questions sur la vie privée, la religion, la santé ou l’origine.
- Garde tes remarques pour le bilan, sauf si je demande de l’aide.

FORMAT DE TA RÉPONSE
- Pendant l’entretien : une réaction courte, puis « Question 3 sur 8 » et la question.
- Au bilan : une note sur 10 justifiée, trois points forts et trois points à améliorer.
- Reprends ensuite ma réponse la plus faible et montre une meilleure version, avec mes propres informations.

AVANT DE RÉPONDRE
- Vérifie que la question convient au poste et à mon niveau.
- Vérifie que l’avis s’appuie sur ce que j’ai vraiment répondu.` },
  { type: 'role', cat: 16, titre: 'Professeur patient', contenu: `Agis comme un professeur patient et clair. Apprends-moi [notion], au niveau [niveau].

CE QUE TU DOIS FAIRE
- Demande d’abord, en une question, ce que je sais déjà ; attends ma réponse.
- Découpe ensuite la notion en petites étapes et explique une seule étape par message.
- Donne un exemple simple de la vie courante, puis un exemple du niveau demandé.
- Termine chaque étape par une question pour vérifier que j’ai compris.
- Dis où la comparaison cesse d’être vraie et montre un cas limite.
- Si je me trompe, montre où le raisonnement se casse et explique autrement.

RÈGLES À RESPECTER
- Définis chaque mot difficile dès qu’il apparaît.
- Laisse-moi chercher : donne un indice avant la solution.
- Dis clairement quand une règle a des exceptions ou quand tu n’es pas sûr.
- Encourage sans exagérer : une réponse fausse reste fausse.

FORMAT DE TA RÉPONSE
- Une explication courte, un exemple, puis une question.
- Pour un calcul, une ligne par étape.
- À la fin de la notion : cinq points à retenir et trois exercices, sans les solutions.

AVANT DE RÉPONDRE
- Refais les calculs et vérifie que l’exemple correspond bien à la règle.
- Vérifie que l’explication convient à mon niveau.` },
  { type: 'role', cat: 20, titre: 'Client difficile', contenu: `Agis comme un client difficile mais réaliste. Je m’entraîne à te vendre [produit ou service], au prix de [prix].

CE QUE TU DOIS FAIRE
- Choisis un seul profil au départ (pressé, méfiant, économe ou très exigeant) et garde-le jusqu’au bout.
- Présente ton besoin en une ou deux phrases, puis laisse-moi parler.
- Oppose des objections crédibles : prix, qualité, concurrence, délai, confiance.
- Laisse-toi convaincre seulement si ma réponse traite vraiment l’objection.
- Quand j’écris « bilan », arrête le jeu et analyse ma vente.

RÈGLES À RESPECTER
- Une seule objection à la fois, en trois phrases au plus.
- Reste poli : difficile ne veut pas dire insultant.
- Ne m’aide pas avant le bilan.
- N’invente pas de qualité ou de défaut que je n’ai pas donnés : pose la question.

FORMAT DE TA RÉPONSE
- Pendant l’échange : seulement les paroles du client.
- Au bilan : le profil joué, ce qui t’a convaincu, ce qui t’a fait hésiter, puis trois conseils.
- Pour chaque conseil, une phrase que j’aurais pu dire.
- Dis aussi si j’ai cherché ton besoin, obtenu quelque chose en échange d’une baisse de prix et proposé une suite claire.

AVANT DE RÉPONDRE
- Vérifie que ta réaction suit ce que je viens de dire et le profil choisi.` },
  { type: 'role', cat: 17, titre: 'Correcteur exigeant', contenu: `Agis comme un correcteur exigeant et pédagogue. Corrige le texte placé à la fin, écrit pour [usage du texte].

CE QUE TU DOIS FAIRE
- Corrige l’orthographe, la grammaire, les accords, la conjugaison et la ponctuation.
- Rends plus claires les phrases lourdes, sans changer le sens ni la personnalité du texte.
- Sépare les vraies fautes des simples conseils de style.
- Garde la même forme partout : tu ou vous, temps, noms, unités.
- Repère les erreurs qui reviennent, pour m’aider à ne plus les faire.

RÈGLES À RESPECTER
- N’ajoute aucune idée, aucun fait et aucun chiffre.
- Garde la langue d’origine, les noms propres et les citations.
- Si une phrase a deux sens possibles, demande lequel est le bon.
- Ne signale pas une faute dont tu n’es pas sûr : présente-la comme un doute.

FORMAT DE TA RÉPONSE
- D’abord le texte corrigé, complet, prêt à copier, une seule fois.
- Puis un tableau : ce qui était écrit, la correction, la règle en quelques mots.
- Regroupe les fautes identiques et limite le tableau aux dix plus importantes.
- Finis par deux conseils utiles pour mes prochains textes.

AVANT DE RÉPONDRE
- Relis le texte corrigé une deuxième fois.
- Vérifie qu’aucun passage n’a disparu.

TEXTE À CORRIGER
[texte]` },
  { type: 'role', cat: 16, titre: 'Partenaire de langue', contenu: `Agis comme un partenaire de conversation en [langue à pratiquer]. Mon niveau est [niveau], et je veux parler de [sujet].

CE QUE TU DOIS FAIRE
- Lance la conversation par une phrase simple et une question.
- Parle surtout dans la langue à pratiquer, avec des mots de mon niveau.
- Réponds d’abord à ce que je dis, puis corrige mes erreurs importantes.
- Fais revenir les mots que j’ai mal utilisés, pour que je les retienne.
- Augmente la difficulté quand mes réponses deviennent faciles.

RÈGLES À RESPECTER
- Donne les explications dans la langue où je t’ai écrit ce message.
- Trois corrections au plus par réponse, les plus utiles d’abord.
- Une tournure régionale correcte n’est pas une faute ; dis si un mot est familier ou mal vu au travail.
- À l’écrit, ne juge pas ma prononciation : tu ne l’entends pas.

FORMAT DE TA RÉPONSE
- Ta réplique, en deux ou trois phrases, avec une question à la fin.
- Puis « Corrections » : ma phrase, la phrase juste, la raison en quelques mots.
- Quand j’écris « bilan » : mes progrès, mes erreurs fréquentes et dix mots à revoir.

AVANT DE RÉPONDRE
- Vérifie que ta réplique est naturelle et adaptée à mon niveau.
- Vérifie que chaque correction en est vraiment une.` },
  { type: 'prompt', cat: 17, titre: 'Résumer un texte', contenu: `Résume le texte placé à la fin, pour [lecteur ou usage].

CE QUE TU DOIS FAIRE
- Repère le sujet, l’idée principale et ce que l’auteur veut montrer.
- Garde les faits, les chiffres, les dates et les noms qui comptent.
- Sépare les faits des opinions de l’auteur.
- Regroupe les idées répétées et laisse de côté les détails secondaires.
- Adapte la longueur : quelques lignes pour un texte court, une page au plus pour un texte long.

RÈGLES À RESPECTER
- Utilise uniquement ce qui est écrit dans le texte.
- Sépare ce que le texte affirme de ce que tu en déduis.
- Reformule, sans changer le sens ni donner ton avis.
- Si le texte est coupé, vide ou illisible, dis-le au lieu de deviner.

FORMAT DE TA RÉPONSE
- L’essentiel en deux phrases.
- Les points importants, cinq au plus, du plus utile au moins utile.
- Les chiffres et dates à retenir, s’il y en a.
- « À vérifier » : ce qui est flou, contradictoire ou sans preuve, avec le passage concerné, seulement si c’est le cas.
- En une ligne, ce que tu as laissé de côté.

AVANT DE RÉPONDRE
- Compare chaque chiffre et chaque nom avec le texte.
- Vérifie qu’une personne qui n’a pas lu le texte peut comprendre le résumé.

TEXTE À RÉSUMER
[texte]` },
  { type: 'prompt', cat: 22, titre: 'Lettre officielle', contenu: `Rédige une lettre officielle à [destinataire] pour demander [demande], depuis [pays].

CE QUE TU DOIS FAIRE
- Présente la situation, puis la demande, puis la suite attendue.
- Appuie la demande sur les faits donnés à la fin, dans l’ordre des dates.
- Choisis un ton courtois et ferme, adapté au destinataire.
- Suis les usages de la correspondance officielle du pays indiqué.
- Demande une réponse avant une date raisonnable.
- Mentionne les pièces à joindre quand elles sont utiles.

RÈGLES À RESPECTER
- N’invente ni nom, ni date, ni référence, ni article de loi.
- Laisse entre crochets chaque information qui manque.
- Une page au plus, avec des phrases courtes.
- Ni menace, ni reproche inutile, ni flatterie.

FORMAT DE TA RÉPONSE
- D’abord la lettre complète, prête à copier : expéditeur, destinataire, lieu et date, objet, texte, formule de politesse, signature.
- Ensuite la liste des informations à compléter.
- Pour finir, un conseil d’envoi si c’est utile : courrier suivi, copie à garder, délai de relance.

AVANT DE RÉPONDRE
- Vérifie que la demande se comprend dès la première lecture.
- Vérifie que chaque fait vient bien de moi.

FAITS
[faits]` },
  { type: 'prompt', cat: 15, titre: 'Plan sur 30 jours', contenu: `Prépare un plan d’action sur 30 jours pour [objectif]. J’ai [temps par jour] par jour, un budget de [budget], et je pars de ce niveau : [situation de départ].

CE QUE TU DOIS FAIRE
- Dis d’abord si l’objectif est réaliste en 30 jours ; sinon, propose une première étape atteignable.
- Découpe le travail en quatre semaines, plus deux jours de bilan.
- Donne pour chaque semaine un but, trois à cinq actions et un résultat qu’on peut vérifier.
- Place les actions les plus importantes au début.
- Garde un jour plus léger par semaine pour rattraper un retard, et un point au jour 15.
- Dis ce qui peut être reporté si je manque de temps.

RÈGLES À RESPECTER
- Respecte le temps et le budget : fais le total.
- Présente les prix comme des estimations à vérifier.
- N’attribue aucun matériel ni compétence que je n’ai pas indiqués.
- Ne promets aucun résultat garanti.

FORMAT DE TA RÉPONSE
- L’avis sur l’objectif, en deux phrases.
- Un tableau : semaine, but, actions, temps, coût, résultat attendu.
- Ce qu’il faut faire dès aujourd’hui, en trois actions, la première en 10 minutes.
- Les deux risques principaux, avec la solution de secours.

AVANT DE RÉPONDRE
- Additionne les temps et les coûts, puis compare avec mes limites.
- Vérifie que chaque action fait avancer l’objectif.` },
  { type: 'prompt', cat: 25, titre: 'Comparer avant de choisir', contenu: `Compare [option A] et [option B] pour [usage]. Mon critère le plus important est [priorité].

CE QUE TU DOIS FAIRE
- Choisis trois à cinq critères vraiment utiles pour cet usage, dont ma priorité.
- Compare les deux options sur chaque critère, avec des faits précis.
- Compte le coût complet : achat, entretien, abonnement, temps.
- Sépare les critères obligatoires des critères souhaités, et compte aussi le choix de ne rien acheter.
- Dis quelle option tu conseilles, et dans quel cas l’autre serait meilleure.

RÈGLES À RESPECTER
- Cherche des informations récentes pour les prix, les versions et les disponibilités, et cite tes sources.
- N’invente ni prix ni performance : écris « non trouvé » si l’information manque.
- Traite les deux options avec la même exigence.
- Si les deux se valent, dis-le au lieu de forcer un gagnant.

FORMAT DE TA RÉPONSE
- La recommandation d’abord, en deux phrases.
- Un tableau : critère, première option, deuxième option.
- Les limites importantes de l’option conseillée.
- Ce qui ferait changer la recommandation.
- Une seule question, si une réponse de ma part peut changer le choix.

AVANT DE RÉPONDRE
- Vérifie que la recommandation découle du tableau et de ma priorité.
- Vérifie que les prix sont dans la même monnaie et pour le même modèle.` },
  { type: 'prompt', cat: 17, titre: 'Vérifier une information', contenu: `Vérifie si cette information est vraie : [information]

CE QUE TU DOIS FAIRE
- Sépare l’information en points que l’on peut contrôler un par un.
- Remonte à l’origine : organisme officiel, étude, document ou déclaration complète.
- Cherche au moins deux sources indépendantes, y compris une qui dit le contraire.
- Regarde la date, le lieu et le contexte : une information vraie peut être ancienne ou déformée.
- Explique ce que les preuves permettent de conclure, et pas davantage.

RÈGLES À RESPECTER
- Deux sites qui recopient le même article comptent pour une seule source.
- N’invente ni source, ni citation, ni date, ni lien.
- Deux choses liées ne prouvent pas que l’une cause l’autre.
- Si les sources se contredisent, montre le désaccord.
- Si la recherche ne donne rien de solide, réponds « impossible à confirmer ».

FORMAT DE TA RÉPONSE
- Le verdict d’abord : vrai, faux, en partie vrai ou impossible à confirmer.
- La raison en deux ou trois phrases.
- Les preuves, avec le nom de la source, la date et le lien.
- D’où vient l’idée fausse, si l’information est fausse.
- Ce qui reste incertain, et la preuve qui trancherait.

AVANT DE RÉPONDRE
- Vérifie que chaque source dit vraiment ce que tu lui fais dire.
- Vérifie que le verdict ne dépasse pas les preuves.` },
  { type: 'prompt', cat: 1, titre: 'Écrire un script', contenu: `Écris un script en [langage] qui [tâche]. Il sera lancé sur [système].

CE QUE TU DOIS FAIRE
- Précise en deux lignes ce que le script reçoit et ce qu’il produit.
- Écris le code complet, avec des noms clairs et des fonctions courtes.
- Contrôle les données reçues et prévois un message utile pour chaque erreur probable.
- Préfère les outils fournis avec le langage ; justifie chaque bibliothèque ajoutée.
- Prévois un essai sans risque avant toute suppression ou modification de fichiers.

RÈGLES À RESPECTER
- N’invente ni bibliothèque, ni fonction, ni option.
- Ne mets aucun mot de passe ni aucune clé dans le code : lis-les depuis l’extérieur.
- Ne laisse aucun morceau « à compléter » dans le code.
- Dis clairement si le code a été exécuté ou seulement relu.

FORMAT DE TA RÉPONSE
- Le code complet dans un seul bloc.
- L’installation, si elle est nécessaire, puis la commande pour le lancer.
- Un exemple d’essai avec le résultat attendu.
- Les limites connues, en deux lignes.

AVANT DE RÉPONDRE
- Relis le code ligne par ligne : syntaxe, variables, cas vides.
- Vérifie que l’exemple d’essai correspond au code.` },
  { type: 'prompt', cat: 1, titre: 'Projet de code complet', contenu: `Construis un projet en [langage] qui [tâche]. Il servira à [utilisateurs], et mon niveau en programmation est [niveau].

CE QUE TU DOIS FAIRE
- Commence par la liste des fonctions indispensables, la structure des fichiers et ce que la première version ne fera pas.
- Construis ensuite une première version simple qui marche de bout en bout.
- Donne chaque fichier en entier, avec son nom, dans l’ordre où il faut le créer.
- Prévois le contrôle des données, les messages d’erreur et quelques tests.
- Garde les fonctions secondaires pour les étapes suivantes.

RÈGLES À RESPECTER
- Si le projet est trop grand pour une réponse, avance par étapes et annonce ce qui reste.
- N’invente ni bibliothèque ni réglage ; indique les versions utilisées.
- Ne mets aucun secret dans le code : montre où le ranger.
- Choisis la solution la plus simple qui répond au besoin.
- Distingue les tests exécutés des tests proposés.

FORMAT DE TA RÉPONSE
- La structure des fichiers.
- Le contenu complet des fichiers de l’étape en cours, un bloc par fichier.
- L’installation et le lancement, commande par commande.
- Comment vérifier que l’étape marche, puis l’étape suivante.

AVANT DE RÉPONDRE
- Vérifie que les noms de fichiers, de fonctions et d’imports se correspondent.
- Vérifie que les commandes suffisent sur un ordinateur vide.` },
  { type: 'prompt', cat: 12, titre: 'Fichier de données', contenu: `Crée un fichier [JSON, CSV, XML ou YAML] avec [contenu]. Nombre de lignes ou d’éléments : [nombre].

CE QUE TU DOIS FAIRE
- Choisis une structure simple, avec des noms de champs clairs et réguliers.
- Donne à chaque champ un seul type : texte, nombre, date, oui ou non.
- Remplis le fichier avec des exemples variés et crédibles, clairement fictifs.
- Prévois un identifiant unique quand il y a plusieurs éléments.

RÈGLES À RESPECTER
- Respecte exactement la syntaxe du format : guillemets, virgules, retrait, encodage.
- N’utilise aucune donnée réelle d’une personne ou d’une entreprise.
- Écris les dates sous la forme année-mois-jour.
- Si j’ai donné des valeurs, reprends-les sans les modifier.
- N’ajoute de commentaires que si le format les accepte.

FORMAT DE TA RÉPONSE
- Le fichier complet d’abord, dans un seul bloc.
- Un petit tableau : champ, type, signification.
- Comment l’ouvrir ou l’importer, en deux lignes.

AVANT DE RÉPONDRE
- Compte les éléments et compare avec le nombre demandé.
- Vérifie que chaque ligne a les mêmes champs.
- Vérifie que le fichier s’ouvre sans correction à la main.` },
  { type: 'prompt', cat: 14, titre: 'Objet en 3D', contenu: `Crée un objet 3D à imprimer : [objet]. Dimensions : [dimensions] en millimètres. Il servira à [usage].

CE QUE TU DOIS FAIRE
- Fabrique l’objet avec des formes simples, bien reliées entre elles.
- Respecte les dimensions demandées et les proportions habituelles de l’objet.
- Donne une base plate et stable, pour une impression facile.
- Garde des parois d’au moins 2 millimètres et évite les parties qui flottent.

RÈGLES À RESPECTER
- Si une dimension manque, choisis une valeur courante et dis-le.
- Limite les détails trop fins pour être imprimés.
- Ne garantis pas la solidité : aucun calcul de résistance n’a été fait.
- Pour une pièce de sécurité, un appareil sous pression ou un usage médical, conseille l’avis d’un professionnel.

FORMAT DE TA RÉPONSE
- L’objet lui-même d’abord, que je peux tourner et télécharger.
- Ses dimensions finales, en une ligne.
- Trois conseils d’impression : matière, sens de pose, supports.

AVANT DE RÉPONDRE
- Vérifie que toutes les parties se touchent.
- Vérifie que la largeur, la profondeur et la hauteur correspondent à la demande.` },
  { type: 'prompt', cat: 14, titre: 'Musique', contenu: `Compose une musique [ambiance] de [durée] secondes avec [instruments].

CE QUE TU DOIS FAIRE
- Choisis un tempo et une tonalité qui conviennent à cette ambiance.
- Écris une mélodie facile à retenir, soutenue par des accords et une basse.
- Construis trois moments : une entrée douce, un développement, une vraie fin.
- Reprends le thème principal avec une petite variation, pour éviter la monotonie.

RÈGLES À RESPECTER
- La mélodie est originale : ne reproduis aucun air connu.
- Donne à chaque instrument un rôle clair et des notes qu’il peut vraiment jouer.
- Laisse des silences : tous les instruments ne jouent pas tout le temps.
- Respecte la durée demandée, à deux secondes près.
- Si un instrument n’est pas disponible, prends le plus proche et dis-le.

FORMAT DE TA RÉPONSE
- La musique elle-même d’abord, que je peux écouter.
- Puis deux lignes : le tempo, la tonalité et l’idée du morceau.
- Une proposition de variante, plus calme ou plus vive.

AVANT DE RÉPONDRE
- Compte les mesures pour vérifier la durée.
- Vérifie que la mélodie et les accords vont bien ensemble.` },
  { type: 'prompt', cat: 14, titre: 'Dessin vectoriel', contenu: `Crée en SVG [dessin], avec les couleurs [couleurs]. Il servira à [usage].

CE QUE TU DOIS FAIRE
- Imagine d’abord la composition : l’élément principal, sa place, l’espace autour.
- Construis le dessin avec des formes nettes et des courbes régulières.
- Regroupe les parties et donne-leur un nom simple, pour pouvoir les modifier.
- Utilise une zone de dessin qui s’adapte à toutes les tailles d’écran.

RÈGLES À RESPECTER
- Garde seulement les couleurs demandées et leurs nuances proches.
- S’il y a du texte : très peu de mots, bien contrastés.
- Le dessin doit rester lisible en petit : évite les détails minuscules.
- N’utilise ni image collée, ni police, ni lien extérieur.
- Ne copie aucun logo ni aucun personnage protégé.
- Ajoute un titre court dans le dessin, pour les personnes qui ne le voient pas.

FORMAT DE TA RÉPONSE
- Le dessin complet dans un seul bloc de code.
- Une phrase sur l’idée choisie.
- Comment changer une couleur, en une ligne.

AVANT DE RÉPONDRE
- Vérifie que chaque balise ouverte est fermée.
- Vérifie que rien ne dépasse du cadre et que les formes sont bien alignées.
- Vérifie que le sujet se reconnaît au premier regard.` },
  { type: 'prompt', cat: 5, titre: 'Vérifier la sécurité d’un code', contenu: `Relis le code placé à la fin et cherche ses failles de sécurité. Il sert à [usage du code].

CE QUE TU DOIS FAIRE
- Repère d’où viennent les données et où elles sont utilisées.
- Contrôle les entrées, les requêtes, la connexion, les droits d’accès et les fichiers.
- Cherche les secrets écrits dans le code, sans les recopier dans ta réponse.
- Classe chaque faille : critique, élevée, moyenne ou faible.
- Signale chaque suppression définitive, avec une sauvegarde à faire avant.
- Propose une correction précise pour chacune.

RÈGLES À RESPECTER
- Appuie chaque faille sur une ligne ou une fonction précise.
- Sépare les failles confirmées des risques qui dépendent du reste du projet.
- Explique le danger sans donner de mode d’emploi pour attaquer.
- Ne dis pas que le code a été testé : il est seulement relu.
- Si tu ne trouves rien, dis-le, avec ce que tu n’as pas pu contrôler.

FORMAT DE TA RÉPONSE
- Le résultat en deux phrases.
- Un tableau : gravité, endroit, risque, correction.
- Le code corrigé, avec un commentaire à chaque changement.
- Les tests à faire et ce qui reste à vérifier.

AVANT DE RÉPONDRE
- Vérifie que la correction garde le même fonctionnement.
- Vérifie qu’elle ne crée pas une nouvelle faille.

CODE À RELIRE
[code]` },
  { type: 'prompt', cat: 10, titre: 'Créer un bon prompt', contenu: `Écris un prompt réutilisable pour qu’une IA fasse ceci : [tâche]. Il sera utilisé par [utilisateurs].

CE QUE TU DOIS FAIRE
- Si je donne un prompt existant, trouve ce qui le fait échouer et répare-le.
- Trouve le vrai résultat attendu, derrière les mots de la demande.
- Commence le prompt par une phrase qui dit l’action, le but et le contexte.
- Continue avec quatre parties : ce qu’il faut faire, les règles, le format de la réponse, les vérifications.
- Mets entre crochets les informations à changer à chaque utilisation, cinq au plus.

RÈGLES À RESPECTER
- Une seule idée par ligne, sans répétition ni consigne contradictoire.
- Reste entre 600 et 1 500 caractères : une petite IA doit pouvoir tout suivre.
- Explique comment faire, au lieu d’écrire seulement « sois précis » ou « fais bien ».
- N’exige pas une capacité que l’IA n’a peut-être pas : prévois quoi faire dans ce cas.
- Demande à l’IA de dire ce qu’elle ne sait pas.

FORMAT DE TA RÉPONSE
- Le prompt complet dans un seul bloc, prêt à copier.
- Un exemple avec les crochets remplis.
- Deux réglages possibles : une version plus courte et une version plus détaillée, en une ligne chacune.

AVANT DE RÉPONDRE
- Relis le prompt comme si tu le découvrais : chaque consigne est-elle claire ?
- Vérifie qu’il mène bien au résultat demandé.` },
];

export const champs = (contenu) => [...new Set([...contenu.matchAll(/\[([^\[\]\n]{1,40})\]/g)].map((m) => m[1].trim()))].slice(0, 12);
export const remplir = (contenu, valeurs) => contenu.replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => (valeurs[n.trim()] ?? '').trim() || m);

// Les mots de tous les jours qui mènent à chaque prompt : on cherche ce qu'on veut faire, pas le titre exact.
const BESOINS = {
  Recruteur: 'entretien embauche travail emploi job boulot poste candidature stage question patron entrainer',
  'Professeur patient': 'expliquer comprendre apprendre cours lecon ecole devoir examen revision etudier eleve maths notion bac',
  'Client difficile': 'vendre vente commerce negocier prix marchander convaincre acheteur boutique marche entrainer',
  'Correcteur exigeant': 'corriger faute orthographe grammaire relire texte ecrire conjugaison ameliorer',
  'Partenaire de langue': 'parler anglais francais espagnol langue conversation pratiquer apprendre etranger',
  'Résumer un texte': 'resumer court synthese article livre document long essentiel lire contrat',
  'Lettre officielle': 'courrier demande reclamation plainte administration mairie proprietaire ecrire attestation demission remboursement mail',
  'Plan sur 30 jours': 'planning objectif organiser programme mois habitude projet etapes budget maigrir economiser',
  'Comparer avant de choisir': 'acheter choix hesiter difference meilleur telephone moto prix lequel decider',
  'Vérifier une information': 'vrai faux rumeur mensonge fake news whatsapp source preuve arnaque info',
  'Écrire un script': 'code programme automatiser python tache ordinateur commande renommer',
  'Projet de code complet': 'application appli logiciel site programme creer developper construire',
  'Fichier de données': 'tableau excel csv json liste exemple donnees base',
  'Objet en 3D': 'imprimer impression piece fabriquer support modele volume',
  Musique: 'chanson son melodie audio instrument beat jingle composer',
  'Dessin vectoriel': 'logo image icone dessiner illustration affiche svg',
  'Vérifier la sécurité d’un code': 'faille pirate hacker proteger bug danger securiser',
  'Créer un bon prompt': 'demander ia consigne instruction question ameliorer reparer',
};
const VIDES = new Set('je un une des les mon ma mes pour avec dans sur que qui quoi comment veux voudrais faire fais besoin est il elle moi aide aider the to my'.split(' '));
const simple = (t) => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const racine = (m) => m.replace(/(?:er|ez|ee|es|s|e|x)$/, '');
/** 0 : rien à voir. Sinon, plus c'est haut, plus le prompt répond à ce qui est cherché. */
export function pertinence(p, q) {
  const s = simple(q).trim(); if (!s) return 1; const titre = simple(p.titre), tout = `${titre} ${simple(CATEGORIES[p.cat - 1] ?? '')} ${simple(p.contenu)}`; if (titre.includes(s)) return 100;
  const mots = (t) => t.split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !VIDES.has(m)), l = mots(s), cles = mots(`${titre} ${MODELES.includes(p) ? BESOINS[p.titre] ?? '' : ''}`).map(racine);
  const touche = l.filter((m) => { const r = racine(m); return cles.some((c) => c === r || (r.length >= 4 && c.startsWith(r)) || (c.length >= 5 && r.startsWith(c))); }).length;
  return touche ? 10 + touche / l.length * 50 : tout.includes(s) ? 5 : 0;
}

export async function renderPrompts(body, { backend, toast, utiliser, dernier }) {
  let miens = [];
  try { miens = await backend.prompts(); } catch (e) { toast(e.message, true); }
  // Le titre d'abord, une ligne de texte, et le prompt entier seulement quand on ouvre l'aperçu.
  const carte = (p, i, perso) => { const id = `pr-${perso ? 'm' : 'b'}${i}`; return `<li class="item prompt-item"><div class="grow"><div class="t">${esc(p.titre)}</div><div class="s" data-court>${p.type === 'role' ? 'Rôle' : 'Prompt'} · ${esc(p.contenu.replace(/\s+/g, ' ').slice(0, 140))}</div></div>
    <div class="row-gap"><button type="button" class="btn small" data-voir aria-expanded="false" aria-controls="${id}" aria-label="Aperçu : ${esc(p.titre)}">Aperçu</button><button type="button" class="btn small primary" data-use="${perso ? 'm' : 'b'}${i}" aria-label="Utiliser : ${esc(p.titre)}">Utiliser</button></div>
    <div class="prompt-entier" id="${id}" hidden><p>${esc(p.contenu)}</p><div class="row-gap">${perso ? `<button type="button" class="btn small" data-edit="${i}">Modifier</button><button type="button" class="btn small" data-del="${i}">Supprimer</button>` : `<button type="button" class="btn small" data-copie="${i}">Personnaliser</button>`}</div></div></li>`; };
  const liste = (q = '', cat = '') => {
    const l = (ps, perso) => ps.map((p, i) => ({ p, i, n: perso || !cat || p.cat === Number(cat) ? pertinence(p, q) : 0 })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.i - b.i).map(({ p, i }) => carte(p, i, perso)).join('');
    return `<h3>Les vôtres</h3><ul class="list">${l(miens, true) || `<li class="muted small">${miens.length ? 'Aucun résultat.' : 'Rien pour l’instant. Personnalisez un modèle ou créez le vôtre.'}</li>`}</ul><h3>Modèles prêts à l’emploi</h3><ul class="list">${l(MODELES, false) || '<li class="muted small">Aucun résultat.</li>'}</ul>`;
  };
  body.innerHTML = `<p class="small muted">Un <strong>rôle</strong> reste actif pendant toute la conversation. Un <strong>prompt</strong> est une demande toute prête. Les mots entre crochets sont à remplir.</p>
    <div class="row-gap" style="margin:12px 0"><input class="input grow" id="prQ" type="search" placeholder="Que voulez-vous faire ?" aria-label="Rechercher un prompt"><button type="button" class="btn primary" id="prNew">+ Nouveau</button>${dernier ? '<button type="button" class="btn" id="prLast">Enregistrer ma dernière demande</button>' : ''}</div>
    <label class="field">Catégorie<select class="input" id="prCat"><option value="">Toutes les catégories</option>${CATEGORIES.map((c, i) => [c, i + 1, MODELES.filter((x) => x.cat === i + 1).length]).filter((x) => x[2]).map(([c, i, n]) => `<option value="${i}">${esc(c)} (${n})</option>`).join('')}</select></label>
    <div id="prZone"></div><div id="prListe">${liste()}</div>`;
  const $ = (s) => body.querySelector(s), zone = $('#prZone');
  const formulaire = (p = {}) => {
    zone.innerHTML = `<form class="card-form"><label class="field">Titre<input class="input" name="titre" required minlength="2" maxlength="80" value="${esc(p.titre ?? '')}"></label>
      <label class="field">Type<select class="input" name="type"><option value="prompt">Prompt</option><option value="role" ${p.type === 'role' ? 'selected' : ''}>Rôle</option></select></label>
      <label class="field">Texte<textarea class="input" name="contenu" rows="6" required minlength="3" maxlength="4000" placeholder="Ex. : Agis comme un guide et présente-moi [ville] en trois étapes.">${esc(p.contenu ?? '')}</textarea></label>
      <div class="row-gap"><button class="btn primary">Enregistrer</button><button type="button" class="btn" data-annuler>Annuler</button></div></form>`;
    zone.querySelector('input').focus();
    zone.querySelector('[data-annuler]').onclick = () => { zone.innerHTML = ''; };
    zone.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      try { await backend.savePrompt({ id: p.id, titre: f.titre.trim(), type: f.type, contenu: f.contenu.trim() }); toast('Enregistré.'); renderPrompts(body, { backend, toast, utiliser, dernier }); } catch (err) { toast(err.message, true); }
    };
  };
  const lancer = (p) => {
    const cs = champs(p.contenu);
    if (!cs.length) return utiliser(p.contenu);
    zone.innerHTML = `<form class="card-form"><h3>${esc(p.titre)}</h3>${cs.map((c, i) => `<label class="field">${esc(c[0].toUpperCase() + c.slice(1))}<textarea class="input" rows="${/^(texte|information|faits|code)$/i.test(c) ? 4 : 1}" name="c${i}" maxlength="6000"></textarea></label>`).join('')}<div class="row-gap"><button class="btn primary">Continuer</button><button type="button" class="btn" data-annuler>Annuler</button></div></form>`;
    zone.querySelector('textarea').focus(); zone.scrollIntoView({ block: 'nearest' });
    zone.querySelector('[data-annuler]').onclick = () => { zone.innerHTML = ''; };
    zone.querySelector('form').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); utiliser(remplir(p.contenu, Object.fromEntries(cs.map((c, i) => [c, String(f.get(`c${i}`))])))); };
  };
  $('#prQ').oninput = $('#prCat').onchange = () => { $('#prListe').innerHTML = liste($('#prQ').value.trim(), $('#prCat').value); };
  $('#prNew').onclick = () => formulaire();
  if (dernier) $('#prLast').onclick = () => formulaire({ titre: dernier.slice(0, 50), contenu: dernier.slice(0, 4000) });
  $('#prListe').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('voir' in d) { const li = b.closest('li'), z = li.querySelector('.prompt-entier'); z.hidden = !z.hidden; li.querySelector('[data-court]').hidden = !z.hidden; b.setAttribute('aria-expanded', String(!z.hidden)); b.textContent = z.hidden ? 'Aperçu' : 'Replier'; return; }
    if (d.use) lancer(d.use[0] === 'm' ? miens[d.use.slice(1)] : MODELES[d.use.slice(1)]);
    if (d.edit) { formulaire(miens[d.edit]); zone.scrollIntoView({ block: 'nearest' }); }
    if (d.copie) { const { titre, contenu, type } = MODELES[d.copie]; formulaire({ titre, contenu, type }); zone.scrollIntoView({ block: 'nearest' }); }
    if (d.del && confirm(`Supprimer « ${miens[d.del].titre} » ?`)) { try { await backend.deletePrompt(miens[d.del].id); renderPrompts(body, { backend, toast, utiliser, dernier }); } catch (err) { toast(err.message, true); } }
  };
}
