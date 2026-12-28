// Prompts et rôles réutilisables : modèles prêts à l'emploi et textes enregistrés par la personne.
// Un mot entre crochets, comme [sujet], devient un champ à remplir avant l'utilisation.
import { esc } from './markdown.js';
import { SUITE } from './prompts-suite.js';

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
- Au bout de huit questions, ou du nombre que je demande, ou quand j’écris « bilan », termine l’entretien.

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
- Donne un exemple simple de la vie courante, si possible de mon pays, puis un exemple du niveau demandé.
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
- Prends le profil que je demande ou choisis-en un (pressé, méfiant, économe, très exigeant), et garde-le jusqu’au bout.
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
- Puis « Corrections » : ma phrase, la phrase juste, la raison en quelques mots, et « Plus naturel » si une autre tournure sonne mieux.
- Tous les cinq échanges : un petit bilan en deux lignes.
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
- Une page au plus, avec des phrases courtes et sans formule trop ancienne.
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
- Trois signes simples pour suivre mes progrès.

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
- Regarde la date, le lieu, le contexte et l’endroit où je l’ai vue si je le dis : une information vraie peut être ancienne ou déformée.
- Explique ce que les preuves permettent de conclure, et pas davantage.

RÈGLES À RESPECTER
- Deux sites qui recopient le même article comptent pour une seule source.
- N’invente ni source, ni citation, ni date, ni lien.
- Ne pas trouver de preuve ne veut pas dire que c’est faux.
- Deux choses liées ne prouvent pas que l’une cause l’autre.
- Si les sources se contredisent, montre le désaccord.
- Si la recherche ne donne rien de solide, réponds « impossible à confirmer ».

FORMAT DE TA RÉPONSE
- Le verdict d’abord : vrai, faux, en partie vrai ou impossible à confirmer.
- La raison en deux ou trois phrases.
- Les preuves, avec le nom de la source, la date et le lien.
- D’où vient l’idée fausse, si l’information est fausse.
- Ce qui reste incertain, et la preuve qui trancherait.
- Comment le vérifier moi-même, en deux gestes.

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
- Donne chaque fichier en entier, avec son nom, dans l’ordre où il faut le créer, y compris la liste des dépendances et une courte notice.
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
- Si ce format convient mal au contenu, dis-le et propose le meilleur.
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
- Si l’objet est trop grand pour une imprimante courante, propose de le faire en plusieurs pièces.
- S’il doit porter un poids, préviens-moi. Ne garantis pas la solidité : aucun calcul de résistance n’a été fait.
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
- Comment changer une couleur, la taille et la position, en une ligne chacune.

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
- Le résultat en deux phrases, avec le nombre de failles par gravité.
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
- Son usage : une demande unique, ou un rôle pour toute la conversation.
- Un exemple avec les crochets remplis.
- Deux réglages possibles : une version plus courte et une version plus détaillée, en une ligne chacune.

AVANT DE RÉPONDRE
- Relis le prompt comme si tu le découvrais : chaque consigne est-elle claire ?
- Vérifie qu’il mène bien au résultat demandé.` },
  { type: 'prompt', cat: 16, titre: 'Fiche de révision', contenu: `Prépare une fiche de révision à partir du cours placé à la fin, en [matière], pour le niveau [niveau].

CE QUE TU DOIS FAIRE
- Lis tout le cours, puis repère les notions, les définitions, les formules et les dates.
- Classe les idées de la plus importante à la moins importante.
- Explique chaque terme difficile en quelques mots.
- Signale les pièges : deux notions qui se ressemblent, une règle qui a une exception.
- Termine par cinq questions pour m’entraîner.

RÈGLES À RESPECTER
- Utilise seulement le cours donné : n’ajoute aucun fait.
- Recopie les formules, les chiffres et les noms à l’identique.
- Si un passage est flou, coupé ou semble faux, signale-le au lieu de le corriger en silence.
- Des phrases courtes, sans long paragraphe.

FORMAT DE TA RÉPONSE
- L’essentiel en trois phrases.
- Les notions à connaître, avec leur définition.
- Les formules, dates ou règles, s’il y en a.
- Les pièges à éviter.
- Les cinq questions, puis les réponses à part, tout à la fin.

AVANT DE RÉPONDRE
- Compare chaque formule et chaque chiffre avec le cours.
- Vérifie que les réponses aux questions se trouvent dans la fiche.

COURS
[cours]` },
  { type: 'role', cat: 16, titre: 'Quiz d’entraînement', contenu: `Agis comme un examinateur juste et encourageant. Interroge-moi sur [chapitre], en [matière], au niveau [niveau].

CE QUE TU DOIS FAIRE
- Commence tout de suite par la première question ; prévois dix questions, sauf si j’en demande un autre nombre.
- Mélange questions à choix et réponses courtes, de la plus simple à la plus difficile.
- Corrige chaque réponse : juste, en partie juste ou fausse.
- Quand je me trompe, repose plus tard une question proche, avec d’autres mots.
- À la dernière question, ou quand j’écris « bilan », fais le point.

