import { assert, assertEquals } from "jsr:@std/assert@1";
import { actionsFausses, SANS_IMAGE, calculsFaux, constater, ecartsDemande, estIncomplet, liensInconnus, retirerLien, tableauxFaux } from "../_shared/verificateur.ts";

Deno.test("vérificateur : les égalités justes ne sont jamais reprochées", () => {
  for (const t of ["40 × 13 500 = 540 000 FCFA", "**40 sacs × 13 500 FCFA = 540 000 FCFA**", "25 x 1.500 = 37.500 F CFA", "(15 000 − 13 500) × 40 = 60 000", "100 / 3 = 33,33", "100 ÷ 3 ≈ 33", "15 % × 200 000 = 30 000", "30 / 200 = 15 %", "500 g × 4 = 2 kg", "3 h × 60 = 180 minutes", "12.5 * 4 = 50", "1,234 + 1,000 = 2,234", "2x + 3 = 7", "y × 3 + 4 = 10", "5² + 3 = 28", "a = 3 × 4 + b", "2 × 3 = 6 × 1 = 6", "`2 + 2 = 5`", "```\n2+2 = 5\n```", "https://a.org/?q=2+2=5", "1 200 000 / 1 000 000 = 1,2 million", "200 000 + 18 % = 236 000", "Le 12/03/2026 = lundi", "10 m + 50 cm = 10,5 m", "60 000 - 25 000 = 35 000 - soit un bon mois", "3 + 4 × 2 = 11", "0,1 + 0,2 = 0,3", "2 + 2 = 4."]) assertEquals(calculsFaux(t).map((f) => `${f.expression}=${f.juste}`), [], t);
});
Deno.test("vérificateur : une égalité fausse est trouvée, puis réparée par le calculateur", () => {
  for (const [t, j] of [["40 × 13 500 = 530 000 FCFA", "540 000"], ["Bénéfice : **25 sacs × 1 500 FCFA = 35 500 FCFA**", "37 500"], ["(15 000 − 13 500) × 40 = 6 000", "60 000"], ["100 / 8 = 13,5", "12,5"], ["15 % × 200 000 = 3 000", "30 000"], ["2 + 2 = 5", "4"]]) assertEquals(calculsFaux(t).map((f) => f.juste), [j], t);
  assertEquals(tableauxFaux("| Article | Montant |\n|---|---|\n| Riz | 1000 |\n| Huile | 2000 |\n| Savon | 500 |\n| Total | 4500 |").length, 1);
  assertEquals(tableauxFaux("| Article | Montant |\n|---|---|\n| Riz | 1000 |\n| Huile | 2000 |\n| Savon | 500 |\n| Total | 3500 |"), []);
});
Deno.test("vérificateur : une action annoncée sans preuve est remplacée par la vérité", () => {
  const p = { outils: [] as string[], fichier: false, boutons: true };
  const f = actionsFausses("Bonjour. J'ai créé votre fichier PDF. Bonne journée.", p); assertEquals(f.n, 1); assertEquals(f.texte, "Bonjour. Les boutons **Word** et **PDF** sous ce message vous donnent le fichier. Bonne journée.");
  assertEquals(actionsFausses("J'ai créé votre fichier PDF.", { ...p, fichier: true }).n, 0);
  assert(actionsFausses("Je vous ai envoyé le document par e-mail.", p).texte.startsWith("Je n'ai envoyé aucun message")); assertEquals(actionsFausses("J'ai vérifié sur internet. Le riz se cuit 15 minutes.", p).texte, "Le riz se cuit 15 minutes.");
  assertEquals(actionsFausses("J'ai vérifié sur internet. Oui.", { ...p, outils: ["chercher_web"] }).n, 0);
  for (const t of ["Voici un exemple de lettre : « Je vous ai envoyé un message hier. »", "Voici comment ouvrir un fichier : appuyez dessus.", "Voici trois idées.", "Un PDF est un format de document.", "```\nj'ai créé un fichier\n```"]) assertEquals(actionsFausses(t, p).n, 0, t);
});
Deno.test("vérificateur : liens, nombre demandé, tableau, réponse coupée", () => {
  assertEquals(liensInconnus("Voir [le site](https://www.cepici.gouv.ci/) et https://faux-site.ci/page.", "source https://cepici.gouv.ci"), ["https://faux-site.ci/page"]);
  assertEquals(retirerLien("Voir [la page](https://x.ci/a) ou https://x.ci/a.", "https://x.ci/a"), "Voir la page ou (adresse à vérifier).");
  assertEquals(ecartsDemande("Donne-moi 5 idées de commerce", "1. Riz\n2. Savon\n3. Eau").length, 1); assertEquals(ecartsDemande("Donne-moi 5 idées de commerce", "1. a\n2. b\n3. c\n4. d\n5. e"), []); assertEquals(ecartsDemande("Donne-moi trois conseils", "Un seul paragraphe sans liste."), []);
  assertEquals(ecartsDemande("Compare-les dans un tableau", "Le premier est mieux.").length, 1); assertEquals(ecartsDemande("Compare-les dans un tableau", "| a | b |\n|---|---|\n| 1 | 2 |"), []);
  assertEquals([estIncomplet("ok", false), estIncomplet("```js\na", false), estIncomplet("ok", true)], [false, true, true]);
});

