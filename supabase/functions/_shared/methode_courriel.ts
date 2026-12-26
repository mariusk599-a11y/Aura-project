/**
 * La méthode d'Aura pour écrire un e-mail : écrire, contrôler par le code, relire avec un œil neuf, puis dire ce qui reste à vérifier.
 * Texte expliqué : docs/METHODE_COURRIEL.md.
 */
import type { ChatMessage } from "./ollama.ts";

export type Lettre = { objet: string; texte: string; manque: string | null };
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'");

export const METHODE = `Avant d'écrire, demande-toi : qui lit, ce qu'il sait déjà, ce qu'il doit faire après sa lecture.
- Objet : précis, 3 à 9 mots, le sujet et si besoin la date. Jamais « Bonjour », « Important » ou « Demande » seul.
- Première phrase : la raison du message, tout de suite. Ensuite le contexte utile, puis une seule demande claire, avec son délai s'il est donné.
- Court : une idée par paragraphe, 2 ou 3 phrases chacun, 60 à 150 mots sauf si le sujet en demande plus. Une liste seulement pour trois éléments ou plus.
- Ton selon la relation : « vous » et formule sobre (« Cordialement, ») pour un supérieur, un client, une administration ou une personne inconnue ; plus simple pour un proche. Le même ton du début à la fin.
- Sujet délicat (refus, retard, réclamation, excuse, relance) : dis le fait sans reproche ni excuse répétée, puis propose la suite.
- Français soigné : accords, participes, conjugaison, accents, ponctuation. Phrases naturelles, sans formule creuse (« J'espère que ce message vous trouve en bonne santé »), sans mot compliqué inutile.
- Reprends exactement les noms, dates, heures et montants donnés. N'invente rien : ni raison, ni promesse, ni disponibilité, ni excuse, ni date, ni nom, ni pièce jointe. Ne renforce rien. Garde « demain » ou « lundi » tels quels.
- Jamais de champ entre crochets : si un détail manque, tourne la phrase autrement.`;
/** Ajoutée à la conversation ordinaire quand une personne demande un e-mail à rédiger. */
export const demandeCourriel = (m: string) => m.length < 6000 && /(?<![a-z])(?:ecri[sretvz]+|redige[rz]?|prepare[rz]?|fais|ameliore[rz]?|corrige[rz]?|reformule[rz]?|reponds?|repondre)(?![a-z])[^.!?\n]{0,60}(?<![a-z])(?:e-?mails?|mails?|courriels?)(?![a-z])/.test(plat(m)) && !/(?<![a-z])(?:adresse (?:e-?)?mail|code|script|html|programme|fonction|formulaire|application)(?![a-z])/.test(plat(m));
export const CONSIGNE_COURRIEL = `Méthode pour un e-mail (écris-le dans la langue demandée) :\n${METHODE}\nDonne l'objet puis le texte, prêts à copier. S'il manque une information importante, dis-le en une ligne après l'e-mail.`;

