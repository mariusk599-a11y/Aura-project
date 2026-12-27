import { assert, assertEquals } from "jsr:@std/assert@1";
import { lieuDemande, lieuxAilleurs } from "../_shared/lieux.ts";
// Forme des deux pages lues le 27/12/2026 (textes résumés) : la seconde parle de tout le pays, une ville par partie.
const S = [
  { titre: "Visiter Yamoussoukro : préparez votre séjour", texte: "L'édifice le plus emblématique est la basilique Notre-Dame-de-la-Paix. La Grande Mosquée et le lac aux crocodiles se visitent aussi." },
  { titre: "Que voir et que faire en Côte d’Ivoire ? 10 incontournables", texte: "# Que faire en Côte d'Ivoire ### Abidjan Le parc national du Banco, une forêt tropicale au milieu de l'agglomération. Randonner dans la forêt du Banco. ### Grand-Bassam Le quartier France. ### Yamoussoukro et son incroyable basilique Découvrir la Fondation Félix Houphouët-Boigny." },
];
const Q = "Que peut-on voir à Yamoussoukro ? Réponds en une phrase.";
Deno.test("lieux : un site d'une autre ville sort de la réponse, la phrase reste correcte", () => {
  const a = lieuxAilleurs("**À Yamoussoukro, on peut admirer la basilique Notre‑Dame‑de‑la‑Paix, visiter la Grande Mosquée, le lac aux crocodiles près du palais présidentiel, et explorer le parc national de Banco** [2][5].  \nQuel site vous intéresse ?", Q, S);
  assertEquals(a.texte, "**À Yamoussoukro, on peut admirer la basilique Notre‑Dame‑de‑la‑Paix, visiter la Grande Mosquée et le lac aux crocodiles près du palais présidentiel** [2][5].  \nQuel site vous intéresse ?");
  assertEquals(lieuxAilleurs("À voir :\n- **Basilique Notre-Dame-de-la-Paix** : immense.\n- **Parc national du Banco** : une forêt.\n- **Fondation Félix Houphouët-Boigny**", Q, S).texte, "À voir :\n- **Basilique Notre-Dame-de-la-Paix** : immense.\n- **Fondation Félix Houphouët-Boigny**");
  assertEquals(lieuxAilleurs("You can see the basilica, the Grand Mosque and the Banco forest.", "What to see in Yamoussoukro?", S).retires.length, 1);
});
Deno.test("lieux : ce qui est juste, situé ou hors sujet n'est pas touché", () => {
  for (const [r, q] of [
    ["À Abidjan, visitez le parc du Banco, le Plateau et Treichville.", "Que voir à Abidjan ?"],
    ["Voyez la basilique et la Grande Mosquée. Plus loin, le parc du Banco, à Abidjan, vaut le détour.", Q],
    ["Voyez la basilique, puis, à 230 km, le parc du Banco.", Q],
    ["Voyez la basilique, la Fondation Félix Houphouët-Boigny et le musée Inconnu.", Q],
    ["Le parc du Banco, Grand-Bassam et la basilique.", "Que voir en Côte d'Ivoire ?"],
    ["Paul, Awa et Banco habitent ici.", "Combien d'habitants à Yamoussoukro ?"],
  ]) assertEquals(lieuxAilleurs(r, q, S), { texte: r, retires: [] }, r);
  assertEquals([lieuDemande("Que faire au Sénégal ?", [{ titre: "Visiter le Sénégal", texte: "" }]), lieuDemande("que visiter a yamoussoukro", S)], [null, "yamoussoukro"]);
  assert(lieuDemande("Bonjour à tous", S) === null);
});
