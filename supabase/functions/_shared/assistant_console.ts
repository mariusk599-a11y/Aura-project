/**
 * Assistant de la console d'administration (volet d'Aura Core), à l'écrit et à la voix. Il s’ajoute à celui de la discussion, qui reste à sa place.
 * Ici, les demandes simples, sans modèle de langage : rien n'est envoyé à un service extérieur. Il ne lit jamais un compte administrateur.
 * Tout le reste est une conversation : assistant_dialogue.ts.
 * Texte expliqué : docs/ASSISTANT_CONSOLE.md.
 */
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
export type Ligne = { texte: string; ecran?: string };
/** `confirmer` : adresse du compte à ouvrir ; rien n'a encore été lu. */
export type Reponse = { texte: string; lignes?: Ligne[]; ecran?: string; confirmer?: string };
export type Chiffres = { negatifs: number; sansReponse: number; inscrits: number; fluxEnPanne: number; sauvegarde: { fin: string | null; telechargee: string | null } | null; examens: { justes: number; notees: number }[] };
export type Compte = { id: string; email: string | null; role: string | null; is_anonymous: boolean; created_at: string; last_sign_in_at: string | null; premium_until: string | null; mfa: boolean; questions: number };
export type Sources = { chiffres(): Promise<Chiffres>; chercher(mots: string[]): Promise<{ titre: string; genre: string; ecran: string }[]>; compte(email: string): Promise<Compte | null>; noter(cible: string): Promise<unknown> };

export const ECRANS: [cle: string, nom: string, mots: RegExp, quoi: string][] = [
  ["feedback", "À améliorer", /a ameliorer|avis negatifs?|mauvaises? reponses?|pouces? (?:en )?bas/, "Les réponses que des personnes n'ont pas aimées. Vous y écrivez la bonne consigne, et Aura s'en sert la fois suivante."],
  ["examen", "Examen de nuit", /examens?/, "Aura répond à une série de questions dont on connaît la réponse. La note montre si elle progresse ou recule."],
  ["mesures", "Mesures des modèles", /mesures?/, "Quel modèle répond, à quelle vitesse, et avec combien d'échecs."],
  ["audit", "Audit", /audit|robots?|connexions?/, "Les comptes, les appareils et les connexions, pour repérer un robot ou un accès anormal."],
  ["kb", "Base de connaissances", /base de connaissances?|fiches?/, "Les fiches vérifiées qu'Aura cite dans ses réponses."],
  ["competences", "Compétences", /competences?/, "Les méthodes de travail d'Aura : comment écrire une lettre, préparer un budget…"],
  ["veille", "Actualités", /actualites?|veille|medias?|flux/, "Les médias qu'Aura lit régulièrement, par région et par sujet."],
  ["modeles", "Modèles d'IA", /modeles?/, "Les moteurs qui écrivent les réponses. Si l'un est plein ou en panne, le suivant prend sa place. Le modèle Aura est le vôtre : il répond en dernier secours."],
  ["apparence", "Apparence et mises à jour", /apparence|style|couleurs?/, "Le style du site, avec un aperçu avant de l'appliquer."],
  ["settings", "Réglages", /reglages?|quotas?|limites?/, "Les limites gratuites par jour et les options du site. Un quota est la quantité gratuite autorisée chaque jour."],
  ["plans", "Offres et prix", /offres?|prix|premium/, "Le nom, le prix et le contenu des offres."],
  ["payments", "Paiements", /paiements?/, "La liste des paiements et leur état."],
  ["safety", "Sécurité", /securite/, "Les demandes bloquées et les tentatives de tromper Aura."],
  ["log", "Journal", /journal/, "Tout ce qui a été changé dans la console, avec la date."],
  ["dash", "Tableau de bord", /tableau de bord|sauvegardes?/, "La vue d'ensemble d'Aura. La sauvegarde s'y lance : c'est une copie de toutes les données, à télécharger et à garder ailleurs."],
  ["users", "Utilisateurs", /utilisateurs?|comptes?|inscrits/, "La liste des comptes. Vous pouvez y offrir l'accès Premium."],
];
const ORGANES: [RegExp, string][] = [
  [/aura core/, "Aura Core est le chef d'orchestre. Il comprend la demande, choisit comment y répondre, fait vérifier, puis donne la réponse."],
  [/verifier/, "Aura Verifier est le contrôleur. Il relit la réponse et cherche les erreurs avant l'envoi."],
  [/rewriter/, "Aura Rewriter est le correcteur. Il refait ce que le contrôleur a refusé, puis le contrôleur relit."],
  [/recovery/, "Aura Recovery est la réparation. Si une étape échoue, elle essaie un autre chemin."]];
