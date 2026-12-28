import { methodeWord } from "./methode_word.ts";
// « Mets ça en version Word », « génère le document » : la conversation donne un vrai fichier, pas une promesse (constaté le 26/12/2026).
// Le document est placé dans un bloc ```fichier (première ligne : format | titre) ; l'application le montre et fabrique le Word, le PDF ou l'Excel sur l'appareil.
export type Format = "docx" | "pdf" | "xlsx";
type Msg = { role: string; content: string };
export interface DemandeFichier { format: Format; source: string | null; convertir: boolean; modele?: boolean; refaire?: boolean }

const plat = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
const WORD = "word|xord|wrod|wor|docx?", F = `(?:${WORD}|pdf|excel|exel|xlsx?)`;
const VISE = new RegExp(`\\b(?:en|au|sous|format|versions?|versin|vertion|fichier|document|un|une)\\s+(?:(?:un|une|format|versions?|versin|vertion|fichier|document|de|en)\\s+)*(${F})\\b`);
const LU = new RegExp(`\\b(?:ce|cet|le|mon|ma|du|votre|ton|son|leur)\\s+(?:(?:fichier|document)\\s+)?${F}\\b`);
const VERBE = /\b(?:gener\w*|cre[ea]\w*|cree\w*|fai[st]\w*|faire|donne\w*|met[sz]?|mett\w*|conver\w*|transform\w*|adapt\w*|export\w*|telecharg\w*|envo\w*|prepar\w*|redig\w*|ecri\w*|veu[xt]\w*|voudr\w*|aimerai\w*|besoin|pass\w*|tradui\w*|sor[ts]\w*|refai\w*|refaire|make|create|generate|give|convert|export|write|want|need|put)\b/;
const EXPLIQUE = /^(?:comment|pourquoi|c'est quoi|qu'est|quel|ou (?:est|se)|how|why|what|where)\b|\b(?:python|javascript|script|code|macro|vba|formule)\b/;
const LE_FICHIER = /\b(?:le|mon|ce|the|my)\s+(?:document|fichier|doc|file)\b/;
const RECLAME = /\b(?:ou est|ou sont|j'attends|toujours pas|pas (?:recu|vu|genere|eu)|demand\w+|where is|genere|generer|donne|envoie|telecharger|cree|creer|fais|refais)\b/;
const CHANGE = /\b(?:tradui\w*|ajout\w*|corrig\w*|modifi\w*|chang\w*|raccourci\w*|court\w*|long\w*|amelior\w*|remplac\w*|enlev\w*|supprim\w*|retir\w*|resum\w*|developp\w*|complet\w*|reformul\w*|sans|anglais|english|francais|espagnol|arabe|translate|add|remove|shorter|fix)\b/;
export const demandeChange = (message: string) => CHANGE.test(plat(message).replace(/\b(?:cv|lettre|rapport)\s+(?:complet|anglais|francais)\w*/g, ""));
const NOUVEAU = /\b(?:un|une|a|an)\s+(?:(?:vrai|vraie|nouveau|nouvel|nouvelle|bon|bonne|beau|belle|autre|petit|petite|simple|modele de|exemple de|new)\s+)*(?:cv|curriculum|lettre|rapport|contrat|attestation|devis|facture|tableau|planning|budget|courrier|expose|memoire|compte rendu|proces verbal|plan|programme|fiche|liste|guide|cours|resume|letter|report|contract|resume)\b/;
const OUI = /^(?:oui|ouais|d'?\s?accord|dac|ok|okay|vas[- ]?y|allez|allons[- ]?y|go|parfait|bien sur|fais|fait|je veux bien|yes|sure|do it)(?:[ ,.!]+(?:alors|donc|fais|fait|le|la|ca|cela|oui|vas|y|go|stp|svp|s'il te plait|merci|maintenant|aura|je|veux|bien|genere|cree|please|it))*[ .!]*$/;

