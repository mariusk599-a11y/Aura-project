// Une conversation ne lance aucune recherche ; une vraie question garde ses sources (erreur vue le 24/12/2026).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { TITULAIRE } from "../_shared/prudence.ts";
import { wikipediaLookup } from "../_shared/savoir.ts";
import { actualiteUtile, chercherDabord, fautChercher, sujetDuFil, sourcesUtiles, sujetNomme, sujetSeul, affirmation, aVerifier, aveuIgnorance, parleDeRecherche, rechercheDuFil, relanceRecherche, sujetAVerifier, surLeSujet } from "../_shared/recherche.ts";
import { faitPrecis } from "../aura-fiches/fiches.ts";

const CONVERSATION = ["peux tu relevé un defis ?", "Peux-tu relever un défi ?", "J'ai un défi pour toi", "On joue ?", "tu aimes la musique ?", "Tu m'entends ?", "Est-ce que tu es là ?", "Peux-tu m'aider ?", "Tu connais une blague ?", "raconte une blague", "Raconte-moi une blague", "je suis fatigué ce soir", "tu peux garder un secret ?", "on parle de mon projet", "je cherche une idée de cadeau", "tu as une bonne mémoire", "je suis en colère contre mon patron", "tu préfères quel plat ?", "Je m'appelle Marius", "Moi c'est Marius Kone", "Aura, tu fais quoi ce soir ?", "tu penses quoi de l'amour ?", "Donne-moi ton avis", "je m'ennuie", "Ça te dit de discuter ?", "Pouvez-vous m'aider ?", "Tu dors parfois ?", "J'ai une question", "mon fils ne m'écoute plus", "tu peux être plus gentille ?"];
const QUESTIONS = ["Quels sont les défis de Xi Jinping ?", "Quels sont les défis de l'économie chinoise ?", "Peux-tu m'expliquer la photosynthèse ?", "Tu sais comment fonctionne un volcan ?", "Qui a inventé le jeu d'échecs ?", "Tu peux me parler de la révolution française ?", "photosynthèse", "Pourquoi le ciel est bleu ?", "Tu penses quoi du match de Didier Drogba ?", "Je veux savoir pourquoi la mer est salée", "Tu connais la CEDEAO ?", "C'est quoi l'inflation ?", "Est-ce que tu peux me dire quand tombe le ramadan ?", "What is photosynthesis?", "Je veux apprendre la comptabilité"];

Deno.test("conversation : aucune recherche", () => { const f = CONVERSATION.filter((m) => fautChercher(m, { forte: faitPrecis(m) })); assertEquals(f, []); });
Deno.test("vraies questions : la recherche reste active", () => { const f = QUESTIONS.filter((m) => !fautChercher(m, { forte: faitPrecis(m) })); assertEquals(f, []); });
Deno.test("un prénom donné en réponse à Aura n'est pas cherché ; un sujet en cours l'est", () => {
  assert(!fautChercher("marius", { avant: { aura: "Comment t'appelles-tu ?", personne: "salut, tu vas bien ?" } }));
  assert(fautChercher("Le Nigeria", { avant: { aura: "De quel pays ?", personne: "Quelle est la monnaie du pays ?" } }));
});
Deno.test("actualités : un mot banal en commun ne suffit plus", () => {
  const xi = "Hostilité américaine, 4e mandat, économie : les défis de Xi Jinping en 2027";
  assert(!actualiteUtile("Quels défis relever cette année ?", xi)); assert(!actualiteUtile("comment gérer un projet", "Projet Makoré : 63 % des activités réalisées"));
  assert(actualiteUtile("Que devient Xi Jinping ?", xi)); assert(actualiteUtile("Et pour la CEDEAO ?", "Sommet de la CEDEAO à Abuja"));
});
Deno.test("sources : montrées seulement quand elles servent", () => {
  for (const q of ["Explique la photosynthèse", "https://exemple.com/", "Donne-moi des idées de repas", "Pourquoi la mer est salée ?"]) assert(!sourcesUtiles(q, false), q);
  for (const q of ["Donne-moi tes sources", "Prépare un exposé sur le climat", "D'où tu tiens ça ?"]) assert(sourcesUtiles(q, false), q);
  assert(sourcesUtiles("Renouveler mon passeport", true));
});

