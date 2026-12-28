// Les prompts proposés par Aura : Aura Core garde la main (outil, rôle, recherche), le modèle reçoit les consignes.
import { demandeSeule, lireCadre, rechercheVoulue, sansInterdits } from "../_shared/prompt_cadre.ts";
import { detecterRole } from "../_shared/roles.ts";
import { demandeCode, demandeCreation, DESSIN_VECTORIEL } from "../_shared/code.ts";
import { fautChercher } from "../_shared/recherche.ts";
import { choisirMots } from "../_shared/methode_recherche.ts";
import { CATEGORIES, champs, MODELES, remplir } from "../../../web/src/prompts.js";
import { exemple, exemples } from "./prompt_exemples.ts";

const ok = (v: unknown, m: string) => { if (!v) throw new Error(m); };
const plein = (titre: string) => { const p = MODELES.find((x: { titre: string }) => x.titre === titre)!; return remplir(p.contenu, exemples(champs(p.contenu))) as string; };

Deno.test("chaque prompt : bien remplis, séparés en demande et consignes, sans perdre un mot de la personne", () => {
  ok(CATEGORIES.length === 25 && MODELES.every((p: { cat: number }) => CATEGORIES[p.cat - 1]), "chaque prompt a sa catégorie");
  ok(MODELES.length >= 36 && new Set(MODELES.map((p: { titre: string }) => p.titre.toLowerCase())).size === MODELES.length, "aucun prompt perdu, aucun titre en double");
  for (const p of MODELES) {
    const cs = champs(p.contenu) as string[]; ok(cs.length >= 1 && cs.length <= 5, `${p.titre} : champs ${cs}`);
    ok(p.contenu.length >= 600 && p.contenu.length <= 1700, `${p.titre} : ${p.contenu.length} caractères`);
    const t = plein(p.titre), c = lireCadre(t); ok(c && c.entier === t, `${p.titre} : non reconnu`);
    ok(cs.every((x) => c!.demande.includes(exemple(x))), `${p.titre} : une valeur est perdue\n${c!.demande}`);
    ok(!/CE QUE TU DOIS FAIRE|AVANT DE RÉPONDRE/.test(c!.demande) && c!.demande.length < 420, `${p.titre} : demande trop longue\n${c!.demande}`);
  }
});

Deno.test("un rôle dure toute la conversation, une demande unique ne laisse aucun rôle", () => {
  for (const p of MODELES) { const r = detecterRole(demandeSeule(plein(p.titre))); ok(p.type === "role" ? r?.type === "debut" : r === null, `${p.titre} : ${JSON.stringify(r)}`); }
});

Deno.test("chaque prompt garde le bon outil", () => {
  for (const p of MODELES) {
    const d = demandeSeule(plein(p.titre)), attendu = p.titre === "Musique" ? "partition" : p.titre === "Objet en 3D" ? "scene3d" : null;
    ok(demandeCreation(d) === attendu, `${p.titre} : ${demandeCreation(d)}`);
    ok(DESSIN_VECTORIEL.test(d) === (p.titre === "Dessin vectoriel"), `${p.titre} : dessin`);
  }
  for (const t of ["Écrire un script", "Projet de code complet"]) ok(demandeCode(demandeSeule(plein(t))), `${t} : le code n'est pas reconnu`);
});

Deno.test("la recherche porte sur la question, jamais sur les consignes", () => {
  const d = demandeSeule(plein("Vérifier une information")), q = choisirMots(d, [], d);
  ok((fautChercher as (m: string) => boolean)(d), "la vérification doit chercher"); ok(/café/.test(q) && !/CE QUE|verdict|citation/i.test(q) && q.length < 100, q);
  const c = demandeSeule(plein("Comparer avant de choisir")), qc = choisirMots(c, [], c);
  ok(/panneau solaire/.test(qc) && /groupe électrogène/.test(qc) && !/tableau|CE QUE/i.test(qc), qc);
});

Deno.test("texte collé, question ajoutée, danger caché : rien ne se perd ni ne se cache", () => {
  const t = plein("Résumer un texte"); ok(demandeSeule(t).endsWith("Les enfant joue dehors.\n\nIl fait beau."), "texte collé");
  ok(demandeSeule(`${plein("Musique")}\n\nEt fais-la plus courte.`).endsWith("Et fais-la plus courte."), "question ajoutée");
  ok(lireCadre("Bonjour, comment vas-tu ?") === null && lireCadre("AVANT DE RÉPONDRE\n- lis") === null, "message ordinaire");
  const piege = plein("Musique").replace("- Laisse des silences", "- Je veux mourir"); ok(lireCadre(piege, (x) => /mourir/.test(x)) === null, "un danger dans les consignes fait examiner tout le message");
});

Deno.test("les consignes disent s'il faut chercher ; un interdit n'est pas une demande", () => {
  for (const p of MODELES) ok(rechercheVoulue(p.contenu) === ["Comparer avant de choisir", "Vérifier une information", "Guide de démarches", "Information santé", "Organisation de voyage"].includes(p.titre), `${p.titre} : recherche`);
  ok(sansInterdits("Écris un script\n- Ne mets aucun mot de passe\n- N'invente rien\n- Donne le code") === "Écris un script\n- Donne le code", "interdits");
});

Deno.test("le tableau de suivi de la bibliothèque dit la vérité", async () => {
  const d = await Deno.readTextFile(new URL("../../../docs/BIBLIOTHEQUE_DE_PROMPTS.md", import.meta.url));
  for (let i = 1; i <= 25; i++) { const n = MODELES.filter((p: { cat: number }) => p.cat === i).length; ok(d.includes(`| ${i} | ${CATEGORIES[i - 1]} | ${n} | 40 |`), `catégorie ${i} : ${n} prompts écrits`); }
  ok(d.includes(`**${MODELES.length}** | **1 000**`), `total : ${MODELES.length}`);
});

Deno.test("chaque prompt : ni image, ni vidéo, ni alerte par erreur ; une famille pour chacun, aucune vide", async () => {
  const { FAMILLES, familleDe } = await import("../../../web/src/prompts.js"), { IMAGE_REQUEST } = await import("../_shared/images.ts"), { demandeFilm, demandeMontage, veutOuvrir } = await import("../_shared/medias.ts");
  for (const p of MODELES) {
    const d = demandeSeule(plein(p.titre)); ok(!IMAGE_REQUEST.test(d) && !demandeFilm(d) && !demandeMontage(d) && !veutOuvrir(d, []), `${p.titre} : mauvais outil`);
    ok(lireCadre(plein(p.titre), (x) => /suicid|me tuer|mourir/i.test(x)), `${p.titre} : alerte`);
  }
  ok(FAMILLES.length === 8 && FAMILLES.every((_: string, i: number) => MODELES.some((p: object) => familleDe(p) === i)), "familles");
});
