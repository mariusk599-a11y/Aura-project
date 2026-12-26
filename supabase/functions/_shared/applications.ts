// Créer une application de A à Z : quelques questions, un plan à valider, puis la fabrication.
// Une application de gestion est décrite en JSON et fabriquée par le moteur testé (web/src/creer/application.js) ; un site, un jeu
// ou un outil particulier est écrit en code à partir du plan accepté.
import type { ChatMessage } from "./ollama.ts";
import { LOGICIEL, SUITE_CODE } from "./code.ts";
import { sansQuestion } from "./medias.ts";
// @ts-ignore module JavaScript partagé avec l'application
import { cleDe, lireDefinition } from "../../../web/src/creer/definition.js";

export const QUESTIONS_MAX = 3;
type Msg = { role: string; content: string };
// deno-lint-ignore no-explicit-any
export type Definition = any;
export type PlanLibre = { genre: "libre"; titre: string; description: string; ecrans: string[]; fonctions: string[]; style: string };
export type Etape =
  | { etape: "entretien"; n: number; fil: Msg[]; lance: boolean }
  | { etape: "replan"; fil: Msg[]; avant: string }
  | { etape: "construire"; plan: Definition | PlanLibre }
  | { etape: "modifier"; avant: string };

const anglais = (langue: string) => /^(angl|en)/i.test(langue);
const MARQUE = /^\*\*(?:Votre application · question|Your app · question) (\d+)\*\*/m;
export const numeroAppli = (aura: string) => Number(MARQUE.exec(aura)?.[1] ?? 0);
export const questionAppli = (n: number, q: string, langue: string) => `**${anglais(langue) ? "Your app" : "Votre application"} · question ${n}**\n\n${q}`;
const PREVUES = [["À quoi servira cette application, et qui l'utilisera : vous seul, votre équipe ou vos clients ?", "What will this app be for, and who will use it: you alone, your team or your customers?"], ["Que voulez-vous y noter ? Donnez-moi un exemple réel, comme vous l'écririez dans un cahier.", "What do you want to record in it? Give me a real example, as you would write it in a notebook."], ["Quels chiffres ou quelles informations voulez-vous voir en premier en l'ouvrant ?", "Which figures or information do you want to see first when you open it?"]];
export const questionPrevueAppli = (n: number, langue: string) => PREVUES[Math.min(n, QUESTIONS_MAX) - 1][anglais(langue) ? 1 : 0];

