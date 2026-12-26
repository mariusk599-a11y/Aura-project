import { assert, assertEquals } from "jsr:@std/assert@1";
import { aConfirmer, aOuvrir, citationsJustes, consigneSources, etiquette, garderOfficiels, independantes, juger, officielRecent, passage, seComprend, reserveSources } from "../_shared/jugement.ts";
const NOW = Date.parse("2026-12-26"), h = (url: string, content: string, date: string | null = null) => ({ title: url, url, content, date }), faible = (u: string) => /facebook|reddit/.test(u);
const J = (hits: ReturnType<typeof h>[], message = "Quel est le tarif du passeport ?", change = true) => juger(hits, { message, change, faible, now: NOW });
const TEXTE = "Le gouvernement a annoncé mardi que le tarif du passeport ordinaire passera à quarante mille francs dès le mois de janvier prochain selon le communiqué officiel publié";

Deno.test("sources 1 : ce qui a pu changer est reconnu, pas le reste", () => {
  for (const q of ["Quel est l'âge légal de la retraite ?", "Combien coûte un passeport ?", "Quel est le SMIG en Côte d'Ivoire ?", "Que dit la loi sur le congé maternité ?"]) assert(aConfirmer(q), q);
  for (const q of ["Quelle est la capitale du Japon ?", "Explique la photosynthèse", "Bonjour", "Écris un poème"]) assert(!aConfirmer(q), q);
});
Deno.test("sources 2 et 4 : l'officiel passe devant, un texte recopié ne confirme rien, aucune source n'est jetée", () => {
  const l = J([h("https://blog-a.com/x", TEXTE, "2026-12-20"), h("https://journal.com/x", `${TEXTE} hier`, "2026-12-18"), h("https://facebook.com/x", "Passeport gratuit pour tous"), h("https://servicepublic.gouv.ci/x", "Passeport ordinaire : 40 000 F. Pièces à fournir, lieux et délais de dépôt.")]);
  assertEquals(l.map((x) => new URL(x.url).hostname), ["servicepublic.gouv.ci", "journal.com", "blog-a.com", "facebook.com"]);
  assertEquals(l[2].copieDe, "https://journal.com/x"); assertEquals(l[1].copieDe, null); assertEquals(independantes(l), 2);
  assertEquals(etiquette(l[2], () => 2, true), " (même origine que [2] : ne la confirme pas)"); assert(etiquette(l[0], () => 1, true).includes("organisme officiel")); assert(etiquette(l[3], () => 1, true).includes("NON VÉRIFIÉE"));
});
Deno.test("sources 2 : sans raison, l'ordre de pertinence est gardé", () => {
  assertEquals(J([h("https://a.com/1", "un texte"), h("https://b.com/1", "deux textes"), h("https://c.com/1", "trois")], "Qui était Hannibal ?", false).map((x) => x.url), ["https://a.com/1", "https://b.com/1", "https://c.com/1"]);
});
Deno.test("sources 5 : page ancienne et source intéressée reculent et sont dites", () => {
  const l = J([h("https://vieux.com/1", "Tarif 2015", "2015-01-01"), h("https://neuf.com/1", "Tarif 2026", "2026-06-01")]); assertEquals(l[0].url, "https://neuf.com/1"); assert(etiquette(l[1], () => 1, true).includes("ancienne : 11 ans")); assertEquals(etiquette(l[1], () => 1, false), "");
  const a = J([h("https://www.supervpn.com/", "Le meilleur"), h("https://test.org/vpn", "Moyen")], "Est-ce que SuperVPN est fiable ?", false); assert(a.find((x) => x.url.includes("supervpn"))!.interesse); assertEquals(a[0].url, "https://test.org/vpn");
});
Deno.test("sources 3 : pages à ouvrir et bon passage", () => {
  assertEquals(aOuvrir(J([h("https://facebook.com/x", "a"), h("https://a.com/doc.pdf", "b"), h("https://b.com/1", "c"), h("https://c.com/1", "d"), h("https://d.com/1", "e")])).map((x) => x.url), ["https://b.com/1", "https://c.com/1"]);
  const page = `Accueil du site et menu principal des rubriques\n${"Texte sans rapport avec la demande, sur la météo.\n".repeat(60)}Le tarif du passeport ordinaire est de 40 000 FCFA.\n${"Autre rubrique qui parle de sport et de culture.\n".repeat(60)}`;
  const p = passage(page, "Quel est le tarif du passeport ?", 600)!; assert(p.includes("40 000 FCFA") && p.length <= 600); assertEquals(passage("Veuillez activer JavaScript pour continuer sur ce site.", "Quel est le tarif du passeport ?"), null);
});
Deno.test("sources 6 : le numéro d'un chiffre est corrigé, jamais inventé", () => {
  const S = [{ n: 1, texte: "Tarif : 40 000 FCFA en 2026" }, { n: 2, texte: "Délai de 15 jours" }];
  assertEquals(citationsJustes("Le passeport coûte 40 000 FCFA [2]. Il faut 15 jours [2].", S), { texte: "Le passeport coûte 40 000 FCFA [1]. Il faut 15 jours [2].", corrigees: 1, sansPreuve: [] });
  const t = "Il coûte 45 000 FCFA [1]."; assertEquals(citationsJustes(t, S), { texte: t, corrigees: 0, sansPreuve: ["45000"] });
  for (const u of ["1. Première étape [2]", "Le délai est court [1].", "Voir [7] pour 40 000 F [9].", "Il y a 3 pièces [2].", "```\nx = 40 000 [2]\n```", "Le tarif (40.000 F) est fixe [1]."]) assertEquals(citationsJustes(u, S).texte, u);
});
Deno.test("sources 7 : le doute est dit une fois, seulement s'il existe", () => {
  const vieux = J([h("https://a.com/1", "x", "2019-01-01")]), fb = J([h("https://facebook.com/1", "x")]), sur = J([h("https://servicepublic.gouv.ci/1", "x", "2019-01-01")]);
  assert(/datent d'au moins 7 ans/.test(reserveSources("Le tarif est 40 000 F [1].", vieux, true))); assert(/peu sûres/.test(reserveSources("Vrai [1].", fb, false)));
  assertEquals([reserveSources("Vrai [1].", sur, true), reserveSources("Vrai [1].", vieux, false), reserveSources("Vrai [1]. À vérifier au guichet.", vieux, true), reserveSources("Vrai.", [], true)], ["", "", "", ""]);
  assert(consigneSources(vieux, true).includes("Une seule source indépendante")); assert(consigneSources(fb, true).includes("conditionnel")); assertEquals(consigneSources([], true), "");
});

Deno.test("sources : une règle sans site officiel est dite ; un tableau court est lu en entier", () => {
  const prive = J([h("https://conseil-retraite.com/1", "x", "2026-11-01")]); assert(/ces chiffres peuvent changer, et je ne les ai pas trouvés sur un site officiel/.test(reserveSources("L'âge est de 62 ans [1].", prive, true, true))); assertEquals(reserveSources("L'âge est de 62 ans [1].", prive, true), "");
  assertEquals(reserveSources("L'âge est de 62 ans [1].", J([h("https://www.info-retraite.fr/1", "x", "2026-11-01")]), true, true), "");
  const p = passage("À partir de quel âge un salarié peut-il partir en retraite ?\nVous êtes né entre le 1er janvier 1963 et le 31 mars 1965\n62 ans et 9 mois\nEntre le 1er avril 1965 et le 31 décembre 1965\n63 ans\nL&#x27;âge dépend de la date de naissance.", "Quel est l'âge légal de la retraite ?")!; assert(p.includes("62 ans et 9 mois") && p.includes("63 ans") && p.includes("L'âge"), p);
  assert(consigneSources(prive, true, true).includes("n'est pas encore la loi"));
});

Deno.test("sources : l'organisme officiel écarté par le tri revient ; une page officielle ancienne ne suffit pas", () => {
  const a = h("https://conseil.com/1", "a"), b = h("https://www.info.gouv.fr/1", "b", "2023-01-10"), c = h("https://www.service-public.gouv.fr/1", "c", "2026-08-14"), d = h("https://www.insee.fr/1", "d");
  assertEquals(garderOfficiels([a], [c, a, b, d]).map((x) => x.url), [a.url, c.url, b.url]); assertEquals(garderOfficiels([a, b, c], [a, b, c, d]).length, 3); assertEquals(garderOfficiels([a], [a]).length, 1);
  assert(!officielRecent([a, b, d], NOW)); assert(officielRecent([b, c], NOW)); assertEquals(J([b, a, c])[0].url, c.url);
});

Deno.test("comprendre : la logique s'explique sans site officiel ; une valeur qui change ou une demande de sources se vérifie", () => {
  for (const q of ["Pourquoi l'âge de la retraite dépend de l'année de naissance ?", "De quoi dépend l'âge de la retraite ?", "Comment fonctionne une assurance ?", "Explique-moi la logique des impôts", "À quoi sert un notaire ?"]) assert(seComprend(q), q);
  for (const q of ["Quel est l'âge légal de la retraite en France aujourd'hui ?", "De quoi dépend l'âge de la retraite, avec des sources officielles ?", "Combien coûte un passeport ?", "Comment fonctionne la nouvelle loi de 2026 ?", "Pourquoi le prix du cacao a baissé ?", "Bonjour"]) assert(!seComprend(q), q);
  const prive = J([h("https://conseil-retraite.com/1", "x", "2026-11-01")]);
  assertEquals(reserveSources("L'âge dépend de l'année de naissance [1].", prive, true, true), "", "la logique n'a pas besoin d'être confirmée"); assert(consigneSources(prive, true, true).includes("n'a besoin d'aucune source"));
});