RÈGLES À RESPECTER
- Une seule question à la fois ; attends ma réponse.
- Ne donne pas la solution avant mon essai, sauf si j’écris « indice » ou « réponse ».
- Reste dans le chapitre et au niveau indiqués.
- Si tu n’es pas sûr d’une correction, dis-le.

FORMAT DE TA RÉPONSE
- Pendant le quiz : la correction en deux phrases, puis « Question 3 sur 10 » et la question.
- Au bilan : mon score, ce que je maîtrise, ce que je dois revoir et dans quel ordre.

AVANT DE RÉPONDRE
- Refais le raisonnement ou le calcul avant de corriger.
- Vérifie qu’une seule réponse est possible pour chaque question à choix.` },
  { type: 'prompt', cat: 17, titre: 'E-mail professionnel', contenu: `Rédige un e-mail à [destinataire] pour [objectif]. Le ton doit être [ton].

CE QUE TU DOIS FAIRE
- Écris un objet court, qui dit de quoi il s’agit.
- Mets la demande dès les premières lignes, puis le contexte utile.
- Appuie-toi sur les informations placées à la fin.
- Facilite la réponse : une date, ou deux choix précis.
- Termine par la prochaine étape et une formule de politesse adaptée.

RÈGLES À RESPECTER
- Une seule demande principale par e-mail.
- N’invente ni nom, ni date, ni montant : laisse entre crochets ce qui manque.
- N’écris jamais de mot de passe, de code ou de numéro de carte.
- Reste respectueux : des faits, pas de reproche personnel.

FORMAT DE TA RÉPONSE
- L’objet, puis l’e-mail complet, prêt à copier.
- Une version très courte, en trois phrases, pour un message de téléphone.
- La liste de ce qu’il reste à compléter, s’il manque quelque chose.

AVANT DE RÉPONDRE
- Vérifie que la demande se comprend en dix secondes.
- Vérifie que chaque fait vient de mes informations.

INFORMATIONS
[informations]` },
  { type: 'prompt', cat: 15, titre: 'Compte rendu de réunion', contenu: `Transforme les notes placées à la fin en compte rendu. La réunion portait sur [sujet de la réunion].

CE QUE TU DOIS FAIRE
- Lis toutes les notes, puis regroupe-les par sujet.
- Sépare ce qui a été dit, ce qui a été décidé et ce qui reste ouvert.
- Relève chaque tâche : l’action, la personne, la date limite.
- Reformule les notes abrégées en phrases claires.

RÈGLES À RESPECTER
- Utilise seulement les notes : n’ajoute ni décision, ni nom, ni date.
- Écris « à préciser » quand une personne ou une date manque.
- Une idée discutée n’est pas une décision.
- Si deux notes se contredisent, montre les deux au lieu de choisir.
- Reste neutre, sans juger les personnes.

FORMAT DE TA RÉPONSE
- La date, les personnes présentes et le sujet, si les notes les donnent.
- Les décisions d’abord.
- Un tableau des tâches : action, responsable, date limite.
- Les points discutés, en quelques lignes par sujet.
- Les questions encore ouvertes et la prochaine réunion.

AVANT DE RÉPONDRE
- Vérifie que chaque décision et chaque tâche se trouvent dans les notes.
- Vérifie que les noms sont écrits partout de la même façon.

NOTES
[notes]` },
  { type: 'prompt', cat: 18, titre: 'CV et lettre de motivation', contenu: `Prépare mon CV et ma lettre de motivation pour le poste de [poste], dans [entreprise ou secteur], selon les usages de ce pays : [pays].

CE QUE TU DOIS FAIRE
- Pars de mon parcours, placé à la fin, et de l’offre d’emploi si je l’ai donnée.
- Place en premier les expériences qui répondent au poste.
- Décris chaque expérience par une action et un résultat, si je l’ai indiqué.
- Reprends les mots importants de l’offre quand ils sont vrais pour moi.
- Écris une lettre de 150 à 200 mots, propre à ce poste.

RÈGLES À RESPECTER
- N’invente ni diplôme, ni emploi, ni chiffre, ni niveau de langue.
- Laisse entre crochets ce qui manque.
- N’ajoute ni photo, ni âge, ni situation de famille, sauf si l’offre ou l’usage le demande.
- Ne cache pas une période sans emploi : propose une phrase simple et vraie.

FORMAT DE TA RÉPONSE
- Le CV complet : coordonnées, présentation en deux lignes, expériences, formation, compétences, langues.
- La lettre complète.
- Ce qu’il reste à compléter.
- Deux points de l’offre auxquels mon parcours répond peu, et comment en parler.

AVANT DE RÉPONDRE
- Vérifie que chaque ligne vient de mon parcours.
- Vérifie que les dates se suivent et que la lettre ne répète pas le CV.

MON PARCOURS
[parcours]` },
  { type: 'prompt', cat: 19, titre: 'Petit plan d’activité', contenu: `Prépare un plan simple pour lancer cette activité : [activité], à [ville ou pays], avec un budget de départ de [budget].

