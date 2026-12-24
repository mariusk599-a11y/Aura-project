"""Vocabulaire courant ajouté aux domaines : les mots que les gens emploient vraiment. « famille-domaine » : mots sans accent."""

_TEXTE = """
metiers-developpeur: faire un site web;creer un site web;typescript;react;bug dans mon;fonction qui;github;php;base de donnees de mon
metiers-tableur: formule excel;recherchev;tableau de calcul;feuille de calcul;somme si
metiers-comptable: faire une facture;facture pour un client;comptabilite;livre de caisse;grand livre;rapprochement bancaire;cloture des comptes;fiche de paie
metiers-commercial: vendre sur internet;vendre en ligne;vendre plus;augmenter mes ventes;argumentaire;relance client;closing;demarchage;porte a porte
metiers-marketing: attirer des clients;promouvoir;faire connaitre;referencement;publicite en ligne;fideliser
metiers-rh: recruter;embaucher;entretien annuel;mon employe;mes employes;gestion du personnel;motiver mon equipe
metiers-projet: diagramme de gantt;planifier un projet;gestion de projet;cahier des charges;retroplanning
metiers-enseignant: preparer un cours;fiche pedagogique;ma classe;mes eleves;gerer une classe;lecon pour
metiers-soignant: pansement;transmission infirmiere;prise de sang;soins infirmiers;devenir infirmier
metiers-agriculteur: mildiou sur;faire pousser;mais;tomates en plein champ;hectare;planter du;igname;anacarde;cafe cacao;hevea;palmier a huile;pesticide;riziculture
metiers-eleveur: poules pondeuses;chevre;mouton;vache;porc;lapin;couveuse;aliment pour volaille;poulets de chair
metiers-macon: construire une maison;construire ma maison;fondation;brique;coffrage;crepi;construire un mur;mortier;maconnerie;chainage
metiers-electricien: cable electrique;interrupteur;court circuit;brancher une;installation electrique;compteur electrique qui saute
metiers-plombier: fuite d eau;wc bouche;evier bouche;lavabo;chasse d eau;douche qui;plomberie;debouch
metiers-mecanicien: mecanique auto;courroie;boite de vitesse;bruit moteur;joint de culasse;radiateur de voiture;alternateur
metiers-couturier: robe a coudre;ourlet;fermeture eclair;boubou;mesures pour une;patron de couture
metiers-coiffeur: salon de coiffure;tissage;perruque;defris;coupe homme;barbier;manucure
metiers-restaurateur: mon restaurant;carte de restaurant;cuisine professionnelle;couverts;ouvrir un restaurant;resto
metiers-commercant: ventes de vetements;ma boutique;ma clientele;reapprovisionn;inventaire;superette;grossiste;vendre au marche
metiers-entrepreneur: ouvrir un commerce;monter une affaire;investisseur;mon entreprise;creer mon activite;lever des fonds
metiers-menuisier: armoire;table en bois;chaise en bois;placard;scie;vernir;lit en bois
metiers-peintre: peindre une facade;peindre un batiment;sous couche;peinture qui cloque;chantier de peinture
metiers-soudeur: grille en fer;baguette de soudure;soudure a l arc;acier;portail en fer
metiers-carreleur: pose de carreaux;poser du carrelage;carreler;colle a carrelage;sol a carreler
metiers-boulanger: croissant;baguette de pain;faire du pain;pate a pain;boulangerie;patissier;levure
metiers-chauffeur: yango;uber;livraison a domicile;camion;conducteur de bus;moto taxi
metiers-logisticien: conteneur;chaine d approvisionnement;gestion d entrepot;bon de livraison;import export
metiers-secretaire: prise de rendez vous;agenda du directeur;assistante de direction;accueil des visiteurs;archives de bureau
metiers-graphiste: retouche d image;design graphique;vectoriel;fichier pour impression;mise en page graphique
metiers-journaliste: article de presse;conference de presse;fact checking;verifier une rumeur;redaction web
metiers-traducteur: traduire un document professionnel;memoire de traduction;tarif de traduction;traducteur
metiers-immobilier: louer ma maison;estimation d un bien;annonce immobiliere;gestion locative;acquereur
metiers-agentsecurite: controle d acces;securite privee;videosurveillance;rapport de ronde
metiers-hotellerie: chambre d hotel;reservation d hotel;client de l hotel;receptionniste;airbnb a gerer
metiers-guide: visite touristique;groupe de touristes;agence de voyage;site touristique
metiers-communitymanager: gerer une page facebook;repondre aux commentaires;engagement des abonnes;calendrier de posts
metiers-nettoyage: societe de menage;nettoyer des bureaux;contrat de nettoyage;produits professionnels de nettoyage
metiers-reparateur: telephone tombe dans l eau;reparer un telephone;reparer un ordinateur;changer un ecran;reparer une television;electromenager;atelier de reparation
metiers-solaire: panneaux photovoltaiques;regulateur solaire;pompe solaire;dimensionner une installation
metiers-consultant: prestataire;auto entrepreneur client;facturer une mission;trouver des missions;upwork;fiverr
metiers-animateur: animateur radio;animer une emission
metiers-cafe: buvette;vendre a manger;garbadrome;vente de nourriture
metiers-bijoutier: bijoux;boucles d oreilles;bracelet;collier de perles
etudes-maths: cercle;surface d un;surface du;volume d un;triangle;thales;second degre;inconnue;pythagore;thales;pourcentage;fonction affine;exercice de math;trigonometrie;puissance de dix;racine carree;perimetre;aire d un
etudes-physique: loi de newton;masse et poids;pression physique;energie potentielle;chute libre;vitesse moyenne;tension et intensite
etudes-chimie: tableau periodique;ion;ph d une;equilibrer une;solution chimique;oxydation;electron
etudes-svt: systeme digestif;respiration cellulaire;adn;chromosome;coeur et circulation;systeme immunitaire;digestion;squelette
etudes-histoire: guerre froide;revolution francaise;revolution industrielle;premiere guerre;seconde guerre;napoleon;decolonisation;traite de versailles;apartheid;civilisation
etudes-geographie: continent;fleuve;desertification;densite de;urbanisation;latitude;migration urbaine;ressources naturelles
etudes-grammaire: les fautes;faute d orthographe;passe compose;subjonctif;imparfait;complement d objet;pluriel des;analyse grammaticale;fautes de francais;corrige mon texte;corrige ce texte
etudes-litterature: dissertation;bibliographie;moliere;victor hugo;resume de livre;commentaire compose;dissertation litteraire;aime cesaire;senghor;ahmadou kourouma;theme du roman;fiche de lecture
etudes-philosophie: dissertation de philo;le bonheur;la liberte est;sujet de philo;platon;kant;bonheur sujet;le devoir philo;l etat philo;descartes;philosophique
etudes-anglais: apprendre l anglais rapidement;apprendre l anglais;l anglais;present perfect;preterit;verbe anglais;texte en anglais;vocabulaire anglais;grammaire anglaise
etudes-espagnol: mon texte en espagnol;texte en espagnol;en espagnol;verbe espagnol;vocabulaire espagnol
etudes-economie: marche economie;chomage et inflation;politique budgetaire;produit interieur brut;agent economique
etudes-gestion: bilan cours;ratio;charges fixes;budget previsionnel cours;comptabilite cours;bts gestion
etudes-droit: cours de droit;commentaire d arret;code civil;droit du travail cours;responsabilite civile;infraction
etudes-informatique: complexite;variable en;binaire;systeme d exploitation;tri a bulles;cours d informatique
etudes-statistiques: moyenne et mediane;loi normale;variance;correlation;test statistique
etudes-sciencepo: regime politique;separation des pouvoirs;parlement;souverainete;elections cours;geopolitique
etudes-sociologie: classe sociale;mobilite sociale;famille sociologie;enquete sociologique;stratification
etudes-arts: impressionnisme;picasso;mouvement artistique;analyser un tableau;lire une partition;baroque
etudes-etudessante: muscle du;os du;tension arterielle cours;systeme nerveux;physiopathologie;etudiant infirmier
etudes-finance: taux interet compose;van et tri;marche financier;rentabilite financiere;action et obligation
etudes-marketingcours: cible marketing;cycle de vie du produit;cours de marketing;comportement du consommateur
etudes-agronomie: ph du sol;fertilisation;irrigation;rendement agricole;semences
etudes-ecologie: changement climatique;chaine alimentaire;ecosysteme;pollution de;deforestation;gaz a effet
etudes-astronomie: planetes;eclipse;phases de la lune;soleil et terre;big bang;comete
etudes-geologie: volcanisme;tremblement de terre;plaques tectoniques;erosion;fossile roche
etudes-electronique: diode;condensateur;multimetre;microcontroleur;raspberry
etudes-cybersecurite: securite informatique;injection sql;cryptographie;ctf;vulnerabilite
etudes-ia: apprentissage automatique;chatgpt fonctionne;grand modele de langage;algorithme d apprentissage
etudes-psychologie: psychologie de l enfant;attachement;conditionnement;biais cognitif;emotions cours
etudes-education: plan de lecon;theorie de l apprentissage;concours d enseignant;inclusion scolaire
etudes-communication: communication interpersonnelle;plan de communication cours;journalisme cours
etudes-lecture: son ou;lettres de l alphabet;apprendre a ecrire;methode syllabique;lire en cp
etudes-calcul: regle de trois;proportionnalite;tables de multiplication;poser une division;multiplier;compter jusqu;retenue;nombre decimal
etudes-architecture: plan d une maison;plan d etage;maquette d architecture;coupe et elevation
etudes-histoireafrique: soundiata;samory;royaume du dahomey;histoire de la cote d ivoire;esclavage;abomey;ghana ancien
etudes-programmation: apprendre a coder;apprendre python;tableau en c;pointeur;pseudo code
etudes-languesafricaines: bete;malinke;senoufo;peul;fon;yoruba;ewe;haoussa
administration-passeport: passeport perdu;passeport expire;renouvellement de passeport
administration-visa: refus de visa;visa touristique;visa de travail;rendez vous au consulat;visa refuse
administration-identite: piece perdue;renouveler ma carte;carte d identite perdue;recepisse
administration-etatcivil: copie d acte;erreur sur mon acte;livret de famille;extrait d acte
administration-impots: declarer mes revenus;impots;avis d imposition;taxe fonciere;contribuable;dgi
administration-bail: propriet;expuls;quittance;etat des lieux;colocataire;contrat de location;preavis de logement
administration-banque: obtenir un pret;un pret pour;cheque;ouvrir un compte;frais bancaires;pret;rib;cheque sans provision;compte cloture;interdit bancaire
administration-assurance: assurance auto;declarer un accident;constat amiable;prime d assurance;resilier mon assurance;degat des eaux
administration-sante: carte vitale;cnam;frais medicaux;remboursement medical;prise en charge medicale
administration-retraite: partir a la retraite;points retraite;releve de carriere;cnps;retraite anticipee
administration-chomage: un cv;faire un cv;entretien d embauche;recherche d emploi;trouver un travail;trouver un emploi;chercher du travail;postuler
administration-travail: mon patron ne;ne me paie pas;patron;mon patron;mon salaire;cdd;cdi;heures sup;salaire non paye;demissionner;fiche de paie
administration-mariage: marier a la mairie;contrat de mariage;regime matrimonial;certificat de celibat
administration-divorce: divorcer;separer de mon mari;separer de ma femme;droit de visite;garde alternee
administration-succession: heriter;part d heritage;biens du defunt;faire un testament;donation notaire
administration-permis: passer le permis;examen du code;permis perdu;echanger mon permis;retrait de permis
administration-creation: entreprise individuelle;ouvrir une societe;kbis;rccm;cepici;micro entreprise
administration-litige: vendeur refuse;escroque;article defectueux;service apres vente;consommateur
administration-sejour: carte de sejour;sans papiers;devenir francais;renouveler mon titre;regularis
administration-scolarite: inscrire mon fils;inscrire ma fille;a l ecole;bourse d etude;excuser une absence;absence de mon enfant;inscrire mon enfant;certificat de scolarite;changer d ecole;releve de notes;parcoursup
administration-foncier: acheter un terrain;vendre un terrain;litige foncier;lotissement;parcelle
administration-casier: extrait judiciaire
administration-plainte: deposer plainte;aller a la police;agresse;on m a vole;depot de plainte
administration-aidesociale: aide de l etat;sans ressources;banque alimentaire;caf;rsa
administration-handicap: carte handicap;mdph;allocation adulte handicape;enfant handicape
administration-filiation: adopter un enfant;adopter;reconnaitre un enfant;test de paternite;tuteur legal
administration-urbanisme: permis pour construire;agrandir ma maison;autorisation de construire
administration-association: statuts de l association;fonder une association;dissoudre une association
administration-marchepublic: repondre a un appel;appel d offre;dossier de soumission
administration-douane: frais de douane;colis bloque;importer une voiture;dedouaner
administration-operateur: resilier mon;coupure internet;orange mtn moov;facture telephonique
administration-electeur: s inscrire pour voter;carte electorale
administration-etudesetranger: bourse pour etudier;etudier en france;etudier au canada;universite etrangere
creation-roman: ecrire un livre;ecrire un roman;intrigue;synopsis de roman;prologue
creation-nouvelle: une nouvelle fantastique;ecrire une nouvelle;nouvelle litteraire;raconte une histoire;raconte moi une histoire;histoire pour dormir;invente une histoire;ecris une histoire
creation-poeme: poemes;sonnet;acrostiche;rime;strophe;vers sur
creation-chanson: ecrire une chanson;berceuse;couplets;zouglou;afrobeat paroles
creation-scenario: synopsis;synopsis d un film;web serie;dialogue de film;storyboard
creation-dessinanime: cartoon;personnage anime;episode de dessin
creation-bd: super heros;case de bd;bulle de bd;webtoon
creation-theatre: scene comique;piece pour l ecole;comedie;tragedie
creation-discours: discours de;discours pour;speech;prendre la parole;texte a lire devant
creation-article: article de blog;rediger un article;publier un article;titre d article
creation-reseaux: post instagram;post facebook;publication facebook;post pour;legende instagram;legende pour ma photo;statut whatsapp;hashtag;tweet;thread
creation-publicite: annonce pour vendre;annonce de vente;message publicitaire;spot radio;accroche publicitaire
creation-identite: creer un logo;dessiner un logo;couleurs de ma marque;embleme
creation-affiche: carte d invitation;faire part;carte de visite;brochure;poster
creation-photo: belles photos;photographier;eclairage photo;selfie;retoucher une photo;prendre des photos
creation-video: video tiktok;monter une video;short;transition video;filmer
creation-podcast: lancer un podcast;episode de podcast
creation-jeu: inventer un jeu;creer un jeu;jeu de cartes;jeu de plateau;roblox;unity
creation-siteweb: texte de site;pages de mon site;site vitrine;contenu de mon site
creation-prompt: ecrire un prompt;instruction pour l ia;prompt pour
creation-presentation: une presentation;faire des slides;presentation power;expose en diapo
creation-marque: nom pour mon;nom pour ma;nom de societe;nom de restaurant;trouver un nom de
creation-mode: dessiner une robe;creer des vetements;collection capsule
creation-decoration: decorer;decorer mon salon;decorer ma chambre;couleurs du salon
creation-danse: apprendre une danse;pas de danse;danser;enchainement de danse
creation-musique: composer;suite d accords;beatmaking;melodie de;guitare;piano;fl studio
creation-message: message d anniversaire;message pour ma;message pour mon;texte d amour;sms romantique;remerciement;voeux
creation-personnage: creer un personnage;fiche de personnage;mechant de l histoire
creation-coursenligne: creer une formation;vendre une formation;programme de formation;videos de cours
creation-evenement: organiser un concert;organiser un spectacle;soiree;programme de la soiree
quotidien-cuisine: crepe;beignet;faire des pates;salade;cuisiner;que manger ce soir;ingredients;pate a crepe;omelette;pizza;soupe;mariner;poulet au four;gateau au chocolat;que cuisiner
quotidien-budget: gerer mon argent;gerer mon salaire;trop depenser;mes depenses;fins de mois
quotidien-menage: nettoyer;tache d huile;tache de;ranger ma maison;depoussier;salle de bain sale;mauvaise odeur
quotidien-jardin: planter;tomates dans mon jardin;semer;legumes au jardin;engrais naturel;tailler mes
quotidien-bricolage: monter un meuble;fixer une etagere;trou dans le mur;visser;porte qui grince;machine a laver ne;frigo ne
quotidien-voyage: visiter;partir en vacances;sejour en;voyager;que voir a
quotidien-sport: pompes;abdos;prendre du muscle;gym a la maison;m entrainer;endurance;squats;faire du sport
quotidien-sommeil: mal dormir;m endormir;nuit blanche;ronfl;reveille la nuit;cauchemar
quotidien-alimentation: perdre du poids;prendre du poids;bien manger;manger equilibre;proteines;sucre dans
quotidien-parent: mes enfants;enfant qui;punir;eduquer;mon petit garcon;ma petite fille;caprice;ne m obeit
quotidien-animaux: mon chien;mon chat;dresser;croquettes;litiere;perroquet
quotidien-voiture: une roue;ma roue;roue de secours;ma voiture ne;demarre plus;voyant allume;panne de voiture;essence;vendre ma moto;vendre ma voiture
quotidien-achats: quel telephone acheter;choisir un;bon rapport;comparer les prix;quel ordinateur
quotidien-fete: organiser une fete;gateau d anniversaire idee;surprise pour;soiree entre amis;cadeau
quotidien-numerique: internet ne marche;application ne s ouvre;ordinateur lent;mise a jour;whatsapp;installer une application;sauvegarder mes photos
quotidien-securite: compte facebook pirate;compte pirat;recuperer un compte;recuperer mon compte;compte pirate;hacke;code whatsapp;proteger mon compte;lien suspect;double authentification
quotidien-energie: baisser ma facture;facture d electricite;economiser l electricite;clim;consomme trop
quotidien-organisation: gerer mon temps;planning personnel;organiser ma journee;organiser ma semaine;liste de taches;je remets tout
quotidien-relations: mon ami;ma copine;mon copain;mon mari;ma femme;me reconcilier;excuses a;gerer un conflit
quotidien-demenagement: changer de maison;faire mes cartons
quotidien-secours: brulure;brule;coupure profonde;saigne du nez;intoxication;pique par;mordu;electrocute;evanouissement
quotidien-senior: mon grand pere;ma grand mere;maison de retraite;personne agee qui
quotidien-beaute: masque pour le visage;boutons sur;soin de la peau;cheveux crepus;pousse des cheveux;maquillage;deodorant;taches sur le visage
quotidien-vetements: quoi porter;m habiller;quelle tenue;couleurs assorties
quotidien-transport: aller a;prendre le bus;covoiturage;embouteillage
quotidien-dettes: rembourser mes;trop de credits;je dois de l argent
quotidien-epargne: economiser;faire des economies;investir mon argent;mettre de l argent de cote;placer mon argent
quotidien-stress: gerer mon stress;je stresse;crise d angoisse;me calmer;trop de pression
quotidien-nuisibles: paludisme;moustiquaire;cafards;souris dans;insectes dans;serpent dans
quotidien-bebe: bebe ne dort;mon bebe;pleure la nuit;faire ses dents;lait maternel;sieste du bebe
quotidien-grossesse: enceinte de;futur bebe;nausees;premier trimestre;suivi de grossesse
quotidien-langue: apprendre l espagnol;apprendre le francais;parler anglais;ameliorer mon anglais;mon accent
quotidien-lecteur: livre a me;conseiller un film;conseille un film;recommande un livre;serie a regarder
quotidien-maisonlocation: appartement a louer;louer un appartement;trouver un logement;agence de location
quotidien-lessive: tache sur une chemise;tache d huile sur une;laver du blanc;linge blanc
quotidien-football: equipe de foot;entrainement pour mon equipe;foot;dribble;gardien de but
quotidien-plage: apprendre a nager;natation
quotidien-allergie: a une allergie aux;enfant allergique
quotidien-mariageperso: mon mariage;preparer mon mariage;ceremonie de mariage
administration-violence: mon mari me frappe;ma femme me frappe;me frappe;me bat;il me menace;elle me menace;violence conjugale;mon pere me frappe;peur de mon mari;m a viole;viol
administration-licenciement: me licencier;etre licencie;licenci
administration-voisinage: mon voisin fait;bruit la nuit;voisin bruyant;ma voisine
administration-reconnaissance: faire reconnaitre mon diplome
administration-subvention: financement pour mon projet
metiers-maintenance: entretien des machines
metiers-pepinieriste: mildiou;maladie des plantes
quotidien-conservation: conserver du;conserver de la;conserver mon;sans frigo;garder au frais
quotidien-course: marathon;preparer un marathon
quotidien-jardinbalcon: feuilles qui jaunissent
quotidien-bricolage: isoler le bruit;isoler ma chambre
"""
MOTS = {cle.strip(): [m.strip() for m in mots.split(";") if m.strip()] for cle, mots in (l.split(":", 1) for l in _TEXTE.strip().splitlines())}