Deno.test("vérificateur : une longue ligne de chiffres ne bloque jamais la réponse", () => {
  const t0 = Date.now(); for (const t of ["1 ".repeat(740) + "=", "1 + ".repeat(370) + "= 3", "( ".repeat(700) + "1 = 2", "12 abc ".repeat(200) + "= 4"]) calculsFaux(t);
  assert(Date.now() - t0 < 1500, `${Date.now() - t0} ms`);
});
Deno.test("vérificateur : une adresse n'est dite absente que si c'est certain", async () => {
  const { lienExiste } = await import("../_shared/liens.ts"), r = (statut: number, ips = ["93.184.216.34"]) => lienExiste("https://un-site-essai.org/a", { resolve: () => Promise.resolve(ips), fetchImpl: ((u: string) => Promise.resolve(String(u).includes("un-site-essai") ? new Response("", { status: statut }) : Response.json({}))) as typeof fetch });
  assertEquals([await r(200), await r(301), await r(404), await r(403), await r(500), await r(200, [])], ["existe", "existe", "absent", "inconnu", "inconnu", "absent"]);
});

Deno.test("vérificateur : écritures réelles (articles libres, heures, unités, équations), aucune accusation à tort", () => {
  for (const t of [
    "soit 1,50 € × (1 + 20 %) = 1,50 € + 0,30 € = 1,80 €",
    "0 - 0 = 0    0 - 1 = 1 avec 1 retenue   1 - 0 = 1   1 - 1 = 0",
    "0 + 0 = 0    0 + 1 = 1                  1 + 0 = 1   1 + 1 = 0 avec 1 retenue",
    "ce serait (1 + 0 + 0 + 0 + 1 + 7) / 6 = 1,5, plutôt que 1,9",
    "soit 1 uma = 1,660 54 × 10−27 kg",
    "est calculé de la manière suivante: 2 x (13 euros/1,30 euro) = 20.",
    "(N = 1 – P2O5 = 0,5 –",
    "le calcul 0,33...+0,66...=1. Surmonter",
    "soit au total : (56+2/3) × 360 = 20 400 milles pour la",
    "33,33 + (10,7 % x 33,33) + (3,3 % x 33,33) = 38 %.",
    "21 % × 760 mmHg = 160 mmHg. La propo",
    "sa demi-vie de 880 × ln 2 = 610 s (un peu plus",
    "(+3)+(−5)=−2, écriture que l'on abrège en 3−5=−2.",
    "(+3)×(+4)=+12  que l'on abrège en 3×4=12",
    "(+7)×(−4)=−28",
    "(−3)+(−5)=−8, écriture que l'on abrège en −3−5=−8, supprimant le",
    "(20000 * 20 %)*((360-5)/360) = 3944,44",
    "(x+2)3−(x−1)3=0.",
    "0 + 1(retenue) = 1   => on pose 1 d",
    "0,25×0,36×0,5=0,045=4,5100=4,5% :",
    "1 + 1 = 10           => on pose 0 e",
    "1 + 1(retenue) = 10  => on pose 0 e",
    "(−30 km/h)/(0,1 s) = −300 (km/h)/s ≈ −83 m/s",
    "1/4 = 0,25",
    "1/4 = 5/20",
    "100 km h−1 × 1 h = 50 km h−1 × 2 h = 10 km h−1 × 10 h = 100 km",
    "100x – x = 45,4545454545... – 0,4545454545",
    "103=10×10×10=1000",
    "120×0,15=18",
    "120×5%=120×0,05=6",
    "13u – 8u = 3,6×5 ;",
    "17/7 = 2,428571428571...(période 42857",
    "2/3 = 0,666...(période 6)",
    "2/5 = 8/20",
    "20000 * 20 % = 4000",
    "56 + 28 = 84 ;",
    "2L2+L1{2x−2x−2y+y−8−16=0x−y=4.",
    "2x - 2 = 4x – 5",
    "2x3+17=41",
    "3 × 3 = 6 × 1,5",
    "30=7×1+23,30=7×2+16,30=7×3+9.",
    "0,36981981... = 36945/99900 = 821/2220",
    "36×100=30×N soit N=36×100/30",
    "5 × Fe2+ = 5 × [Fe3+ + e−]",
    "750÷3 = 250 ;  250 × 2 = 500. Donc 2⁄3 de 750 = 500",
    "Table de 7 : 7 × 8 = 56, 7 × 9 = 63",
    "2^10 = 1024 et 2^3 + 1 = 9",
    "IMC = 70 / (1,75 × 1,75) = 22,9",
    "70 ÷ 1,75² = 22,86",
    "Prix TTC = 10 000 × 1,18 = 11 800 FCFA",
    "10 000 FCFA + 18 % = 11 800 FCFA",
    "15 000 − 10 % = 13 500",
    "100 000 × (1 + 0,05)^3 = 115 762,50",
    "9 h 30 + 45 min = 10 h 15",
    "2 semaines × 7 jours = 14 jours",
    "3 personnes × 2 000 F × 5 jours = 30 000 F",
    "12 mois × 25 000 FCFA/mois = 300 000 FCFA/an",
    "500 000 FCFA ÷ 655,957 = 762,25 €",
    "500 000 / 655,957 ≈ 762 €",
    "1 000 m² × 2 = 2 000 m²",
    "60 kg / 25 kg = 2,4 soit 3 sacs",
    "45 % + 55 % = 100 %",
    "14h00 - 12h30 = 1h30",
    "1,5 million + 500 000 = 2 millions",
    "Score : 3 - 2 = victoire",
    "Étape 1/3 = 1 heure",
    "Dose : 500 mg x 3 = 1,5 g par jour",
    "There are (300/3) x 2 = 100 x 2 = 200 cows",
    "75% * 80% * 40% = 24%", "60% * 50% = 30%", "45 % + 55 % = 100 %",
    "we get 9s + 13 = 130",
    "9 teaspoons / 21 teaspoons * 100% = 42.857, which rounds down to 43%",
    "$1 / 2 = 50 cents",
    "3*30 = 30 + M trees", "38 -32 = 32 + x – 32",
    "240 students – (40 + 84 + 100) = 240 students – 224 students = 16 students",
    "$15/$10 x 100% = 150%", "$9 / $27 * 100% = 33.333%", "1/4 cup + 1 and 1/4 cup = 1.5 cups", "0900-0130 = 0730 hours",
    "50 stickers / 3 friends = 16 stickers", "2400 / 200 = 12 200-kilobyte videos", "25 / 1/3 = 75 total",
    "20 minutes / 240 minutes = 8.333...%",
    "12 kittens / 18 cats * 100% = 66.666...%",
  ]) assertEquals(calculsFaux(t).map((f) => `${f.expression}=${f.juste}`), [], t);
});