const VIDES = new Set("cherche chercher recherche retrouve retrouver trouve trouver moi les des une dans sur pour avec que qui est sont aura console fiche fiches competence competences source sources actualite actualites".split(" "));

export type Demande = { genre: "point" } | { genre: "explique" | "ouvre"; reponse: Reponse } | { genre: "cherche"; mots: string[] } | { genre: "compte"; email: string | null } | { genre: "aide" };
export function lireDemande(message: string): Demande {
  // À la voix, une adresse est dictée : « awa arobase exemple point com ».
  const p = plat(message).replace(/ ?(?:arobase|arrobase|at) ?(?=\S+ ?(?:point|\.) ?[a-z]{2,})/, "@").replace(/(@\S+?) ?point ?([a-z]{2,})/, "$1.$2").replace(/[ .!?]+$/, ""), email = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.exec(p)?.[0] ?? null;
  if (email) return { genre: "compte", email };
  if (/(?:fais|fait|faire|donne)\S*(?: moi)? (?:le|un|mon) point|point du jour|quoi (?:a )?faire|(?:j'ai|je dois|dois[- ]je) (?:a )?faire|mes taches|(?:etat|resume|bilan) (?:de|du|d')|comment va aura/.test(p)) return { genre: "point" };
  if (/(?:voir|ouvre|ouvrir|montre|acced\w+|consulte\w*|regarde\w*)\b.*\b(?:le|un|ce|au) compte\b/.test(p)) return { genre: "compte", email: null };
  // Une phrase longue est une conversation, pas une commande : un mot reconnu dedans ne suffit pas.
  if (p.split(" ").length > 9) return { genre: "aide" };
  const ch = /^(?:.*\b)?(?:re)?(?:cherche|trouve)[rz]?\b(.*)$/.exec(p);
  if (ch) { const mots = [...new Set(ch[1].match(/[a-z0-9]{3,}/g) ?? [])].filter((m) => !VIDES.has(m)).slice(0, 5); if (mots.length) return { genre: "cherche", mots }; }
  const sens = /c'est quoi|qu'est[- ]ce|expli|a quoi|que veut dire|ca veut dire|comprends pas/.test(p);
  const o = ORGANES.find(([m]) => m.test(p)); if (o) return { genre: "explique", reponse: { texte: o[1], ecran: "comprendre" } };
  const e = ECRANS.find(([, , m]) => new RegExp(`(?<![a-z])(?:${m.source})(?![a-z])`).test(p)); if (!e || !sens && !/^(?:(?:tu )?(?:peux|pourrais|va|vas)[- ](?:tu )?)?(?:m')?(?:ouvr|montr|affich|va |aller|voir|ou (?:est|sont|se|je|puis)|donne)/.test(p) && p.split(" ").length > 3) return { genre: "aide" };
  return { genre: sens ? "explique" : "ouvre", reponse: { texte: `${e[1]}. ${e[3]}`, ecran: e[0] } };
}
const J = 86_400_000, n = (x: number, un: string, des: string) => `${x} ${x > 1 ? des : un}`;
export function direPoint(c: Chiffres, ici: Date): Reponse {
  const faire: Ligne[] = [], bien: string[] = [];
  if (c.negatifs) faire.push({ texte: `Relire ${n(c.negatifs, "avis négatif", "avis négatifs")} des 7 derniers jours.`, ecran: "feedback" }); else bien.push("aucun avis négatif depuis 7 jours");
  if (!c.sauvegarde?.fin) faire.push({ texte: "Lancer une première sauvegarde.", ecran: "dash" });
  else { const j = Math.floor((ici.getTime() - Date.parse(c.sauvegarde.fin)) / J); if (j >= 7) faire.push({ texte: `Faire une sauvegarde : la dernière a ${j} jours.`, ecran: "dash" }); else { bien.push(j < 1 ? "sauvegarde faite il y a moins d'un jour" : `sauvegarde faite il y a ${n(j, "jour", "jours")}`); if (!c.sauvegarde.telechargee) faire.push({ texte: "Télécharger la dernière sauvegarde, pour en garder une copie chez vous.", ecran: "dash" }); } }
  if (c.sansReponse) faire.push({ texte: `Regarder ${n(c.sansReponse, "question", "questions")} sans bonne réponse depuis 7 jours.`, ecran: "feedback" });
  if (c.fluxEnPanne) faire.push({ texte: `Vérifier ${n(c.fluxEnPanne, "média", "médias")} qu'Aura n'arrive pas à lire.`, ecran: "veille" });
  const [a, b] = c.examens;
  if (a) { if (b?.notees && a.justes / Math.max(1, a.notees) < b.justes / b.notees) faire.push({ texte: `Regarder l'examen : ${a.justes} sur ${a.notees}, moins bien que le précédent (${b.justes} sur ${b.notees}).`, ecran: "examen" }); else bien.push(`dernier examen : ${a.justes} sur ${a.notees}`); }
  bien.push(c.inscrits ? `${n(c.inscrits, "nouveau compte", "nouveaux comptes")} en 7 jours` : "aucun nouveau compte en 7 jours");
  return { texte: `${faire.length ? `Vous avez ${n(faire.length, "chose", "choses")} à faire.` : "Rien d'urgent."} Déjà bon : ${bien.join(", ")}.`, lignes: faire };
}
const INTERDIT = "Je n'ouvre pas les comptes administrateur, le vôtre compris.";
const AIDE: Reponse = { texte: "Je peux faire le point, expliquer un mot de la console, ouvrir un écran, chercher une fiche, une compétence ou un média, ou ouvrir un compte si vous me donnez son e-mail. Dites par exemple : « Cherche passeport »." };
const jour = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Abidjan", day: "numeric", month: "long", year: "numeric" }).format(new Date(d));

/** `accord` : adresse que l'administrateur vient d'accepter d'ouvrir ; il vaut pour ce compte et cette demande seulement. */
export async function repondre(message: string, accord: string | null, s: Sources, ici = new Date()): Promise<Reponse> {
  const d = lireDemande(message);
  if (d.genre === "point") return direPoint(await s.chiffres(), ici);
  if (d.genre === "cherche") {
    const l = await s.chercher(d.mots), dit = d.mots.join(" ");
    return l.length ? { texte: `J'ai trouvé ${n(l.length, "résultat", "résultats")} pour « ${dit} ».`, lignes: l.map((x) => ({ texte: `${x.genre} : ${x.titre}`, ecran: x.ecran })) } : { texte: `Je n'ai rien trouvé pour « ${dit} » dans les fiches, les compétences et les médias. Essayez un autre mot.` };
  }
  if (d.genre === "compte") {
    if (!d.email) return { texte: "Donnez-moi l'adresse e-mail du compte à ouvrir. Je vous demanderai votre accord avant de le lire." };
    if (accord !== d.email) return { texte: `Voulez-vous que j'ouvre le compte ${d.email} ? Je verrai son abonnement et son activité, jamais ses conversations. L'accès sera noté dans le journal.`, confirmer: d.email };
    const c = await s.compte(d.email);
    if (!c) return { texte: `Aucun compte n'existe avec l'adresse ${d.email}.` };
    if (c.role === "admin") return { texte: INTERDIT };
    await s.noter(c.id);   // d'abord le journal : sans trace, pas de lecture
    return { texte: `Compte ${d.email}.`, lignes: [{ texte: `Inscrit le ${jour(c.created_at)}.` }, { texte: c.last_sign_in_at ? `Dernière connexion le ${jour(c.last_sign_in_at)}.` : "Jamais connecté." }, { texte: c.premium_until ? `Premium jusqu'au ${jour(c.premium_until)}.` : "Accès gratuit." }, { texte: `${n(Number(c.questions) || 0, "réponse reçue", "réponses reçues")}.` }, { texte: "Changer son accès ou lui offrir le Premium.", ecran: "users" }] };
  }
  return d.genre === "aide" ? AIDE : d.reponse;
}