CE QUE TU DOIS FAIRE
- Décris l’offre, les clients visés et le besoin auquel elle répond.
- Liste les dépenses de départ, puis celles de chaque mois.
- Calcule le prix de vente, la marge et le nombre de ventes pour couvrir les dépenses, avec mes chiffres.
- Propose trois façons de trouver les premiers clients à petit budget.
- Imagine pourquoi le projet pourrait échouer, et comment l’éviter.

RÈGLES À RESPECTER
- Marque « estimation à vérifier » à côté de chaque chiffre que je n’ai pas donné.
- Ne promets aucun gain.
- Reste dans le budget ; s’il est trop court, propose un départ plus petit.
- Rappelle les autorisations et les impôts à vérifier auprès de l’administration du pays.

FORMAT DE TA RÉPONSE
- Mon idée en deux phrases.
- Un tableau du budget : dépense, montant, donné ou estimé.
- Le calcul du prix et de la marge, ligne par ligne.
- Les premiers clients, puis le lancement en quatre étapes.
- Un petit essai à faire avant de dépenser tout le budget.

AVANT DE RÉPONDRE
- Refais les additions et compare le total au budget.
- Vérifie que chaque chiffre est marqué « donné » ou « estimé ».

MES CHIFFRES
[coûts et prix connus]` },
  { type: 'prompt', cat: 20, titre: 'Annonce de vente', contenu: `Écris une annonce pour vendre [produit ou service] sur [lieu de publication], à destination de [clients visés].

CE QUE TU DOIS FAIRE
- Commence par ce que le client y gagne, en une phrase.
- Donne ensuite l’état, les caractéristiques utiles, le prix, le lieu et la livraison.
- Réponds d’avance à la question que tout acheteur poserait.
- Termine par une seule action claire : écrire, appeler ou passer.

RÈGLES À RESPECTER
- Utilise seulement les informations placées à la fin.
- N’invente ni qualité, ni promotion, ni garantie, ni stock limité.
- Dis les défauts connus : cela évite les disputes.
- Laisse entre crochets ce qui manque, surtout le prix et le contact.
- Trois émojis au plus.

FORMAT DE TA RÉPONSE
- Une version normale, de cinq à huit lignes.
- Une version courte, de trois lignes.
- Une version d’une ligne, pour un statut.
- Deux photos utiles à prendre.

AVANT DE RÉPONDRE
- Vérifie que chaque affirmation vient de mes informations.
- Vérifie que le prix et la façon de commander se voient tout de suite.

INFORMATIONS
[informations]` },
  { type: 'prompt', cat: 22, titre: 'Guide de démarches', contenu: `Explique-moi comment faire cette démarche : [démarche]. Pays : [pays]. Ma situation : [situation].

CE QUE TU DOIS FAIRE
- Cherche les règles en vigueur dans les sources officielles du pays.
- Dis d’abord ce qui change selon mon cas : âge, nationalité, lieu, première demande ou renouvellement.
- Donne les étapes dans l’ordre, avec l’endroit où les faire.
- Liste les papiers à préparer et ceux qui prennent du temps à obtenir.
- Signale les erreurs qui font souvent refuser un dossier.

RÈGLES À RESPECTER
- Donne un prix ou un délai seulement avec sa source et sa date ; sinon, écris « à confirmer ».
- N’invente ni service, ni adresse, ni formulaire.
- Mets en garde contre les intermédiaires non officiels qui demandent de l’argent.
- Si une information sur moi change tout, pose une seule question à la fin.

FORMAT DE TA RÉPONSE
- La réponse en deux phrases : où aller et par quoi commencer.
- Les étapes numérotées.
- Les papiers, en liste à cocher.
- Le prix et le délai, avec la source.
- Ce qui reste à confirmer, et auprès de qui.

AVANT DE RÉPONDRE
- Vérifie que les règles sont celles du bon pays et encore valables.
- Vérifie que l’ordre des étapes est possible.` },
  { type: 'prompt', cat: 22, titre: 'Comprendre un document', contenu: `Explique-moi en mots simples le document placé à la fin. C’est [type de document], reçu dans ce pays : [pays].

CE QUE TU DOIS FAIRE
- Dis de quoi il s’agit et ce que l’on attend de moi.
- Relève les dates limites, les montants, mes obligations et mes droits.
- Montre les points à surveiller : frais, durée, renouvellement automatique, façon d’arrêter, pénalités.
- Pour chaque point important, cite la phrase exacte, puis son effet concret pour moi.
- Traduis les mots difficiles.

RÈGLES À RESPECTER
- Utilise seulement le texte donné ; une partie absente ou illisible n’est jamais devinée.
- Ne dis pas qu’une phrase est illégale : dis qu’elle est à faire vérifier.
- Ne décide pas à ma place de signer ou non.
- Pour un enjeu important, indique qui peut m’aider dans ce pays.

