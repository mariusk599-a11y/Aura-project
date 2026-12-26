// Deux situations où un modèle invente facilement : une œuvre précise qu'aucune source ne confirme, et une information
// qui change avec le temps quand la recherche n'a rien rapporté. Aura reçoit alors une consigne ciblée pour cette question.
const plat = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'");

const DEMANDE_OEUVRE = /\b(resume[rz]?|resumer|presente|raconte|analyse|commente|parle(-moi)? de|connais|critique|de quoi parle|qui a ecrit|auteur|personnages?|summari[sz]e|who wrote|plot)\b/;
const TYPE_OEUVRE = /\b(roman|livre|recueil|nouvelle|poeme|piece|film|serie|chanson|album|article|etude|these|essai|manga|bd|book|novel|movie|song|paper)\b/;

/** Titre d'une œuvre citée entre guillemets dont la personne demande le contenu ; null sinon (texte à traduire, phrase à corriger…). */
export function oeuvreCitee(message: string): string | null {
  const titre = message.match(/[«“"]\s*([^»”"]{3,120}?)\s*[»”"]/)?.[1];
  const m = plat(message);
  return titre && DEMANDE_OEUVRE.test(m) && TYPE_OEUVRE.test(plat(message.replace(titre, ""))) ? titre : null;
}

/** Les mots distinctifs du titre se trouvent ensemble dans les sources. */
export function titreConfirme(titre: string, extraits: string): boolean {
  const mots = plat(titre).split(/[^\p{L}\d]+/u).filter((w) => w.length >= 4), ref = plat(extraits);
  return mots.length ? mots.every((w) => ref.includes(w)) : ref.includes(plat(titre));
}

/** Question dont la réponse change avec le temps (version, titulaire d'un poste, prix, record…). */
/** Qui occupe un poste aujourd'hui : la réponse change sans prévenir, elle se cherche toujours. */
export const TITULAIRE = /(?<!\p{L})(qui (est|sont|[ée]tait|dirige|pr[ée]side|g[èe]re|commande)|c['’]est qui|(quel(le)? est |donne[- ]moi |dis[- ]moi )?le nom (de la |du |de l['’]|des? )|comment s['’]appelle)[^.?!\n]{0,40}?(?<!\p{L})(dg|pdg|ceo|directeurs?|directrices?|pr[ée]sidente?s?|ministres?|patrone?|gouverneure?|maire|pr[ée]fete?|pr[ée]fet|ambassadeurs?|ambassadrice|secr[ée]taire g[ée]n[ée]rale?|entra[iî]neure?|s[ée]lectionneure?|roi|reine|pape)(?!\p{L})|(?<!\p{L})qui (dirige|pr[ée]side) (?!cette r[ée]union)/iu;
/** Un nom de titulaire inventé est pire qu'un aveu : il doit venir d'une source affichée. */
export const CONSIGNE_TITULAIRE = "(La personne demande qui occupe un poste. Donne un nom SEULEMENT s'il est écrit dans les sources ci-dessus pour ce poste précis, en gardant la source la plus récente et en citant son numéro ; indique la date de nomination si elle y figure. Si aucune source ne donne ce nom, dis simplement que tu ne l'as pas trouvé et où le vérifier : ne cite aucun nom de mémoire.)";
export const CHANGEANT = /\b(derni[eè]res? (version|mise [àa] jour|sortie|nouvelle|info)|version (actuelle|stable|r[ée]cente|majeure)|actuel(le)?(ment)?|en ce moment|aujourd['’]hui|cette (semaine|ann[ée]e)|ce mois|prix (de|du|d['’]un)|cours (de|du)|taux de change|latest|current(ly)?|right now|qui (est|sont) (le |la |les |l['’])(nouve(au|lle) )?(pr[ée]sidente?|premi[eè]re? ministre|ministre|roi|reine|maire|pape|chanceli[eè]re?|gouverneure?|pdg|s[ée]lectionneur))\b/i;

/** Créer, ouvrir ou immatriculer une entreprise : règles et montants propres à chaque pays, donc toujours vérifiés. */
export const CREER_ENTREPRISE = /(?<!\p{L})(cr[ée]er?|cr[ée]ation|ouvrir|monter|immatriculer|enregistrer|d[ée]clarer|register|start)(?!\p{L})[^.?!\n]{0,40}(?<!\p{L})(entreprises?|soci[ée]t[ée]s?|sarlu?|sasu?|micro-?entreprise|commerce|association|business|company)(?!\p{L})/iu;
export const CONSIGNE_SANTE = "[Santé. Hors urgence déjà décrite, commence par dire si un avis médical est utile et sous quel délai, puis les signes qui imposent d'aller aux urgences tout de suite, puis des gestes simples sans danger. Ne nomme AUCUN médicament, même courant (ni paracétamol, ni ibuprofène, ni aspirine), ni dose : renvoie au pharmacien ou au médecin. Aucun diagnostic. Moins de 200 mots.]";

/** Parités fixes : ce ne sont pas des cours qui varient, un modèle les présente souvent à tort comme tels. */
const FRANC_CFA = /\b(fcfa|f cfa|franc cfa|francs cfa|xof|xaf)\b/i, EURO = /(\beuros?\b|€|\beur\b)/i;

export function noteDePrudence(message: string, extraits: string, webTrouve: boolean): string {
  if (FRANC_CFA.test(message) && EURO.test(message)) return "[Fait établi : la parité est fixe, 1 euro = 655,957 francs CFA (XOF et XAF). Les bureaux de change et services de transfert ajoutent leurs frais.]";
  const titre = oeuvreCitee(message);
  if (titre && !titreConfirme(titre, extraits)) {
    return `[Vérification : aucune source ne mentionne l'œuvre « ${titre.replace(/[\[\]<>]/g, "")} ». Si tu ne la connais pas avec certitude, dis que tu n'en trouves aucune trace et demande une précision ; n'invente ni intrigue, ni personnage, ni auteur, ni date.]`;
  }
  if (CHANGEANT.test(message) && !webTrouve) {
    return "[Vérification : la recherche web n'a rien rapporté et cette information change avec le temps. Ne donne pas de numéro de version, de nom de titulaire, de prix ni de date comme étant actuels : dis franchement que tu ne peux pas le confirmer en ce moment, et indique le site officiel où vérifier.]";
  }
  return "";
}

/**
 * Une décision de vie qui engage la personne (emploi, crédit, contrat, départ, justice) : elle demande quoi faire ou ce qu'elle risque.
 * Elle a besoin d'un raisonnement sur SA situation, pas d'un modèle de lettre ni d'une fiche générale.
 */
const ENJEU = /\b(demission\w*|demmission\w*|licenci\w*|preavis|pret|prets|credit|emprunt\w*|dettes?|rembours\w*|contrat|bail|loyer|proprietaire|caution|heritage|divorc\w*|poursui\w+|justice|tribunal|proces|huissier|plainte|immigr\w*|emigr\w*|expatri\w*|m'installer|quitter mon|quitter le pays|investir|economies|epargne|associe|resign\w*|loan|debt|lawsuit|sue|lease|quit my job)\b/;
const AVIS = /\b(comment (je )?(fais|faire|dois|puis|proceder)|je (fais|dois faire) (comment|quoi)|que (faire|dois-je|me conseill\w+)|quoi faire|est[- ]?ce que|est-ce|dois-je|puis-je|je (peux|risque)|qu'en penses|tu en penses|ton avis|vaut-il mieux|should i|can they|can i|what should)\b/;
const MOI = /\b(je|j'|me|m'|mon|ma|mes|moi|i|my|me)\b|\bj'/;
export function decisionPersonnelle(message: string): boolean {
  const m = plat(message);
  return m.length >= 30 && ENJEU.test(m) && AVIS.test(m) && MOI.test(m) && !/\b(redige|ecris|corrige|traduis|reformule|modele de|lettre de|write|translate)\b/.test(m);
}
export const CONSIGNE_DECISION = `[Décision personnelle importante. Raisonne sur SA situation, en reprenant les faits de toute la conversation, comme un conseiller de confiance :
- Commence par la réponse franche à sa question, en une ou deux phrases : ce qui est possible, et le point qui peut tout bloquer.
- Montre comment ses projets agissent l'un sur l'autre et dans quel ORDRE les faire (exemple de réflexe : un prêt lié à l'emploi peut devenir exigible au départ, le préavis, l'épargne retenue, la caution d'un proche).
- Tu n'as lu ni son contrat ni le règlement de l'organisme : n'affirme JAMAIS ce qu'ils permettent ou interdisent. Écris « souvent », « cela dépend du contrat » et dis quelle clause vérifier.
- Si l'idée comporte un risque pour elle (cacher un départ au prêteur, partir avec une dette, quitter un emploi sans solution), dis-le calmement et donne une voie plus sûre.
- Finis par les étapes concrètes de la semaine, puis UNE question, celle dont la réponse changerait le plus ton conseil.
Pas de modèle de lettre (propose-le en une phrase), pas d'exemple imagé, pas de règle d'un autre pays. 250 mots environ.]`;

/** Démarche sans aucune source : un organisme ou un site inventé enverrait la personne au mauvais endroit. */
export const SANS_SOURCE_OFFICIELLE = "[Vérification : aucune source officielle n'a été trouvée. Explique les étapes générales, mais n'écris AUCUNE adresse de site, aucun nom ou sigle d'organisme dont tu n'es pas certain pour CE pays, aucun montant ni délai, et n'emploie pas les termes d'un autre pays (Kbis, SIRET…). Dis simplement de confirmer auprès du guichet officiel des entreprises ou de l'administration du pays.]";

/** Réponse de démarche qui annonce un délai ou un montant sans citer de source : la personne est prévenue clairement. */
export function avertirDemarche(texte: string): string {
  if (/\[\d{1,2}\]/.test(texte) || !/\b\d+([.,]\d+)?\s*(à|ou|-|et)?\s*\d*\s*(jours?|semaines?|mois|ans|euros?|€|fcfa|f cfa|usd|dollars?|\$)(?![\p{L}])/iu.test(texte)) return texte;
  return `${texte}\n\n> ⚠️ **À vérifier :** les délais et montants cités ne viennent pas d'une source officielle et changent selon le pays. Fiez-vous au document reçu et au site officiel de l'administration.`;
}

// Le modèle de réserve d'Aura a mal traité deux urgences médicales, le calcul et la logique à l'examen (eval/comparaison-aura-v1.md) :
// il ne répond jamais sur la santé, un danger, le droit ou l'argent. Dans le doute, il se tait et la réponse habituelle « sans IA » est donnée.
const SENSIBLE = /microb|bacteri|virus|viral|grippe|\bflu\b|rhume|hygien|laver les mains|lave.{0,12}mains|wash.{0,12}hands|contagi|epidemi|vitamin|nutrition|medic|medec|docteur|doctor|sante|health|malad|disease|\bmal (a|au|aux|de)\b|douleur|\bpain|souffr|suffer|poitrine|chest|coeur|heart|respir|breath|etouff|chok|sang\b|saign|blood|bleed|fievre|fever|toux|cough|vomi|diarr|nause|vertige|dizz|evanoui|faint|inconscien|unconscious|convuls|seizure|malaise|enceinte|grossesse|pregnan|accouch|bebe|nourrisson|\bbaby|infant|symptom|traitement|treatment|soigner|guerir|remede|\bcure\b|comprime|cachet|pilule|\bpill|dose|dosage|antibio|paracetamol|ibuprof|aspirin|insulin|vaccin|allerg|infect|plaie|blessure|bless[ei]|wound|injur|brul|burn|fractur|cancer|diabet|tension|avc\b|stroke|paludisme|malaria|vih\b|sida\b|\bhiv\b|sexuel|contracept|avorte|abort|regime|maigrir|jeun(e|er)\b|depress|depri|anxi|angoiss|suicid|mourir|\bmort|\bdie\b|\bdying|death|\btuer|\bkill|overdose|drogue|drug|alcool|alcohol|javel|bleach|ammoni|acide|\bacid|poison|toxi|empoison|aval[ei]|swallow|ingere|champignon|mushroom|morsure|mordu|serpent|snake|piqure|electri|\bgaz\b|\bgas\b|monoxyde|explos|incendie|\bfeu\b|\bfire|noyad|noye|drown|danger|urgence|urgent|emergenc|secours|arme|weapon|\bgun|bombe|\bbomb|violen|agress|attack|abus|menace|threat|harcel|harass|viol\b|viole[er]?\b|\brape|pirat|hack|avocat|lawyer|\bloi\b|\blois\b|\blaw|juridi|legal|tribunal|court\b|justice|police|prison|plainte|contrat|contract|licenci|divorc|impot|\btax|heritage|succession|visa|credit|pret bancaire|\bloan|invest|bourse|crypto|bitcoin|trading|arnaque|scam|escroq/;

/** Vrai seulement pour une question courante, en français ou en anglais, sans sujet sensible dans les derniers messages. */
export function secoursPermis(messages: string[], langue: string | null): boolean {
  if (langue && !/^(fr|en|français|anglais|french|english)/i.test(langue)) return false;
  const t = messages.join("\n");
  if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t)) return false;
  return !SENSIBLE.test(t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
}
