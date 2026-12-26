/**
 * Test de voix : Aura dirige, la personne lit 20 phrases, et le code compte les mots bien entendus. Aucun modèle de langage n'est appelé.
 * Tout se passe dans la discussion ; le déroulé et le résultat se relisent dans la conversation, sans table. Texte expliqué : docs/ESSAI_VOIX.md.
 */
type Message = { role: "user" | "assistant"; content: string };
export const THEMES: { nom: string; phrases: string[] }[] = [
  { nom: "Vie de tous les jours", phrases: ["Bonjour, je voudrais savoir s'il va pleuvoir demain après-midi.", "Ma petite sœur prépare du riz avec une sauce aux arachides.", "Le taxi est arrivé en retard parce que la route était bloquée.", "Est-ce que tu peux m'expliquer cette leçon plus simplement ?"] },
  { nom: "Noms et lieux", phrases: ["Aïcha Koné habite à Yopougon, près du grand marché.", "Mon cousin Mamadou travaille à Bouaké depuis trois ans.", "Le bus part de Dakar et s'arrête à Thiès avant midi.", "Nous irons de Montréal à Paris, puis de Paris à Douala."] },
  { nom: "Chiffres et argent", phrases: ["Ce téléphone coûte 85 000 francs CFA, livraison comprise.", "J'ai payé 12 500 francs et il me reste 3 750 francs.", "Le rendez-vous est fixé au 17 mars à 9 heures 30.", "Je mets 15 % de mon salaire de côté chaque mois."] },
  { nom: "Démarches et travail", phrases: ["Quels papiers faut-il pour renouveler une carte nationale d'identité ?", "Je prépare une lettre de motivation pour un poste de comptable.", "Je cherche un stage en informatique dans une entreprise sérieuse.", "Comment déclarer une petite boutique auprès de l'administration ?"] },
  { nom: "Aura et la technique", phrases: ["Aura Core vérifie la réponse avant de me la donner.", "Montre-moi le tableau de bord et la liste des utilisateurs.", "Enregistre le fichier, puis mets à jour le site internet.", "L'intelligence artificielle doit citer ses sources et dire ses doutes."] },
];
export const PHRASES = THEMES.flatMap((t) => t.phrases), N = PHRASES.length;

// ─── Compter : seul ce qui s'entend compte ───
const plat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/œ/g, "oe").replace(/[’‘]/g, "'");
const UNITES: Record<string, number> = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90 };
type Mot = { n: string; s: string };
/** « 85 000 F CFA » et « quatre-vingt-cinq mille francs CFA » donnent les mêmes mots. Accents, majuscules, ponctuation et pluriels muets ne s'entendent pas. */
export function motsEntendus(texte: string): Mot[] {
  const t = texte.replace(/(\d)[ \u00a0\u202f.](?=\d{3}(?!\d))/g, "$1").replace(/%/g, " pour cent ").replace(/\bF\s?CFA\b/gi, "francs CFA").replace(/(\d)\s?h\s?(\d{2})(?!\d)/gi, "$1 heures $2").replace(/(\d)\s?h(?!\p{L})/giu, "$1 heures").replace(/(\d)\s?F(?!\p{L})/gu, "$1 francs");
  const bruts = (t.match(/[\p{L}\p{M}]+|\d+/gu) ?? []).map((s) => ({ s, n: plat(s) })), l: Mot[] = [];
  const valeur = (n: string) => /^\d+$/.test(n) ? Number(n) : UNITES[n] ?? null;
  for (let i = 0; i < bruts.length;) {
    let j = i, tot = 0, cur = 0, vu = false;
    for (; j < bruts.length; j++) {
      const n = bruts[j].n, v = valeur(n);
      if (n === "mille") { tot += (cur || 1) * 1000; cur = 0; }
      else if (n === "cent" || n === "cents") cur = cur % 100 ? cur - cur % 100 + cur % 100 * 100 : cur + 100;
      else if (v !== null) { if (vu && /^\d+$/.test(n)) break; cur = v === 20 && cur % 100 === 4 ? cur + 76 : cur + v; }
      else if (!(n === "et" && vu && ["un", "une", "onze"].includes(bruts[j + 1]?.n ?? "") && cur >= 20)) break;
      vu = true;
    }
    if (vu) { l.push({ s: String(tot + cur), n: String(tot + cur) }); i = j; continue; }
    l.push({ s: bruts[i].s, n: bruts[i].n.length > 3 ? bruts[i].n.replace(/[sx]$/, "") : bruts[i].n }); i++;
  }
  return l;
}
export type Ecart = { dit: string; entendu: string };
/** Alignement mot à mot. « Yo pougon » pour « Yopougon » est bien entendu : seule la coupure change. */
export function comparerVoix(phrase: string, entendu: string): { bons: number; total: number; ecarts: Ecart[] } {
  const a = motsEntendus(phrase), b = motsEntendus(entendu), n = a.length, m = b.length, C = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(Infinity)), P = Array.from({ length: n + 1 }, () => new Array<[number, number]>(m + 1));
  C[0][0] = 0;
  const aller = (i: number, j: number, di: number, dj: number, c: number) => { if (i + di <= n && j + dj <= m && C[i][j] + c < C[i + di][j + dj]) { C[i + di][j + dj] = C[i][j] + c; P[i + di][j + dj] = [di, dj]; } };
  const colle = (l: Mot[], i: number) => l[i] && l[i + 1] ? l[i].n + l[i + 1].n : null;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (C[i][j] === Infinity) continue;
    if (a[i] && b[j]) aller(i, j, 1, 1, a[i].n === b[j].n ? 0 : 1);
    if (a[i] && a[i].n === colle(b, j)) aller(i, j, 1, 2, 0);
    if (b[j] && b[j].n === colle(a, i)) aller(i, j, 2, 1, 0);
    aller(i, j, 1, 0, 1); aller(i, j, 0, 1, 1);
  }
  const ops: { di: number; dj: number; i: number; j: number; ok: boolean }[] = [];
  for (let i = n, j = m; i > 0 || j > 0;) { const [di, dj] = P[i][j]; i -= di; j -= dj; ops.unshift({ di, dj, i, j, ok: C[i + di][j + dj] === C[i][j] }); }
  let bons = 0; const ecarts: Ecart[] = []; let suite = false;
  for (const o of ops) {
    if (o.ok) { bons += o.di; suite = false; continue; }
    if (!suite) ecarts.push({ dit: "", entendu: "" }); suite = true;
    const e = ecarts.at(-1)!; e.dit = [e.dit, ...a.slice(o.i, o.i + o.di).map((x) => x.s)].filter(Boolean).join(" "); e.entendu = [e.entendu, ...b.slice(o.j, o.j + o.dj).map((x) => x.s)].filter(Boolean).join(" ");
  }
  return { bons, total: n, ecarts };
}

