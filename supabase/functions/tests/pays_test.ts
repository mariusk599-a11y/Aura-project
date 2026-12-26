import { assert, assertEquals } from "jsr:@std/assert@1";
import { autrePays, consigneSecours, secours, formalitesCommerce, paysConcerne, paysDemarche, projetCommerce } from "../_shared/pays.ts";
import { pagesDemarche } from "../_shared/pages_officielles.ts";

Deno.test("pays : reconnu par son nom, une ville ou le fuseau ; jamais deviné entre deux", () => {
  for (const [q, tz, v] of [["une boutique à Bouaké", null, "ci"], ["créer une SARL à Dakar", "Africa/Abidjan", "sn"], ["ouvrir un restaurant", "Africa/Abidjan", "ci"], ["ouvrir un restaurant", "UTC", undefined],
    ["Congo-Kinshasa, RDC", null, "cd"], ["au Congo Brazzaville", null, "cg"], ["quitter le Mali pour la France", null, undefined], ["au Niger", null, "ne"], ["au Nigeria", null, "ng"], ["un comparis", null, undefined]] as const) assertEquals(paysConcerne(q, tz)?.tld, v, q);
});
Deno.test("pays : une source d'un autre pays est écartée d'une démarche", () => {
  const ci = paysConcerne("Bouaké")!, fr = paysConcerne("Paris")!;
  for (const s of [{ url: "https://entreprendre.service-public.gouv.fr/x", title: "Ouvrir un commerce" }, { url: "https://www.guide.com/x", content: "Demandez votre Kbis au greffe" }, { url: "https://www.sba.gov/x" }, { url: "https://europa.eu/youreurope/citizens/vehicles/registration", title: "Immatriculation – Formalités et documents (UE)" }]) assert(autrePays(s, ci), s.url);
  for (const s of [{ url: "https://www.agro.com/x", content: "Le gouvernement du Burkina Faso fixe le prix du riz" }, { url: "https://www.guide.com/y", content: "La micro-entreprise est gratuite" }]) assert(autrePays(s, ci), s.url);
  for (const s of [{ url: "https://cepici.ci/x" }, { url: "https://www.diplomatie.gouv.fr/x", title: "Créer une entreprise en Côte d'Ivoire" }, { url: "https://www.ohada.com/x", content: "Registre du commerce" }]) assert(!autrePays(s, ci), s.url);
  assert(!autrePays({ url: "https://www.urssaf.fr/x", content: "Siret" }, fr));
});
Deno.test("commerce : les formalités vont à la page officielle, un simple projet non", () => {
  for (const q of ["Quelles formalités pour ouvrir une petite boutique de riz à Bouaké ?", "Quels papiers faut-il pour ouvrir un maquis à Abidjan ?", "Je veux être en règle pour ouvrir un salon à Korhogo", "Quelles démarches et quels frais prévoir pour ma boutique de riz à Bouaké avec mon budget ?"]) { assertEquals(pagesDemarche(q)[0]?.titre, "CEPICI : création d'entreprise", q); }
  assertEquals(pagesDemarche("Quelles formalités pour ouvrir une boutique à Dakar ?").length, 0);
  for (const q of ["Mon projet : ouvrir une boutique de riz à Bouaké.", "Crée-moi une boutique en ligne et les documents", "Trouve un nom pour ma boutique", "Fais une affiche pour ma boutique"]) assert(!formalitesCommerce(q), q);
  assert(projetCommerce("Mon projet : ouvrir une boutique de riz à Bouaké."));
});
Deno.test("pays : une démarche tournée vers l'étranger garde les pages d'ailleurs", () => {
  for (const q of ["visa Schengen", "obtenir un visa pour étudier", "le consulat à Abidjan", "mes droits de passager en Europe"]) assertEquals(paysDemarche(q, "Africa/Abidjan"), null, q);
  assertEquals(paysDemarche("carte grise", "Africa/Abidjan")?.tld, "ci");
});
Deno.test("secours : le bon numéro du pays, aucun numéro étranger, rien d'inventé quand il n'y en a pas", () => {
  const de = (q: string, tz: string | null = null) => paysConcerne(q, tz);
  assert(secours(de("douleur", "Africa/Abidjan")).startsWith("le 185 (SAMU) ou 180")); assert(!/911|999/.test(consigneSecours(de("", "Africa/Abidjan"))));
  assert(/118/.test(secours(de("à Cotonou")))); assert(/votre pays.*911/.test(secours(null)));
  const g = consigneSecours(de("à Conakry")); assert(/pas de numéro national/.test(g) && !/\d{2,}/.test(g), g);
});