// Un jeu ou un langage précis : la personne veut du code tout de suite, comme avant.
const DIRECT = /(?<!\p{L})(jeux?|game|react|vue|angular|svelte|flutter|kotlin|swift|java|javascript|typescript|python|php|laravel|django|node|html|css|electron|code source|en ligne de commande|script|page (?:web|html))(?!\p{L})/iu;
const OUI = /^(?:\s*(?:oui|ok|okay|d['’ ]?accords?|daccord|parfait|super|c['’]est (?:bon|parfait|ok|ça)|vas[- ]?y|allez|go|je valide|valid[eé]r?|construis|construire|lance|fais[- ]le|cr[ée]e[- ]la|yes|sure|perfect|build(?: it)?|merci|stp|s['’]il te pla[iî]t|aura|l['’]application|l['’]appli|maintenant|la|le|et|now|the app|please)[\s,.!]*)+$/iu;
const RENONCE = /(?<!\p{L})(annule|laisse tomber|oublie|stop|non merci|plus tard|cancel|forget it)(?!\p{L})/iu;
const QUESTION = /^\s*(?:qui|que|qu['’]|quoi|quel|quelle|comment|pourquoi|o[uù]|quand|combien|est[- ]ce|c['’]est quoi|what|who|how|why|when|where)(?!\p{L})|\?\s*$/iu;
const VEUT = /(?<!\p{L})(je (?:veux|voudrais|souhaite)|j['’]aimerais|il (?:faut|faudrait|manque)|mets?|rajoute[rz]?|renomme[rz]?|retire[rz]?|i want|i need|rename)(?!\p{L})/iu;
/** « Je voudrais une application pour… » : même demande que « crée une application ». */
const SOUHAIT = /(?<!\p{L})(?:je (?:veux|voudrais|souhaite)|j['’]aimerais|il me faut(?:drait)?|j['’]ai besoin d['’]|i (?:want|need))(?: avoir| cr[ée]er| faire)?(?: d['’])? ?(?:une? |an? )?(?:petite? |simple )?(?:application|appli|app|logiciel|site (?:web|internet|vitrine))(?!\p{L})/iu;
const AILLEURS = /^\s*(?:[ée]cris|cr[ée]e|fais|g[ée]n[èe]re|traduis|r[ée]sume|raconte|dessine|write|translate|draw)(?!\p{L}).{0,40}(?<!\p{L})(lettre|images?|photos?|vid[ée]o|film|po[èe]me|histoire|cv|musique|chanson|logo|affiche|e-?mail|letter|picture|song|poem|story)(?!\p{L})/iu;
const DE_LAPPLI = /(?<!\p{L})(application|appli|app|champs?|table(?:au)?s?|colonnes?|[ée]crans?|accueil|boutons?|couleurs?|chiffres?|graphique|field|column|screen|colou?r|chart)(?!\p{L})/iu;
const bloc = (t: string, nom: string) => new RegExp("^```" + nom + "\\n([\\s\\S]*?)\\n```", "m").exec(t)?.[1] ?? "";
export const planDe = (t: string) => bloc(t, "plan-application");
export const applicationDe = (t: string) => bloc(t, "application");

/** Où en est la création : question, plan, accord ou retouche ; null si ce message n'en parle pas. */
export function etapeApplication(message: string, echanges: Msg[]): Etape | null {
  const m = message.trim(), aura = echanges.at(-1)?.role === "assistant" ? echanges.at(-1)!.content : "", n = numeroAppli(aura), plan = planDe(aura);
  if (/```/.test(m) || AILLEURS.test(m)) return null;
  const nouvelle = (LOGICIEL.test(m) || SOUHAIT.test(m)) && !DIRECT.test(m) && !/\?\s*$/.test(m.replace(/s['’]il (?:te|vous) pla[iî]t|stp|svp/giu, ""));
  if ((n || plan) && RENONCE.test(m)) return null;
  if (plan && (!nouvelle || OUI.test(m))) {
    if (OUI.test(m) || (m.length < 60 && sansQuestion(m))) { const p = lirePlan(plan).plan; return p ? { etape: "construire", plan: p } : null; }
    return QUESTION.test(m) && !VEUT.test(m) ? null : { etape: "replan", fil: filAppli(echanges), avant: plan };
  }
  if (n && !nouvelle) return QUESTION.test(m) && !VEUT.test(m) && !/(?<!\p{L})(sais pas|don['’]t know)/iu.test(m) ? null : { etape: "entretien", n, fil: filAppli(echanges), lance: sansQuestion(m) };
  if (nouvelle) return { etape: "entretien", n: 0, fil: [], lance: sansQuestion(m) || m.length > 350 };
  // Retouche : juste après l'application, ou plus tard en la nommant.
  const direct = applicationDe(aura), ancienne = direct || applicationDe(echanges.filter((x) => x.role === "assistant" && applicationDe(x.content)).at(-1)?.content ?? "");
  if (ancienne && !(QUESTION.test(m) && !VEUT.test(m)) && (SUITE_CODE.test(m) || VEUT.test(m)) && (direct || DE_LAPPLI.test(m)) && !/(?<!\p{L})(image|photo|vid[ée]o|film|lettre|musique|site)(?!\p{L})/iu.test(m)) return { etape: "modifier", avant: ancienne };
  return null;
}
/** L'entretien en cours, depuis la demande. */
function filAppli(echanges: Msg[]): Msg[] {
  let i = echanges.length;
  while (i > 0 && (echanges[i - 1].role === "user" || numeroAppli(echanges[i - 1].content) || planDe(echanges[i - 1].content))) { i--; if (echanges[i].role === "assistant" && (numeroAppli(echanges[i].content) === 1 || !numeroAppli(echanges[i - 2]?.content ?? "") && !planDe(echanges[i - 2]?.content ?? ""))) { i = Math.max(0, i - 1); break; } }
  return echanges.slice(i).slice(-14).map((m) => ({ role: m.role, content: planDe(m.content) ? "[Plan proposé]" : m.content.slice(0, 1500) }));
}

const SCHEMA = `Application de GESTION (noter, suivre, compter : ventes, stock, clients, dépenses, élèves, rendez-vous…) :
(exemple à adapter au projet) {"genre":"gestion","titre":"Ma boutique","description":"une phrase","couleur":"#rrggbb","monnaie":"FCFA","langue":"fr","tables":[{"id":"produits","nom":"Produits","singulier":"produit","champs":[{"id":"nom","nom":"Nom","type":"texte","obligatoire":true},{"id":"prix","nom":"Prix de vente","type":"montant"},{"id":"depart","nom":"Stock de départ","type":"nombre"},{"id":"vendus","nom":"Vendus","type":"total","table":"ventes","lien":"produit","champ":"quantite"},{"id":"stock","nom":"Stock restant","type":"calcul","formule":"depart - vendus","alerte":5}]},{"id":"ventes","nom":"Ventes","singulier":"vente","champs":[{"id":"produit","nom":"Produit","type":"lien","table":"produits","obligatoire":true},{"id":"quantite","nom":"Quantité","type":"nombre","obligatoire":true},{"id":"montant","nom":"Montant","type":"calcul","formule":"quantite * produit.prix","format":"montant"},{"id":"date","nom":"Date","type":"date"}]}],"indicateurs":[{"nom":"Ventes du jour","table":"ventes","champ":"montant","operation":"somme","periode":"jour"}],"graphique":{"nom":"Ventes des 7 derniers jours","table":"ventes","champ":"montant","par":"date"}}
Types : texte, long, nombre, montant, date, choix (avec "options"), oui, telephone, lien (avec "table"), calcul (avec "formule" : + - * / et parenthèses, sur des champs numériques de la même table ou lien.champ), total (somme d'un champ numérique d'une autre table dont "lien" pointe vers celle-ci). "alerte" : signaler quand le nombre est inférieur ou égal.
Indicateurs : operation somme, nombre, moyenne, min ou max ; periode jour, semaine, mois ou tout ; facultatif "filtre":{"champ":"statut","valeur":"Payé"} sur un champ choix ou oui ; facultatif "moins":{"table":"depenses","champ":"montant"} pour un bénéfice.
Le premier champ de chaque table sert de nom à l'écran. id en minuscules sans accent. 1 à 5 tables utiles, 3 à 6 indicateurs parlants : tout ce que la personne a dit vouloir voir, et ce qui reste à payer si elle note des paiements ; n'additionne pas des stocks de produits différents. Une personne qui revient (client, élève, fournisseur) mérite sa propre table. Ne mets jamais de mot de passe, de code secret ni de numéro de carte bancaire.`;
const LIBRE = `AUTRE projet (site, calculatrice, quiz, outil particulier) : {"genre":"libre","titre":"","description":"une phrase","ecrans":["Accueil : ce qu'on y voit"],"fonctions":["ce qu'on peut faire"],"style":"couleurs et ambiance"}
Il tiendra dans une seule page, sans serveur : pas de vrai compte, de vrai paiement ni de données partagées entre plusieurs téléphones, ni de photo, ni d'envoi automatique. Un rendez-vous ou un message passe par un bouton WhatsApp, téléphone ou e-mail : ne prévois jamais de formulaire qui « envoie ».`;
/** La monnaie suit le pays du téléphone ; une question technique est remplacée par une question utile. */
const noteLieu = (fuseau?: string | null) => fuseau && fuseau !== "UTC" ? `\nTéléphone réglé sur le fuseau ${fuseau.replace(/[^\w/+-]/g, "").slice(0, 40)} : utilise la monnaie courante de ce pays (Côte d'Ivoire et Afrique de l'Ouest francophone : FCFA), sauf si la personne en nomme une autre.` : `\nPays inconnu : laisse "monnaie" vide, sauf si la personne la dit ou nomme un lieu.`;
const TECHNIQUE = /#[0-9a-f]{3,6}\b|(?<!\p{L})(?:couleurs?|colou?rs?|monnaie|devise|currency|EUR|USD|langue|language|h[ée]bergement|hosting|base de donn[ée]es|database|nom (?:de|pour|à) (?:l['’]|votre )(?:application|appli|site))(?!\p{L})/iu;
export const questionTechnique = (q: string) => TECHNIQUE.test(q);

export const SYSTEME_APPLI = (langue: string, n: number, questions: boolean, fuseau?: string | null, site = false) => `Tu prépares une application avec une personne qui ne connaît pas l'informatique. Réponds par un seul objet JSON strict, sans rien autour. Textes en ${langue}, simples et courts.
${questions ? `S'il manque une information qui change vraiment l'application (à quoi elle sert, ce qu'on y note, ce qu'on veut suivre), réponds {"question":"…"} : UNE seule question, propre à son projet, avec deux ou trois exemples de réponse. C'est la question ${n} sur ${QUESTIONS_MAX} au plus. Demande par exemple ce qui est vendu ou suivi, comment cela se passe aujourd'hui, ce qu'il ne faut jamais oublier, ou, pour un site, les vrais tarifs, horaires et contacts. Ne redemande jamais ce qui est déjà dit. Ne demande JAMAIS le nom, la couleur, la monnaie, la langue ni rien de technique : choisis-les toi-même.\nSi tu en sais assez, donne directement le plan :` : "Donne le plan complet maintenant ; choisis toi-même ce qui n'a pas été dit, au plus utile."}
${site ? `La personne veut un SITE à montrer à ses visiteurs, pas un outil de gestion. Reprends dans "ecrans" et "fonctions" tous les faits qu'elle a donnés (tarifs, horaires, adresse, contact), mot pour mot.\n${LIBRE}` : `${SCHEMA}\n${LIBRE}`}${noteLieu(fuseau)}
Si la demande sert à tromper, voler, espionner ou nuire, réponds {"refus":"une phrase polie"}.`;
export const SYSTEME_RETOUCHE = (langue: string) => `Tu modifies la description d'une application de gestion. Réponds par la description JSON COMPLÈTE et modifiée, sans rien autour. Textes en ${langue}.
Change seulement ce qui est demandé. Garde les mêmes "id" de tables et de champs : les données déjà notées en dépendent. Un changement de libellé modifie "nom", jamais "id".
${SCHEMA}`;

const dit = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
const listeDe = (v: unknown, n: number) => Array.isArray(v) ? v.map((x) => dit(x, 140)).filter(Boolean).slice(0, n) : [];
export type Lu = { question?: string; refus?: string; plan?: Definition | PlanLibre; erreurs: string[] };
export function lirePlan(texte: string): Lu {
  let o: Record<string, unknown>;
  try { o = JSON.parse(texte.slice(texte.indexOf("{"), texte.lastIndexOf("}") + 1).replace(/,\s*([}\]])/g, "$1")); } catch { return { erreurs: ["JSON illisible"] }; }
  if (dit(o.refus, 300)) return { refus: dit(o.refus, 300), erreurs: [] };
  if (typeof o.question === "string" && o.question.trim()) return { question: o.question.trim().slice(0, 700), erreurs: [] };
  if (o.plan && typeof o.plan === "object") o = o.plan as Record<string, unknown>;
  if (o.genre === "libre") {
    const p: PlanLibre = { genre: "libre", titre: dit(o.titre, 60), description: dit(o.description, 200), ecrans: listeDe(o.ecrans, 8), fonctions: listeDe(o.fonctions, 10), style: dit(o.style, 160) };
    return p.titre && p.ecrans.length + p.fonctions.length ? { plan: p, erreurs: [] } : { erreurs: ["titre, ecrans ou fonctions manquants"] };
  }
  const { d, erreurs } = lireDefinition(o) as { d: Definition; erreurs: string[] };
  return d ? { plan: d, erreurs: [] } : { erreurs };
}

const sansBloc = (o: unknown) => JSON.stringify(o).replace(/`/g, "'");
/** Le plan, en mots simples : ce que la personne valide avant toute fabrication. */
export function textePlan(p: Definition | PlanLibre, langue: string): string {
  const en = anglais(langue), l: string[] = [`## ${en ? "Your plan" : p.genre === "libre" ? "Le plan de votre projet" : "Le plan de votre application"} : ${p.titre}`, "", p.description, ""];
  if (p.genre === "libre") {
    if (p.ecrans.length) l.push(`**${en ? "Screens" : "Les écrans"}**`, ...p.ecrans.map((x: string) => `- ${x}`), "");
    if (p.fonctions.length) l.push(`**${en ? "What you can do" : "Ce qu'on pourra faire"}**`, ...p.fonctions.map((x: string) => `- ${x}`), "");
    if (p.style) l.push(`**Style** : ${p.style}`, "");
  } else {
    l.push(`**${en ? "What you will record" : "Ce que vous pourrez noter"}**`, ...p.tables.map((t: Definition) => `- **${t.nom}** : ${t.champs.filter((c: Definition) => !["calcul", "total"].includes(c.type)).map((c: Definition) => c.nom.toLowerCase()).join(", ")}`), "");
    const calculs = p.tables.flatMap((t: Definition) => t.champs.filter((c: Definition) => ["calcul", "total"].includes(c.type)).map((c: Definition) => `${c.nom} (${t.nom.toLowerCase()})`));
    if (calculs.length) l.push(`**${en ? "Calculated for you" : "Calculé automatiquement"}** : ${calculs.join(", ")}`, "");
    if (p.indicateurs.length) l.push(`**${en ? "On the home screen" : "Sur l'accueil"}** : ${p.indicateurs.map((i: Definition) => i.nom).join(", ")}`, "");
    l.push(en ? "The app works without Internet. Its data stays on this device and is not shared with other phones." : "L'application marche sans Internet. Ses données restent sur cet appareil : elles ne sont pas partagées avec d'autres téléphones.", "");
  }
  l.push(en ? "Does this suit you? Say **yes** and I build it, or tell me what to change." : "Est-ce que cela vous convient ? Répondez **oui** et je la construis, ou dites-moi ce qu'il faut changer.");
  return `${l.join("\n")}\n\n\`\`\`plan-application\n${sansBloc(p)}\n\`\`\``;
}
/** Le numéro propre à l'application relie ses données à toutes ses versions. */
export const numeroUnique = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
export const texteApplication = (entree: Definition, langue: string, avant = "") => {
  const modifiee = Boolean(avant), d = { ...entree, uid: lireDefinition(avant || "{}").uid || numeroUnique() };
  const en = anglais(langue);
  return `${en ? (modifiee ? `**${d.titre}** is updated. What you already recorded is kept.` : `Here is **${d.titre}**. It is ready: try it right here.`) : (modifiee ? `**${d.titre}** est à jour. Ce que vous aviez déjà noté est conservé.` : `Voici **${d.titre}**. Elle est prête : essayez-la directement ici.`)}\n\n\`\`\`application\n${sansBloc(d)}\n\`\`\`\n\n${en ? "To change something, just tell me: “add a phone number to customers”." : "Pour changer quelque chose, dites-le-moi simplement : « ajoute le téléphone des clients »."}`;
};
/** Une retouche ne doit pas faire disparaître des tables par oubli : seules celles dont on parle peuvent partir. */
export function tablesPerdues(avant: string, apres: Definition, message: string): string[] {
  const d: Definition = lireDefinition(avant).d; if (!d || /(?<!\p{L})(supprim|retir|enl[eè]v|remov|delet|sans)/iu.test(message)) return [];
  return d.tables.flatMap((t: Definition) => { const n = apres.tables?.find((x: Definition) => x.id === t.id); return n ? t.champs.filter((c: Definition) => !n.champs.some((x: Definition) => x.id === c.id)).map((c: Definition) => `${t.id}.${c.id}`) : [t.id]; });
}
export const consigneLibre = (p: PlanLibre) => `[Projet accepté par la personne : construis-le maintenant, en entier, sans poser de question.
Titre : ${p.titre}. ${p.description}
Écrans : ${p.ecrans.join(" ; ")}
Fonctions : ${p.fonctions.join(" ; ")}
Style : ${p.style || "simple et élégant"}
Une seule page HTML complète (HTML, CSS et JavaScript dans le même fichier, aucune ressource Internet, aucune image extérieure). Pensée d'abord pour un téléphone, lisible, boutons d'au moins 44 px, contrastes nets. Chaque bouton visible fait vraiment quelque chose. Données gardées avec localStorage dans un try/catch. Textes saisis affichés avec textContent. Pour joindre la personne : liens https://wa.me/, tel: ou mailto:, jamais un faux envoi ; si le numéro manque, écris « à compléter » et ne crée pas le lien. N'utilise ni <form> avec envoi, ni alert, ni prompt. Une phrase avant le bloc, une phrase après pour proposer une retouche. Un contact, un prix ou un avis non donné par la personne est marqué « à compléter » : n'invente rien.]`;
/** Un site se montre aux visiteurs ; une application de gestion se remplit : la demande de départ décide, pas le modèle. */
export const pourSite = (fil: Msg[], message: string) => /(?<!\p{L})(?:site (?:web|internet|vitrine|responsive)|page web|website|web ?site|portfolio)(?!\p{L})/iu.test(fil.find((m) => m.role === "user")?.content ?? message);
export const messagesAppli = (systeme: string, fil: Msg[], message: string): ChatMessage[] => [{ role: "system", content: systeme }, ...fil.map((m) => ({ role: m.role, content: m.content }) as ChatMessage), { role: "user", content: message }];
export { cleDe };