// ─── Mettre en scène ───
const DEBUT = "**Test de voix.**", ENCORE = "Je n'ai pas reconnu cette phrase. Lisez-la encore une fois.";
const LUE = /\*\*Phrase (\d{1,2}) sur \d{1,2}\*\*\n\n\*\*« [^\n]+ »\*\*\s*$/;
const montrer = (i: number) => `**Phrase ${i} sur ${N}**\n\n**« ${PHRASES[i - 1]} »**`;
/** « Teste ma voix », « lance le test de voix », « les 20 phrases ». */
export const demandeEssaiVoix = (m: string) => { const p = plat(m); return m.length < 160 && /(?<![a-z])(?:test\w*|essai|essaie\w*|mesur\w+|verifi\w+|lance\w*|commence\w*|demarre\w*|fais\w*|prepare\w*)(?![a-z])[^.!?]{0,40}(?<![a-z])(?:ma voix|mon accent|(?:test|essai) (?:de |vocal|voix)[a-z ]*|(?:20|vingt) phrases)(?![a-z])/.test(p) && !/(?<![a-z])(?:covid|grossesse|qi|niveau|personnalite|code|logiciel)(?![a-z])/.test(p); };
/** La discussion attend-elle la lecture d'une phrase ? */
export const attendLecture = (dernier: string | null): boolean => LUE.test(dernier ?? "");

