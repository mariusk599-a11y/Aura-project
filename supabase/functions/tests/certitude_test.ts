import { assert, assertEquals } from "jsr:@std/assert@1";
import { degres, direCertitude, type Lue } from "../_shared/certitude.ts";
import { demandePlanB, direEtape, lirePlan } from "../_shared/objectif.ts";
const s = (niveau: Lue["niveau"], texte: string, o: Partial<Lue> = {}): Lue => ({ niveau, texte, copieDe: null, ans: 0, interesse: false, ...o }), Q = { change: true, dit: "Combien coûte le passeport ?" };
Deno.test("certitude : le degré vient des sources, pas de la réponse", () => {
  const t = "Le passeport coûte 40 000 FCFA [1]. Il est prêt en 15 jours [2]. Il est valable 5 ans [2].", l = [s("officiel", "Tarif du passeport : 40.000 F CFA."), s("ordinaire", "Délai du passeport : 15 jours. Le passeport est valable 5 ans."), s("ordinaire", "Votre passeport reste valable 5 ans.")];
  const d = degres(t, l, Q); assertEquals(d, { sur: ["40 000 FCFA", "5 ans"], aVerifier: ["15 jours"], inconnu: [] }); assertEquals(direCertitude(d, true), "\n\n**Sûr :** 40 000 FCFA, 5 ans · **À vérifier :** 15 jours");
});
Deno.test("certitude : copie, source intéressée, vieille ou faible ne confirment pas ; un même chiffre sur un autre sujet non plus", () => {
  const t = "Le passeport coûte 40 000 FCFA.", x = "Le passeport coûte 40 000 FCFA.", deg = (l: Lue[]) => degres(t, l, Q);
  for (const l of [[s("ordinaire", x), s("ordinaire", x, { copieDe: "a" })], [s("ordinaire", x), s("ordinaire", x, { interesse: true })], [s("officiel", x, { ans: 6 })], [s("faible", x), s("faible", x)], [s("officiel", "Loyer moyen : 40 000 FCFA.")], [s("ordinaire", x, { ans: null }), s("ordinaire", x, { ans: null })], []]) assertEquals(deg(l).aVerifier, ["40 000 FCFA"], JSON.stringify(l));
  assertEquals(degres("Le passeport coûte 40 000 FCFA.", [s("officiel", "Tarif du passeport : 140 000 FCFA")], Q).sur, []); assertEquals(degres("Vos 40 000 FCFA suffisent.", [], { change: true, dit: "J'ai 40000 F, est-ce assez ?" }).aVerifier, []);
});
Deno.test("certitude : ce qui n'est pas trouvé est dit, et rien ne s'affiche sans utilité", () => {
  assertEquals(direCertitude(degres("Je n'ai pas trouvé le délai exact à Bouaké.", [], Q), true), "\n\n**Inconnu :** le délai exact à Bouaké");
  assertEquals(direCertitude(degres("La guerre a duré 4 ans.", [s("officiel", "La guerre a duré 4 ans")], { change: false, dit: "La guerre ?" }), false), ""); assertEquals(direCertitude(degres("Bonjour, il y a 3 étapes et 12 cas [1].", [], Q), true), "");
  assertEquals(direCertitude({ sur: [], aVerifier: ["1", "2", "3", "4", "5"], inconnu: [] }, true), "\n\n**À vérifier :** 1, 2, 3 et 2 autres");
});
Deno.test("plan B : montré à l'étape, sans chiffre inventé, demandé seulement pour une démarche", () => {
  const p = lirePlan("BUT : Obtenir mon passeport\nDATE : aucune\nRÉUSSI : Passeport en main\n1. Réunir les pièces | Voir la liste | Si une pièce manque, demandez un duplicata à la mairie.\n2. Payer | En ligne | Si le paiement échoue, appelez le 1234.\n3. Déposer", "je veux mon passeport")!;
  assertEquals(p.etapes.map((e) => Boolean(e.secours)), [true, false, false]); assert(/\*\*Si ça bloque :\*\* Si une pièce manque[^\n]*\n\nOù en êtes-vous \?$/.test(direEtape(p)));
  for (const m of ["Comment renouveler mon passeport ?", "Quelles sont les démarches pour ouvrir une boutique ?"]) assert(demandePlanB(m), m); for (const m of ["Comment faire une boucle en Python ?", "Pourquoi le ciel est bleu ?", "Comment faire la recette du garba ?"]) assert(!demandePlanB(m), m);
});
