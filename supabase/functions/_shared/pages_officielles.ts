import { CREER_ENTREPRISE } from "./prudence.ts";
import { formalitesCommerce, paysConcerne } from "./pays.ts";

/** Démarches courantes en Côte d'Ivoire : la page officielle et ce qu'elle dit. Relevé à la main ; à relire deux fois par an.
 *  Ces repères servent même quand la recherche web ou la base ne répond pas : rien n'est alors inventé. */
export const RELEVE = { iso: "2026-12-24", texte: "24 décembre 2026" };
export type PageDemarche = { url: string; titre: string; repere: string; /** page simple, relue en direct quand elle répond */ direct?: boolean };
type Regle = PageDemarche & { sujet: RegExp };

const EN_LIGNE = "La demande se fait en ligne sur e-justice.ci, la plateforme du ministère de la Justice : choisir son profil, joindre les pièces, payer, puis suivre la demande sur le site. ";
const REGLES: Regle[] = [
  {
    sujet: CREER_ENTREPRISE, direct: true, url: "https://cepici.ci/creation-entreprise", titre: "CEPICI : création d'entreprise",
    repere: "En Côte d'Ivoire, la création d'entreprise se fait au Guichet des formalités des entreprises du CEPICI (Centre de Promotion des Investissements en Côte d'Ivoire), guichet unique : il facilite les formalités de création, d'exploitation, de transmission et d'extension des entreprises et contribue à réduire leurs coûts et délais. "
      + "La page officielle propose à télécharger, selon la forme choisie : entreprise individuelle (personne physique) : liste exhaustive des pièces, déclaration sur l'honneur, formulaire unique ; SARL : liste exhaustive des pièces, avec une liste différente selon que le capital est inférieur ou supérieur à 10 millions FCFA, déclaration sur l'honneur du greffe ; SA : liste exhaustive des pièces selon que le capital est égal ou supérieur à 10 millions FCFA. "
      + "Démarche : choisir la forme juridique, télécharger la liste des pièces correspondante sur cette page, réunir les pièces, puis déposer le dossier au guichet du CEPICI. Adresse : Immeuble Grand Siècle, carrefour PISAM, Cocody, Abidjan. Téléphone : +225 25 22 01 79 01. "
      + "Cette page ne donne ni montant de frais ni délai : les demander au guichet.",
  },
  {
    sujet: /(?<!\p{L})pass[e]?ports?(?!\p{L})/iu, url: "https://snedai.com/passeport-en-cote-divoire/", titre: "SNEDAI : passeport en Côte d'Ivoire",
    repere: "Passeport ivoirien, demande faite en Côte d'Ivoire. Étapes : 1) pré-enrôlement, rendez-vous et paiement sur monpasseport.ci (le formulaire papier est aussi gratuit dans les centres) ; 2) paiement : 40 000 FCFA, en ligne ou en espèces dans une banque BACI, Ecobank ou NSIA Banque (garder le reçu) ; 3) enrôlement en personne au centre choisi : contrôle des pièces, empreintes, photo ; exiger le reçu d'enrôlement ; 4) retrait par le titulaire lui-même : 72 heures après la validation par la police de l'air et des frontières. "
      + "Première demande, adulte ivoirien d'origine : photo d'identité récente, carte nationale d'identité valide (original et copie), extrait de naissance original, reçu de paiement et, si la demande est faite en ligne, formulaire et attestation de rendez-vous reçus par e-mail. En plus : registre de commerce pour un commerçant, attestation de travail pour un chauffeur, acte de mariage pour porter le nom de l'époux. "
      + "De 14 à 18 ans : en plus, autorisation parentale légalisée à la mairie et carte d'identité du parent (original et copie). Avant 14 ans : mêmes pièces, sans la carte d'identité de l'enfant. "
      + "Renouvellement : passeport expiré : mêmes pièces plus l'ancien passeport (original et copie) ; passeport non expiré, adulte ivoirien d'origine : photo et ancien passeport (original et copie) ; en ligne, ajouter les documents reçus par e-mail. "
      + "Centres SNEDAI : Cocody +225 27 22 41 38 39, Marcory +225 27 21 26 36 88. Hors de Côte d'Ivoire, la demande passe par l'ambassade ou le consulat et le montant est différent.",
  },
  {
    sujet: /cartes? (nationales? )?d['’ ]?identit[ée]s?|(?<!\p{L})cni(?!\p{L})/iu, direct: true, url: "https://www.oneci.ci/nos-produits/carte-identite/documents-a-fournir", titre: "ONECI : carte nationale d'identité, documents à fournir",
    repere: "Carte nationale d'identité (CNI) ivoirienne, délivrée par l'ONECI. Étapes : 1) acheter le timbre d'enrôlement en ligne (rnpp.ci) : 5 000 FCFA ; 2) aller en personne dans un centre d'enrôlement avec le reçu et les documents originaux, pour les empreintes ; 3) garder le récépissé ; un SMS prévient quand la carte est prête ; 4) retirer la carte dans les 3 mois. Elle est valable 10 ans et obligatoire dès 16 ans. Le délai de fabrication varie : appeler le 1340. "
      + "Première demande, personne née en Côte d'Ivoire : extrait ou copie intégrale d'acte de naissance de moins de 2 ans, certificat de nationalité de moins de 2 ans, reçu du timbre ; copie de la carte d'identité d'un parent si possible ; justificatif pour certaines professions ; femme mariée : acte de mariage ou livret. "
      + "Renouvellement : ancienne carte, sa photocopie ou un document portant son numéro, extrait de naissance original et certificat de nationalité de moins de 2 ans, reçu du timbre. "
      + "Carte perdue ou volée (duplicata) : déclaration de perte faite au commissariat, copie recto verso de la carte ou document portant le numéro NNI, extrait de naissance, reçu du timbre. "
      + "Agences ouvertes du lundi au vendredi de 8 h à 17 h et le samedi de 8 h à 13 h.",
  },
  {
    sujet: /casiers? judiciaires?/iu, direct: true, url: "https://e-justice.ci/requests/cj", titre: "e-Justice Côte d'Ivoire : casier judiciaire",
    repere: "Casier judiciaire en Côte d'Ivoire. " + EN_LIGNE + "Il est délivré uniquement en version numérique. Prix : 2 500 FCFA plus 500 FCFA de frais de service ; pour un étranger né à l'étranger : 10 000 FCFA plus 500 FCFA. "
      + "Pièces, personne née en Côte d'Ivoire : extrait d'acte de naissance original ; acte de mariage si elle est mariée ; jugement de séparation de corps s'il y en a un. Ivoirien né à l'étranger : extrait de naissance en français, légalisé par une ambassade ou un consulat de Côte d'Ivoire. Étranger né à l'étranger : extrait de naissance certifié conforme par le consulat de son pays en Côte d'Ivoire. La page n'indique pas de délai.",
  },
  {
    sujet: /certificats? de nationalit[ée]/iu, direct: true, url: "https://e-justice.ci/requests/cni", titre: "e-Justice Côte d'Ivoire : certificat de nationalité",
    repere: "Certificat de nationalité ivoirienne. " + EN_LIGNE + "Prix : 2 500 FCFA plus 500 FCFA de frais de service. Par filiation (un parent ivoirien) : extrait d'acte de naissance et pièce d'identité du parent ivoirien. Par mariage, naturalisation, adoption ou déclaration : d'autres pièces sont demandées, la liste est sur la page. Il n'est délivré qu'une fois en version numérique : ensuite, demander un duplicata sur le même site. La page n'indique pas de délai.",
  },
  {
    sujet: /(extraits?|actes?|copies? int[ée]grales?|bulletins?)( d['’e ]+acte)?( de)? naissances?/iu, url: "https://servicepublic.gouv.ci/accueil/detaildemarcheparticulier/1/277/1", titre: "Service Public de Côte d'Ivoire : copie d'acte de naissance",
    repere: "Extrait ou copie intégrale d'acte de naissance en Côte d'Ivoire : la demande se fait à la mairie ou au centre d'état civil qui a enregistré la naissance. À apporter : les références de l'acte (numéro, année, date, nom et prénoms) ou une ancienne copie. "
      + "Le Service Public indique 2 500 FCFA et 48 heures pour une copie intégrale, mais cette page date de 2016 : faire confirmer le montant et le délai par la mairie. "
      + "L'ONECI a présenté en décembre 2026 un portail de demande en ligne des actes d'état civil ; l'adresse officielle est à vérifier sur oneci.ci ou au 1340, sans passer par un site inconnu. Pour la carte d'identité, l'extrait doit avoir moins de 2 ans.",
  },
  {
    sujet: /permis de conduire|(?<!\p{L})(mon|le|un|du) permis(?! de (?!conduire)| d['’])(?!\p{L})/iu, url: "https://www.transports.gouv.ci/sites/default/files/permis_de_conduire.pdf", titre: "Ministère des Transports : permis de conduire, documents et tarifs",
    repere: "Permis de conduire en Côte d'Ivoire : inscription dans une auto-école, examen théorique, examen pratique, puis édition du permis dans un Centre de Gestion Intégrée (CGI). Services en ligne : eservices.cgi.ci. Tarifs du document officiel, qui ne porte pas de date (à confirmer au CGI) ; les frais de l'auto-école n'y figurent pas. "
      + "Nouveau permis : enregistrement 11 000 FCFA (moto, A), 16 000 (voiture, B) ou 21 000 (CE, DE), plus édition 7 500. Pièces : pièce d'identité valide, certificats d'aptitude aux examens théorique et pratique, attestation d'enregistrement (copies, avec les originaux à présenter). "
      + "Renouvellement : examen 3 500 et édition 10 000 ; pièce d'identité et permis original. Permis perdu, volé ou abîmé (duplicata) : 10 000 ; pièce d'identité, déclaration de perte ou permis abîmé et, en cas de perte, attestation de non-retrait. Permis international : 15 000 ; pièce d'identité et permis national valide. Échange d'un permis étranger : examen 3 500 et édition 85 000 ; pièce d'identité, permis étranger et autorisation d'échange.",
  },
];
const ICI = /ivoir|abidjan|yamoussoukro|bouak[ée]|korhogo|daloa|san[- ]p[ée]dro|yopougon|cocody|abobo|marcory|treichville|oneci|snedai/iu;
const AILLEURS = /s[ée]n[ée]gal|(?<!\p{L})mali|burkin|ghan[aé]|(?<!\p{L})togo|b[ée]nin|guin[ée]e|cameroun|gabon|congo|nig[eé]r|tchad|maroc|marocain|alg[ée]ri|tunisi|mauritani|lib[ée]ria|fran[cç]|belg|suisse|canad|qu[ée]bec|[ée]tats-unis|am[ée]ricain|britanni|allemagn|allemand|espagn|itali|portugal|schengen|union europ|chin[eo]|tur(c|qu)|duba[iï]/iu;
/** Ce qui parle du document sans demander à l'obtenir : voyage, visa, histoire, papier d'un autre domaine. */
const AUTRE_SUJET = /(?<!\p{L})(visas?|histoire|puissance|voyager sans|roman|po[èe]me|d[ée]finition|permis de construire|permis de s[ée]jour)(?!\p{L})/iu;

/** Pages officielles utiles à la demande, deux au plus. Sans pays nommé, le fuseau horaire d'Abidjan vaut indication. */
export function pagesDemarche(t: string, fuseau?: string | null): PageDemarche[] {
  if (AUTRE_SUJET.test(t) || !(ICI.test(t) || paysConcerne(t)?.tld === "ci" || fuseau === "Africa/Abidjan" && !AILLEURS.test(t))) return [];
  return REGLES.map((r) => ({ r, i: r.sujet === CREER_ENTREPRISE && formalitesCommerce(t) ? 0 : t.search(r.sujet) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).slice(0, 2).map((x) => x.r);
}

/** Question courte et générale : sa réponse peut resservir à quelqu'un d'autre. Jamais si elle parle d'une personne précise. */
export const reponseReutilisable = (t: string) => t.trim().split(/\s+/).length <= 14 && !/\d{4,}|@|https?:|(?<!\p{L})(je suis|j['’]ai|m['’]appelle|ma femme|mon mari|mon fils|ma fille|mon p[èe]re|ma m[èe]re|monsieur|madame)(?!\p{L})/iu.test(t);