Deno.test("vérificateur : une réponse complète ne fait pas appeler un modèle pour rien", async () => {
  const { pointsOublies } = await import("../_shared/noyau.ts"), rep = "**Bénéfice** : 35 150 F.\n\n1. **Négocier les achats** : cherchez un prix inférieur.\n2. **Optimiser le transport** : regroupez.\n3. **Suivre les marges** : un tableau.";
  const plan = (points: string[]) => ({ points, calculs: [{ nom: "bénéfice", operation: "37 * (13750 - 12300) - 18500", resultat: 35150 }] }) as unknown as Parameters<typeof pointsOublies>[0];
  assertEquals(pointsOublies(plan(["Calculer le bénéfice net de la vente", "Fournir trois conseils pratiques"]), rep), []);
  assertEquals(pointsOublies(plan(["Calculer le bénéfice net", "Expliquer la déclaration fiscale obligatoire"]), rep), ["Expliquer la déclaration fiscale obligatoire"]);
});

Deno.test("noyau : « donne-moi 3 conseils » n'est pas un point oublié quand les conseils sont là ; un vrai sujet absent l'est", async () => {
  const { comprendreDemande } = await import("../_shared/intention.ts"), { planDeCore, pointsOublies } = await import("../_shared/noyau.ts");
  const m = "Je vends 37 sacs de riz à 13 750 F et je les ai achetés 12 300 F pièce, transport 18 500 F. Quel est mon bénéfice ? Donne-moi aussi 3 conseils.", p = planDeCore(comprendreDemande(m), [{ nom: "bénéfice", operation: "37*(13750-12300)-18500", resultat: 35150 }], 1);
  const r = "**Bénéfice** : 35 150 F.\n\n1. **Négocier** : comparez les fournisseurs.\n2. **Transport** : groupez les trajets.\n3. **Suivi** : notez chaque vente.";
  assertEquals(p.points.length, 2); assertEquals(pointsOublies(p, r), []);
  assertEquals(pointsOublies({ ...p, points: [...p.points, "Explique la fiscalité des boutiques"] }, r).length, 1);
});