Deno.test("un sujet nommé sans majuscule est cherché (« Connais tu eranov ? », 25/12/2026)", () => {
  for (const m of ["Connais tu eranov ?", "tu connais atinkou", "as-tu entendu parler de ma2e ?", "c'est quoi la mutuelle ma2e", "qui est drogba"]) assert(sujetNomme(m) && fautChercher(m), m);
  for (const m of ["tu me connais ?", "tu connais mon nom ?", "Tu connais une blague ?", "c'est qui moi ?", "tu connais bien", "Connais-tu quelqu'un ?", "salut", "c'est quoi ton nom ?"]) assertEquals(sujetNomme(m), null, m);
});
Deno.test("nom mal tapé : l'article au titre voisin est retrouvé, un titre éloigné est refusé", async () => {
  const faux = (titres: string[]) => ((u: string | URL | Request) => Promise.resolve(Response.json(String(u).includes("opensearch") ? ["eranov", titres] : String(u).includes("/summary/") ? { title: titres[0], extract: "Groupe industriel panafricain." } : { query: { search: [] } }))) as typeof fetch;
  assertEquals((await wikipediaLookup("Connais tu eranov ?", ["eranov"], { fetchImpl: faux(["Eranove", "Eran Zahavi"]) }))?.title, "Eranove");
  assertEquals(await wikipediaLookup("Connais tu eranov ?", ["eranov"], { fetchImpl: faux(["Eran Zahavi"]) }), null);
});
Deno.test("qui occupe un poste : toujours cherché, jamais de mémoire (CIE, 25/12/2026)", () => {
  for (const m of ["qui est le directeur général de la CIE en Côte d'Ivoire ?", "Qui dirige la SODECI ?", "comment s'appelle le ministre de la santé", "le nom du DG de MA2E", "c'est qui le patron d'Orange CI"]) assert(TITULAIRE.test(m) && fautChercher(m), m);
  for (const m of ["qui est Drogba ?", "Comment devenir directeur ?", "écris une lettre au directeur général", "quel est le rôle d'un ministre ?"]) assert(!TITULAIRE.test(m), m);
});

Deno.test("la recherche a lieu dès la première question, sans attendre un reproche", () => {
  for (const m of ["Est-ce que tu connais eranov ?", "Quel métier rapporte le plus d'argent ?", "Quelle est la meilleure filière en IA au Canada ?", "Mon diplôme de DUT est-il valable au Canada ?", "La prise de pouvoir de 2010 à 2011 en Côte d'Ivoire", "vfs c'est quoi ?", "Dis-moi tout ce que tu sais de lui", "Combien de temps pour le dépôt des dossiers ?"]) assert(chercherDabord(m), m);
  for (const m of [...CONVERSATION, "Que sais-tu de moi ?", "Que sais-tu faire ?", "Trouve le slogan qu'il faut pour le logo", "Crée une image de la meilleure voiture", "Écris une lettre à mon école", "Pourquoi tu ne peux pas ?", "Non c'est quoi ?", "Bien, tu deviens meilleur de jour en jour", "Je veux de meilleurs modèles de CV"]) assert(!chercherDabord(m), m);
  assertEquals(sujetDuFil("Que sais-tu de lui ?", ["Bonjour", "Parlons de Didier Drogba", "Que sais-tu de lui ?"]), "Parlons de Didier Drogba"); assertEquals(sujetDuFil("Que sais-tu de lui ?", ["Bonjour"]), "Que sais-tu de lui ?");
});
Deno.test("« Connais tu atinkou ? » : le nom seul est cherché, sans la question d'avant (28/12/2026)", () => {
  for (const [m, s] of [["Connais tu atinkou ?", "atinkou"], ["connais-tu atinkou", "atinkou"], ["Atinkou tu connais ?", "Atinkou"], ["c'est quoi atinkou ?", "atinkou"], ["qui est drogba", "drogba"], ["Connais tu la centrale atinkou ?", "centrale atinkou"], ["Est-ce que tu connais eranov stp ?", "eranov"]]) { assert(chercherDabord(m), m); assertEquals(sujetSeul(m), s, m); }
  for (const m of ["Connais-tu son président ?", "Connais-tu Drogba ? Quel âge a-t-il ?", "Tu connais une blague ?", "Alors tu connais ?", "Est-ce que tu connais bien ?", "c'est quoi la photosynthèse", "Aura tu connais ?"]) assert(sujetSeul(m) === null || m.includes("photo"), m);
  for (const m of ["c'est quoi la photosynthèse", "c'est quoi un verbe", "Connais-tu une blague ?", "Connais-tu mon nom ?", "Connais-tu des jeux ?"]) assert(!chercherDabord(m), m);
});
Deno.test("une suite courte reprend le sujet du fil (28/12/2026)", () => {
  const q = ["Salut mec", "Pas mal", "Tu connais combien de centrale en cote d’ivoire ?"];
  for (const m of ["Cite les", "cite-les stp", "Donne la liste", "Lesquelles ?", "C’est toute les centrales que tu connais ?"]) { assertEquals(aVerifier(m, true, [...q, m]), "fait", m); assertEquals(sujetAVerifier(m, "fait", [...q, m]), "liste centrale cote ivoire", m); }
  assertEquals(aVerifier("Cite les", true, ["Donne-moi des idées de cadeaux", "Cite les"]), null);
  const r = rechercheDuFil("Non celui de jacqueville", ["Connais tu atinkou ?", "Centrale thermique atinkou ciprel 5"])!; for (const x of ["atinkou", "ciprel", "jacqueville"]) assert(r.includes(x), r);
  assertEquals(rechercheDuFil("Centrale thermique atinkou ciprel 5", q), "Centrale thermique atinkou ciprel 5");
  for (const m of ["Tu connais mon frère ?", "Écris une lettre à mon école", "je suis fatigué"]) assertEquals(rechercheDuFil(m, q), null, m);
  assert(!surLeSujet("atinkou centrale thermique ciprel 5 jacqueville", { title: "Banque centrale", content: "Une banque centrale." }) && surLeSujet("atinkou centrale thermique ciprel 5 jacqueville", { title: "Atinkou", content: "La centrale thermique de Jacqueville." }));
});
Deno.test("aveu d'ignorance : reconnu, sans confondre avec une réponse ordinaire", () => {
  for (const m of ["Je ne connais pas de centrale électrique nommée « Atinkou ».", "Je ne trouve pas d’information vérifiée sur une centrale.", "Je n'ai pas trouvé d'informations sur ce sujet.", "Je n’ai aucune information à ce sujet.", "I don't know this company."]) assert(aveuIgnorance(m), m);
  for (const m of ["Atinkou est une centrale à gaz.", "Je connais bien ce sujet.", "Si vous ne trouvez pas la page, revenez à l'accueil.", "Je ne peux pas passer d'appel."]) assert(!aveuIgnorance(m), m);
});
Deno.test("parler de la recherche n'est pas une question à chercher", () => {
  for (const m of ["Comment activer ton moteurs de recherche ?", "Tu devrais pourtant utiliser le moteur de recherche", "Où fais-tu tes recherches ?", "tu dois faire des recherches sur internet", "tu dois approfondir tes recherche dessus"]) { assert(parleDeRecherche(m) && !fautChercher(m, { forte: true }), m); }
  assert(relanceRecherche("tu dois faire des recherches sur internet") && !relanceRecherche("Comment activer ton moteur de recherche ?"));
  for (const m of ["Peux-tu faire des recherches sur le cacao ?", "Tu peux chercher les prix du riz ?", "Quel est le meilleur moteur de recherche ?", "Crée-moi un moteur de recherche pour ton site", "Tu peux faire une recherche sur internet sur le cacao ?"]) assert(!parleDeRecherche(m), m);
  assert(chercherDabord("Cherche sur internet : atinkou")); assertEquals(sujetSeul("Cherche sur internet : atinkou"), "atinkou"); assertEquals(sujetSeul("fais des recherches sur internet sur le prix du cacao"), "le prix du cacao");
});

