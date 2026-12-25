// Une conversation ne lance aucune recherche ; une vraie question garde ses sources (erreur vue le 24/12/2026).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { actualiteUtile, fautChercher, sourcesUtiles } from "../_shared/recherche.ts";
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
