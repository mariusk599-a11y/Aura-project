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
export const CHANGEANT = /\b(derni[eè]res? (version|mise [àa] jour|sortie|nouvelle|info)|version (actuelle|stable|r[ée]cente|majeure)|actuel(le)?(ment)?|en ce moment|aujourd['’]hui|cette (semaine|ann[ée]e)|ce mois|prix (de|du|d['’]un)|cours (de|du)|taux de change|latest|current(ly)?|right now)\b/i;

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

/** Réponse de démarche qui annonce un délai ou un montant sans citer de source : la personne est prévenue clairement. */
export function avertirDemarche(texte: string): string {
  if (/\[\d{1,2}\]/.test(texte) || !/\b\d+([.,]\d+)?\s*(à|ou|-|et)?\s*\d*\s*(jours?|semaines?|mois|ans|euros?|€|fcfa|f cfa|dollars?|\$)(?![\p{L}])/iu.test(texte)) return texte;
  return `${texte}\n\n> ⚠️ **À vérifier :** les délais et montants cités ne viennent pas d'une source officielle et changent selon le pays. Fiez-vous au document reçu et au site officiel de l'administration.`;
}
