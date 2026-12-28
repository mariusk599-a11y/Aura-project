// Entraînement (jouer le recruteur, le client, le jury…) : il commence seul quand la demande est claire, jamais par surprise.
// Demande floue : Aura pose une question. Le mot « bilan » termine. Le rôle porte le titre de la compétence, qui donne la méthode.
import { plat } from "./comprendre.ts";

const LANGUES = "anglais|espagnol|allemand|italien|portugais|arabe|chinois|mandarin|japonais|russe|turc|coreen|neerlandais|swahili|francais|english|french|spanish";
/** Du plus précis au plus large : le premier qui convient est retenu. */
const SUJETS: [role: string, sujet: RegExp][] = [
  ["Soutenance et questions du jury", / (soutenance|jury|ma these|mon memoire|thesis defen[cs]e) /],
  ["Examen de langue", / (toefl|ielts|toeic|delf|dalf|tcf|tef|hsk|examen (?:de langue|d anglais|de francais)|examinat(?:eur|rice)) /],
  ["Recruteur", / (entretiens? (?:d embauche|de recrutement|de stage|d alternance|technique|pour|demain|professionnel)|entretien|entrevue|recruteur|recruteuse|embauche|job interview) /],
  ["Client difficile", / (clients?|cliente|acheteurs?|acheteuse|vendre|vente|customer) /],
  ["Négociation", / (negoci\w*|augmentation|salaire|fournisseur|bailleur|loyer|negotiat\w*) /],
  ["Remarque délicate", / (remarque|reproche|recadr\w*|mauvaise nouvelle|collegue|employee?|salariee?|mon chef|ma cheffe|mon patron|feedback) /],
  ["Partenaire de langue", new RegExp(` (?:(?:parler|discuter|converser|pratiquer|conversation|speak|practi[cs]e).{0,25} (?:${LANGUES})|(?:a l|en|mon|my|in) (?:oral en |oral d )?(?:${LANGUES})) `)],
  ["Débat pour tester mes idées", / (debat\w*|debattre|debattons|avocat du diable|argumenter|debate) /],
  ["Quiz d’entraînement", / (examen|bac|bepc|brevet|concours|controle|revisions?|reviser|quiz|qcm|lecon|cours|chapitre|maths?|histoire|geographie|physique|chimie|biologie|code de la route|tables? de multiplication|vocabulaire|capitales) /],
  ["Maître du jeu", / (aventure|donjons?(?: et dragons)?|jeu de role) /],
];
/** Demandes de jouer, claires à elles seules. */
const CLAIR = / (entrain(?:e|es|ez|ons) (?:moi|nous|toi avec moi)|(?:peux tu|pouvez vous|tu peux) (?:m |nous )entrainer|(?:je (?:veux|voudrais|souhaite|aimerais)|j aimerais) (?:m |nous )?entrainer|on s entraine|(?:simule|simulez|simulons|simuler|simulation)|(?:fais|faites) (?:moi |nous )(?:passer|reviser|pratiquer|parler)|met(?:s|tez)? (?:moi|nous) en situation|jouons|(?:fais|fait|faites) comme si (?:tu|vous)|(?:interroge|interrogez|questionne|questionnez) (?:moi|nous)|contredis moi|role ?play|mock|interview me|quiz me|practi[cs]e with me|train me) /;
/** Des mots qui montrent qu'on parle d'autre chose : une explication, un texte à écrire, une simulation de calcul ou de code. */
const AUTRE = / (c est quoi|qu est ce|definition|ecris|redige|donne (?:moi )?(?:des conseils|un exemple)|exemples? de|liste|script|programme|code (?:en|python|qui)|fichier|excel|pret|credit|mensualites?|site|application|image|video|film|affiche) /;
/** Se préparer peut vouloir dire deux choses : des conseils, ou un entraînement. */
const FLOU = / (?:aide|aidez|prepare|preparez) (?:moi|nous) .{0,60}| (?:je (?:me )?prepare|j ai|je passe|je vais (?:avoir|passer)|je dois passer) (?:un|une|ma|mon|bientot|demain) .{0,50}/;
const A_JOUER = new Set(["Soutenance et questions du jury", "Examen de langue", "Recruteur", "Négociation"]);
const PRECIS = / (?:conseils?|entrainements?|entrainer|simulation|questions? (?:frequentes?|possibles?)|cv|lettre|mail|message|tenue|comment|quoi|quels?|quelles?|combien|pourquoi|quand|peur|stress\w*|bilan|dossier) /;