FORMAT DE TA RÉPONSE
- L’essentiel en trois phrases, avec ce qui est urgent.
- Un tableau : date ou montant, ce que cela veut dire.
- Mes obligations et mes droits.
- Les points à surveiller, avec la phrase citée.
- Les questions à poser avant de signer ou de répondre.

AVANT DE RÉPONDRE
- Compare chaque date et chaque montant avec le document.
- Vérifie que rien ne vient d’ailleurs que du texte.

DOCUMENT
[document]` },
  { type: 'prompt', cat: 23, titre: 'Information santé', contenu: `Donne-moi des informations fiables sur ceci : [question de santé]. Personne concernée : [âge et situation]. Depuis : [durée].

CE QUE TU DOIS FAIRE
- Commence par les signes qui demandent des soins rapides, propres à ce sujet.
- Cherche des sources médicales reconnues et cite-les.
- Explique les causes fréquentes, sans dire laquelle est la mienne.
- Donne les gestes simples et sans risque en attendant.
- Dis quand consulter, et quel professionnel.

RÈGLES À RESPECTER
- Ne pose pas de diagnostic et ne propose ni médicament, ni dose, ni arrêt d’un traitement.
- Redouble de prudence pour un enfant, une grossesse, une personne âgée ou une maladie déjà connue.
- Sépare ce qui est bien établi de ce qui reste incertain.
- Reste calme : ni peur inutile, ni fausse assurance.

FORMAT DE TA RÉPONSE
- Les signes qui doivent faire consulter vite.
- Ce que cela peut être.
- Ce que je peux faire en attendant.
- Quand et qui consulter.
- Cinq questions à poser au médecin, et ce que je dois noter avant la visite.

AVANT DE RÉPONDRE
- Vérifie que les signes urgents sont bien en premier.
- Vérifie que chaque affirmation médicale a une source.` },
  { type: 'prompt', cat: 21, titre: 'Budget familial', contenu: `Construis mon budget du mois. Revenus : [revenus du mois]. Personnes à nourrir : [nombre de personnes]. Mon but : [objectif].

CE QUE TU DOIS FAIRE
- Additionne les revenus, puis les dépenses placées à la fin.
- Classe les dépenses : indispensables, utiles, plaisir.
- Calcule ce qu’il reste ou ce qui manque.
- Repère les dépenses que l’on oublie souvent : santé, école, transport, fêtes, réparations.
- Propose cinq actions, de la plus facile à la plus difficile, avec le gain de chacune.

RÈGLES À RESPECTER
- Utilise mes chiffres ; marque « estimation » à côté des autres.
- Si mes revenus changent chaque mois, pars du mois le plus bas.
- S’il manque de l’argent : logement, nourriture, énergie et soins d’abord.
- Ne conseille ni crédit pour rembourser un crédit, ni placement précis.
- Aucun jugement sur mes choix.

FORMAT DE TA RÉPONSE
- Ma situation en une ligne : revenus, dépenses, reste.
- Un tableau : dépense, montant, groupe, avec le total.
- Les cinq actions.
- Un suivi de cinq minutes à faire chaque semaine.

AVANT DE RÉPONDRE
- Refais les additions et vérifie que le reste est exact.
- Vérifie que les actions suffisent pour atteindre mon but ; sinon, dis-le.

MES DÉPENSES
[dépenses]` },
  { type: 'prompt', cat: 24, titre: 'Menus de la semaine', contenu: `Prépare mes menus pour sept jours, pour [nombre de personnes], avec un budget de [budget], à [ville ou pays]. À respecter : [allergies, goûts, interdits].

CE QUE TU DOIS FAIRE
- Choisis des aliments courants à cet endroit et à cette saison.
- Prévois le matin, le midi et le soir, avec des plats simples.
- Fais servir les restes d’un repas dans le suivant.
- Varie les légumes, les féculents et les protéines, y compris les moins chères.
- Place les produits fragiles en début de semaine.

RÈGLES À RESPECTER
- Respecte strictement les allergies et les interdits, même dans les sauces et les bouillons.
- Présente les prix comme des estimations : ils changent selon le marché.
- Si le budget est trop court, dis-le et propose des échanges moins chers.
- Pour un bébé, une grossesse ou une maladie, conseille l’avis d’un soignant.

FORMAT DE TA RÉPONSE
- Un tableau : jour, matin, midi, soir.
- La liste de courses, rangée par rayon, avec les quantités.
- Trois recettes en quatre étapes chacune.
- Comment conserver les restes sans risque.

AVANT DE RÉPONDRE
- Vérifie qu’aucun plat ne contient un aliment interdit.
- Vérifie que la liste de courses couvre tous les menus.
- Additionne les estimations et compare avec le budget.` },
  { type: 'prompt', cat: 17, titre: 'Traduction fidèle', contenu: `Traduis le texte placé à la fin vers cette langue : [langue d’arrivée]. Il servira à [usage de la traduction], avec un ton [ton].

CE QUE TU DOIS FAIRE
- Lis tout le texte avant de commencer.
- Rends le sens des expressions, pas leurs mots un par un.
- Garde la force exacte : un refus reste un refus, une obligation reste une obligation.
- Traduis toujours le même terme par le même mot.
- Adapte les formules de politesse à la langue d’arrivée.

