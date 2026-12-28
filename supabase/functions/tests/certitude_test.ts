import { assert, assertEquals } from "jsr:@std/assert@1";
import { degres, direCertitude, type Lue } from "../_shared/certitude.ts";
import { demandePlanB, direEtape, lirePlan, messagesPlan, sansSigle } from "../_shared/objectif.ts";
import { pagesDemarche } from "../_shared/pages_officielles.ts";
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
Deno.test("plan : le pays et la page officielle guident le plan ; un sigle inconnu n'y entre pas", () => {
  const m = messagesPlan("Obtenir mon passeport", { pays: { nom: "la Côte d'Ivoire", tld: "ci" }, officiel: "SNEDAI : retrait 72 heures après la validation." });
  assert(m[0].content.includes("Ne donne que les règles de ce pays") && m[1].content.includes("72 heures")); assert(messagesPlan("Un visa")[0].content.includes("Pays non précisé"));
  assertEquals(sansSigle("Si un document manque, le demander à l'organisme concerné (ex. un justificatif à la CAF).", "je veux mon passeport"), "Si un document manque, le demander à l'organisme concerné."); assertEquals(sansSigle("Allez à la CAF.", ""), ""); assertEquals(sansSigle("Allez au centre SNEDAI avec le PDF.", "SNEDAI : passeport"), "Allez au centre SNEDAI avec le PDF.");
  const p = lirePlan("BUT : Obtenir mon passeport\nDATE : 72 heures\nREUSSI : Passeport en main\n1. Payer les 40 000 FCFA | En ligne ou à la banque | Si le paiement échoue, gardez le reçu et réessayez.\n2. Retirer le passeport | 72 heures après la validation | Si la CAF refuse, attendez.", "mon passeport avant mars", "40 000 FCFA ; retrait 72 heures")!;
  assertEquals([p.etapes[0].texte, p.etapes[1].comment, p.etapes[1].secours, p.echeance], ["Payer les 40 000 FCFA", "72 heures après la validation", undefined, null]);
});
Deno.test("certitude : la page officielle d'une démarche suffit", () => {
  const page = pagesDemarche("Comment renouveler mon passeport ?", "Africa/Abidjan")[0], d = degres("Payez les frais (40 000 FCFA) [2]. Le passeport est disponible 72 h après validation. Comptez 10 jours.", [s("officiel", page.repere)], { change: true, dit: "Comment renouveler mon passeport ?" });
  assertEquals(d, { sur: ["40 000 FCFA", "72 h"], aVerifier: ["10 jours"], inconnu: [] });
});
Deno.test("certitude : un chiffre écrit sur le site de l'organisme n'est pas « à vérifier » ; sinon la raison est dite (28/12/2026)", () => {
  const t = "Atinkou est liée à l'État par une concession de 20 ans [1].", x = "Liés à l'État ivoirien par une convention de concession de 20 ans.", o = { change: false, dit: "Qui est atinkou ?" };
  assertEquals(direCertitude(degres(t, [{ ...s("normal" as never, x), sien: true }], o), false), "");
  assertEquals(degres(t, [s("normal" as never, x)], o).aVerifier, ["20 ans (une seule source)"]); assertEquals(degres(t, [s("normal" as never, "Autre page.")], o).aVerifier, ["20 ans (absent de mes sources)"]);
  assertEquals(degres(t, [{ ...s("normal" as never, x), sien: true }], { ...o, change: true }).aVerifier, ["20 ans"]);
});
