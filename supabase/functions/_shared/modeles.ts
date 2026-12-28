// Lettre, rapport, contrat, CV, facture… : Aura regarde d'abord un modèle actuel publié par un organisme reconnu.
// La recherche ne contient que le type de document, le pays et l'année : jamais ce que la personne a écrit.
const TYPES: [RegExp, string][] = [
  [/lettre de motivation|cover letter/i, "lettre de motivation"], [/\bcv\b|curriculum|\br[ée]sum[ée] professionnel/i, "CV"], [/d[ée]mission/i, "lettre de démission"], [/mise en demeure/i, "lettre de mise en demeure"], [/r[ée]clamation/i, "lettre de réclamation"],
  [/contrat de travail/i, "contrat de travail"], [/contrat de (?:bail|location)|\bbail\b/i, "contrat de bail d'habitation"], [/contrat de (?:vente|prestation)/i, "contrat de prestation ou de vente"], [/facture/i, "facture mentions obligatoires"], [/\bdevis\b/i, "devis mentions obligatoires"],
  [/business plan|plan d['’]affaires/i, "business plan"], [/pr[ée]visionnel|plan de tr[ée]sorerie/i, "budget prévisionnel"], [/rapport de stage/i, "rapport de stage"], [/rapport d['’]activit[ée]/i, "rapport d'activité"], [/compte[- ]rendu|proc[èe]s[- ]verbal|\bpv\b/i, "compte rendu de réunion"],
  [/cahier des charges/i, "cahier des charges"], [/m[ée]moire (?:de|pour)|\bth[èe]se\b/i, "mémoire universitaire normes de rédaction"], [/note de (?:service|synth[èe]se)/i, "note de service et de synthèse"], [/procuration/i, "procuration"], [/attestation/i, "attestation"], [/reconnaissance de dette/i, "reconnaissance de dette"],
  [/statuts? (?:d['’]|de |pour )/i, "statuts association ou société"], [/fiche de poste|offre d['’]emploi/i, "fiche de poste"], [/r[èe]glement int[ée]rieur/i, "règlement intérieur"], [/politique de confidentialit[ée]|mentions l[ée]gales/i, "politique de confidentialité et mentions légales"], [/plan de (?:communication|marketing)/i, "plan de communication"],
  [/plan de cours|fiche p[ée]dagogique|fiche de pr[ée]paration/i, "fiche pédagogique"], [/demande de (?:stage|financement|subvention|bourse|cong[ée]|pr[êe]t)/i, "lettre de demande"], [/lettre (?:officielle|administrative|formelle)/i, "lettre administrative"], [/affiche|flyer|d[ée]pliant|brochure/i, "affiche accessible bonnes pratiques de conception"], [/diaporama|powerpoint|pr[ée]sentation (?:orale|professionnelle)/i, "présentation bonnes pratiques"],
  [/\brapport\b/i, "rapport professionnel structure"],
];
const FAIRE = /(?<!\p{L})([ée]cri[st]|[ée]crire|r[ée]dige\p{L}*|fai[st](?:-| )(?:moi|nous)|fais\b|faire|cr[ée]e\p{L}*|pr[ée]pare\p{L}*|g[ée]n[èe]re\p{L}*|con[çc]oi\p{L}*|produi\p{L}*|mod[èe]le|exemple|besoin d|veux|voudrais|write|draft|create)/iu;
const PAYS = "Côte d'Ivoire|Sénégal|Mali|Burkina Faso|Bénin|Togo|Niger|Guinée|Cameroun|Gabon|Congo|Tchad|Madagascar|Maroc|Algérie|Tunisie|France|Belgique|Suisse|Canada|Luxembourg|Haïti|Rwanda|Burundi|Djibouti|Mauritanie".split("|");
const FUSEAUX: Record<string, string> = { "Africa/Abidjan": "Côte d'Ivoire", "Africa/Dakar": "Sénégal", "Africa/Bamako": "Mali", "Africa/Ouagadougou": "Burkina Faso", "Africa/Porto-Novo": "Bénin", "Africa/Lome": "Togo", "Africa/Douala": "Cameroun", "Africa/Casablanca": "Maroc", "Africa/Algiers": "Algérie", "Africa/Tunis": "Tunisie", "Europe/Paris": "France", "Europe/Brussels": "Belgique", "Europe/Zurich": "Suisse", "America/Toronto": "Canada", "America/Montreal": "Canada" };
const pli = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’-]/g, (c) => (c === "-" ? " " : "'"));

