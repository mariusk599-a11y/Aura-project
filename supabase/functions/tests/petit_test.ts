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

Deno.test("petit modèle : une tâche sans source est relancée une fois, une question de fait jamais", async () => {
  const { ouiOuNon, relancePetit, tacheDirecte } = await import("../_shared/petit.ts"), { hostedChat, resetCatalog } = await import("../_shared/heberge.ts");
  const Q = (content: string) => [{ role: "system" as const, content: "S" }, { role: "user" as const, content }];
  const trad = Q("Traduis en anglais : « Bonjour à tous. »\n\n[Réponds en français.]"), derobe = "Je préfère vous répondre en français : Bonjour à tous.";
  const r = relancePetit(trad, derobe); assert(r?.at(-1)?.content.includes("seulement la traduction") && !r.at(-1)!.content.includes("Réponds en français"));
  assertEquals(relancePetit(trad, "Hello everyone."), null);
  // Une question de fait n'est jamais poussée à répondre : « je n'ai pas trouvé » reste honnête.
  for (const q of ["Quels sont les numéros gagnants du loto de demain ?", "En une phrase, qui a gagné hier ?", "Réponds uniquement par oui ou non : a-t-il plu hier à Bouaké ?"]) assertEquals(relancePetit(Q(q), "Je n'ai pas trouvé d'information fiable sur ce point."), null, q);
  assert(!tacheDirecte(Q("Quel est le plus long fleuve d'Afrique ?")));
  const on = Q("Réponds uniquement par oui ou non : le Soleil est-il une étoile ?");
  assertEquals([ouiOuNon(on, "Oui, c'est une étoile."), ouiOuNon(on, "Je ne sais pas."), ouiOuNon(on, "Oui et non."), ouiOuNon(trad, "Oui, merci.")], ["Oui.", "Je ne sais pas.", "Oui et non.", "Oui, merci."]);
  // Parcours complet : la dérobade n'est jamais montrée.
  const env = (k: string) => ({ CLOUDFLARE_API_TOKEN: "cle-test-cf-123456", CLOUDFLARE_ACCOUNT_ID: "compte" } as Record<string, string>)[k] ?? "", vus: string[] = []; let n = 0;
  const fetchImpl = (async () => new Response(`data: ${JSON.stringify({ response: n++ ? "Hello everyone." : derobe })}\n\ndata: [DONE]\n\n`, { headers: { "Content-Type": "text/event-stream" } })) as unknown as typeof fetch;
  const x = await hostedChat(trad, (t) => vus.push(t), { env, fetchImpl, aura: async () => "lora-1" });
  assertEquals([x.text, vus.join(""), n], ["Hello everyone.", "Hello everyone.", 2]); resetCatalog();
});