Deno.test("part d'un total : 18 500 F ne font pas 13 % de 508 750 F", () => {
  const dit = "Je vends 37 sacs de riz à 13 750 F et je les ai achetés 12 300 F pièce, transport 18 500 F. Quel est mon bénéfice ?";
  const parts = (t: string, d = dit) => constater(t, { dit: d }).filter((i) => i.type === "calculation_error").map((i) => `${i.original_value}>${i.verified_value}${i.sure ? "" : "?"}`);
  assertEquals(parts("2. **Optimisez le transport** : le coût de 18\u202f500 F représente environ 13\u202f% du chiffre d’affaires total."), ["13>3,6"]);
  assertEquals(parts("Le coût de **18 500 F** représente **13 %** de votre chiffre d'affaires."), ["13>3,6"]);
  assertEquals(parts("Chiffre d'affaires : 508 750 F. Le transport, 18 500 F, représente 36 % du chiffre d'affaires."), ["36>3,6"]);
  for (const t of ["Le transport de 18 500 F représente environ 4 % du chiffre d'affaires.", "18 500 F représentent 3,6 % du chiffre d'affaires.", "18 500 F représentent 34 % du chiffre d'affaires mensuel.", "18 500 F représentent 13 % du budget.", "Le transport représente 13 % du chiffre d'affaires dans ce secteur.", "18 500 F représentent 13 % du bénéfice."]) assertEquals(parts(t), [], t);
  assertEquals(parts("18 500 F représentent 13 % du chiffre d'affaires.", "Je vends 10 sacs de riz à 500 F et je vends 3 bidons d'huile à 900 F."), []);
});
Deno.test("calcul avec une inconnue : jamais « corrigé », quel que soit le tiret ; un vrai calcul faux l'est toujours", async () => {
  const { calculsFaux } = await import("../_shared/verificateur.ts");
  for (const t of ["il atteint 12 m (n‑1 + 4 = 12).", "(n-1 + 4 = 12)", "(n – 1 + 4 = 12)", "x − 1 + 4 = 12", "n ‑ 1 + 4 = 12"]) assertEquals(calculsFaux(t), [], t);
  for (const t of ["Au total 1 + 4 = 12", "Budget – 1 + 4 = 12", "Total : 25 × 400 = 9 000"]) assertEquals(calculsFaux(t).length, 1, t);
});

