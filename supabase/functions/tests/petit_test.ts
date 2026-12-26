import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { pourPetitModele, sansReponse, sourceRepond } from "../_shared/petit.ts";
import { calculsFaux } from "../_shared/verificateur.ts";

const S = (t: string, q: string) => [{ role: "user" as const, content: `<sources>\n<source id="1">Titre</source>\n<extraits>\n${t}\n</extraits>\n</sources>\n(Si tu t'appuies sur ces sources, cite leur numéro entre crochets.)\n\n${q}` }];
Deno.test("petit modèle : les sources à côté du sujet sont retirées, les bonnes restent", () => {
  assert(!sourceRepond("Une phrase est un ensemble de mots. Les fruits poussent.", "Donne trois couleurs de drapeau"));
  assert(sourceRepond("La Côte d'Ivoire est devenue indépendante en l'année 1960.", "En quelle année la Côte d'Ivoire est-elle devenue indépendante ?"));
  const hors = pourPetitModele(S("Les conjoints et enfants de l'UE peuvent séjourner.", "Marie a 4 frères et chacun a 1 sœur. Combien d'enfants ?\n\n[Réponds en français.]"));
  assert(!hors.messages[0].content.includes("<sources>") && hors.messages[0].content.startsWith("Marie") && hors.messages[0].content.includes("[Réponds en français.]") && hors.sans === null);
  const bon = pourPetitModele(S("La capitale de l'Australie est Canberra.", "Quelle est la capitale de l'Australie ?")); assert(bon.messages[0].content.includes("Canberra") && bon.sans && !bon.sans[0].content.includes("Canberra"));
  assert(!pourPetitModele(S("La Terre tourne autour du Soleil.", "Réponds uniquement par oui ou non : la Terre tourne-t-elle autour du Soleil ?")).messages[0].content.includes("<sources>"));
  const nu = [{ role: "user" as const, content: "Bonjour" }]; assertEquals(pourPetitModele(nu), { messages: nu, sans: null });
  assert(sansReponse("Mes sources ne disent rien sur ce point.") && !sansReponse("Canberra."));
});
Deno.test("calculs : égalités enchaînées et durées, sans fausse accusation", () => {
  const f = calculsFaux("80 EUR × 0,75 = 80 EUR − 18 EUR = 62 EUR"); assertEquals([f.length, f[0]?.ecrit, f[0]?.juste], [1, "80 EUR − 18 EUR = 62 EUR", "60 EUR"]);
  assertMatch(calculsFaux("On calcule : 90 km/h × 2 h 30 = 270 km.")[0]?.juste ?? "", /^225$/);
  for (const t of ["80 € × 0,75 = 80 € − 20 € = 60 €", "90 km/h × 2 h 30 = 225 km", "90 km/h × 2 h = 180 km", "12 × 5 = 30 × 2 = 60", "2 h × 60 = 100 + 20 = 120", "15 % × 200 = 3 × 10 = 30", "x = 3 + 4 = 7"]) assertEquals(calculsFaux(t), [], t);
});
