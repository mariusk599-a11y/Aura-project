// « Mets ça en version Word », « génère le document » : la conversation donne un vrai fichier, pas une promesse (constaté le 26/12/2026).
// Le document est placé dans un bloc ```fichier (première ligne : format | titre) ; l'application le montre et fabrique le Word, le PDF ou l'Excel sur l'appareil.
export type Format = "docx" | "pdf" | "xlsx";
type Msg = { role: string; content: string };
export interface DemandeFichier { format: Format; source: string | null; convertir: boolean }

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

const INTRO = /^(?:\*\*)?(?:voici|voila|bien sur|d'accord|tres bien|parfait|c'est fait|je vous (?:propose|ai)|j'ai |ci-dessous|here(?: is|'s)|sure|of course|below)/;
const CODA = /^(?:[#>*_\s-]|\d+[.)]|[^\p{L}\p{N}*#]+\s)*(?:questions?|prochaines? etapes?|conseils?|remarques?|notes?|astuces?|a verifier|a personnaliser|comment (?:l'|le |la |les )?(?:utiliser|adapter|personnaliser)|points? (?:a|cles a) (?:adapter|verifier|completer|personnaliser)|pourquoi (?:ce|cette|ca)|n'hesitez|souhaitez|voulez|si vous|dites-moi|que dois-je|pour (?:aller plus loin|personnaliser|adapter)|(?:petits? )?ajustements?|next steps?|tips?|would you|let me know|la reponse est tres longue|modeles? (?:d'inspiration|inspire|consulte|utilise)|sources?|ce qui reste|(?:il )?reste a|a completer|la personne (?:a|est|cherche|souhaite)|les (?:champs|elements|mentions) (?:entre|a completer)|remplacez)(?![\p{L}])/u;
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
  while (l.length && (!l.at(-1)!.trim() || /^\s*[-*_]{3,}\s*$/.test(l.at(-1)!))) l.pop();
  // Une ligne entière en gras et en capitales est un titre de rubrique : Word la reconnaît comme telle.
  const tete = l[0] && /^\s*\*\*([^*]{3,70})\*\*\s*$/.exec(l[0]);
  if (l.some((x) => /^#{1,3}\s/.test(x))) { if (tete && !l.some((x) => /^#\s/.test(x))) l[0] = `# ${tete[1]}`; }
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
const TYPES: [string, RegExp, RegExp, string][] = [
  ["cv", /\b(?:cv|curriculum(?: vitae)?|resume professionnel)\b/, /(?=[^]*(?:experience|work history|parcours professionnel))(?=[^]*(?:formation|education|competences|skills|diplome))/, "votre CV"],
  ["lettre", /\b(?:lettre|courrier|cover letter)\b/, /\b(?:madame|monsieur|dear|objet ?:)/, "votre lettre"],
  ["rapport", /\brapport\b/, /\brapport\b/, "votre rapport"], ["contrat", /\bcontrat\b/, /\bcontrat\b[^]*\barticle\b/, "votre contrat"],
];
/** « mon CV », « ma lettre » : le document que la personne possède déjà. */
export function typeDocument(message: string): { type: string; nom: string; contenu: RegExp } | null {
  const t = plat(message); for (const [type, dit, contenu, nom] of TYPES) if (dit.test(t)) return { type, nom, contenu }; return null;
}
export const estDuType = (texte: string, type: { contenu: RegExp }) => type.contenu.test(plat(texte));
/** Le dernier vrai document de ce type, parmi les réponses des autres conversations (de la plus récente à la plus ancienne). */
export const retrouverDocument = (textes: string[], type: { contenu: RegExp }) => textes.find((x) => x.length >= 600 && estDocument(x) && !estCreux(x) && estDuType(isolerDocument(x), type)) ?? null;
/** « Mets mon CV en Word » : le document existe déjà pour la personne, et rien d'autre n'est donné pour l'écrire. */
export const possede = (message: string) => { const t = plat(message); return t.split(" ").length <= 14 && !NOUVEAU.test(t) && /\b(?:mon|ma|mes|my)\s+(?:\w+\s+)?(?:cv|curriculum|lettre|courrier|rapport|contrat|cover letter)\b/.test(t); };
/** « Tu étais censée me livrer un fichier complet », « il est vide » : le fichier remis ne convient pas. */
export const reclameComplet = (message: string) => { const t = plat(message); return t.split(" ").length <= 25 && !EXPLIQUE.test(t) && /\b(?:sense\w*|cense\w*|suppose\w*)\b[^]*\b(?:fichier|document|cv|livr\w*|donn\w*|fai\w*)\b|\b(?:vide|incomplet\w*|pas complet\w*|manque\w*|rien dedans|rien dans|pas rempli\w*)\b|\b(?:fichier|document|cv|version) complet\w*\b/.test(t); };
export const demanderContenu = (nom: string, f: Format, langue?: string | null) => estFrancais(langue)
  ? `Je n'ai pas retrouvé ${nom} : je préfère vous le demander plutôt que de vous donner un fichier vide.\n\nChoisissez le plus simple :\n- **Vous l'avez déjà** : touchez le trombone et envoyez-le ici.\n- **Il n'existe pas encore** : écrivez-moi en un seul message ce qu'il doit contenir${nom === "votre CV" ? " (nom, métier, expériences avec les dates, formation, compétences, langues)" : ""}.\n\nJe vous donne ensuite le fichier ${NOM[f]} complet.`
  : `I could not find that document, so I would rather ask than give you an empty file.\n\n- **You already have it**: tap the paperclip and send it here.\n- **It does not exist yet**: tell me in one message what it should contain.\n\nI will then give you the complete ${NOM[f]} file.`;

/** Ce que la personne veut comme fichier, et à partir de quoi. Null : ce n'est pas une demande de fichier. */
export function demandeFichier(message: string, echanges: Msg[] = []): DemandeFichier | null {
  const t = plat(message); if (t.length > 1500) return null;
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

/** Le sens d'un mot n'est donné que s'il est demandé (demande de l'administrateur, 26/12/2026). */
export const demandeDefinition = (message: string) => /\b(?:defini\w*|dictionnaire|signifi\w*|sens (?:du|de|d'un)|veut dire|veulent dire|synonymes?|antonymes?|contraire (?:de|du)|orthographe|s'ecri\w*|ecrit[- ]on|conjugu\w*|etymolog\w*|quel genre|le mot|du mot|mean(?:s|ing)?|definition|define|spell\w*)\b/.test(plat(message)) || /^(?:c'?est quoi|qu'est[- ]ce qu(?:e|'))[- ]*(?:c'?est )?(?:qu')?(?:un|une)\b/.test(plat(message));
export const DICTIONNAIRE = /(?:^|\.)(?:projet-voltaire|larousse|lerobert|robert|wiktionary|cnrtl|digischool|linternaute|le-dictionnaire|dictionnaire[\w-]*|synonymo|synonymes?|crisco[\w-]*|orthographe[\w-]*|leconjugueur|bescherelle|reverso|wordreference|cordial|lalanguefrancaise|dictionary|merriam-webster|thesaurus|toutsurlesmots|orthodidacte|scribbr)\.[a-z.]+$/i;
export const estDictionnaire = (url: string | null | undefined) => { try { const u = new URL(url ?? ""); return DICTIONNAIRE.test(u.hostname) || u.hostname === "dictionary.cambridge.org" || /\/(?:dictionnaires?|dictionary|definitions?|synonymes?)\//i.test(u.pathname); } catch { return false; } };

/** CV, lettre, attestation : rien n'est inventé sur la personne. */
export const documentPersonnel = (message: string) => /\b(?:cv|curriculum|lettre|attestation|contrat|biographie|resume professionnel|cover letter)\b/.test(plat(message)) && VERBE.test(plat(message));
export const CONSIGNE_PERSONNEL = "[Document personnel : n'y mets que ce que la personne a dit ou envoyé. Interdit : années de début ou de fin déduites, langues, loisirs, formations ou qualités qu'elle n'a pas donnés ; écris [à compléter], ou n'écris pas la rubrique. Ne parle pas du modèle ni du guide suivi.]";

const NOM: Record<Format, string> = { docx: "Word", pdf: "PDF", xlsx: "Excel" };
export const consigneFichier = (d: DemandeFichier) => `[La personne veut un FICHIER ${NOM[d.format]}. L'application le fabrique avec ce que tu écris dans un bloc \`\`\`fichier ; ne dis donc jamais que tu ne peux pas, et n'explique pas comment l'enregistrer. Réponds ainsi : une phrase courte, puis
\`\`\`fichier
${d.format} | Titre court du document
le document COMPLET et final : # pour son titre, ## pour les rubriques, listes et tableaux simples${d.format === "xlsx" ? " (ici, un ou plusieurs tableaux)" : ""}
\`\`\`
Dans le bloc : rien d'autre que le document (ni conseil, ni question, ni commentaire, ni autre bloc de code). ${d.source ? "Pars du document déjà rédigé dans la conversation : garde tous ses faits et applique la demande." : "Utilise tout ce que la personne a déjà dit ou envoyé."} N'invente aucun fait, date, diplôme ni chiffre : écris [à compléter] à la place. Ne pose pas de questions avant : donne une première version, puis cite après le bloc, en une phrase, ce qui reste à compléter.]`;

const titreDe = (doc: string) => (/^#{1,3}\s+(.+)$/m.exec(doc)?.[1] ?? doc.split("\n").find((x) => x.trim()) ?? "Document").replace(/[*_`#|]/g, "").trim().slice(0, 70) || "Document";
export const bloc = (f: Format, doc: string, titre = titreDe(doc)) => `\`\`\`fichier\n${f} | ${titre}\n${doc.replace(/^```.*$/gm, "").trim()}\n\`\`\``;
const estFrancais = (l?: string | null) => !l || /^fr/i.test(l);
/** Document déjà rédigé : le fichier est donné tout de suite, sans appeler d'IA. */
export function donnerFichier(d: DemandeFichier, langue?: string | null, retrouve?: string): string {
  if (retrouve && estFrancais(langue)) return `Voici ${retrouve} en **${NOM[d.format]}**. J'ai repris la dernière version complète rédigée ensemble dans une autre conversation.\n\n${bloc(d.format, isolerDocument(d.source!))}\n\nPour le traduire, le raccourcir ou changer un passage, dites-le-moi ici.`;
  return `${estFrancais(langue) ? `Voici votre fichier **${NOM[d.format]}**.` : `Here is your **${NOM[d.format]}** file.`}\n\n${bloc(d.format, isolerDocument(d.source!))}`;
}
/** « C'est quoi le souci ? » juste après un fichier remis : la réponse est connue, sans IA. */
export function fichierDejaDonne(precedente: string, langue?: string | null): string {
  const n = NOM[format(BLOC.exec(precedente)?.[1] ?? "")];
  return estFrancais(langue) ? `Votre fichier est prêt : touchez **Télécharger ${n}** dans ma réponse précédente, juste au-dessus du document.\n\nSi quelque chose ne va pas, dites-moi quoi : le contenu, la mise en page ou le téléchargement ?` : `Your file is ready: tap the **${n}** button in my previous reply, just above the document.\n\nIf something is wrong, tell me what: the content, the layout or the download?`;
}
/** Le modèle oublie parfois le bloc, son en-tête ou sa fin : le fichier est donné quand même. */
export function rangerFichier(texte: string, d: DemandeFichier): string {
  const m = BLOC.exec(texte);
  if (!m) return estDocument(texte) ? `${texte.trim().split("\n").find((x) => INTRO.test(plat(x)) && x.length < 220) ?? `Voici votre fichier **${NOM[d.format]}**.`}\n\n${bloc(d.format, isolerDocument(texte))}` : texte;
  const tete = /^\s*(docx|pdf|xlsx)\s*\|\s*(.+)$/i.exec(m[1]), doc = tete ? m[2] : `${m[1]}\n${m[2]}`;
  return `${texte.slice(0, m.index).trim()}\n\n${bloc(d.format, doc, tete?.[2].trim().slice(0, 70))}\n\n${texte.slice(m.index + m[0].length).trim()}`.trim();
}