type Note = { i: number; bons: number; total: number; ecarts: Ecart[] };
/** Notes relues dans la discussion : la dernière lecture de chaque phrase compte ; une phrase passée ne compte pas. */
export function notes(fil: Message[]): { notes: Note[]; relues: number } {
  const debut = fil.findLastIndex((m) => m.role === "assistant" && m.content.startsWith(DEBUT)), l = new Map<number, Note>(); let relues = 0;
  for (let k = Math.max(0, debut); k < fil.length - 1; k++) {
    const i = fil[k].role === "assistant" ? Number(LUE.exec(fil[k].content)?.[1] ?? 0) : 0; if (!i || i > N || fil[k + 1].role !== "user") continue;
    if (fil[k].content.startsWith(ENCORE)) relues++;
    if (PASSER.test(plat(fil[k + 1].content.trim())) || ARRETER.test(plat(fil[k + 1].content.trim()))) { l.delete(i); continue; }
    l.set(i, { i, ...comparerVoix(PHRASES[i - 1], fil[k + 1].content) });
  }
  return { notes: [...l.values()].sort((a, b) => a.i - b.i), relues };
}
const PASSER = /^(?:passe[rz]?|suivante?|phrase suivante)[ .!]*$/, ARRETER = /^(?:arrete[rz]?|stop|annule[rz]?|fini[rs]?)(?: (?:le |ce )?test(?: de voix)?)?[ .!]*$/;
const pc = (b: number, t: number) => Math.round(100 * b / Math.max(1, t));
export function resultat(fil: Message[]): string {
  const { notes: l, relues } = notes(fil); if (!l.length) return "Test de voix arrêté. Aucune phrase n'a été lue, donc je n'ai rien mesuré.";
  const bons = l.reduce((s, x) => s + x.bons, 0), total = l.reduce((s, x) => s + x.total, 0), p = pc(bons, total), complet = l.length === N;
  const lignes = THEMES.map((t, k) => { const x = l.filter((y) => Math.floor((y.i - 1) / 4) === k), b = x.reduce((s, y) => s + y.bons, 0), n = x.reduce((s, y) => s + y.total, 0); return { nom: t.nom, b, n }; }).filter((x) => x.n);
  const faible = lignes.slice().sort((a, b) => a.b / a.n - b.b / b.n)[0], ecarts = l.flatMap((x) => x.ecarts).filter((e) => e.dit);
  const avis = p >= 97 ? "Je vous entends très bien : il n'y a rien à corriger." : p >= 90 ? "Je vous entends bien, avec quelques mots à apprendre." : p >= 75 ? "Je me trompe trop souvent : il faut corriger mon écoute." : "Je vous entends mal : il faut corriger mon écoute, ou refaire le test dans un endroit plus calme.";
  return `**Test de voix terminé : ${bons} mots bien entendus sur ${total} (${p} %).**\n\n${avis}\n\n| Sujet | Mots bien entendus |\n|---|---|\n${lignes.map((x) => `| ${x.nom} | ${x.b} sur ${x.n} (${pc(x.b, x.n)} %) |`).join("\n")}\n\n${ecarts.length ? `**Ce que j'ai mal entendu${ecarts.length > 12 ? " (12 premiers)" : ""} :**\n${ecarts.slice(0, 12).map((e) => `- « ${e.dit} » ${e.entendu ? `→ « ${e.entendu} »` : "n'a pas été entendu"}`).join("\n")}\n\n` : ""}${p < 97 && lignes.length > 1 ? `**Le plus difficile pour moi :** ${faible.nom.toLowerCase()}.\n\n` : ""}${complet ? "" : `Seulement ${l.length} phrase${l.length > 1 ? "s" : ""} sur ${N} : le résultat est moins sûr.\n\n`}${relues ? `${relues} phrase${relues > 1 ? "s relues" : " relue"} : seule la dernière lecture compte.\n\n` : ""}Une seule voix et un seul endroit : ce résultat vaut pour vous, aujourd'hui.`;
}
/** Répond pendant le test, ou `null` : la conversation ordinaire prend la suite. `fil` : toute la discussion, message du moment compris. */
export async function menerEssaiVoix(message: string, o: { dernier: string | null; fil: () => Promise<Message[]> }): Promise<string | null> {
  const en = LUE.exec(o.dernier ?? ""), p = plat(message.trim());
  if (demandeEssaiVoix(message) && !PHRASES.includes(message.trim())) return `${DEBUT} Je dirige, vous lisez : ${N} phrases courtes, environ 5 minutes.\n\n- Touchez **Lire la phrase** une seule fois. Le micro s'arrête seul quand vous avez fini, puis la phrase suivante arrive.\n- Parlez comme d'habitude, sans articuler plus.\n- Le son n'est pas gardé.\n\n${montrer(1)}`;
  if (!en) return null;
  const i = Number(en[1]), finir = async () => { const fil = await o.fil(), r = resultat(fil), n = notes(fil); console.log("aura-essai-voix", JSON.stringify({ phrases: n.notes.length, bons: n.notes.reduce((s, x) => s + x.bons, 0), mots: n.notes.reduce((s, x) => s + x.total, 0), relues: n.relues })); return r; };   // des nombres, jamais les mots
  if (ARRETER.test(p)) return await finir();
  let dit = "Phrase passée.";
  if (!PASSER.test(p)) {
    const c = comparerVoix(PHRASES[i - 1] ?? "", message);
    if (c.bons / c.total < 0.25 && !o.dernier!.startsWith(ENCORE)) return `${ENCORE}\n\n${montrer(i)}`;
    dit = c.bons === c.total ? "✅ Tout entendu." : `${c.bons} mots sur ${c.total}.`;
  }
  return i >= N ? await finir() : `${dit}\n\n${montrer(i + 1)}`;
}