Deno.test("« le logo est prêt » sans image : Aura dit la vérité", () => {
  const p = { outils: [], fichier: false, boutons: false };
  for (const t of ["Je vais créer le logo Kornex maintenant, en noir et blanc. \nLe logo est prêt, je te l'enverrai tout de suite.", "Voici ton logo Kornex minimaliste, en noir et blanc. Il est prêt à être utilisé.", "Voici le logo Kornex minimaliste :\n\n![Logo](/generated/logo_v2.png)"]) {
    const r = actionsFausses(t, p);
    if (!r.n || r.texte.split(SANS_IMAGE).length !== 2 || /prêt|generated|enverrai|voici/i.test(r.texte)) throw new Error(r.texte);
  }
  const s = actionsFausses("Je suis désolée, j’ai mal indiqué mes possibilités. Voici un schéma simple montrant le rôle du microprocesseur et de la carte graphique ainsi que leurs échanges avec la mémoire.", p);
  if (s.n !== 1 || !s.texte.includes(SANS_IMAGE) || /voici/i.test(s.texte)) throw new Error(s.texte);
  for (const t of ["Voici un schéma simple.\n\nProcesseur → Mémoire → Carte graphique", "Voici le schéma à suivre : ouvrez le menu, puis validez.", "Voici un schéma simple.\n\n- Processeur\n- Mémoire", "Voici un schéma.\n\n```mermaid\ngraph LR; A-->B\n```", "Un schéma aide à comprendre."]) if (actionsFausses(t, p).n) throw new Error(`à tort : ${t}`);
  if (!/ne reviendrai pas/.test(actionsFausses("Je te tiens au courant dès que c'est prêt.", p).texte)) throw new Error("promesse");
  for (const t of ["Voici le logo :\n\n![Logo](aura-file:a/b.jpg)", "Voici le logo en SVG :\n\n```svg\n<svg/>\n```", "Le logo d'une entreprise doit être simple.", "Voici l'image que je retiens : une mer calme.", "Quel style veux-tu pour le logo ?"]) if (actionsFausses(t, p).n) throw new Error(`à tort : ${t}`);
});

