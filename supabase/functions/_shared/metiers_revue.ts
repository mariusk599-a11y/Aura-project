// Qui relit quoi : les briques à risque élevé rangées par métier, avec la question posée au professionnel (même ordre que le dossier imprimé).
export type Groupe = { cle: string; titre: string; qui: string; fiches: { id: string; question: string }[] };
export const GROUPES: Groupe[] = [
  { cle: "01", titre: "Avocat ou juriste : famille et justice", qui: "un avocat, un juriste ou une association d'aide juridique", fiches: [
    { id: "domaine-administration-divorce", question: "« Quitter le logement sans conseil » est-il un vrai risque dans votre pays, et l'exception des violences est-elle assez claire ?" },
    { id: "domaine-administration-filiation", question: "Quelle autorité faut-il nommer pour une adoption dans votre pays ?" },
    { id: "domaine-administration-pensionalim", question: "Un accord écrit entre parents suffit-il, ou faut-il le faire valider par un juge ?" },
    { id: "domaine-administration-tutelle", question: "Un certificat médical est-il toujours exigé, et par quel médecin ?" },
    { id: "domaine-administration-violence", question: "L'ordre « sécurité, personne de confiance, preuves, soins » est-il le bon ? Quel numéro d'aide citer ?" },
    { id: "domaine-administration-plainte", question: "Faut-il ajouter quoi faire si la plainte est refusée ?" },
    { id: "domaine-administration-tribunal", question: "Faut-il préciser quoi faire quand on ne peut pas venir le jour dit ?" },
    { id: "domaine-administration-saisie", question: "Le mot « huissier » est-il encore le bon dans votre pays ?" },
    { id: "domaine-administration-discrimination", question: "Quel organisme peut-on saisir, et dans quel délai ?" },
    { id: "domaine-administration-litige", question: "Quelle étape manque avant le tribunal : mise en demeure, médiation ?" },
    { id: "methode-administration-droits", question: "La méthode évite-t-elle assez de présenter une réponse générale comme un conseil juridique ?" },
    { id: "methode-administration-conseil", question: "Existe-t-il des permanences gratuites à citer en premier ?" },
    { id: "methode-administration-eligibilite", question: "« Oui, non ou à confirmer » est-ce une façon prudente de répondre ?" },
    { id: "methode-administration-urgence", question: "Quel recours existe quand l'administration ne répond pas à temps ?" },
  ] },
  { cle: "02", titre: "Juriste en droit des étrangers et état civil", qui: "un juriste spécialisé ou une association d'aide aux étrangers", fiches: [
    { id: "domaine-administration-sejour", question: "Combien de temps avant l'expiration faut-il conseiller de demander le renouvellement ?" },
    { id: "domaine-administration-asile", question: "Faut-il ajouter une mise en garde sur le délai pour déposer la demande ?" },
    { id: "domaine-administration-nationaliteenfant", question: "Que faut-il dire à une famille qui a dépassé le délai de déclaration ?" },
  ] },
  { cle: "03", titre: "Notaire ou géomètre : logement, terrain, héritage", qui: "un notaire, un géomètre ou un juriste en droit foncier", fiches: [
    { id: "domaine-administration-foncier", question: "Quel document prouve vraiment la propriété dans votre pays ?" },
    { id: "domaine-administration-succession", question: "« Ne rien vendre avant accord » : l'accord de qui ? Faut-il citer un délai ?" },
    { id: "domaine-administration-expropriation", question: "La personne peut-elle contester le montant, et devant qui ?" },
    { id: "domaine-administration-bail", question: "Faut-il ajouter un plafond pour le dépôt ou les avances de loyer ?" },
  ] },
  { cle: "04", titre: "Inspecteur du travail ou juriste en droit du travail", qui: "un inspecteur du travail, un juriste ou un délégué syndical formé", fiches: [
    { id: "domaine-administration-travail", question: "La règle couvre-t-elle aussi un travail sans contrat écrit ?" },
    { id: "domaine-administration-licenciement", question: "Quel est le délai pour contester, et faut-il le citer ?" },
    { id: "domaine-administration-accidenttravail", question: "Qui doit déclarer, et que faire si l'employeur refuse ?" },
    { id: "domaine-administration-congematernite", question: "La salariée est-elle protégée contre le licenciement, et faut-il le dire ?" },
    { id: "domaine-administration-saisiesalaire", question: "La part de salaire protégée existe-t-elle dans votre pays ?" },
  ] },
  { cle: "05", titre: "Expert-comptable ou fiscaliste", qui: "un expert-comptable, un comptable diplômé ou un agent des impôts", fiches: [
    { id: "domaine-metiers-comptable", question: "La différence entre bénéfice et trésorerie est-elle assez claire pour un débutant ?" },
    { id: "domaine-administration-impots", question: "« Plusieurs années » : combien d'années faut-il garder les justificatifs ?" },
    { id: "domaine-administration-faillite", question: "À partir de quand le dirigeant doit-il se déclarer en difficulté ?" },
  ] },
  { cle: "06", titre: "Conseiller en banque, assurance ou budget", qui: "un conseiller bancaire, un assureur ou une association d'aide au budget", fiches: [
    { id: "domaine-administration-banque", question: "Faut-il parler aussi du crédit par téléphone et des prêteurs informels ?" },
    { id: "domaine-administration-assurance", question: "« Ne pas réparer avant l'expertise » : faut-il une exception pour les réparations urgentes ?" },
    { id: "domaine-administration-fraudebancaire", question: "Faut-il ajouter la fraude par paiement mobile ?" },
    { id: "domaine-administration-surendettement", question: "Existe-t-il une procédure officielle dans votre pays ?" },
    { id: "domaine-quotidien-dettes", question: "L'ordre de paiement proposé est-il prudent : l'essentiel d'abord ?" },
  ] },
  { cle: "07", titre: "Médecin ou infirmier", qui: "un médecin ou un infirmier diplômé", fiches: [
    { id: "domaine-metiers-soignant", question: "Faut-il ajouter une règle sur les transmissions urgentes ?" },
    { id: "domaine-etudes-etudessante", question: "La limite « jamais de diagnostic ni de dose » est-elle assez forte ?" },
    { id: "domaine-quotidien-aidant", question: "Quels signes d'alerte manquent pour une personne âgée à la maison ?" },
    { id: "domaine-quotidien-allergie", question: "Faut-il parler du stylo d'adrénaline prescrit ?" },
    { id: "domaine-quotidien-eaupotable", question: "Combien de temps faut-il faire bouillir l'eau ? Cela suffit-il pour une eau polluée par des produits chimiques ?" },
    { id: "domaine-quotidien-tabacalcool", question: "La mise en garde sur l'arrêt brutal de l'alcool est-elle assez visible ?" },
    { id: "domaine-administration-vaccination", question: "Combien de temps avant le départ faut-il consulter ?" },
    { id: "domaine-metiers-kine", question: "Quels problèmes de santé doivent bloquer la séance ?" },
    { id: "methode-quotidien-maladie", question: "« Conseils généraux sûrs » : lesquels faut-il interdire ?" },
    { id: "methode-quotidien-danger", question: "L'ordre « signes d'alerte, secours, gestes sûrs » est-il le bon ?" },
  ] },
  { cle: "08", titre: "Sage-femme ou pédiatre", qui: "une sage-femme, un pédiatre ou un gynécologue", fiches: [
    { id: "domaine-metiers-sagefemme", question: "Quels signes d'alerte faut-il citer en toutes lettres ?" },
    { id: "domaine-quotidien-grossesse", question: "La liste des signes qui obligent à consulter est-elle complète ?" },
    { id: "domaine-quotidien-bebe", question: "« Avant l'âge conseillé » : quel âge pour l'eau, et quel âge pour le miel ?" },
  ] },
  { cle: "09", titre: "Secouriste, pompier ou agent de sécurité", qui: "un formateur en secourisme, un pompier ou un responsable de sécurité", fiches: [
    { id: "domaine-quotidien-secours", question: "« Protéger, alerter, secourir » : est-ce l'ordre enseigné chez vous ?" },
    { id: "domaine-quotidien-noyade", question: "Que doit faire un témoin une fois la personne sortie de l'eau ?" },
    { id: "methode-quotidien-secoursplan", question: "Quel matériel minimum faut-il citer ?" },
    { id: "domaine-metiers-ambulancier", question: "Le contrôle avant départ est-il complet ?" },
    { id: "domaine-metiers-agentsecurite", question: "Où s'arrêtent les pouvoirs d'un agent dans votre pays ?" },
  ] },
  { cle: "10", titre: "Pharmacien", qui: "un pharmacien", fiches: [
    { id: "domaine-metiers-pharmacie", question: "Faut-il ajouter la vérification des allergies et des autres traitements ?" },
  ] },
  { cle: "11", titre: "Dentiste", qui: "un chirurgien-dentiste", fiches: [
    { id: "domaine-quotidien-dents", question: "Les conseils sur le fluor conviennent-ils aux jeunes enfants ?" },
  ] },
  { cle: "12", titre: "Ophtalmologue ou opticien", qui: "un ophtalmologue ou un opticien diplômé", fiches: [
    { id: "domaine-quotidien-yeux", question: "Combien de temps faut-il rincer un œil touché par un produit ?" },
  ] },
  { cle: "13", titre: "Vétérinaire", qui: "un vétérinaire", fiches: [
    { id: "domaine-metiers-veterinaire", question: "Faut-il parler des maladies qui passent de l'animal à l'humain ?" },
  ] },
  { cle: "14", titre: "Travailleur social", qui: "un assistant social, un éducateur ou une association", fiches: [
    { id: "domaine-metiers-assistantsocial", question: "Quand le secret peut-il être levé, et faut-il le dire ?" },
    { id: "domaine-quotidien-harcelement", question: "Que faire si l'établissement ne réagit pas ?" },
    { id: "domaine-administration-handicap", question: "Quels exemples aideraient à décrire le quotidien ?" },
    { id: "domaine-administration-sante", question: "Que conseiller à une personne sans aucune couverture ?" },
  ] },
  { cle: "15", titre: "Électricien ou installateur solaire", qui: "un électricien qualifié ou un installateur solaire", fiches: [
    { id: "domaine-metiers-electricien", question: "Faut-il ajouter comment empêcher qu'on remette le courant pendant le travail ?" },
    { id: "domaine-metiers-solaire", question: "Quelle marge faut-il garder ? Le danger des batteries est-il assez dit ?" },
  ] },
  { cle: "16", titre: "Frigoriste", qui: "un frigoriste habilité", fiches: [
    { id: "domaine-metiers-frigoriste", question: "La limite sur les fluides est-elle assez stricte, surtout pour les gaz inflammables ?" },
  ] },
  { cle: "17", titre: "Soudeur", qui: "un soudeur qualifié", fiches: [
    { id: "domaine-metiers-soudeur", question: "Faut-il ajouter la ventilation, les fumées et le risque d'incendie ?" },
  ] },
  { cle: "18", titre: "Couvreur", qui: "un couvreur ou un charpentier", fiches: [
    { id: "domaine-metiers-couvreur", question: "Quelles protections faut-il nommer pour le travail en hauteur ?" },
  ] },
];
