// Messages mal écrits : la demande doit être reconnue quand même, et un bavardage doit rester un bavardage.
import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1";
import { demandeCode } from "../_shared/code.ts";
import { choisirCompetence } from "../_shared/competences.ts";
import { comprendre } from "../_shared/comprendre.ts";
import { DISTRESS } from "../aura-fiches/fiches.ts";
import { DEMANDES, LOTS, SANS_FICHE } from "./demandes_competences.ts";

Deno.test("comprendre : fautes, style SMS, mots collés", () => {
  for (const [q, id] of [
    ["Construit une aplication responsiv", "metiers-developpeur"], ["devlope moi un cite internet", "metiers-developpeur"],
    ["peu tu mecrire une letre de motivasion", "administration-chomage-lettre"], ["jveu ke tu me fé un cv", "administration-chomage"],
    ["mon proprietere refuse de rendre ma cotion", "administration-bail"], ["ecri moi un poeme damour", "creation-poeme"],
  ]) assertMatch(choisirCompetence(q)?.id ?? "aucune", new RegExp(`^${id}`), q);
  assert(demandeCode(comprendre("devlope moi un cite internet") ?? ""));
  assertMatch(comprendre("jveu me suisider") ?? "", DISTRESS);
  for (const q of ["bonjour sa va", "merci bocou", "cv et toi", "mdr trop drole"]) assertEquals(choisirCompetence(q), null, q);
});

Deno.test("comprendre : examen avec des mots abîmés au hasard (tirage fixe), et silences respectés", () => {
  let g = 7;
  const de = (n: number) => (g = (g * 1103515245 + 12345) % 2147483648) % n;
  const faute = (w: string) => {
    if (w.length < 5) return w;
    const i = 1 + de(w.length - 2);
    return [w.slice(0, i) + w.slice(i + 1), w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2), w.slice(0, i) + w[i] + w.slice(i), w.replace(/eau|au/, "o").replace(/qu/, "k").replace(/ph/, "f").replace(/ent$|es$|s$/, "")][de(4)];
  };
  const abime = (q: string, p: number) => q.split(" ").map((w) => de(100) < p ? faute(w) : w).join(" ");
  const total = DEMANDES.length + LOTS.length;
  // Mesuré le 24/12/2026 : 86 %, 83 % et 74 % (avant cette couche : 56 %, 28 % et 6 %).
  for (const [p, seuil] of [[30, .82], [60, .78], [100, .68]]) {
    const ok = [...DEMANDES, ...LOTS].filter(([q, a]) => { const id = choisirCompetence(abime(q, p))?.id ?? "—"; return a.split("|").some((x) => id.startsWith(x)); }).length;
    assert(ok >= total * seuil, `${p} % de mots abîmés : ${ok}/${total}`);
  }
  const rompus = SANS_FICHE.filter((q) => choisirCompetence(abime(q, 60)));
  assert(rompus.length <= 1, rompus.join(" | "));
});

Deno.test("créations : objet 3D, musique et fichiers reconnus sans prendre la place des images, films et leçons", async () => {
  const { demandeCreation, DESSIN_VECTORIEL, CONSIGNES_CREATION, CONSIGNE_CODE } = await import("../_shared/code.ts");
  for (const q of ["Crée un objet 3D à imprimer : un porte-clés", "Dessine-moi un modèle 3D de chaise", "fais une pièce pour impression 3D", "Modélise une maison en 3D", "Crée un vase au format STL", "create a 3D model of a cup"]) assert(demandeCreation(q) === "scene3d", q);
  for (const q of ["Compose une musique douce de 30 secondes", "Crée-moi une petite mélodie au piano", "fais un jingle joyeux", "Écris un morceau de piano", "compose a melody", "Génère une berceuse"]) assert(demandeCreation(q) === "partition", q);
  for (const q of ["Crée une image 3D d'un lion", "Crée un film en 3D", "crée un jeu en 3D", "Explique la musique baroque", "Écris un article sur la musique", "Fais une affiche pour un concert de musique", "Crée un clip avec de la musique", "Écris les paroles d'une musique", "Crée une application de musique", "Comment marche une imprimante 3D ?", "écris un code python qui fabrique un modèle 3D", "fais un exposé sur la musique ivoirienne", "Dessine-moi un chat"]) assert(demandeCreation(q) === null, q);
  for (const q of ["Crée un fichier JSON avec 5 produits", "génère un CSV de contacts", "écris un docker-compose pour postgres", "fais un fichier YAML", "Crée un schéma mermaid", "écris un script GDScript"]) assert(demandeCode(q), q);
  assert(DESSIN_VECTORIEL.test("Crée un logo en SVG") && !DESSIN_VECTORIEL.test("Crée un logo pour ma boulangerie"));
  // Les exemples donnés à Aura doivent être acceptés par l'application.
  const { fabriquer } = await import("../../../web/src/creer/objet3d.js"), { lire } = await import("../../../web/src/creer/musique.js");
  for (const f of ["boite", "cylindre", "cone", "sphere", "tube", "tore", "extrusion", "revolution"]) { assert(CONSIGNES_CREATION.scene3d.includes(`"forme":"${f}"`), f); const m = { taille: [1, 1, 1], rayon: 4, rayon_interieur: 2, epaisseur: 1, hauteur: 3, points: f === "extrusion" ? [[0, 0], [1, 0], [0, 1]] : [[1, 0], [2, 3]] }; assert(fabriquer({ objets: [{ forme: f, ...m }] }).triangles > 0, f); }
  for (const i of /Instruments : ([^.]+)\./.exec(CONSIGNES_CREATION.partition)![1].split(", ")) assert(lire({ pistes: [{ instrument: i, notes: i === "batterie" ? "K:1" : "C4:1" }] }).duree > 0, i);
  assert(CONSIGNE_CODE.includes("`src/app.js`") && /sans autorisation/.test(CONSIGNE_CODE));
});

Deno.test("maquettes : des écrans à voir, pas une description ni une image ; suites reconnues", async () => {
  const { demandeCreation, estMaquette, nombreMaquettes, SUITE_CODE } = await import("../_shared/code.ts");
  for (const q of ["Cree une interface tres jolies de 3 modells que je choisirai", "Genere 3 maquettes visuels que je choisirais", "Alors donne moi leurs codes de previsualisation je les ouvrirai ailleurs", "Propose-moi deux maquettes de tableau de bord", "design a landing page mockup", "Fais-moi une page d'accueil moderne"]) assertEquals(demandeCreation(q), "maquette", q);
  for (const q of ["Fais une maquette de maison en carton", "Écris une interface TypeScript", "C'est quoi une interface ?", "Crée une image d'un tableau de bord de voiture", "Crée un programme avec une interface graphique en Python", "Rédige le texte de ma page d'accueil", "Crée un objet 3D"]) assert(demandeCreation(q) !== "maquette", q);
  assertEquals(["Genere 3 maquettes", "deux maquettes", "des maquettes", "9 maquettes", "une maquette", "Crée une interface de 3 modèles"].map(nombreMaquettes), [3, 2, 3, 4, 1, 3]);
  assert(estMaquette('```html\n<body data-style="1">') && !estMaquette("```html\n<p>recette</p>"));
  for (const q of ["Le troizieme n’est pas visible", "Tu ma generer que deux fichiers pourtant j’ai demander 3", "il en manque un", "ça ne s'affiche pas"]) assert(SUITE_CODE.test(q), q);
});
