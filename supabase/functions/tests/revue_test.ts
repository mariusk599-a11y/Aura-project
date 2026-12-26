import { assert, assertEquals } from "jsr:@std/assert@1";
import { choisir, lieux, lireResume, lireRevue, type Nouvelle, parties, revue } from "../_shared/revue.ts";
import { lireTache } from "../_shared/taches.ts";

const T = Date.parse("2026-12-26T06:00:00Z");
const n = (title: string, o: Partial<Nouvelle> = {}): Nouvelle => ({ id: title, title, summary: null, url: `https://a.org/${encodeURIComponent(title)}`, published_at: "2026-12-26T00:00:00Z", publisher: "Média", trust: 4, official: false, corroboration: 1, feed: "https://www.france24.com/fr/rss", ...o });
Deno.test("revue : les régions demandées sont comprises, un sujet précis ne l'est pas", () => {
  const p = (m: string, ici: string | null = null) => { const d = lireRevue(m, ici); return d && [d.monde, d.parties.length, d.pays]; };
  const tout = parties().length;
  assertEquals(p("Résume toute l'actualité du monde entier"), [true, tout, []]); assertEquals(p("Résume-moi l'actualité du jour"), [true, tout, []]);
  assertEquals(p("Résume l'actualité de la Côte d'Ivoire"), [false, 0, ["Côte d'Ivoire"]]); assertEquals(p("Résume-moi l'actualité de mon pays", "Côte d'Ivoire"), [false, 0, ["Côte d'Ivoire"]]);
  assertEquals(lireRevue("Résume l'actualité de l'Afrique du Nord, du Sud, de l'Est, de l'Ouest et du Centre")?.parties, ["Afrique du Nord", "Afrique australe", "Afrique de l'Est", "Afrique de l'Ouest", "Afrique centrale"]);
  assertEquals(p("Résume l'actualité de l'Afrique du Sud"), [false, 0, ["Afrique du Sud"]]); assertEquals(lireRevue("Donne-moi l'actualité de l'Amérique du Nord et de l'Amérique du Sud")?.parties, ["Amérique du Nord", "Amérique du Sud"]);
  assertEquals(p("Résume l'actualité des États-Unis et du Canada"), [false, 0, ["États-Unis", "Canada"]]); assertEquals(lireRevue("Fais-moi une revue de presse de l'Asie")?.parties.length, 5); assertEquals(lireRevue("Résume toute l'actualité de l'Occident")?.parties.length, 5);
  assertEquals(lireRevue("Quelles sont les dernières nouvelles du Mali ?")?.pays, ["Mali"]); assertEquals(lireRevue("Résume l'actualité de la semaine en Europe")?.semaine, true);
  for (const m of ["Résume l'actualité du football en Afrique", "Quelle est l'actualité du cacao ?", "Bonjour, quoi de neuf ?", "Donne-moi de tes nouvelles", "Écris une lettre pour demander des informations", "Pourquoi l'actualité du Mali est triste ?", "Quelle est la capitale du Mali ?", "Donne-moi des informations sur le visa pour le Canada", "Je veux des informations"]) assertEquals(lireRevue(m), null, m);
});
Deno.test("revue : programmée à minuit, à 6 h ou chaque nuit", () => {
  for (const [m, h] of [["Chaque jour à minuit, résume-moi l'actualité du monde entier", 0], ["Chaque matin à 6h, résume toute l'actualité de l'Afrique", 360], ["Chaque nuit, résume-moi l'actualité des États-Unis", 0], ["Toutes les nuits à 1h, résume-moi l'actualité de l'Asie", 60]] as [string, number][]) { const t = lireTache(m); assertEquals(t?.minutes, h, m); assert(lireRevue(t!.consigne), t!.consigne); }
});
Deno.test("revue : chaque nouvelle va dans sa région, en français comme en anglais", () => {
  const ou = (t: string, o: Partial<Nouvelle> = {}) => lieux(n(t, o)).parties;
  assertEquals(ou("At least 14 people killed in retirement home fire in southern Brazil"), ["Amérique du Sud"]); assertEquals(ou("Kiev frappée par des missiles russes"), ["Europe de l'Est"]); assertEquals(ou("US warship spotted off Cuban coast"), ["Amérique du Nord", "Amérique centrale et Caraïbes"]); assertEquals(ou("Côte d’Ivoire-AIP/Inter/ Noël : le pape appelle à la paix au Soudan", { feed: "https://www.aip.ci/feed/" }), ["Europe du Sud", "Afrique de l'Est"]);
  assertEquals(lieux(n("Niger : la junte annonce")).pays, ["Niger"]); assertEquals(lieux(n("Nigeria: gunmen attack village")).pays, ["Nigeria"]); assertEquals(lieux(n("Guinée équatoriale : élection")).pays, ["Guinée équatoriale"]);
  assertEquals(lieux(n("Côte d’Ivoire-AIP/ Toulepleu : des dons aux enfants", { feed: "https://www.aip.ci/feed/" })).pays, ["Côte d'Ivoire"]); assertEquals(ou("Storms continue to disrupt travel", { feed: "https://feeds.npr.org/1001/rss.xml" }), ["Amérique du Nord"]);
  assertEquals(ou("Des nageurs bravent le froid"), []); assertEquals(ou("Pakistan shuts Al Jazeera bureau in Islamabad"), ["Asie du Sud"]);
});
const LISTE = [n("Pakistan shuts Al Jazeera bureau in Islamabad", { corroboration: 4 }), n("Pakistan Shuts Down Al Jazeera’s Islamabad Bureau", { corroboration: 3 }), n("At least 14 killed in retirement home fire in southern Brazil", { corroboration: 3, summary: "Fourteen dead." }), n("Mali : une attaque fait 7 morts à Bamako"), n("À la Une: en Serbie, des arrestations")];
Deno.test("revue : jamais deux fois la même, les régions sans nouvelle sont dites", () => {
  const r = choisir(lireRevue("Résume l'actualité du monde entier")!, LISTE, T); assertEquals(r.rubriques.map((x) => [x.titre, x.nouvelles.length]), [["Afrique de l'Ouest", 1], ["Amérique du Sud", 1], ["Asie du Sud", 1]]); assert(r.vides.includes("Europe du Sud") && r.vides.length === parties().length - 3 + 25);
});
Deno.test("revue : un chiffre inventé, un numéro inconnu ou un lien sont refusés", () => {
  const l = [LISTE[2], LISTE[3]], ok = lireResume("1 | Incendie au Brésil | Au moins 14 personnes sont mortes dans une maison de retraite du sud du Brésil.\n2 | Attaque au Mali | L'attaque a fait 9 morts à Bamako, selon la dépêche.\n8 | Rien | Une phrase assez longue pour passer.", l);
  assertEquals([...ok.keys()], [0]); assertEquals(lireResume("2 | Attaque au Mali | Voir https://pirate.org pour la suite de cette affaire.", l).size, 0);
  assertEquals([...lireResume("1+2 | Deux drames | Des morts au Brésil et au Mali, selon les dépêches reçues.", l).values()].map((x) => x.refs.length), [2, 0]);
});
Deno.test("revue : le bilan du titre l'emporte, en chiffres comme en lettres ; mises en forme voisines acceptées", () => {
  const e = [n("Équateur : au moins 17 morts dans des glissements de terrain", { summary: "Au moins huit personnes sont mortes en Équateur, dont un mineur." })];
  assertEquals(lireResume("1 | Équateur | Les glissements de terrain ont tué huit personnes, dont un mineur.", e).size, 0); assertEquals(lireResume("| 1. | Équateur | Au moins 17 personnes sont mortes dans des glissements de terrain. |", e).size, 1); assertEquals(lireResume("**1** | Équateur | Au moins 17 morts dans des glissements de terrain.", e).size, 1);
  assertEquals(lireResume("1 | Attaque au Mali | L'attaque a fait neuf morts dans la capitale du pays.", [LISTE[3]]).size, 0); assertEquals(lireResume("1 | Attaque au Mali | L'attaque a fait sept morts dans la capitale du pays.", [LISTE[3]]).size, 1);
});
Deno.test("revue : tous les sujets sont là, et se demandent seuls", () => {
  const l = [...LISTE, n("La Bourse de Paris en forte hausse"), n("Un vaccin contre le paludisme autorisé"), n("Un robot sur la Lune", { feed: "https://www.rfi.fr/fr/sciences/rss" }), n("Le festival annonce son programme"), n("Le tournoi reprend demain", { feed: "https://www.rfi.fr/fr/sports/rss" })];
  const t = choisir(lireRevue("Résume toute l'actualité du monde entier")!, l, T).rubriques.map((x) => x.titre); for (const x of ["Santé", "Sciences et technologie", "Culture", "Sport"]) assert(t.includes(x), x);
  assertEquals(lireRevue("Résume-moi l'actualité sportive")?.themes, ["Sport"]); assertEquals(lireRevue("Donne-moi l'actualité économique et culturelle")?.themes, ["Économie", "Culture"]); assertEquals(lireRevue("Résume l'actualité du monde entier")?.themes.length, 25);
  const jeu = n("Un studio annonce sa nouvelle console", { theme: "Jeux vidéo" }); assertEquals(choisir(lireRevue("Résume l'actualité des jeux vidéo")!, [...LISTE, jeu], T).rubriques.map((x) => [x.titre, x.nouvelles.length]), [["Jeux vidéo", 1]]);
  assertEquals(lireRevue("Donne-moi l'actualité du football et de la mode")?.themes, ["Football", "Mode et beauté"]);
});
Deno.test("revue : résumé sourcé ; sans modèle, les titres d'origine sont donnés et c'est dit ; gardée pour tous", async () => {
  const d = lireRevue("Résume l'actualité du monde entier")!, bon = (m: { content: string }[]) => Promise.resolve(/Brazil/.test(m[1].content) ? "1 | Incendie au Brésil | Au moins 14 personnes sont mortes dans une maison de retraite." : /Mali/.test(m[1].content) ? "1 | Attaque au Mali | Une attaque a fait 7 morts à Bamako." : "1 | Al Jazeera fermée au Pakistan | Le Pakistan a fermé le bureau de la chaîne à Islamabad.");
  const cache = new Map<string, unknown>(); let appels = 0; const m = { maintenant: T, demander: (x: { content: string }[]) => (appels++, bon(x)), memoire: { lire: (c: string) => Promise.resolve(cache.get(c) as never ?? null), garder: (c: string, h: unknown) => (cache.set(c, h), Promise.resolve()) } };
  const r = await revue(d, LISTE, m); assertEquals([r.total, r.resumees, r.sources.length], [3, 3, 3]); assert(/### Afrique de l'Ouest\n\n- \*\*Attaque au Mali\.\*\* .* \[1\] ◦/.test(r.texte), r.texte); assert(/Rien relevé/.test(r.texte) && !/titre d'origine/.test(r.texte));
  assertEquals((await revue(d, LISTE, m)).texte, r.texte); assertEquals(appels, 3);
  const p = await revue(d, LISTE, { maintenant: T, demander: () => Promise.reject(new Error("panne")) }); assertEquals([p.total, p.resumees, p.sources.length], [3, 0, 3]); assert(/titre en anglais/.test(p.texte) && /titre d'origine, sans résumé/.test(p.texte));
  assert(/aucune nouvelle/.test((await revue(lireRevue("Résume l'actualité du Bhoutan")!, LISTE, m)).texte));
});
Deno.test("revue : toutes les régions proposées à l'écran sont comprises, à toute heure", async () => {
  const ecran = await Deno.readTextFile(new URL("../../../web/src/taches.js", import.meta.url)), bloc = ecran.slice(ecran.indexOf("const REGIONS"), ecran.indexOf("const HEURES")), l = [...bloc.matchAll(/: '((?:de |du |des )[^']+)'/g)].map((x) => x[1]); assertEquals(l.length, 54);
  for (const x of l) for (const h of ["minuit", "6 h", "23 h"]) { const t = lireTache(`Chaque jour à ${h}, résume-moi toute l’actualité ${x}`); assert(t, x); const d = lireRevue(t.consigne, "Côte d'Ivoire"); assert(d && (d.monde || d.parties.length + d.pays.length + d.themes.length > 0), x); }
});