import { excusesNeutres, webNie } from "../_shared/verificateur.ts";
import { secoursSens, secoursSujets } from "../_shared/photos.ts";
Deno.test("échange du 27/12 sur l'Élysée : fausse étiquette d'image, vraies images du net, excuses neutres", () => {
  const vrai = (c: unknown, m: string) => { if (!c) throw new Error(m); };
  const r = actionsFausses("Voilà.\n\n[Image générée : Vue de façade du Palais de l'Élysée, ciel clair]\n\nDites-moi.", {} as never);
  vrai(r.n === 1 && !/Image générée/.test(r.texte) && /pas encore créé/.test(r.texte), r.texte);
  for (const t of ["![Photo](aura-file:u/c/a.png)\n[Image générée : le lion]", "[Voir l'image](https://exemple.org/a.png)", "[Insérer votre logo ici]"]) vrai(actionsFausses(t, {} as never).n === 0, t);
  const q = "Non je ne souhaite pas que tu cree mais que tu teouve les vrais images depuis le  net et que tu me les envoie", fil = [{ role: "user", content: "montre moi une image de l'Élysée" }, { role: "assistant", content: "Je la crée ?" }];
  vrai(secoursSens(q) === "trouver" && secoursSujets(q, fil)[0]?.nom === "Élysée", JSON.stringify(secoursSujets(q, fil)));
  for (const n of ["ces images depuis le net sont floues", "une image vaut mille mots", "merci pour les images"]) vrai(secoursSens(n) === "autre", n);
  vrai(webNie("Je ne peux pas récupérer ou transmettre des images réelles depuis Internet."), "négation vue");
  vrai(excusesNeutres("Je suis sincèrement désolée pour la confusion.") === "Toutes mes excuses pour la confusion." && excusesNeutres("Je suis désolée d'apprendre ce décès.").includes("désolée"), "excuses");
});
import { IMAGE_REQUEST } from "../_shared/images.ts";
import { trouverPhoto } from "../_shared/photos.ts";
Deno.test("« pas que tu crées, trouve les vraies » n'est pas une création ; forme réelle des réponses de l'encyclopédie (relevée le 27/12)", async () => {
  for (const q of ["Non je ne souhaite pas que tu cree mais que tu teouve les vrais images depuis le  net", "ne crée pas d'image, montre une vraie photo", "pas de dessin inventé, trouve une image réelle"]) if (IMAGE_REQUEST.test(q)) throw new Error(q);
  for (const q of ["crée une image réaliste d'un lion", "Pourquoi pas ? Dessine une image du lion", "génère une photo, n'ajoute pas de texte", "ce n'est pas joli, crée une autre image"]) if (!IMAGE_REQUEST.test(q)) throw new Error(q);
  const jpg = new Uint8Array(2000); jpg[0] = 0xff; jpg[1] = 0xd8;
  const vus: string[] = [], f = ((u: string) => { vus.push(new URL(u).host); return Promise.resolve(u.includes("thumb.wikimedia") ? new Response(jpg) : Response.json(u.includes("commons") ? { query: { pages: [{ imageinfo: [{ mime: "image/jpeg", thumburl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/E_%28c%29.jpg/1280px-E.jpg?utm_source=commons", descriptionurl: "https://commons.wikimedia.org/wiki/File:E_(c).jpg", extmetadata: { LicenseShortName: { value: "Public domain" } } }] }] } } : { query: { pages: [{ title: "Palais de l'Élysée", index: 1, pageimage: "E_(c).jpg" }] } })); }) as unknown as typeof fetch;
  const p = await trouverPhoto({ nom: "Palais de l'Élysée", recherche: "Elysee Palace", precis: true }, { fetchImpl: f });
  if (p?.source !== "Wikimedia Commons" || !vus.includes("thumb.wikimedia.org")) throw new Error(JSON.stringify([vus, p?.page]));
});
Deno.test("une adresse d'image inventée ne reste pas ; celle que la personne a donnée, oui", () => {
  const r = actionsFausses("Voici une image de ce périphérique :\n\n![](https://cdn.pixabay.com/photo/2020/01/31/16/51/gpu-4808159_1280.jpg)\n[image]\n\nEst-ce cela ?", { demande: "une carte graphique" } as never);
  if (r.n < 1 || /pixabay|\[image\]/.test(r.texte)) throw new Error(r.texte);
  const u = "https://exemple.org/a.png"; if (!actionsFausses(`![a](${u})`, { demande: `affiche ${u}` } as never).texte.includes(u)) throw new Error("donnée");
});