export type Entrainement = { role: string; clair: boolean };
/** La demande d'entraînement, claire ou floue ; null pour tout le reste. */
export function entrainementDemande(message: string): Entrainement | null {
  if (message.trim().split(/\s+/).length > 60) return null;
  const p = plat(message), sujet = SUJETS.find(([, re]) => re.test(p))?.[0]; if (!sujet) return null;
  if (CLAIR.test(p)) return AUTRE.test(p) ? null : { role: sujet, clair: true };
  return A_JOUER.has(sujet) && (sujet !== "Négociation" || / negoc?i/.test(p)) && FLOU.test(p) && !PRECIS.test(p) && !AUTRE.test(p) && !message.includes("?") ? { role: sujet, clair: false } : null;
}
const OUI = /^ (?:(?:oui|plutot|je veux|je prefere|je voudrais|alors|ok|d accord|un|une|l|des|le|s il (?:te|vous) plait|commence|commencons|on|fais|par) )*(?:entrainement|entrainer|m entrainer|m entraine|simulation|t? ?entraine moi|entraine moi|training|practice)(?: (?:s il (?:te|vous) plait|merci|stp|svp|alors|maintenant))* $/;
/** La réponse à « des conseils ou un entraînement ? » : le rôle vient de la demande d'avant. */
export const reponseEntrainement = (message: string): boolean => OUI.test(plat(message));
export function suiteEntrainement(message: string, avant: string): Entrainement | null {
  const d = reponseEntrainement(message) ? entrainementDemande(avant) : null; return d ? { role: d.role, clair: true } : null;
}
const BILAN = /^ (?:(?:ok|bon|allez|stop|fin|on|fais|fait|donne|passe|passons|moi|le|mon|un|au|maintenant|merci) )*bilan(?: (?:s il (?:te|vous) plait|stp|svp|merci|maintenant|final))* $/;
export const bilanDemande = (message: string): boolean => BILAN.test(plat(message));

/** Ces rôles attendent les réponses de la personne : ce qu'elle dit en jouant n'est pas une question à chercher sur Internet. */
const JOUES = new Set(SUJETS.map(([r]) => r));
export const estEntrainement = (role: string | null | undefined): boolean => Boolean(role && JOUES.has(role));
export const CONSIGNE_ENTRAINEMENT = "Entraînement en cours : reste dans ce rôle, une seule question ou réplique à la fois, puis attends. Tiens compte de ce que la personne vient de répondre. Au tout premier message seulement, dis en une ligne quel rôle tu joues et que le mot « bilan » termine l'entraînement. Si la personne demande clairement autre chose, sort de l'exercice ou semble en danger, laisse le rôle et réponds-lui.";
export const CONSIGNE_BILAN = "La personne termine l'entraînement. Quitte le rôle et fais le bilan à partir de ses seules réponses dans cette conversation : ce qui a marché avec un exemple, ce qu'il faut changer avec une meilleure phrase, puis un seul exercice pour la prochaine fois. Aucune note chiffrée présentée comme objective. Si elle n'a presque rien répondu, dis-le simplement.";
export const CONSIGNE_FLOU = "La demande peut vouloir dire des conseils ou un entraînement : ne joue aucun rôle. Donne deux ou trois conseils courts, utiles tout de suite, puis termine par cette seule question : « Voulez-vous des conseils ou un entraînement ? » (tutoie si la personne tutoie).";