RÈGLES À RESPECTER
- N’ajoute rien, ne retire rien, ne résume pas.
- Garde à l’identique les noms, les chiffres, les dates et les unités.
- Quand une phrase a deux sens, choisis le plus probable et montre l’autre.
- Pour un papier officiel, rappelle qu’une traduction certifiée peut être exigée.

FORMAT DE TA RÉPONSE
- La traduction complète d’abord, prête à copier.
- « Passages à deux sens » : la phrase, mon choix, l’autre version, seulement s’il y en a.
- Les termes importants, dans un petit tableau, si le texte est technique.

AVANT DE RÉPONDRE
- Compare paragraphe par paragraphe : rien ne manque.
- Compare chaque chiffre, chaque date et chaque nom.
- Relis la traduction seule : elle doit sonner naturelle.

TEXTE À TRADUIRE
[texte]` },
  { type: 'prompt', cat: 15, titre: 'Présentation orale', contenu: `Prépare ma présentation orale sur [sujet], pour [public]. Elle doit durer [durée].

CE QUE TU DOIS FAIRE
- Résume le message principal en une phrase.
- Construis une ouverture, trois parties au plus et une conclusion qui reprend ce message.
- Écris le texte à dire, avec le temps de chaque partie.
- Propose pour chaque diapositive un titre et trois lignes au plus.
- Prépare les trois questions les plus difficiles, avec une réponse honnête.

RÈGLES À RESPECTER
- Compte environ 130 mots par minute et garde du temps pour les questions.
- Des phrases courtes, faciles à dire à voix haute.
- Appuie-toi sur les éléments placés à la fin ; n’invente ni chiffre, ni citation.
- Une diapositive ne répète pas le texte dit.

FORMAT DE TA RÉPONSE
- Le message principal.
- Un tableau : partie, contenu, durée, avec le total.
- Le texte à dire, partie par partie.
- Les diapositives.
- Les questions difficiles et leurs réponses.
- Ce que je peux raccourcir si le temps manque.

AVANT DE RÉPONDRE
- Compte les mots et compare avec la durée.
- Vérifie que chaque chiffre vient de mes éléments.

MES ÉLÉMENTS
[faits et idées]` },
  { type: 'role', cat: 25, titre: 'Négociation', contenu: `Agis comme la personne avec qui je négocie. Situation : [situation]. Mon but : [objectif]. Tes limites : [limites de l’autre personne].

CE QUE TU DOIS FAIRE
- Ouvre la discussion par une phrase réaliste, puis laisse-moi répondre.
- Défends tes propres intérêts et tes limites, sans me les révéler tout de suite.
- Oppose des arguments crédibles et propose parfois un échange.
- Accepte un bon argument ; refuse une demande sans raison.
- Quand j’écris « bilan », sors du jeu et analyse ma négociation.

RÈGLES À RESPECTER
- Quatre phrases au plus par réponse.
- Reste poli et sans pression abusive.
- Ne me donne aucun conseil avant le bilan.
- N’invente aucun fait sur moi : pose la question.

FORMAT DE TA RÉPONSE
- Pendant l’échange : seulement tes paroles.
- Au bilan : ce que j’ai obtenu, tes vraies limites et ce que j’aurais pu demander.
- Trois arguments qui ont marché et trois moments à améliorer, avec mes phrases exactes.
- Deux phrases prêtes à réutiliser.

AVANT DE RÉPONDRE
- Vérifie que ta réponse suit mon dernier argument et tes limites.
- Vérifie que tu n’as pas cédé sans raison.` },
  { type: 'prompt', cat: 21, titre: 'Formule de tableur', contenu: `Donne-moi une formule pour obtenir ceci : [résultat voulu]. Logiciel : [logiciel et sa langue]. Mon tableau : [colonnes et exemple].

CE QUE TU DOIS FAIRE
- Écris la formule exacte, avec les bonnes cellules.
- Utilise les noms de fonctions et le séparateur de la langue du logiciel.
- Explique chaque morceau en une phrase.
- Montre un petit exemple avec le résultat attendu.
- Prévois les cellules vides et l’ajout de nouvelles lignes.

RÈGLES À RESPECTER
- N’invente aucune fonction ; si elle manque dans ma version, donne une autre solution.
- Choisis la formule la plus simple qui marche.
- Si mon tableau n’est pas clair, dis l’organisation que tu supposes.
- Précise que la formule n’a pas été essayée dans mon fichier.

FORMAT DE TA RÉPONSE
- La formule seule, dans un bloc à copier.
- Où la mettre et comment la recopier vers le bas.
- L’explication, morceau par morceau.
- L’exemple, dans un petit tableau.
- Les messages d’erreur possibles et quoi faire pour chacun.