const FORME = "Réponds seulement ainsi, sans commentaire :\nOBJET : (une ligne)\n\n(le texte complet, avec salutation et formule de fin)\n\nMANQUE : (l'information importante que la personne n'a pas donnée, en quelques mots, ou « rien »)";
export const messagesEcrire = (demande: string, prenom: string | null): ChatMessage[] => [
  { role: "system", content: `Tu écris un e-mail à la place de la personne, dans la langue demandée, sinon en français.\n${METHODE}\n\n${FORME}` },
  { role: "user", content: `${prenom ? `Signe : ${prenom}.` : "Aucun nom de signature n'est donné : finis par la formule de politesse, sans nom."}\nDemande : ${demande}` },
];
export const messagesRelire = (l: Lettre, demande: string, defauts: string[]): ChatMessage[] => [
  { role: "system", content: `Tu es correcteur professionnel. Tu relis un e-mail avant son envoi, mot par mot :\n1. fautes : orthographe, accords, participes passés, conjugaison, accents, ponctuation, mots oubliés ou répétés ;\n2. sens : chaque fait vient de la demande, aucun n'est oublié. Retire toute phrase qui ajoute un fait, une promesse ou une disponibilité que la personne n'a pas dits (« je reste joignable par téléphone ») ;\n3. effet : la raison dès la première phrase, une demande claire, un ton constant, rien de lourd.\nCorrige ce qui doit l'être et garde le reste. N'ajoute aucun fait, ne change aucun nom, date, heure ni montant. Aucun champ entre crochets.\n\n${FORME}` },
  { role: "user", content: `Demande de la personne : ${demande}\n${defauts.length ? `\nDéfauts déjà trouvés, à réparer :\n${defauts.map((d) => `- ${d}`).join("\n")}\n` : ""}\nE-mail à relire :\nOBJET : ${l.objet}\n\n${l.texte}` },
];
/** « vendredi 28/09 » quand la personne a dit « vendredi » : la date ajoutée est retirée, le jour reste. */
export function sansDateAjoutee(l: Lettre, demande: string): Lettre {
  const nd = nombres(demande), net = (t: string) => t.replace(/(?<!\p{L})(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (?:le )?(\d{1,2})(?:\/\d{1,2}(?:\/\d{2,4})?|(?:er)? (?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?: \d{4})?)(?![\d/])/giu, (tout, jour, n) => nd.has(String(Number(n))) ? tout : jour);
  return { ...l, objet: net(l.objet), texte: net(l.texte) };
}
export function lireLettre(brut: string): Lettre | null {
  let t = brut.trim().replace(/^```\w*\n([\s\S]*?)\n```$/, "$1"), manque: string | null = null;
  const q = /\n+\s*\**\s*MANQUE\s*\**\s*:\s*\**\s*([\s\S]*)$/i.exec(t); if (q) { t = t.slice(0, q.index).trim(); manque = q[1].replace(/\s+/g, " ").replace(/[*«»"]+/g, "").trim().slice(0, 200) || null; }
  if (manque && /^(?:rien|aucune?|non|néant|n\/a)(?!\p{L})/iu.test(manque)) manque = null;
  const m = /^\s*\**\s*(?:objet|sujet|subject)\s*\**\s*:\s*\**\s*(.+)\n+([\s\S]+)$/i.exec(t); if (!m) return null;
  const objet = m[1].replace(/\*+/g, "").trim().slice(0, 150), texte = m[2].replace(/\*\*(.+?)\*\*/g, "$1").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 8000);
  return objet && texte.length > 1 ? { objet, texte, manque } : null;
}
const nombres = (t: string) => new Set((t.replace(/(\d)[\s\u00a0\u202f.](?=\d{3}(?!\d))/g, "$1").match(/\d+/g) ?? []).map((x) => String(Number(x))).filter((x) => x !== "0"));
const JOURS = /(?<![a-z])(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|demain)(?![a-z])/g;
/** Contrôles sans modèle : ce qu'un relecteur fatigué laisse passer. */
export function defauts(l: Lettre, demande: string, envoi = true): string[] {
  const out: string[] = [], tout = `${l.objet}\n${l.texte}`, p = plat(tout), d = plat(demande), corps = plat(l.texte), liste = (x: Iterable<string>) => [...x].slice(0, 4).join(", ");
  const champ = /\[[^\]\n]{2,60}\]|<[^>\n@]{3,40}>|(?:_{3,}|\.{5,}|X{3,})/.exec(tout); if (champ) out.push(`un champ reste à remplir : « ${champ[0]} »`);
  const nd = nombres(demande), ajoutes = [...nombres(tout)].filter((x) => !nd.has(x)); if (ajoutes.length) out.push(`chiffre absent de la demande : ${liste(ajoutes)}`);
  const jd = new Set(d.match(JOURS) ?? []), jours = [...new Set(p.match(JOURS) ?? [])].filter((x) => !jd.has(x)); if (jours.length) out.push(`jour ou mois absent de la demande : ${liste(jours)}`);
  const contacts = (tout.match(/https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []).filter((x) => !demande.toLowerCase().includes(x.toLowerCase().replace(/[.,]$/, ""))); if (contacts.length) out.push(`lien ou adresse absent de la demande : ${liste(contacts)}`);
  if (/(?<![a-z])(?:ci-joint|en piece jointe|piece jointe)/.test(corps) && (envoi || !/(?<![a-z])(?:join\w*|pieces?|ci-joint|cv|fichier|document)/.test(d))) out.push(envoi ? "une pièce jointe est annoncée, mais aucune ne peut être envoyée" : "une pièce jointe est annoncée, mais vous n'en avez pas parlé");
  if (l.objet.length > 80 || /^(?:bonjour|important|urgent|demande|message|information|question|e-?mail)[ !.]*$/.test(plat(l.objet))) out.push("l'objet n'est pas assez précis ou est trop long");
  const lignes = corps.split(/\n+/).filter(Boolean);
  if (/^fr/.test(langue(corps)) && !/^(?:bonjour|bonsoir|cher|chere|chers|cheres|salut|madame|monsieur|mesdames|coucou|maman|papa)(?![a-z])/.test(lignes[0] ?? "")) out.push("la salutation manque");
  if (/^(?:voici|d'accord|bien sur)|n'hesitez pas a me dire si vous (?:voulez|souhaitez) (?:que je|une)|en tant qu'(?:ia|assistant)/m.test(corps)) out.push("une phrase d'assistant est restée dans l'e-mail");
  if (/(?:ce|mon|cet) (?:message|mail|e-mail|courriel) vous trouve/.test(corps)) out.push("une formule creuse est à retirer");
  const n = (r: RegExp) => (corps.match(r) ?? []).length; if (n(/(?<![a-z-])(?:tu|toi|ton|ta|tes|te)(?![a-z])/g) && n(/(?<![a-z])(?:vous|votre|vos)(?![a-z])/g)) out.push("« tu » et « vous » sont mélangés");
  const double = /(?<!\p{L})(\p{L}{2,}) \1(?!\p{L})/iu.exec(l.texte); if (double && !/^(?:nous|vous)$/i.test(double[1])) out.push(`mot écrit deux fois : « ${double[0]} »`);
  if (/[,:;]$|(?<![a-z])(?:de|et|pour|que|la|le)$/.test(corps.replace(/\n(?:cordialement|bien a vous|amicalement|respectueusement|sincerement|a bientot|merci)[^\n]*,(?:\n[^\n]*)?$/, "."))) out.push("le texte semble coupé à la fin");
  return out;
}
const langue = (p: string) => (p.match(/(?<![a-z])(?:je|vous|nous|le|la|les|une|est|pour|bonjour|que)(?![a-z])/g) ?? []).length >= 2 ? "fr" : "autre";
/** Écrire, contrôler, relire. La relecture n'est gardée que si elle ne change aucun chiffre juste et n'ajoute aucun défaut. */
export async function rediger(demande: string, prenom: string | null, ecrire: (m: ChatMessage[]) => Promise<string>, o: { envoi?: boolean; finA?: number } = {}): Promise<{ lettre: Lettre; reserves: string[] }> {
  const avec = `${demande}\n${prenom ?? ""}`, lire = (t: string) => { const x = lireLettre(t); return x && sansDateAjoutee(x, avec); }; let l = lire(await ecrire(messagesEcrire(demande, prenom))), d: string[], relu = false;
  if (!l) l = lire(await ecrire(messagesEcrire(demande, prenom))); if (!l) throw new Error("e-mail illisible");
  d = defauts(l, avec, o.envoi);
  // Une relecture toujours ; une seconde seulement s'il reste un défaut trouvé par le code.
  for (let i = 0; i < 2 && (!i || d.length) && Date.now() < (o.finA ?? Infinity); i++) {
    const n = lire(await ecrire(messagesRelire(l, demande, d)).catch(() => "")); if (!n) continue;
    const dn = defauts(n, avec, o.envoi), avant = nombres(`${l.objet} ${l.texte}`), apres = nombres(`${n.objet} ${n.texte}`), nd = nombres(avec);
    if (dn.length > d.length || [...avant].some((x) => nd.has(x) && !apres.has(x)) || n.texte.length < l.texte.length * 0.5) continue;
    relu = true; l = { ...n, manque: n.manque ?? l.manque }; d = dn;
  }
  return { lettre: l, reserves: [...d, ...(l.manque ? [`il manque peut-être : ${l.manque}`] : []), ...(relu ? [] : ["ma seconde relecture n'a pas pu se faire : relisez bien l'orthographe"])] };
}

/** Un e-mail neuf à écrire, avec assez de matière : Aura l'écrit, le contrôle et le relit. Modèles à remplir, corrections et plusieurs versions restent dans la conversation. */
export const courrielAEcrire = (m: string, contexte: boolean) => { const p = plat(m);
  return demandeCourriel(m) && m.length < 3000 && /(?<![a-z])(?:ecri[sretvz]+|redige[rz]?|prepare[rz]?|fais)(?![a-z])/.test(p) && m.trim().split(/\s+/).length >= (contexte ? 5 : 9)
    && !/(?<![a-z])(?:modeles?|exemples?|types?|versions?|variantes?|deux|trois|quatre|cinq|[2-9]|plusieurs|corrige\w*|ameliore\w*|reformule\w*|tradui\w*|comment|word|pdf|fichier word|images?)(?= |$)[^.!?]{0,30}(?:mails?|courriels?|versions?|$)|(?<![a-z])(?:puis|et aussi|explique\w*)(?![a-z])/.test(p); };
/** Les derniers échanges, seulement comme matière : « écris-lui un e-mail pour ça ». */
export const avecContexte = (demande: string, avant: { role: string; content: string }[]) => { const l = avant.slice(-4).map((m) => `${m.role === "user" ? "Personne" : "Aura"} : ${m.content.slice(0, 700)}`); return l.length ? `${demande}\n\nDébut de la conversation, pour comprendre de quoi il s'agit :\n${l.join("\n")}` : demande; };
export const montrer = ({ lettre: l, reserves }: { lettre: Lettre; reserves: string[] }) => `**Objet : ${l.objet}**\n\n${l.texte.replace(/([^\n])\n(?!\n)/g, "$1  \n")}${reserves.length ? `\n\n---\n\n**À vérifier avant d'envoyer :**\n${reserves.map((r) => `- ${r}`).join("\n")}` : ""}`;
