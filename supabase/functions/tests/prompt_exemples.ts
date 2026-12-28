// Des réponses d'exemple pour les champs des prompts proposés par Aura ; partagées par les tests.
export const VALEURS: Record<string, string> = {
  poste: "comptable", "expérience": "deux ans", notion: "les fractions", niveau: "débutant", "produit ou service": "un téléphone", prix: "90 000 francs", "usage du texte": "un courriel", texte: "Les enfant joue dehors.\n\nIl fait beau.",
  "langue à pratiquer": "anglais", sujet: "les voyages", "lecteur ou usage": "une réunion", destinataire: "la mairie", demande: "un acte de naissance", pays: "Sénégal", faits: "Demande déposée le 3 mars.", objectif: "apprendre à coudre", "temps par jour": "une heure", budget: "50 euros", "situation de départ": "débutant",
  "option A": "un panneau solaire", "option B": "un groupe électrogène", usage: "une petite boutique", "priorité": "le coût", information: "le café est mauvais pour le cœur", langage: "Python", "tâche": "renomme des photos", "système": "Windows", utilisateurs: "des élèves", "JSON, CSV, XML ou YAML": "CSV", contenu: "des livres", nombre: "20",
  objet: "un porte-clés", dimensions: "40 x 20 x 4", ambiance: "douce", "durée": "30", instruments: "piano", dessin: "un oiseau", couleurs: "bleu et blanc", "usage du code": "une page de connexion", code: "query = \"SELECT * FROM u WHERE n='\" + nom + \"'\"",
};

/** Un champ sans exemple particulier reçoit une valeur neutre : les prochains lots sont testés sans rien ajouter ici. */
export const exemple = (champ: string): string => VALEURS[champ] ?? ({ entreprise: "la société Kalando", "poste visé": "comptable", pays: "Sénégal" } as Record<string, string>)[champ] ?? `(${champ} : à voir)`;
export const exemples = (cs: string[]): Record<string, string> => Object.fromEntries(cs.map((c) => [c, exemple(c)]));
