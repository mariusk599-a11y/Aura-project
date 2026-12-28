import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import { Apparence, Brouillon, type Garde, garder, lireFormats, MAX_FORMATS, MAX_VERSIONS, MODELES, Reglages } from "../_shared/formats.ts";

// deno-lint-ignore no-explicit-any
const site = await import("../../../web/src/formats.js") as any;
const b = (cle: string, plus = {}) => Brouillon.parse({ cle, nom: "Essai", id: "orbit", etat: "pret", reglages: { ...site.normaliser({ coins: "ronds" }, "orbit"), ...plus } });

Deno.test("Atelier : la console et le serveur connaissent les mêmes modèles, palettes, réglages et pages", () => {
  for (const f of site.FORMATS) assert(MODELES.includes(f.id), f.id);   // le serveur accepte encore les anciens noms des brouillons gardés
  for (const f of site.FORMATS) assertEquals(Reglages.parse(f.reglages), f.reglages, f.id);
  const base = site.normaliser(null, "infinity");
  for (const p of Object.keys(site.PALETTES)) Reglages.parse({ ...base, palette: p });
  for (const g of site.REGLAGES) for (const [v] of g.choix) Reglages.parse({ ...base, [g.id]: v });
  // Une seule architecture : tous les modèles ont le même menu et les mêmes pages, même un ancien format enregistré autrement.
  for (const f of site.FORMATS) assertEquals([f.reglages.menu, f.reglages.pages], [site.COMMUN.menu, site.COMMUN.pages], f.id);
  assertEquals(site.normaliser({ ...base, menu: "ferme", pages: { ...base.pages, accueil: "orbite" } }, "orbit").pages, site.COMMUN.pages);
});
Deno.test("Atelier : rien d'inattendu ne peut être publié", () => {
  const r = site.normaliser(null, "flux"), v = { id: "flux", nom: "Mon format", reglages: r };
  assertEquals(Apparence.parse(v), v); assertEquals(Apparence.parse("epure+boule"), "epure+boule"); assertEquals(Apparence.parse("infinity"), "infinity");
  for (const x of [{ ...v, id: "inconnu" }, { ...v, script: "x" }, { ...v, nom: "" }, { ...v, reglages: { ...r, couleurs: { clair: { fond: "url(https://x)" }, sombre: {} } } }, { ...v, reglages: { ...r, police: "autre" } }, "a b", "<x>", 3, null]) assert(!Apparence.safeParse(x).success, JSON.stringify(x));
});
Deno.test("Atelier : chaque changement garde l'ancienne version ; un simple nouveau nom n'en crée pas", () => {
  let l: Garde[] = garder([], b("format-01"), "t1"); assertEquals([l.length, l[0].version, l[0].versions.length], [1, 1, 0]);
  l = garder(l, { ...b("format-01"), nom: "Autre" }, "t2"); assertEquals([l[0].nom, l[0].version, l[0].versions.length], ["Autre", 1, 0]);
  l = garder(l, b("format-01", { coins: "droits" }), "t3"); assertEquals([l[0].version, l[0].versions[0].version, (l[0].versions[0].reglages as { coins: string }).coins], [2, 1, "ronds"]);
  // La base range les clés autrement : ce n'est pas un changement.
  const melange = JSON.parse(JSON.stringify(l)); melange[0].reglages = Object.fromEntries(Object.entries(melange[0].reglages).reverse()); assertEquals(garder(melange, b("format-01", { coins: "droits" }), "t4")[0].version, 2);
  for (let i = 0; i < 40; i++) l = garder(l, b("format-01", { coins: i % 2 ? "droits" : "doux" }), `u${i}`); assertEquals(l[0].versions.length, MAX_VERSIONS);
  const plein = Array.from({ length: MAX_FORMATS }, (_, i) => ({ ...l[0], cle: `format-${i + 10}` })); assertThrows(() => garder(plein, b("format-99"), "t"), Error, "déjà");
  assertEquals(lireFormats("abîmé"), []);
});