Deno.test("une information à contrôler est cherchée, avec ses propres mots", () => {
  for (const [m, x] of [["Vérifie si cette information est vraie : le café est mauvais pour le cœur", "le café est mauvais pour le cœur"], ["Peux-tu vérifier cette info : « la tour Eiffel mesure 330 mètres »", "la tour Eiffel mesure 330 mètres"], ["Est-ce vrai que les requins ne dorment jamais ?", "les requins ne dorment jamais"], ["c'est vrai qu'on utilise 10 % du cerveau ?", "on utilise 10 % du cerveau"], ["Is it true that bats are blind?", "bats are blind"]]) { assertEquals(affirmation(m), x, m); assertEquals(aVerifier(m, false), "fait", m); assertEquals(sujetAVerifier(m, "fait", [m]), x, m); }
  for (const m of ["Vérifie mon texte : les enfants jouent dehors", "C'est vrai que je suis fatigué ce soir", "Vérifie cette information : mon numéro de compte est le bon", "Vérifie si cette information est vraie : [information]"]) assertEquals(aVerifier(m, false), null, m);
});

Deno.test("un mot peu connu est cherché sur internet, jamais deviné (« kpoclé », 29/12/2026)", () => {
  const fil = ["Pkoclé en côte d’ivoire", "Ne coupe pas le mot faitvma recherche sur le mot complet", "Fille de joi c’est ca une kpoclé en côte d’ivoire", "Non cela designe une prostitué", "Ces un termes utilisé en nouchi et faut aujourd’hui parti des termes familiers"];
  for (const m of [fil[0], fil[2], "kpoclé ça veut dire quoi ?", "Que signifie enjailler en nouchi ?", "vas sur internet et cherche le prix du cacao"]) assert(chercherDabord(m), m);
  for (const m of [fil[3], fil[4], "Tu devais juste faire tes recherche sur internet pour avoir ce resultat comme gemini", "Non pour tes recherches vas au dela du local et vas sur internet", "fait ma recherche sur le mot complet"]) {
    const avant = [...fil.slice(0, fil.includes(m) ? fil.indexOf(m) : 5), m], v = aVerifier(m, true, avant); assertEquals(v, "doute", m);
    const s = sujetAVerifier(m, v, avant); assert(/kpoclé/i.test(s) || avant.length < 4 && /pkoclé/i.test(s), `${m} → ${s}`); assert(!/internet|gemini|recherche|familiers/i.test(s), s);
  }
  assert(/nouchi/.test(sujetAVerifier("vas sur internet", "doute", [...fil, "vas sur internet"])));
  assert(aveuIgnorance("Je n’ai trouvé aucune information fiable sur le terme « pkoclé »."));
  for (const m of ["J'habite en Côte d'Ivoire", "Écris une lettre à la mairie en France", "Bonjour", "c'est bien", "Fais une image en ligne claire", "il est gentil", "Une blague en Côte d'Ivoire"]) assert(!chercherDabord(m) && aVerifier(m, true, ["Parle-moi de Dakar", m]) === null, m);
});