export function modeleCherche(message: string, tz: string | null, date = new Date()): { type: string; demande: string } | null {
  if (!FAIRE.test(message) || /^\s*(?:tradui|corrige|r[ée]sume|explique|c['’]est quoi|qu['’]est)/i.test(message)) return null;
  const type = TYPES.find(([r]) => r.test(message))?.[1]; if (!type) return null;
  const m = pli(message), pays = PAYS.find((p) => m.includes(pli(p))) ?? FUSEAUX[tz ?? ""] ?? "";
  return { type, demande: `modèle ${type} ${pays} ${date.getUTCFullYear()}`.replace(/\s+/g, " ") };
}
/** Présentation à fabriquer : l'application transforme les diapositives écrites en vrai fichier PowerPoint. Une question sur le logiciel ou un diaporama de photos n'en est pas une. */
export const demandePresentation = (m: string): boolean => FAIRE.test(m) && !/^\s*(?:comment|pourquoi|c['’]est quoi|qu['’]est|how|explique|tradui)/iu.test(m) && !/(?<!\p{L})(?:photos?|vid[ée]os?|images? anim|mes images)(?!\p{L})/iu.test(m)
  && /(?<!\p{L})(?:power\s?point|pptx?|diaporamas?|diapos?|diapositives?|slides?|pitch deck|pr[ée]sentation (?:sur|orale|professionnelle|commerciale|de (?:mon|notre|ma|l['’]) ?(?:projet|entreprise|soci[ée]t[ée]|activit[ée])))(?!\p{L})/iu.test(m);
export const EST_PRESENTATION = /^#{1,4}\s+(?:diapositive|slide)\s*\d+/im;
export const CONSIGNE_PRESENTATION = `[Présentation : l'application transforme ta réponse en vrai fichier PowerPoint modifiable (bouton « PowerPoint » sous la réponse) ; ne dis jamais que tu ne peux pas créer ce fichier. Commence directement, sans phrase d'introduction, et respecte ce format exact :
# Titre de la présentation
Style : bleu
## Diapositive 1 : titre
…
« Style » vaut bleu, vert, violet, rouge, orange ou noir, selon le sujet ou le souhait de la personne. La diapositive 1 est la couverture : son titre, puis une seule ligne courte. Ensuite 6 à 10 diapositives, sauf nombre demandé. Une idée par diapositive, et un titre qui dit l'idée (« Le marché double en trois ans », pas « Le marché »). Au plus cinq puces de moins de quinze mots. Varie : une diapositive avec trois puces « - **Mot** : explication », tiret compris (elles deviennent des cartes), un petit tableau (cinq colonnes au plus) pour comparer ou pour des chiffres. Termine chaque diapositive par une ligne « Notes : » avec deux ou trois phrases à dire à l'oral. La dernière diapositive donne la décision attendue ou l'essentiel à retenir. N'invente ni chiffre, ni client, ni source, ni constat sur le marché ou la rentabilité, dans les notes non plus : écris [à compléter] ou [à vérifier]. Montants dans la monnaie de la personne, sans la supposer. Après la dernière diapositive, mets une ligne « --- », puis une seule question utile pour l'améliorer. Pour une modification, redonne toute la présentation.]`;
/** Pages officielles repérées et ouvertes une à une le 24 décembre 2026. Aura les relit en direct (30 jours au plus), sans recherche web. */
const SP = "https://www.service-public.gouv.fr/", CT = "https://code.travail.gouv.fr/", QC = "https://vitrinelinguistique.oqlf.gouv.qc.ca/", ADM = "la-redaction-et-la-communication/redaction-administrative-et-commerciale/";
export const PAGES: Record<string, string[]> = {
  "lettre de motivation": ["https://www.francetravail.fr/candidat/vos-recherches/preparer-votre-candidature/cv-lettre-de-motivation-e-mail/10-astuces-pour-ecrire-votre-let.html", "https://europass.europa.eu/en/create-europass-cover-letter"],
  "CV": ["https://europass.europa.eu/en/create-europass-cv"],
  "lettre de démission": [`${CT}modeles-de-courriers/lettre-de-demission`, `${SP}particuliers/vosdroits/F2883`],
  "facture mentions obligatoires": ["https://entreprendre.service-public.gouv.fr/vosdroits/F23208"],
  "devis mentions obligatoires": ["https://entreprendre.service-public.gouv.fr/vosdroits/F31144"],
  "business plan": ["https://www.bdc.ca/fr/articles-outils/demarrer-acheter-entreprise/demarrer-entreprise/comment-faire-plan-affaires"],
  "compte rendu de réunion": [`${QC}22825/${ADM}documents-relatifs-a-la-tenue-de-reunions/redaction-dun-compte-rendu`, `${QC}22821/${ADM}documents-relatifs-a-la-tenue-de-reunions/redaction-dun-proces-verbal`],
  "note de service et de synthèse": [`${QC}22182/${ADM}documents-a-usage-interne/note`],
  "attestation": [`${SP}simulateur/calcul/AttestationHonneur`],
  "reconnaissance de dette": [`${SP}particuliers/vosdroits/F2975`],
  "statuts association ou société": ["https://associations.gouv.fr/le-kit-gratuit-pour-votre-association"],
  "règlement intérieur": [`${CT}fiche-ministere-travail/le-reglement-interieur`],
  "politique de confidentialité et mentions légales": ["https://www.cnil.fr/fr/exemples-de-formulaire-de-collecte-de-donnees-caractere-personnel"],
};
/** Une page déplacée renvoie souvent vers un accueil général : elle n'est alors plus le modèle annoncé. */
export const memePage = (demandee: string, lue: string) => { const f = (u: string) => new URL(u).pathname.replace(/\/+$/, "").split("/").pop(); return reconnu(lue) && f(demandee) === f(lue); };
/** Texte utile d'une page : à partir de son premier titre, sans le fil d'Ariane ni les puces vides. */
export const corpsModele = (t: string, max = 3000) => { const i = t.search(/(^|\n)## /); return (i >= 0 && i < 2500 ? t.slice(i) : t).replace(/^\s*-\s*$/gm, "").replace(/\n{2,}/g, "\n").trim().slice(0, max); };
/** Organismes reconnus : États, organisations internationales, services publics de l'emploi, universités. */
export const RECONNUS = "service-public.fr service-public.gouv.fr entreprendre.service-public.gouv.fr economie.gouv.fr travail-emploi.gouv.fr legifrance.gouv.fr justice.fr education.gouv.fr culture.gouv.fr francetravail.fr apec.fr bpifrance-creation.fr cnil.fr inrs.fr urssaf.fr onisep.fr servicepublic.gouv.ci cepici.gouv.ci cepici.ci oneci.ci e-justice.ci monpasseport.ci snedai.com dgi.gouv.ci servicepublic.gouv.sn canada.ca quebec.ca guichetemplois.gc.ca educaloi.qc.ca belgium.be ch.ch admin.ch europa.eu ilo.org who.int un.org unesco.org ohada.org gov.uk sba.gov usa.gov careeronestop.org owl.purdue.edu w3.org gouv.qc.ca bdc.ca uqam.ca lassuranceretraite.fr info-retraite.fr ameli.fr caf.fr insee.fr banque-france.fr worldbank.org imf.org cnps.ci afdb.org fao.org unicef.org has-sante.fr inserm.fr pasteur.fr santepubliquefrance.fr ouac.on.ca campusfrance.org".split(" ");
export const reconnu = (url: string) => { try { const h = new URL(url).hostname.toLowerCase(); return RECONNUS.some((d) => h === d || h.endsWith(`.${d}`)) || /(^|\.)gou?v\.[a-z]{2}$|\.gov$|\.edu$|\.ac\.[a-z]{2}$|\.int$/.test(h); } catch { return false; } };
export const PUBLIEUR_MODELE = "Modèle consulté : ";
export const CONSIGNE_MODELE = (trouve: boolean) => trouve
  ? "[Des modèles publiés par des organismes reconnus sont dans les sources. Inspire-toi de leur structure actuelle et de leurs mentions obligatoires, sans recopier leurs phrases, et adapte tout à la demande. Ces modèles viennent souvent de France, du Canada ou d'Europe : ne présente jamais leurs articles de loi, délais, montants ou formulaires comme ceux d'un autre pays, laisse un champ à compléter. Numéros SIREN, SIRET et TVA intracommunautaire : seulement si la personne est en France ; en francs CFA ou ailleurs, écris [N° d'immatriculation de l'entreprise]. Calcule tous les totaux ; sans taxe indiquée, le total à payer est la somme des lignes, sans ligne de taxe à compléter. Donne le document complet, prêt à l'emploi, avec un titre et des champs [Nom], [Date] pour ce que tu ignores. N'écris aucun numéro de source dans le document. Après le document, dis en une phrase de quel modèle tu t'es inspiré, en nommant son site exactement comme dans la source, et ce qui reste à vérifier dans le pays de la personne.]"
  : "[Aucun modèle officiel récent n'a pu être consulté cette fois. Donne le document complet, prêt à l'emploi, avec un titre et des champs [Nom], [Date] pour ce que tu ignores. Après le document, dis en une phrase simple que les mentions obligatoires sont à vérifier auprès d'un organisme officiel. N'invente aucune référence.]";
