import { assert, assertEquals } from "jsr:@std/assert@1";
import { aCote, autrement, choisirMots, concordances, consigneMethode, extraitsUtiles, garderSujet } from "../_shared/methode_recherche.ts";

const p = (title: string, content = "") => ({ title, content });
Deno.test("mots : la question seule quand elle se suffit, le sujet du fil quand elle en dépend", () => {
  const fil = ["Quelles sont les nouvelles centrales solaires au Togo ?"], base = "BASE";
  for (const [m, a] of [["Salut Aura, tu sais combien de temps vit une tortue luth ?", "combien de temps vit une tortue luth ?"], ["Dis-moi quel est le plus long fleuve d'Asie", "quel est le plus long fleuve d'Asie"], ["prix du cacao", "prix du cacao"], ["Peux-tu me dire qui a construit le pont de Millau ?", "qui a construit le pont de Millau ?"]]) assertEquals(choisirMots(m, fil, base), a, m);
  for (const m of ["Et combien ça coûte ?", "Non celui de Lomé"]) { const r = choisirMots(m, fil, base); assert(/solaires/.test(r) && /Togo/.test(r), `${m} → ${r}`); }
  assertEquals(choisirMots("Pourquoi ?", [], base), base);
});
Deno.test("à côté : la recherche repart autrement, une vraie autre formulation ou rien", () => {
  const d = "durée de vie tortue luth"; assert(aCote(d, [p("Durée du travail"), p("Assurance vie")])); assert(!aCote(d, [p("La tortue luth", "Sa durée de vie"), p("Tortue luth : vie et reproduction")]));
  const a = autrement("combien de temps vit une tortue luth dans l'océan Atlantique", "x", [], null); assert(a && /tortue/.test(a) && a.length < 50, String(a));
  assertEquals(autrement("pont Millau", "pont Millau", [], "Côte d'Ivoire"), "pont Millau Côte d'Ivoire"); assertEquals(autrement("pont Millau", "pont Millau", [], null), null);
});
Deno.test("tri : une page sans rapport s'en va, jamais toutes", () => {
  const bon = [p("Tortue luth", "durée de vie"), p("Vie des tortues luth", "durée")], faux = p("Banque centrale", "monnaie");
  assertEquals(garderSujet("durée vie tortue luth", [...bon, faux]), { gardees: bon, aCote: [faux] }); assertEquals(garderSujet("durée vie tortue luth", [faux]).gardees, [faux]);
});
Deno.test("comparer : seules les sources indépendantes et sérieuses se confirment", () => {
  const s = (n: number, texte: string, o = {}) => ({ n, texte, niveau: "ordinaire" as const, copieDe: null, ...o });
  assertEquals(concordances([s(1, "Le pont mesure 2 460 m, ouvert en 2004."), s(2, "Long de 2460 m."), s(3, "Ouvert en 2004.", { copieDe: "https://a" }), s(4, "En 2004", { niveau: "faible" })]), [{ valeur: "2 460 m", n: [1, 2] }]);
  assert(consigneMethode({ lues: 0, total: 3, accord: [], horsSujet: false }).includes("ne dis pas que tu as lu")); assert(consigneMethode({ lues: 2, total: 3, accord: [], horsSujet: true }).includes("sans deviner")); assertEquals(consigneMethode({ lues: 0, total: 0, accord: [], horsSujet: true }), "");
});
Deno.test("lire : le passage qui répond, pas le premier qui répète le sujet ; une liste reste avec sa phrase", () => {
  const vide = Array.from({ length: 12 }, (_, i) => `La tortue luth pond sur la plage pendant la saison, observation numéro ${i} des biologistes.`).join("\n");
  assert(extraitsUtiles(`${vide}\nSa longévité est estimée à 50 ans dans la nature pour la tortue luth.\n${vide}`, "combien de temps vit une tortue luth")!.includes("50 ans"));
  assert(extraitsUtiles(`${vide}\nLe pont a été dessiné par l'architecte Jean Exemple.\nLe pont est très visité par les touristes du monde entier.`, "qui a construit le pont")!.includes("Jean Exemple"));
  const l = extraitsUtiles("Le diabète est une maladie chronique très répandue.\nLes symptômes du diabète comprennent :\n- une soif intense ;\n- une vision floue ;\n- la fatigue.\nLe diabète se soigne.", "symptômes du diabète")!; for (const x of ["soif", "vision", "fatigue"]) assert(l.includes(x), l);
  assertEquals(extraitsUtiles("Une page d'accueil sans aucun rapport avec cela, vraiment.", "symptômes du diabète"), null); assert(extraitsUtiles(vide.repeat(5), "tortue luth plage")!.length <= 1000);
});