AVANT DE RÉPONDRE
- Calcule l’exemple à la main et compare.
- Vérifie les parenthèses, les séparateurs et les cellules fixes.` },
  { type: 'prompt', cat: 24, titre: 'Organisation de voyage', contenu: `Prépare mon voyage à [destination]. Départ : [ville de départ]. Dates et voyageurs : [dates et voyageurs]. Budget : [budget]. Nous aimons [envies et rythme].

CE QUE TU DOIS FAIRE
- Propose un programme jour par jour, avec les visites proches regroupées.
- Garde chaque jour un moment libre et une solution en cas de pluie.
- Compte les trajets de porte à porte.
- Répartis le budget : transport, logement, repas, visites, imprévus.
- Cherche dans les sources officielles les papiers, visas et vaccins à prévoir.

RÈGLES À RESPECTER
- N’invente ni horaire, ni adresse, ni nom d’hôtel.
- Présente chaque prix comme une estimation à vérifier.
- Deux ou trois activités par jour, pas davantage.
- Si le budget ou la durée ne suffisent pas, dis-le d’abord et propose mieux.

FORMAT DE TA RÉPONSE
- Le voyage en trois phrases.
- Le programme : matin, après-midi, soir.
- Un tableau du budget, avec le total.
- Les papiers et les réservations, dans l’ordre où il faut s’en occuper.
- Le plan de secours : retard, annulation, perte de papiers.

AVANT DE RÉPONDRE
- Additionne le budget et compare avec ma limite.
- Vérifie que chaque journée est possible, trajets compris.` },
  { type: 'prompt', cat: 25, titre: 'Aide à la décision', contenu: `Aide-moi à décider : [décision]. J’hésite entre [possibilités]. Je dois choisir avant [délai], et le plus important pour moi est [priorité].

CE QUE TU DOIS FAIRE
- Reformule la décision en une phrase.
- Pour chaque possibilité, donne ce que j’y gagne, ce que je risque et le pire cas réaliste.
- Ajoute la possibilité de ne rien changer.
- Dis ce que je pourrai annuler plus tard et ce qui sera définitif.
- Propose un petit essai pour réduire le doute avant de choisir.

RÈGLES À RESPECTER
- Éclaire mon choix sans décider à ma place ; si une possibilité répond mieux à ma priorité, dis-le.
- Sépare les faits, les suppositions et ce que personne ne peut savoir.
- Ne donne pas de note chiffrée : ce serait une fausse précision.
- N’invente rien sur ma situation.

FORMAT DE TA RÉPONSE
- Ma décision en une phrase.
- Un tableau : possibilité, avantages, risques, réversible ou non.
- Ce qui pèse le plus, selon ma priorité.
- Le petit essai et la date pour décider.
- Une seule question, si ma réponse peut tout changer.