const format = (t: string): Format => /pdf/.test(t) ? "pdf" : /exc?el|xls/.test(t) ? "xlsx" : "docx";
const BLOC = /```fichier\n([^\n]*)\n([\s\S]*?)(?:\n```(?=\s|$)|$)/;
export const aUnFichier = (t: string) => /^```fichier\s*$/m.test(t);
/** Le texte seul, pour les échanges avec le modèle. */
export const deballer = (t: string) => t.replace(new RegExp(BLOC.source, "g"), (_, tete: string, doc: string) => `[Fichier ${NOM[format(tete)]} déjà remis ici à la personne, avec ses boutons de téléchargement. Son contenu :]\n${doc}`);

const INTRO = /^(?:\*\*)?(?:voici|voila|bien sur|d'accord|tres bien|parfait|c'est fait|je vous (?:propose|ai)|j'ai |ci-dessous|here(?: is|'s)|sure|of course|below|je suis (?:vraiment |sincerement )?desole|desolee?\b|toutes mes excuses|pardon\b|je comprends|compris\b|sorry|i(?:'m| am) sorry)/;
const CODA = /^(?:[#>*_\s-]|\d+[.)]|[^\p{L}\p{N}*#]+\s)*(?:questions?|prochaines? etapes?|conseils?|remarques?|notes?|astuces?|a verifier|a personnaliser|comment (?:l'|le |la |les )?(?:utiliser|adapter|personnaliser)|points? (?:a|cles a) (?:adapter|verifier|completer|personnaliser)|pourquoi (?:ce|cette|ca)|n'hesitez|souhaitez|voulez|vous pouvez (?:maintenant |ensuite |aussi )?(?:copier|coller|telecharger|adapter|modifier|personnaliser|remplacer|ajuster)|si vous|dites-moi|que dois-je|pour (?:aller plus loin|personnaliser|adapter)|(?:petits? )?ajustements?|next steps?|tips?|would you|let me know|la reponse est tres longue|modeles? (?:d'inspiration|inspire|consulte|utilise)|sources?|(?:ce )?document pret|ce qui reste|(?:il )?reste a|a completer|la personne (?:a|est|cherche|souhaite)|les (?:champs|elements|mentions) (?:entre|a completer)|remplacez)(?![\p{L}])/u;
/** Le document seul : sans la phrase d'introduction, ni les conseils ou la question ajoutés après. */
export function isolerDocument(texte: string): string {
  const bloc = BLOC.exec(texte); if (bloc) return bloc[2].trim();
  let l = texte.replace(/\r/g, "").replace(/\s*<br\s*\/?>\s*(?:[-•]\s+)?/gi, " ; ").replace(/\|\s*[-•]\s+/g, "| ").replace(/ ?\[\d{1,2}(?:, ?\d{1,2})*\](?!\()/g, "").split("\n");
  while (l.length && (!l[0].trim() || INTRO.test(plat(l[0])) && !/^#/.test(l[0]) || /^\s*[-*_]{3,}\s*$/.test(l[0]))) l.shift();
  const total = l.join("\n").length; let lu = 0;
  for (let i = 0; i < l.length; i++) {
    if (lu > total * 0.45 && l[i].trim() && (!l[i - 1]?.trim() || /^#/.test(l[i]) || /^\s*[*_][^*_]/.test(l[i])) && CODA.test(plat(l[i]))) { l = l.slice(0, i); break; }
    lu += l[i].length + 1;
  }
  l = l.filter((x) => !/^\s*[-*_]{3,}\s*$/.test(x));
  while (l.length && (!l.at(-1)!.trim() || /^\s*[-*_]{3,}\s*$/.test(l.at(-1)!))) l.pop();
  if (!l.some((x) => /^##\s/.test(x)) && l.filter((x) => /^###\s/.test(x)).length >= 2) l = l.map((x) => x.replace(/^###\s/, "## "));
  // Une ligne entière en gras et en capitales est un titre de rubrique : Word la reconnaît comme telle.
  const premiere = l[0] && /^\s*\*\*([^*]{3,70})\*\*\s*$/.exec(l[0]);
  if (l.some((x) => /^#{1,3}\s/.test(x))) { if (premiere && !l.some((x) => /^#\s/.test(x))) l[0] = `# ${premiere[1]}`; }
  else {
    const capitales = l.some((x) => { const m = /^\s*\*\*([^*]{3,90})\*\*\s*:?\s*$/.exec(x); return m && m[1] === m[1].toUpperCase() && x !== l.find((y) => y.trim()); });
    let premier = true;
    l = l.flatMap((x, i) => {
      const m = /^\s*\*\*([^*]{3,90})\*\*\s*:?\s*$/.exec(x), majuscules = m && m[1] === m[1].toUpperCase() && /\p{L}{3}/u.test(m[1]);
      if (premier && x.trim()) { premier = false; if (m) return [`# ${m[1].replace(/\s*:$/, "")}`]; }
      return majuscules || !capitales && m && m[1].length <= 45 && !l[i - 1]?.trim() && l.slice(i + 1).some((y) => y.trim()) ? [`## ${m![1].replace(/\s*:$/, "")}`] : [x];
    });
  }
  return l.join("\n").trim();
}
/** Un vrai document, et non une liste de questions, une explication courte ou du code. */
export function estDocument(texte: string): boolean {
  if (aUnFichier(texte)) return true;
  if (/^```/m.test(texte)) return false;
  const d = isolerDocument(texte), rubriques = (d.match(/^(?:#{1,4}\s.+|\s*\*\*[^*]+\*\*\s*:?\s*)$/gm) ?? []).length, table = /^\s*\|.+\|\s*$/m.test(d);
  if ((texte.match(/\?/g) ?? []).length > 3 || /(?:r[ée]pond\w*|donne[rz]|pr[ée]cise[rz]|fournir|indique[rz]).{0,40}(?:points|questions|informations|d[ée]tails)/i.test(texte.slice(0, 500))) return false;
  return d.length >= 350 && (rubriques >= 2 || table) || /^(?:madame|monsieur|objet|dear|subject)\b/im.test(plat(d).replace(/\*/g, "")) && d.length >= 250;
}

/** Un document presque vide (« [à compléter] » partout) ne vaut pas un document rédigé. */
export function estCreux(texte: string): boolean {
  const d = isolerDocument(texte), trous = d.match(/\[[^\]\n]{2,60}\](?!\()/g) ?? [];
  return trous.length >= 4 && d.replace(/\[[^\]\n]{2,60}\]/g, "").length / trous.length < 220;
}
interface Genre { nom: string; dit: RegExp; contenu: RegExp; methode: string }
const tete = (mot: string) => new RegExp(`^[^]{0,300}\\b(?:${mot})\\b`);
// Chaque document a sa méthode : l'ordre des rubriques et ce qui le rend complet.
const GENRES: Genre[] = [
  { nom: "votre CV", dit: /\b(?:cv|curriculum(?: vitae)?|resume professionnel)\b/, contenu: /(?=[^]*(?:experience|work history|parcours professionnel))(?=[^]*(?:formation|education|competences|skills|diplome))/, methode: "nom et métier visé ; coordonnées ; profil en 2 ou 3 lignes ; expériences de la plus récente à la plus ancienne, avec pour chacune poste, lieu, dates et 3 à 5 missions qui commencent par un verbe ; formation ; compétences groupées ; langues avec niveau" },
  { nom: "votre lettre", dit: /\b(?:lettre|courrier|cover letter)\b/, contenu: /\b(?:madame|monsieur|dear|objet ?:)/, methode: "un paragraphe pour la raison, un pour les faits ou les arguments, un pour la demande précise" },
  { nom: "votre contrat", dit: /\b(?:contrat|convention)\b/, contenu: /\b(?:contrat|convention)\b[^]*\barticle\b/, methode: "titre ; parties ; articles numérotés (objet, durée, obligations de chacun, prix et paiement, fin du contrat, litiges) ; lieu, date et signatures" },
  { nom: "votre rapport", dit: /\b(?:rapport|compte rendu)\b/, contenu: tete("rapport|compte rendu"), methode: "titre ; résumé en quelques lignes ; contexte et objectif ; constats avec faits et chiffres connus ; analyse ; recommandations numérotées ; conclusion" },
  { nom: "votre plan d'affaires", dit: /\b(?:business plan|plan d'affaires?)\b/, contenu: tete("business plan|plan d'affaires?"), methode: "résumé ; projet et porteur ; clients et concurrents ; offre et prix ; vente ; organisation ; tableau des dépenses de départ ; tableau des recettes et charges avec les calculs ; risques ; étapes datées" },
  { nom: "votre budget", dit: /\bbudget\b/, contenu: tete("budget"), methode: "tableau des recettes, tableau des dépenses par poste, totaux et solde calculés, puis les hypothèses" },
  { nom: "votre planning", dit: /\b(?:planning|emploi du temps|calendrier)\b/, contenu: tete("planning|emploi du temps|calendrier"), methode: "tableau par jour ou par semaine avec horaires, tâche et responsable, puis les consignes" },
  { nom: "votre exposé", dit: /\b(?:expose|dissertation|memoire de fin|discours)\b/, contenu: tete("expose|dissertation|memoire|discours"), methode: "titre ; introduction avec la question posée ; deux ou trois parties titrées avec exemples précis ; conclusion" },
  { nom: "votre document", dit: /\b(?:projet|programme|attestation|proces verbal|devis|cahier des charges|biographie|dossier|fiche)\b/, contenu: /./, methode: "" },
];
/** « Un modèle de CV anonyme, avec juste des parties à modifier » : tout est rédigé, seuls les champs personnels restent entre crochets. */
export const demandeModele = (message: string) => { const t = plat(message); return t.length <= 700 && !EXPLIQUE.test(t.replace(/^(?:est[- ]ce que )?(?:tu peux|peux[- ]tu|pouvez[- ]vous|aura peut) /, "")) && genresDe(message).length > 0 && /\b(?:mod(?:eles?|els?)|templates?|anonym\w*|vierges?|exemples? de|(?:a|parties a|champs a) (?:modifier|personnaliser|remplir|completer|adapter))\b/.test(t) && (VERBE.test(t) || /^(?:un |des |le |une )?(?:modele|template|exemple)/.test(t)); };
/** « Un CV et une lettre de motivation » : plusieurs documents dans la même réponse. */
export const demandePlusieurs = (message: string) => { const t = plat(message); return t.length <= 1500 && !EXPLIQUE.test(t) && genresDe(message).length >= 2 && /\b(?:gener\w*|cre[ea]\w*|fais|faire|donne\w*|redig\w*|ecri[stv]\w*|prepar\w*|veux|voudrais|make|write|create)\b/.test(t) && /\bune? (?:\w+ ){0,2}(?:cv|lettre|contrat|rapport|budget|planning|devis|business plan|plan d'affaires?|attestation|programme|expose)\b/.test(t); };
export const genresDe = (message: string) => { const t = plat(message); return GENRES.filter((g) => g.methode && g.dit.test(t)).slice(0, 3); };
const genreDe = (message: string) => { const t = plat(message); return GENRES.find((g) => g.dit.test(t)) ?? null; };
/** « mon CV », « ma lettre pour la banque » : le document que la personne possède déjà. */
export function typeDocument(message: string): Genre | null {
  const g = genreDe(message); if (!g || g.methode) return g;
  const mot = g.dit.exec(plat(message))![0]; return { ...g, nom: /^(?:fiche|attestation|biographie)$/.test(mot) ? `votre ${mot}` : g.nom, contenu: tete(mot) };
}
export const estDuType = (texte: string, type: { contenu: RegExp }) => type.contenu.test(plat(texte));
const VIDES = /^(?:mon|ma|mes|le|la|les|pour|dans|avec|version|word|fichier|document|format|mets|mettre|donne|fais|faire|traduis|ajoute|ameliore|corrige|cette|celui|celle|derniere?|anglais|francais)$/;
/** Le vrai document de ce type, parmi ce qu'Aura a rédigé dans les autres conversations (de la plus récente à la plus ancienne) ; celui qui partage le plus de mots avec la demande d'abord. */
export function retrouverDocument(textes: string[], type: { contenu: RegExp }, message = ""): string | null {
  const bons = textes.filter((x) => x.length >= 400 && estDocument(x) && !estCreux(x) && estDuType(isolerDocument(x), type)), mots = plat(message).split(/[^a-z0-9]+/).filter((m) => m.length >= 4 && !VIDES.test(m));
  const points = (x: string) => { const t = plat(isolerDocument(x)); return mots.filter((m) => t.includes(m)).length; };
  return bons.map((x, i) => ({ x, i, p: points(x) })).sort((a, b) => b.p - a.p || a.i - b.i)[0]?.x ?? null;
}
const NOMS = "cv|curriculum|resume professionnel|lettre|courrier|cover letter|contrat|convention|rapport|compte rendu|business plan|plan d'affaires?|budget|planning|emploi du temps|calendrier|expose|dissertation|discours|projet|programme|attestation|devis|cahier des charges|biographie|dossier|fiche";
const A_MOI = new RegExp(`\\b(?:mon|ma|mes|notre|my)\\s+(?:(?!en\\b)[\\w']+\\s+){0,2}?(?:${NOMS})\\b`), LE_MIEN = new RegExp(`\\b(?:le|la|ce|cette)\\s+(?:${NOMS})\\b`);
/** « Mets mon CV en Word » : le document existe déjà pour la personne, et rien d'autre n'est donné pour l'écrire. */
export const possede = (message: string) => { const t = plat(message); return t.split(" ").length <= 22 && !NOUVEAU.test(t) && A_MOI.test(t); };
/** « Améliore mon CV », « ajoute le permis à la lettre » : on travaille sur un document déjà écrit. */
export const travailleSur = (message: string) => { const t = plat(message); return t.length <= 400 && !NOUVEAU.test(t) && !EXPLIQUE.test(t) && (A_MOI.test(t) || LE_MIEN.test(t)) && (CHANGE.test(t) || /\b(?:reli[st]\w*|ameliore\w*|reprend\w*|reprise|montre\w*|redonne\w*|renvoie\w*|adapte\w*|resume\w*|analyse\w*|note\w*|finis|termine\w*|continue\w*|mets a jour|mettre a jour)\b/.test(t)); };
/** Demande de rédaction sans un seul renseignement : « fais-moi un CV en Word ». */
export const sansMatiere = (message: string) => { const t = plat(message); return genreDe(message)?.nom === "votre CV" && NOUVEAU.test(t) && t.split(" ").length <= 16 && !/\d/.test(t); };

/** Contrôle avant de remettre un fichier : un document vide, trop court ou sans structure n'est jamais livré. */
const LETTRE = /\b(?:madame|monsieur|dear|objet ?:|subject ?:)/;
/** Rubriques sans contenu. Dans une lettre, les coordonnées, la date et la signature entre crochets sont normales : la personne les remplit. */
const vide = (x: string) => x.replace(/\[[^\]\n]{2,60}\](?!\()/g, "").replace(/\*[^*\n]{2,30}:\s*\*/g, "").replace(/[^\p{L}\p{N}]+/gu, "").length < 3;
const A_REMPLIR = /\b(?:expediteur|destinataire|coordonnees?|signatures?|signataires?|dates?|lieu|adresses?|contact|en-?tete|vos informations|sender|recipient|address)\b/;
const rubriques = (doc: string) => doc.split(/^(?=#{2,3}\s)/m).filter((x) => /^#{2,3}\s/.test(x)).map((x) => { const n = x.indexOf("\n"), titre = n < 0 ? x : x.slice(0, n), corps = n < 0 ? "" : x.slice(n); return { x, titre: titre.replace(/^#+\s*/, "").trim(), vide: vide(corps) && !(A_REMPLIR.test(plat(titre)) && /\[[^\]\n]{2,60}\]/.test(corps)) }; });
/** Un bon document dont il reste des rubriques vides : elles sont retirées plutôt que de tout refuser. `retirees` est dit à la personne. */
export function sansRubriquesVides(texte: string): { texte: string; retirees: string[] } {
  const retirees: string[] = [];
  return { texte: texte.replace(new RegExp(BLOC.source, "g"), (b, tete: string, doc: string) => { let d = doc; for (const r of rubriques(doc).filter((r) => r.vide)) { d = d.replace(r.x, () => ""); retirees.push(r.titre); } return d === doc ? b : `\n\`\`\`fichier\n${tete.trim()}\n${d.trim()}\n\`\`\`\n`; }), retirees };
}
export function defautsFichier(doc: string, f: Format, modele = false): { bloquants: string[]; forme: string[] } {
  const bloquants: string[] = [], forme: string[] = [], TROU = /\[[^\]\n]{2,60}\](?!\()/g, trous = doc.match(TROU) ?? [], plein = doc.replace(TROU, "").replace(/[#*_|>\s:-]+/g, " ").trim(), rangs = doc.split("\n").filter((x) => /^\s*\|.+\|\s*$/.test(x) && !/^[\s|:-]+$/.test(x)).length;
  if (f === "xlsx") { if (rangs < 3) bloquants.push("le tableau est vide ou presque vide"); return { bloquants, forme }; }
  if (plein.length < (modele ? 450 : 250) && rangs < 4) bloquants.push("le document est trop court pour être utile");
  if (!modele && trous.length >= 4 && (plein.length < (LETTRE.test(plat(doc)) ? 250 : 500) || plein.length / trous.length < (LETTRE.test(plat(doc)) ? 25 : 45))) bloquants.push("il y a trop de passages à compléter");
  const parties = rubriques(doc), vides = parties.filter((x) => x.vide).length;
  if (/\b(?:desolee? pour|copie[rz]?[- ](?:coller )?(?:ce texte|dans un document)|copie[eé]e? dans un document|dites[- ]m['’]en|prete? a etre copie)/.test(plat(doc))) bloquants.push("une phrase de conversation (excuse, conseil) est restée dans le document");
  if (vides >= 2 && vides >= parties.length / 3) bloquants.push("plusieurs rubriques sont vides : remplis-les avec ce qui est connu, ou retire-les");
  if (plein.length > 900 && parties.length < 2 && !LETTRE.test(plat(doc))) forme.push("il manque des rubriques avec des titres ##");
  if (modele && trous.length < 3) forme.push("les champs personnels doivent être entre crochets, par exemple [Prénom Nom]");
  const sobre = doc.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/^##\s.*experience/m.test(sobre) && !/^##\s.*(?:competence|skills)/m.test(sobre)) forme.push("il manque la rubrique Compétences");
  return { bloquants, forme };
}
export const documentsDesBlocs = (texte: string) => [...texte.matchAll(new RegExp(BLOC.source, "g"))].map((m) => m[2].trim());
export const consigneReprise = (defauts: string[]) => `[Contrôle avant livraison : ce fichier ne peut pas être remis. À corriger : ${defauts.join(" ; ")}. Réécris la réponse entière avec son bloc \`\`\`fichier, complète et bien structurée, uniquement avec ce que la personne a dit ou envoyé.]`;
/** « Rédige en Word le programme de ma formation » : un document, pas un programme informatique. */
export const ecritPasCode = (message: string) => { const t = plat(message); return /\b(?:en|au format|version|fichier)\s+(?:word|xord|docx?|pdf)\b/.test(t) && !EXPLIQUE.test(t) && !/\b(?:c\+\+|c#|php|java|html|css|sql|rust|kotlin|qui|logiciel|application|algorithme|en c)\b|c\+\+|c#/.test(t); };
/** « Tu étais censée me livrer un fichier complet », « il est vide » : le fichier remis ne convient pas. */
export const reclameComplet = (message: string) => { const t = plat(message); return t.split(" ").length <= 25 && !EXPLIQUE.test(t) && /\b(?:sense\w*|cense\w*|suppose\w*)\b[^]*\b(?:fichier|document|cv|livr\w*|donn\w*|fai\w*)\b|\b(?:vide|incomplet\w*|pas complet\w*|manque\w*|rien dedans|rien dans|pas rempli\w*)\b|\b(?:fichier|document|cv|version) complet\w*\b/.test(t); };
export const demanderContenu = (nom: string, f: Format, langue?: string | null) => estFrancais(langue)
  ? `Je n'ai pas retrouvé ${nom} : je préfère vous le demander plutôt que de vous donner un fichier vide.\n\nChoisissez le plus simple :\n- **Vous l'avez déjà** : touchez le trombone et envoyez-le ici.\n- **Il n'existe pas encore** : écrivez-moi en un seul message ce qu'il doit contenir${nom === "votre CV" ? " (nom, métier, expériences avec les dates, formation, compétences, langues)" : ""}.\n- **Vous préférez partir d'un modèle** : écrivez « modèle anonyme » suivi du document et du métier ; seuls les passages en jaune seront à modifier.\n\nJe vous donne ensuite le fichier ${NOM[f]} complet.`
  : `I could not find that document, so I would rather ask than give you an empty file.\n\n- **You already have it**: tap the paperclip and send it here.\n- **It does not exist yet**: tell me in one message what it should contain.\n\nI will then give you the complete ${NOM[f]} file.`;

const CHOSE = "(?:versions?|mod(?:eles?|els?)|cv|curriculum|lettres?|documents?|fichiers?|presentations?|mises? en page|rapports?|contrats?)", MIEUX = "(?:modernes?|professionnel\\w*|pro|dernieres? generations?|bien (?:structur|redig|fait|present)\\w*|plus (?:beaux?|belles?|jolis?|modernes?|pro\\w*))";
const REFAIRE = new RegExp(`\\b(?:autres?|une nouvelle|un nouveau|meilleure?s?|vraie?s?|beaux?|belles?|jolis?|${MIEUX})\\s+(?:\\w+\\s+){0,2}?${CHOSE}\\b|\\b${CHOSE}\\b[^]{0,40}\\b${MIEUX}\\b|\\bpas (?:(?:de|du|un|une|des|ca|tres|assez) )*(?:vrais?|vraie|bons?|bonne|beau|belle|jolie?|modernes?|pro|professionnel\\w*|ce que)\\b|\\bpas d'?accord\\b|\\b(?:me|m') ?(?:plai|convien)\\w* pas\\b|\\bj'?aime pas\\b|\\b(?:refai[st]\\w*|refaire|recommence\\w*)\\b|\\b(?:mal (?:fait|redige|structure|presente)\\w*|nul|moche|banal\\w*)\\b`);
/** « Renvoie une autre version », « ce n'est pas un vrai modèle », « je veux du bien structuré » : le document de la conversation est refait en vrai fichier. */
export function demandeRefaire(message: string, echanges: Msg[]): boolean {
  const t = plat(message); if (t.split(" ").length > 32 || EXPLIQUE.test(t) || !REFAIRE.test(t)) return false;
  const fil = echanges.slice(-10), genre = fil.filter((m) => m.role === "user").reverse().map((m) => typeDocument(m.content)).find((g) => g?.methode);
  if (!genre || !fil.some((m) => m.role === "assistant" && aUnFichier(m.content))) return false;
  const demande = genreDe(message); return !demande || demande.nom === genre.nom || !demande.methode;
}
const LANGUES = "francais|anglais|espagnol|portugais|allemand|italien|arabe|chinois|neerlandais|russe|turc|french|english|spanish";
/** Après un fichier : « en version français », « version ordinateur ». Après une promesse d'Aura (« je génère le fichier Word ») : « envoie-le-moi ». */
function suiteFichier(t: string, echanges: Msg[]): DemandeFichier | null {
  if (t.split(" ").length > 9 || EXPLIQUE.test(t)) return null;
  const aura = echanges.filter((m) => m.role === "assistant").slice(-4), remis = aura.filter((m) => aUnFichier(m.content) && !estCreux(m.content)).at(-1)?.content, derniere = aura.at(-1)?.content ?? "";
  const f = format(VISE.exec(t)?.[1] ?? BLOC.exec(remis ?? "")?.[1] ?? "");
  if (remis && new RegExp(`\\b(?:en|version|in|into)\\s+(?:version\\s+)?(?:${LANGUES})\\b`).test(t) && !NOUVEAU.test(t)) return { format: f, source: remis, convertir: false };
  if (remis && /\b(?:version|format|sur|pour)\s+(?:l'|un |mon )?(?:ordinateur|pc|telechargeable|imprimable|fichier)\b/.test(t)) return { format: f, source: remis, convertir: true };
  const promesse = plat(derniere.slice(-700)), genre = echanges.slice(-10).some((m) => m.role === "user" && typeDocument(m.content)?.methode);
  if (genre && !aUnFichier(derniere) && /\bje (?:vous |te )?(?:genere|cree|prepare|livre|remets?|envoie|donne|redige|fournis|finalise)\w*\b[^]{0,90}\b(?:fichier|word|pdf|document)\b/.test(promesse) && !/trombone/.test(promesse) && (OUI.test(t) || /^(?:(?:oui|ok|okay|d'accord|vas-y|alors|bon)[ ,]+)*(?:envoi\w*|donne\w*|livre\w*|genere\w*|cree\w*|fais|remets?|je confirme|confirme\w*|je veux|montre\w*)\b/.test(t))) { const v = VISE.exec(promesse); return { format: format(v?.[1] ?? ""), source: remis ?? null, convertir: false, refaire: true }; }
  // Aura vient d'écrire le document en texte (sans fichier) et demande s'il faut autre chose : « envoie-le-moi » = ce document, en vrai fichier.
  // Mais « oui » à « voulez-vous aussi une lettre ? » répond à cette question.
  const propose = /\b(?:voulez-vous|souhaitez-vous|veux-tu|souhaites-tu|dois-je|would you like)\b[^?]*\?/.exec(plat(derniere.slice(-400)))?.[0] ?? "";
  if (!aUnFichier(derniere) && estDocument(derniere) && (ENVOIE.test(t) || OUI.test(t) && (!propose || /\b(?:fichier|word|pdf)\b/.test(propose)))) return { format: format(VISE.exec(t)?.[1] ?? ""), source: derniere, convertir: true };
  return null;
}
const ENVOIE = /^(?:(?:oui|ok|okay|d'accord|vas-y|alors|bon|stp|svp)[ ,]+)*(?:envoi\w*|donne\w*|livre\w*|genere\w*|cree\w*|fais|remets?|telecharge\w*|je (?:le |la )?veux)(?:[- ](?:le|la|les|moi|me|m'|nous|ca|cela|maintenant|stp|svp|en|word|pdf|fichier|un|le fichier)\b)*[ .!]*$/;
/** « Mets-le en Excel », « je veux ce tableau en Excel » : le tableau qu'Aura vient d'écrire, tel quel, sans le faire réécrire. */
const DU_TABLEAU = /\b(?:ca|cela|ceci|it|this|that|them)\b|\bce(?:s|t|tte)? (?:tableaux?|plan|planning|liste|donnees|budget|calendrier|reponse)\b|\b(?:le|les|du|des) tableaux?\b(?! (?:de|des|du|d'|avec|pour|sur)\b)|\bthe tables?\b|\b(?:le|la|les)(?:[- ]moi)? (?:en|dans|sous|sur|au)\b|\b(?:me|nous) (?:le|la|les)\b/;
function tableauEnExcel(t: string, echanges: Msg[]): DemandeFichier | null {
  if (!/\b(?:excel|xlsx?|tableur)\b/.test(t) || t.split(" ").length > 16 || EXPLIQUE.test(t) || NOUVEAU.test(t) || CHANGE.test(t) || t.split(" ").length > 3 && !DU_TABLEAU.test(t)) return null;
  const lignes = echanges.filter((m) => m.role === "assistant").slice(-3).filter((m) => !aUnFichier(m.content)).map((m) => (m.content.match(/(?:^[ \t]*\|.+\|[ \t]*(?:\n|$)){3,}/gm) ?? []).map((x) => x.trim())).filter((x) => x.length).at(-1);
  return lignes ? { format: "xlsx", source: lignes.join("\n\n"), convertir: true } : null;
}
/** Ce que la personne veut comme fichier, et à partir de quoi. Null : ce n'est pas une demande de fichier. */
export function demandeFichier(message: string, echanges: Msg[] = []): DemandeFichier | null {
  const t = plat(message); if (t.length > 1500) return null;
  if ((demandeModele(message) || demandePlusieurs(message)) && !A_MOI.test(t)) { const f = VISE.exec(t); return { format: f ? format(f[1]) : "docx", source: null, convertir: false, modele: demandeModele(message) }; }
  if (demandeRefaire(message, echanges)) { const f = VISE.exec(t), a = echanges.filter((m) => m.role === "assistant").slice(-6), remis = a.filter((m) => aUnFichier(m.content)).at(-1), bon = a.filter((m) => aUnFichier(m.content) && !estCreux(m.content)).at(-1); return { format: format(f?.[1] ?? BLOC.exec(remis?.content ?? "")?.[1] ?? ""), source: bon?.content ?? null, convertir: false, refaire: true }; }
  const suite = suiteFichier(t, echanges); if (suite) return suite;
  const tableau = tableauEnExcel(t, echanges); if (tableau) return tableau;
  const vise = VISE.exec(t), court = t.split(" ").length <= 14, aura = echanges.filter((m) => m.role === "assistant"), derniere = aura.at(-1)?.content ?? "";
  const document = aura.slice(-6).filter((m) => estDocument(m.content)).at(-1)?.content ?? null;
  const change = CHANGE.test(t.replace(/\b(?:sans attendre|sans tarder)\b/g, ""));
  const rendre = (f: Format, neuf = false): DemandeFichier => ({ format: f, source: neuf ? null : document, convertir: !neuf && !change && document !== null && (f !== "xlsx" || /^\s*\|.+\|\s*$/m.test(document)) });
  if (vise && !EXPLIQUE.test(t) && (VERBE.test(t) || t.split(" ").length <= 5) && !(LU.test(t) && !/\b(?:en|au format|version)\s+(?:un\s+)?(?:fichier\s+|document\s+)?(?:word|xord|wrod|docx?|pdf|excel|xlsx?)\b/.test(t))) return rendre(format(vise[1]), NOUVEAU.test(t));
  const avantDemande = echanges.filter((m) => m.role === "user").at(-1)?.content ?? "", promis = aUnFichier(derniere) ? null : VISE.exec(plat(avantDemande));
  // « Vas-y, génère le document », « où est le fichier ? », « ? » après une demande restée sans fichier.
  if (court && LE_FICHIER.test(t) && RECLAME.test(t) && !/\b(?:lis|lire|analyse\w*|resume\w*|explique\w*)\b/.test(t) && document) return rendre(promis ? format(promis[1]) : "docx");
  if (promis && VERBE.test(plat(avantDemande)) && document && (/^[?!. ]+$/.test(t) || renvoieAuFil(message))) return rendre(format(promis[1]));
  // « D'accord, fais ça » quand Aura vient de proposer le fichier : il se rédige maintenant.
  const fin = plat(derniere.slice(-420)), propose = /\?\s*\**$/.test(derniere.trim()) ? VISE.exec(fin) : null;
  if (court && OUI.test(t) && propose && /\b(?:voulez|souhaitez|veux-tu|je (?:peux|genere)|would you|shall i)\b/.test(fin)) return { format: format(propose[1]), source: document, convertir: false };
  // Fichier remis mais vide ou incomplet : il est refait, jamais remplacé par un texte à copier.
  if (aUnFichier(derniere) && reclameComplet(message)) return { format: format(BLOC.exec(derniere)?.[1] ?? ""), source: document, convertir: false };
  // Retouche du fichier qu'Aura vient de donner.
  if (aUnFichier(derniere) && t.length < 400 && /\b(?:tradui\w*|ajout\w*|corrig\w*|modifi\w*|chang\w*|raccourci\w*|amelior\w*|remplac\w*|enlev\w*|supprim\w*|retir\w*|reformul\w*|plus (?:court|long|simple)|met[sz]?|add|remove|change)\b/.test(t) && !EXPLIQUE.test(t)) return { format: format(BLOC.exec(derniere)?.[1] ?? ""), source: document, convertir: false };
  return null;
}

/** Message court qui parle de la conversation elle-même : ni dictionnaire, ni recherche. */
export function renvoieAuFil(message: string): boolean {
  const t = plat(message); if (t.split(" ").length > 9) return false;
  return /^[?!. ]+$/.test(t) || /^(?:(?:mais|et|bon|alors|donc|non|euh)[ ,]+)*(?:c'?est quoi (?:le|ton|ce) (?:souci|probleme|blocage|delire)|c'?est quoi ca|qu'?est[- ]ce qui (?:ne va|va pas|cloche|bloque|se passe|t'arrive)|(?:il y a|y a) un (?:souci|probleme|bug)|que se passe|ca (?:ne )?(?:marche|fonctionne) (?:pas|toujours pas)|(?:tu as|t'as|c'est) (?:fini|fait|bon|pret)|j'attends|(?:tu )?(?:ne )?(?:reponds?|comprends?) (?:pas|rien)|tu ne (?:reponds|comprends)|et (?:alors|donc)|alors|what'?s (?:the problem|wrong))\b/.test(t);
}
export const CONSIGNE_FIL = "[Ce message parle de VOTRE conversation, pas d'un sujet général ni du sens d'un mot. Relis les derniers échanges. Si ta réponse précédente n'a pas fait ce qui était demandé, dis-le simplement en une phrase, puis fais-le maintenant, en entier. Sinon, dis où vous en êtes. Aucune définition, aucune source.]";

/** « Pourquoi ? », « oui fais-le » : la phrase n'a de sens que par le message d'avant. Constaté le 26/12/2026 : « Pourquoi ? » lançait une recherche et répondait sur Google. */
export function suiteDuFil(message: string): "pourquoi" | "faire" | null {
  const t = plat(message).replace(/[?!.\s]+$/, ""); if (t.split(" ").length > 12) return null;
  if (/^(?:(?:mais|et|bon|alors|ah|non) )*(?:pourquoi|pour quoi|comment ca|why)(?: (?:ca|donc|pas|cela|not))?$/.test(t) || /^(?:(?:mais|et|alors) )*pourquoi (?:(?:est[- ]ce que )?tu |(?:ne |n'?)?(?:refuses?|dis|fais|reponds?|veux|peux|as|es|me|m')[- ]?(?:tu)?(?![a-z]))/.test(t)) return "pourquoi";
  return /^(?:(?:oui|ok|okay|d'accord|daccord|bien sur|allez|yes),? )*(?:fais[- ](?:le|la|les|ca)|vas[- ]?y|continue|go|do it|lance[- ](?:le|la|toi))(?: (?:stp|svp|maintenant|alors))?$/.test(t) ? "faire" : null;
}
export const CONSIGNE_SUITE = {
  pourquoi: "[Cette question porte sur ta réponse précédente, et sur rien d'autre. Donne la vraie raison de ce que tu viens d'écrire, directement. Si tu avais refusé ou mal compris, dis-le en une phrase et propose ce que tu peux faire tout de suite.]",
  faire: "[La personne accepte ce que tu viens de proposer : fais-le maintenant, en entier, en respectant tout ce qu'elle a dit plus haut. Ne redemande pas ce qu'elle a déjà donné, et n'annonce comme fait que ce qui est vraiment dans ta réponse.]",
};

/** Le sens d'un mot n'est donné que s'il est demandé (demande de l'administrateur, 26/12/2026). */
export const demandeDefinition = (message: string) => /\b(?:defini\w*|dictionnaire|signifi\w*|sens (?:du|de|d'un)|veut dire|veulent dire|synonymes?|antonymes?|contraire (?:de|du)|orthographe|s'ecri\w*|ecrit[- ]on|conjugu\w*|etymolog\w*|quel genre|le mot|du mot|mean(?:s|ing)?|definition|define|spell\w*)\b/.test(plat(message)) || /^(?:c'?est quoi|qu'est[- ]ce qu(?:e|'))[- ]*(?:c'?est )?(?:qu')?(?:un|une)\b/.test(plat(message));
export const DICTIONNAIRE = /(?:^|\.)(?:projet-voltaire|larousse|lerobert|robert|wiktionary|cnrtl|digischool|linternaute|le-dictionnaire|dictionnaire[\w-]*|synonymo|synonymes?|crisco[\w-]*|orthographe[\w-]*|leconjugueur|bescherelle|reverso|wordreference|cordial|lalanguefrancaise|dictionary|merriam-webster|thesaurus|toutsurlesmots|orthodidacte|scribbr)\.[a-z.]+$/i;
export const estDictionnaire = (url: string | null | undefined) => { try { const u = new URL(url ?? ""); return DICTIONNAIRE.test(u.hostname) || u.hostname === "dictionary.cambridge.org" || /\/(?:dictionnaires?|dictionary|definitions?|synonymes?)\//i.test(u.pathname); } catch { return false; } };

/** CV, lettre, attestation : rien n'est inventé sur la personne. */
export const documentPersonnel = (message: string) => /\b(?:cv|curriculum|lettre|attestation|contrat|biographie|resume professionnel|cover letter)\b/.test(plat(message)) && VERBE.test(plat(message));
/** « Tu te souviens de notre discussion ? », « tu as déjà mes coordonnées » : le document de la personne aide à répondre sans rien redemander. */
export const parleDeCeQuiEstConnu = (message: string) => message.split(/\s+/).length <= 25 && /\b(?:souvien\w*|souvenir|rappell?es?|oublie\w*|notre (?:discussion|conversation)|coordonnees|mon (?:numero|telephone|mail|e-?mail|adresse|poste|diplome|experience|parcours|entreprise)|mes (?:infos?|informations|experiences?|diplomes?|competences)|deja (?:donne|envoye|dit|ecrit|partage))\b/.test(plat(message));
export const CONSIGNE_CONNU = "[Ce document contient déjà les informations de la personne : ne les redemande pas (nom, téléphone, e-mail, ville, expériences). Si elle attend son fichier, propose « mets-le en Word », sans autre question.]";
const proche = (a: string, b: string) => {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};
/** Un nom écrit en capitales dans le document d'origine (entreprise, école, sigle) et déformé d'une lettre par la réécriture reprend son orthographe. Les titres tout en capitales ne comptent pas : ils se traduisent. */
export function nomsExacts(texte: string, source: string | null | undefined): string {
  if (!source) return texte;
  const noms = new Set(source.split("\n").filter((l) => /\p{Ll}{3}/u.test(l) && !/^\s*#/.test(l)).flatMap((l) => l.replace(/\*\*[^*]+\*\*/g, (m) => /\p{Ll}/u.test(m) ? m : " ").match(/(?<!\p{L})\p{Lu}{6,}(?!\p{L})/gu) ?? []));
  if (!noms.size) return texte;
  const connus = new Set(plat(source).match(/[a-z0-9]+/g) ?? []), ecrits = new Set(plat(texte).match(/[a-z0-9]+/g) ?? []), absents = [...noms].filter((n) => !ecrits.has(plat(n)));
  return absents.length ? texte.replace(/(?<![\p{L}@.\/-])\p{Lu}\p{L}{4,}(?!\p{L}|@)/gu, (m) => connus.has(plat(m)) ? m : absents.find((n) => plat(n)[0] === plat(m)[0] && proche(plat(n), plat(m))) ?? m) : texte;
}
/** Ce que la réécriture a perdu (noms en capitales, sigles numérotés, e-mails, téléphones, années) ou ajouté (années) par rapport au document d'origine. Rien si la personne demande d'enlever ou de raccourcir. */
export function faitsPerdus(doc: string, source: string | null | undefined, demande = ""): string[] {
  if (!source || source.length > 9000 || /\b(?:enlev\w*|retir\w*|supprim\w*|raccourci\w*|resum\w*|court\w*|sans|anonym\w*|remplac\w*|chang\w*|ajout\w*|mets? a jour|une page|remove|shorter)\b/.test(plat(demande))) return [];
  const nu = (x: string) => plat(x).replace(/[^a-z0-9]+/g, ""), d = nu(doc), phrases = source.split("\n").filter((l) => /\p{Ll}{3}/u.test(l) && !/^\s*#/.test(l)).join("\n").replace(/\*\*[^*]+\*\*/g, (m) => /\p{Ll}/u.test(m) ? m : " ");
  const faits = [...(source.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/g) ?? []), ...(source.match(/\+\d[\d ]{7,}\d/g) ?? []), ...(phrases.match(/(?<!\p{L})\p{Lu}{3,}(?: \d{1,3}(?!\d))/gu) ?? []), ...(phrases.match(/(?<!\p{L})\p{Lu}{6,}(?!\p{L})/gu) ?? []), ...(source.match(/\b(?:19|20)\d\d\b/g) ?? [])];
  const perdus = [...new Set(faits)].filter((x) => !d.includes(nu(x))).slice(0, 8), annees = new Set(source.match(/\b(?:19|20)\d\d\b/g) ?? []), ajoutees = [...new Set(doc.match(/\b(?:19|20)\d\d\b/g) ?? [])].filter((a) => !annees.has(a) && !demande.includes(a));
  return [...(perdus.length ? [`il manque des informations du document d'origine, à remettre à leur place : ${perdus.join(", ")}`] : []), ...(ajoutees.length ? [`des années ne sont pas dans le document d'origine, à enlever : ${ajoutees.join(", ")}`] : [])];
}
export const CONSIGNE_PERSONNEL = "[Document personnel : n'y mets que ce que la personne a dit ou envoyé. Interdit : années de début ou de fin déduites, langues, loisirs, formations ou qualités qu'elle n'a pas donnés ; écris [à compléter], ou n'écris pas la rubrique. Recopie les noms propres (entreprises, écoles, villes, sigles), téléphones et e-mails lettre pour lettre. Ne redemande jamais ce qui est déjà donné. Ne parle pas du modèle ni du guide suivi.]";

const NOM: Record<Format, string> = { docx: "Word", pdf: "PDF", xlsx: "Excel" };
const QUALITE = "Niveau attendu : celui d'un consultant qui livre à un client. Verbes d'action, faits précis, une idée par ligne, vocabulaire du métier, aucune faute, aucune répétition ; bannis les formules creuses (« dynamique », « motivé », « rigoureux », « diverses tâches »). Une expérience s'écrit « **Poste, employeur, ville** | dates » sur une ligne, puis ses puces. ";
const CONSIGNE_ANONYME = "C'est un MODÈLE ANONYME prêt à modifier : aucun nom ni donnée réelle ou inventée. Tout ce qui est personnel est un champ court entre crochets : [Prénom Nom], [Téléphone], [Ville], [Entreprise], [2023 – 2026], [nombre]. TOUT LE RESTE est rédigé pour de vrai, en entier, pour le métier ou la situation indiqués : profil, missions, compétences, arguments, articles, calculs. Jamais une rubrique qui ne contient que des crochets. Sans métier indiqué, choisis un métier courant et dis-le après le bloc en proposant d'adapter. ";
export const consigneFichier = (d: DemandeFichier, genres: { nom: string; methode: string }[] = []) => `[La personne veut un FICHIER ${NOM[d.format]}. L'application le fabrique avec ce que tu écris dans un bloc \`\`\`fichier ; ne dis donc jamais que tu ne peux pas, et n'explique pas comment l'enregistrer. Réponds ainsi : une phrase courte, puis
\`\`\`fichier
${d.format} | Titre court du document
le document COMPLET et final${genres.length === 1 && genres[0].nom === "votre lettre" ? "" : " : # pour son titre, ## pour les rubriques, listes et tableaux simples"}${d.format === "xlsx" ? " (ici, un ou plusieurs tableaux)" : ""}
\`\`\`
Dans le bloc : rien d'autre que le document (ni conseil, ni question, ni commentaire, ni autre bloc de code). ${d.source ? d.refaire ? "La version précédente n'a pas plu : garde tous ses faits, mais réécris-la nettement mieux, plus précise et mieux structurée, sans t'excuser. " : "Pars du document déjà rédigé dans la conversation : garde tous ses faits, n'en ajoute aucun (ni loisir, ni langue, ni date), et applique la demande." : "Utilise tout ce que la personne a déjà dit ou envoyé."} ${genres.length > 1 ? `Plusieurs documents sont demandés : donne UN bloc \`\`\`fichier complet pour CHACUN (${genres.map((g) => g.nom.replace(/^votre /, "")).join(", ")}), l'un après l'autre, cohérents entre eux. ` : ""}${genres.some((g) => g.methode) ? `Méthode, dans cet ordre : ${genres.filter((g) => g.methode).map((g) => (genres.length > 1 ? `${g.nom.replace(/^votre /, "")} = ` : "") + g.methode).join(" // ")}. ` : "Méthode : un titre, une introduction utile, des rubriques titrées dans un ordre logique, des phrases complètes et précises, une conclusion ou la suite à donner. "}${QUALITE}${d.format === "xlsx" ? "" : `${methodeWord(d.source && !d.refaire ? "modifier" : "ecrire", genres.some((g) => g.nom === "votre lettre"))} `}${d.modele ? CONSIGNE_ANONYME : "Une rubrique dont tu ne sais rien n'est pas écrite. N'invente aucun fait, date, diplôme ni chiffre : écris [à compléter] à la place. "}${d.modele ? "" : "Si presque tout manque pour l'écrire, ne donne AUCUN bloc : demande en un seul message les renseignements nécessaires. Sinon, "} donne le document, puis cite après le bloc, en une phrase, ce qui reste à compléter.]`;

const RUBRIQUE = /^(?:coordonnees|contacts?|profil\b.*|objectifs?\b.*|resume\b.*|(?:professional )?summary|profile|experiences?\b.*|work experience|parcours\b.*|formations?\b.*|education\b.*|diplomes?\b.*|(?:technical |core )?skills|competences?\b.*|certifications?\b.*|habilitations?\b.*|langues?|languages?|permis\b.*|centres? d'interets?|loisirs|references?|realisations?\b.*|introduction|conclusion|contexte\b.*|recommandations?|tools\b.*|outils\b.*|logiciels\b.*|job targets?|objectifs? professionnels?|interests|hobbies|projects?|projets?\b.*|awards?\b.*|volunteer\w*\b.*|training\b.*)$/;
/** Titres et dates remis en ordre quand le modèle les a seulement mis en gras : la mise en page en dépend. */
export function mettreEnForme(doc: string): string {
  const l = doc.split("\n").filter((x) => !/^\s*[-*_]{3,}\s*$/.test(x)).map((x) => {
    const m = /^\s*\*\*([^*]{3,60}?)\s*:?\*\*\s*:?\s*$/.exec(x); if (m && RUBRIQUE.test(plat(m[1]))) return `## ${m[1].trim()}`;
    return x.replace(/^\s*\*\*([^*|]+?)\s*\|\s*([^*|]{3,40}?)\s*\*\*\s*$/, "**$1** | $2").replace(/^(\s*\*\*[^*|]+?)\s*\|\s*\*\*\s*/, "$1** | ");
  });
  // « # CV – Métier » : sur un vrai CV, le nom est en tête et le métier dessous.
  const cv = l.findIndex((x) => x.trim()), chef = /^#\s+(?:mod[eè]le de )?(?:cv|curriculum vitae)(?:\s+anonyme)?\s*(?:[–—:-]\s*(.+))?$/i.exec(l[cv] ?? "");
  const nom = chef ? l.findIndex((x, i) => i > cv && i < cv + 8 && /^\s*(?:[-*]\s+)?(?:\*\*)?(?:(?:pr[ée]nom et )?nom(?: complet)? ?:\s*)?\[(?:votre )?(?:pr[ée]nom[^\]]{0,12}nom|nom[^\]]{0,12}pr[ée]nom)\](?:\*\*)?\s*$/i.test(x)) : -1;
  if (nom > 0) { l.splice(nom, 1); l.splice(cv, 1, "# [Prénom Nom]", ...(chef![1] ? [`**${chef![1].replace(/\*/g, "").trim()}**`] : []), ""); }
  // Une rubrique vide suivie d'une autre : la seconde est un poste ou un diplôme, pas une rubrique.
  for (let i = 0; i < l.length; i++) {
    if (!/^##\s/.test(l[i]) || !RUBRIQUE.test(plat(l[i].slice(3)))) continue;
    const j = l.findIndex((x, k) => k > i && x.trim() !== ""); if (j > 0 && /^###?\s/.test(l[j]) && !RUBRIQUE.test(plat(l[j].replace(/^#+\s/, "")))) l[j] = `**${l[j].replace(/^#+\s/, "").replace(/\*/g, "").trim()}**`;
  }
  // « *Employeur, ville | dates* » : la date passe à droite, à côté du poste quand il est juste au-dessus.
  for (let i = 0; i < l.length; i++) {
    l[i] = l[i].replace(/(\p{L}{3,})((?:19|20)\d\d)\b/gu, "$1 $2");
    const m = /^\s*\*([^*|]+?)\s*\|\s*([^*|]{4,40}?)\s*\*\s*$/.exec(l[i]); if (!m || !/\d{4}/.test(m[2])) continue;
    const poste = l.slice(0, i).findLastIndex((x) => x.trim());
    if (poste >= 0 && /^\*\*[^*|]+\*\*\s*$/.test(l[poste])) { l[poste] = `${l[poste].trim()} | ${m[2]}`; l[i] = `*${m[1]}*`; } else l[i] = `**${m[1]}** | ${m[2]}`;
  }
  // Le métier écrit en rubrique juste sous le nom n'est pas une rubrique.
  const un = l.findIndex((x) => x.trim()), deux = l.findIndex((x, i) => i > un && x.trim() !== "");
  if (/^#\s/.test(l[un] ?? "") && /^##\s/.test(l[deux] ?? "") && !RUBRIQUE.test(plat(l[deux].slice(3))) && /^(?:#|\*\*)|\||@/.test(l.slice(deux + 1).find((x) => x.trim()) ?? "")) l[deux] = `**${l[deux].slice(3).replace(/\*/g, "").trim()}**`;
  return l.join("\n").replace(/([^\n])\n(## )/g, "$1\n\n$2").trim();
}
const titreDe = (doc: string) => (/^#{1,3}\s+(.+)$/m.exec(doc)?.[1] ?? doc.split("\n").find((x) => x.trim()) ?? "Document").replace(/[*_`#|]/g, "").trim().slice(0, 70) || "Document";
export const bloc = (f: Format, doc: string, titre = titreDe(doc)) => `\`\`\`fichier\n${f} | ${titre}\n${f === "xlsx" ? doc.trim() : mettreEnForme(doc.replace(/^```.*$/gm, ""))}\n\`\`\``;
const estFrancais = (l?: string | null) => !l || /^fr/i.test(l);
/** Document déjà rédigé : le fichier est donné tout de suite, sans appeler d'IA. */
export function donnerFichier(d: DemandeFichier, langue?: string | null, retrouve?: string): string {
  if (retrouve && estFrancais(langue)) return `Voici ${retrouve} en **${NOM[d.format]}**. J'ai repris la dernière version complète rédigée ensemble dans une autre conversation.${/CV$/.test(retrouve) ? " Trois modèles au choix sous le titre : **Moderne**, **Sobre** ou **Élégant**." : ""}\n\n${bloc(d.format, isolerDocument(d.source!))}\n\nPour le traduire, le raccourcir ou changer un passage, dites-le-moi ici.`;
  return `${estFrancais(langue) ? `Voici votre fichier **${NOM[d.format]}**.` : `Here is your **${NOM[d.format]}** file.`}\n\n${bloc(d.format, isolerDocument(d.source!))}`;
}
/** « C'est quoi le souci ? » juste après un fichier remis : la réponse est connue, sans IA. */
export function fichierDejaDonne(precedente: string, langue?: string | null): string {
  const n = NOM[format(BLOC.exec(precedente)?.[1] ?? "")];
  return estFrancais(langue) ? `Votre fichier est prêt : touchez **Télécharger ${n}** dans ma réponse précédente, juste au-dessus du document.\n\nSi quelque chose ne va pas, dites-moi quoi : le contenu, la mise en page ou le téléchargement ?` : `Your file is ready: tap the **${n}** button in my previous reply, just above the document.\n\nIf something is wrong, tell me what: the content, the layout or the download?`;
}
/** Le modèle oublie parfois le bloc, son en-tête ou sa fin : le fichier est donné quand même. */
const ETIQUETTE = /^(?:l')?(?:expediteur|destinataire|coordonnees.*|(?:lieu|ville)(?: et date| \/ date)?|date(?: et lieu)?|(?:formule d')?appel|introduction|corps(?: de la lettre| du texte)?|motif.*|raisons?.*|arguments?.*|faits?.*|contexte|demande|conclusion|formule de politesse|politesse|salutations?|signatures?|sender|recipient|date|body|closing|reason.*|request)$/;
/** Une vraie lettre n'a pas de rubriques : les étiquettes ajoutées par le modèle partent, le texte reste. */
export function enLettre(doc: string): string {
  if (!LETTRE.test(plat(doc)) || !/^#{1,3}\s/m.test(doc) || !/\b(?:salutations|sincerely|regards|agreer|respectueu\w*)\b/.test(plat(doc))) return doc;
  const l = doc.split("\n"), titres = l.filter((x) => /^##+\s/.test(x)).map((x) => plat(x.replace(/^#+\s*/, "").replace(/\s*:\s*$/, ""))), connus = titres.filter((t) => ETIQUETTE.test(t) || /^objet\b/.test(t)).length;
  if (titres.length && connus < titres.length * 0.7) return doc;   // un rapport qui cite une lettre garde ses titres
  const out: string[] = []; let objet = false;
  for (const x of l) {
    const h = /^(#{1,3})\s+(.*)$/.exec(x), t = h ? h[2].trim() : "", p = plat(t.replace(/\s*:\s*$/, ""));
    if (!h) { if (objet && x.trim()) { out.push(/^\**\s*objet/i.test(x) ? x : `**Objet :** ${x.trim().replace(/^\*\*|\*\*$/g, "")}`); objet = false; } else if (!objet || x.trim()) out.push(x); continue; }
    if (/^objet\b/.test(p)) { const dit = t.replace(/^objet\s*:?\s*/i, ""); if (dit) out.push("", `**Objet :** ${dit}`); else { out.push(""); objet = true; } } else if (h[1] === "#" || ETIQUETTE.test(p)) out.push(""); else out.push(x);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
export function rangerFichier(texte: string, d: DemandeFichier): string {
  if (!BLOC.test(texte)) return estDocument(texte) ? `${texte.trim().split("\n").find((x) => INTRO.test(plat(x)) && x.length < 220) ?? `Voici votre fichier **${NOM[d.format]}**.`}\n\n${bloc(d.format, isolerDocument(texte))}` : texte;
  return texte.replace(new RegExp(BLOC.source, "g"), (_, premiere: string, reste: string) => {
    const tete = /^\s*(docx|pdf|xlsx)\s*\|\s*(.+)$/i.exec(premiere);
    const doc = tete ? reste : `${premiere}\n${reste}`;
    return `\n\n${bloc(d.format, d.format === "xlsx" ? doc : enLettre(doc), tete?.[2].trim().slice(0, 70))}\n\n`;
  }).replace(/\n{3,}/g, "\n\n").trim();
}