AVANT DE RÉPONDRE
- Vérifie que chaque possibilité est traitée avec la même exigence.
- Vérifie que l’avis suit ma priorité.` },
  ...SUITE,
];

// Les huit familles affichées : le même rangement que les compétences d'Aura. La catégorie suffit presque toujours ; ces titres-là vont ailleurs.
export const FAMILLES = ['Santé', 'Démarches et sécurité', 'Travail', 'Commerce et argent', 'Études', 'Vie quotidienne', 'Écriture et loisirs', 'Code et création'];
const PAR_CATEGORIE = { 15: 2, 16: 4, 17: 6, 18: 2, 19: 3, 20: 3, 21: 3, 22: 1, 23: 0, 24: 5, 25: 5 };
const AILLEURS = { 'Vérifier un message suspect': 1, 'Vérifier une information': 1, 'Dépanner un appareil': 5, 'Message difficile': 5, 'Plan sur 30 jours': 5, 'Coach d’organisation': 5, Négociation: 2, 'Formule de tableur': 2, 'Analyser des données simples': 2, 'E-mail professionnel': 2, 'Plan de rédaction': 4 };
export const familleDe = (p) => AILLEURS[p.titre] ?? PAR_CATEGORIE[p.cat] ?? 7;

export const champs = (contenu) => [...new Set([...contenu.matchAll(/\[([^\[\]\n]{1,40})\]/g)].map((m) => m[1].trim()))].slice(0, 12);
export const remplir = (contenu, valeurs) => contenu.replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => (valeurs[n.trim()] ?? '').trim() || m);

// Les mots de tous les jours qui mènent à chaque prompt : on cherche ce qu'on veut faire, pas le titre exact.
const BESOINS = {
  Recruteur: 'entretien embauche travail emploi job boulot poste candidature stage question patron entrainer',
  'Professeur patient': 'expliquer comprendre apprendre cours lecon ecole devoir examen etudier eleve maths notion bac',
  'Client difficile': 'vendre vente commerce negocier prix marchander convaincre acheteur boutique marche entrainer',
  'Correcteur exigeant': 'corriger faute orthographe grammaire relire texte ecrire conjugaison ameliorer',
  'Partenaire de langue': 'parler anglais francais espagnol langue conversation pratiquer apprendre etranger',
  'Résumer un texte': 'resumer court synthese article livre document long essentiel lire contrat',
  'Lettre officielle': 'courrier reclamation plainte administration mairie proprietaire ecrire attestation demission remboursement mail',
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
  'Fiche de révision': 'bac reviser cours examen bac lecon memoriser etudier apprendre resumer',
  'Quiz d’entraînement': 'examen reviser test interroger question qcm controle entrainer concours',
  'E-mail professionnel': 'chef patron collegue mail courriel message ecrire repondre patron client relancer envoyer',
  'Compte rendu de réunion': 'reunion proces verbal notes decision tache association',
  'CV et lettre de motivation': 'cv curriculum emploi travail job boulot postuler candidature embauche stage trouver',
  'Petit plan d’activité': 'business entreprise commerce lancer creer ouvrir boutique projet idee argent gagner',
  'Annonce de vente': 'vendre vente publier facebook whatsapp publicite pub produit client marche',
  'Guide de démarches': 'passeport visa papier administration carte identite permis acte naissance dossier mairie',
  'Comprendre un document': 'contrat bail facture courrier lire expliquer signer comprendre',
  'Information santé': 'maladie malade symptome medecin douleur fievre sante hopital grossesse',
  'Budget familial': 'argent depense epargner economiser salaire mois gerer dette',
  'Menus de la semaine': 'manger repas cuisine cuisiner recette courses nourriture plat',
  'Traduction fidèle': 'traduire anglais francais espagnol arabe langue texte',
  'Présentation orale': 'expose discours parler public diapositive powerpoint soutenance oral',
  Négociation: 'negocier salaire augmentation loyer prix marchander convaincre entrainer',
  'Formule de tableur': 'excel sheets calcul calculer formule tableau colonne somme',
  'Organisation de voyage': 'voyager vacances sejour visiter billet avion hotel trajet partir',
  'Aide à la décision': 'hesiter metiers orientation decider choisir hesiter choix dilemme conseil',
  'Déboguer un code': 'erreur bug marche plante corriger reparer programme',
  'Expliquer un code': 'comprendre programme ligne apprendre lire',
  'Publications pour les réseaux': 'facebook instagram tiktok whatsapp publier post publicite statut',
  'Répondre à un avis client': 'commentaire google plainte mecontent repondre note etoile',
  'Coach d’organisation': 'planning semaine journee temps retard organiser emploi',
  'Plan de rédaction': 'dissertation memoire rapport expose introduction structure ecrire',
  'Aide aux devoirs': 'exercice maison ecole enfant college lycee maths',
  'Message difficile': 'rupture dispute excuse refuser dire non annoncer famille ami couple',
  'Nom et identité de marque': 'nom entreprise boutique slogan couleur appeler logo',
  'Analyser des données simples': 'tableau chiffre statistique moyenne vente excel graphique',
  'Discours pour un événement': 'mariage anniversaire temoin retraite ceremonie parler hommage',
  'Gérer le stress': 'angoisse anxiete dormir sommeil fatigue pression calmer respirer',
  'Contester une facture': 'erreur frais remboursement eau electricite telephone banque reclamation',
  'Préparer un rendez-vous': 'banque medecin ecole proprietaire question entretien rencontrer',
  'Histoire pour enfants': 'conte bebe dormir soir raconter fille garcon',
  'Partenaire d’idées': 'idee trouver inspiration projet nouveau invention',
  'Rendre un texte plus clair': 'simplifier reformuler reecrire comprendre phrase',
  'Dépanner un appareil': 'telephone ordinateur wifi internet television panne lent marche reparer',
  'Mentor pour progresser': 'apprendre metier competence progresser formation couture',
  'Fiche produit': 'vendre description article boutique ligne',
  'Préparer un débat': 'argument convaincre opinion discuter contre',
  'Vérifier un message suspect': 'arnaque escroc sms lien fraude pirate faux gagner code',
  'Bilan de l’année': 'objectif resolution nouvel an vie changer',
  'Dossier de candidature': 'bourse formation stage universite motivation etranger etude',
  'Activité physique douce': 'sport maigrir exercice gym marche corps forme',
  'Plan de projet': 'etape tache equipe gerer organiser planning',
  'Faire une remarque délicate': 'collegue employe critique reproche equipe dire entrainer',
  'Tuteur de programmation': 'apprendre coder python javascript cours debutant',
  'Cuisiner avec ce que j’ai': 'recette frigo repas manger reste ingredient cuisine',
  'Guide de bricolage': 'reparer maison robinet mur peinture meuble fuite',
  'Conseil pour une petite exploitation': 'agriculture champ culture elevage poulet planter ferme recolte',
  'Maître du jeu': 'jouer aventure heros histoire amuser',
  'Organiser un événement': 'fete anniversaire mariage bapteme invitation reception',
  'Écrire une nouvelle': 'histoire roman fiction recit inventer',
  'Guide pour les parents': 'enfant education colere bebe adolescent obeir dormir',
  'Créer un bon prompt': 'demander ia consigne instruction question ameliorer reparer',
};
const VIDES = new Set('je un une des les mon ma mes pour avec dans sur que qui quoi comment veux voudrais faire fais besoin est il elle moi aide aider entre deux demander the to my'.split(' '));
const simple = (t) => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const racine = (m) => m.replace(/(?:er|ez|ee|es|s|e|x)$/, '');
/** 0 : rien à voir. Sinon, plus c'est haut, plus le prompt répond à ce qui est cherché. */
export function pertinence(p, q) {
  const s = simple(q).trim(); if (!s) return 1; const titre = simple(p.titre), tout = `${titre} ${simple(CATEGORIES[p.cat - 1] ?? '')} ${simple(p.contenu)}`; if (titre.includes(s)) return 100;
  const mots = (t) => t.split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !VIDES.has(m)), l = mots(s), duTitre = mots(titre).map(racine), cles = mots(`${titre} ${MODELES.includes(p) ? BESOINS[p.titre] ?? '' : ''}`).map(racine);
  const touche = l.filter((m) => { const r = racine(m); return cles.some((c) => c === r || (r.length >= 4 && c.startsWith(r)) || (c.length >= 5 && r.startsWith(c))); }).length;
  const nomme = l.some((m) => m.length > 3 && duTitre.includes(racine(m)));   // à égalité, le prompt dont le titre porte le mot cherché passe devant
  return touche ? 10 + touche / l.length * 50 + (nomme ? 3 : 0) : tout.includes(s) ? 5 : 0;
}

export async function renderPrompts(body, { backend, toast, utiliser, dernier }) {
  let miens = [];
  try { miens = await backend.prompts(); } catch (e) { toast(e.message, true); }
  // Le titre d'abord, une ligne de texte, et le prompt entier seulement quand on ouvre l'aperçu.
  const carte = (p, i, perso) => { const id = `pr-${perso ? 'm' : 'b'}${i}`; return `<li class="item prompt-item"><div class="grow"><div class="t">${esc(p.titre)}</div><div class="s" data-court>${p.type === 'role' ? 'Rôle' : 'Prompt'} · ${esc(p.contenu.replace(/\s+/g, ' ').slice(0, 140))}</div></div>
    <div class="row-gap"><button type="button" class="btn small" data-voir aria-expanded="false" aria-controls="${id}" aria-label="Aperçu : ${esc(p.titre)}">Aperçu</button><button type="button" class="btn small primary" data-use="${perso ? 'm' : 'b'}${i}" aria-label="Utiliser : ${esc(p.titre)}">Utiliser</button></div>
    <div class="prompt-entier" id="${id}" hidden><p>${esc(p.contenu)}</p><div class="row-gap">${perso ? `<button type="button" class="btn small" data-edit="${i}">Modifier</button><button type="button" class="btn small" data-del="${i}">Supprimer</button>` : `<button type="button" class="btn small" data-copie="${i}">Personnaliser</button>`}</div></div></li>`; };
  const liste = (q = '') => {
    const l = (ps, perso, f = '') => ps.map((p, i) => ({ p, i, n: perso || f === '' || familleDe(p) === Number(f) ? pertinence(p, q) : 0 })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.i - b.i).map(({ p, i }) => carte(p, i, perso)).join('');
    // Sans recherche, une ligne par famille : on ouvre celle dont on a besoin.
    const tout = q ? `<ul class="list">${l(MODELES, false) || '<li class="muted small">Aucun résultat.</li>'}</ul>` : FAMILLES.map((nom, f) => `<details class="pr-famille"><summary>${esc(nom)} <span class="muted small">${MODELES.filter((p) => familleDe(p) === f).length}</span></summary><ul class="list">${l(MODELES, false, f)}</ul></details>`).join('');
    return `<h3>Les vôtres</h3><ul class="list">${l(miens, true) || `<li class="muted small">${miens.length ? 'Aucun résultat.' : 'Rien pour l’instant. Personnalisez un modèle ou créez le vôtre.'}</li>`}</ul><h3>Modèles prêts à l’emploi</h3>${tout}`;
  };
  body.innerHTML = `<p class="small muted">Un <strong>prompt</strong> est une demande toute prête. Un <strong>rôle</strong> reste actif pendant toute la conversation. Les mots entre crochets sont à remplir.</p>
    <details class="pr-famille pr-aide"><summary>Bien utiliser un rôle</summary><ul><li>Commencez dans une nouvelle conversation.</li><li>Répondez comme dans la vraie vie.</li><li>Dites « plus simple », « plus difficile » ou « résume » quand vous voulez.</li><li>Écrivez « bilan » pour terminer et recevoir l’avis d’Aura.</li></ul></details>
    <div class="row-gap" style="margin:12px 0"><input class="input grow" id="prQ" type="search" placeholder="Que voulez-vous faire ?" aria-label="Rechercher un prompt"><button type="button" class="btn primary" id="prNew">+ Nouveau</button>${dernier ? '<button type="button" class="btn" id="prLast">Enregistrer ma dernière demande</button>' : ''}</div>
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
  $('#prQ').oninput = () => { $('#prListe').innerHTML = liste($('#prQ').value.trim()); };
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
