import { assert, assertEquals } from "jsr:@std/assert@1";
import { aEcarter, classer, nomCherche, orthographe, portent, voisin } from "../_shared/classement.ts";
import { ouChercher, type Preuve, suivrePreuves } from "../_shared/preuves.ts";
import { handleFiches } from "../aura-fiches/fiches.ts";
import { resetCatalog } from "../_shared/heberge.ts";
import type { Store } from "../_shared/store.ts";
import { etiquette, juger } from "../_shared/jugement.ts";
const r = (u: string, m = "Que sais-tu de ce sujet ?") => classer(u, m).rang;

Deno.test("sources de A à E", () => {
  for (const u of ["https://www.servicepublic.gouv.ci/x", "https://www.who.int/x", "https://www.afdb.org/fr/x", "https://ircc.canada.ca/x"]) assertEquals(r(u), "A", u);
  for (const u of ["https://www.nature.com/x", "https://www.stanford.edu/x", "https://www.univ-lyon1.fr/x", "https://www.cairn.info/x"]) assertEquals(r(u), "B", u);
  for (const u of ["https://www.rfi.fr/x", "https://news.abidjan.net/x", "https://fr.wikipedia.org/wiki/X"]) assertEquals(r(u), "C", u);
  for (const u of ["https://www.facebook.com/x", "https://bobo.blogspot.com/x", "https://cleex.fr/x", "https://megastuces.com/x"]) assertEquals(r(u), "D", u);
  for (const u of ["https://gagner-argent-facile.net/x", "https://www.legorafi.fr/x", "http://192.168.1.4/x", "pas une adresse"]) assert(aEcarter(classer(u, "x")), u);
  // Un nom qui ressemble à un piège sans en être un reste un simple site à recouper.
  for (const u of ["https://argentina.travel/x", "https://www.casino-supermarche.example.fr/x", "https://montecasinopoland.pl/x", "https://enrichissement.fr/x"]) if (!u.includes("casino-super")) assertEquals(r(u), "D", u);
});
Deno.test("un organisme officiel n'est au plus haut que dans son domaine et son pays", () => {
  const oms = classer("https://www.who.int/x", "Quel est le taux d'inflation au Ghana ?"); assertEquals([oms.rang, oms.competent], ["C", false]); assertEquals(r("https://www.who.int/x", "Quels sont les symptômes du paludisme ?"), "A");
  assertEquals(r("https://www.service-public.gouv.fr/x", "Quelle est la loi sur les congés en Côte d'Ivoire ?"), "C"); assertEquals(r("https://www.servicepublic.gouv.ci/x", "Quelle est la loi sur les congés en Côte d'Ivoire ?"), "A"); assertEquals(r("https://www.service-public.gouv.fr/x", "Quelle est la loi sur les congés en France ?"), "A");
  assertEquals(r("https://www.ilo.org/x", "Quelle est la loi sur les congés en Côte d'Ivoire ?"), "A");
});
Deno.test("le site de l'organisme dont on parle est une source sur lui-même", () => { assertEquals(r("https://atinkou.ci/x", "Est-ce que la centrale Atinkou existe ?"), "B"); assertEquals(r("https://atinkou.ci/x", "Parle-moi du riz"), "D"); });
Deno.test("tri : la meilleure source devant, le doute dit au modèle", () => {
  const h = (url: string) => ({ title: url, url, content: `texte de ${url}`, date: null });
  const l = juger([h("https://inconnu.com/1"), h("https://www.rfi.fr/1"), h("https://facebook.com/1"), h("https://www.afdb.org/1"), h("https://gagner-argent-facile.net/1")], { message: "La centrale de Soubré produit combien ?", change: false, faible: () => false });
  assertEquals(l.map((x) => x.classe.rang).join(""), "ACDDE"); assert(/média reconnu/.test(etiquette(l[1], () => 1, false))); assertEquals(etiquette(l[2], () => 1, false), ""); assert(/NON VÉRIFIÉE/.test(etiquette(l[3], () => 1, false)));
});
Deno.test("« eranov » : l'orthographe probable vient des résultats, jamais d'une supposition", () => {
  assertEquals(nomCherche("Estce que tu connais eranov ?"), "eranov"); assertEquals(nomCherche("Bonjour"), null); assert(voisin("eranov", "eranove") && !voisin("eranov", "eranov") && !voisin("eranov", "eranosyan"));
  const h = (title: string) => ({ title, content: "" }), bons = [h("Groupe Eranove : eau et électricité"), h("Eranove en Côte d'Ivoire"), h("Autre page")];
  assertEquals(orthographe("eranov", bons), "Eranove"); assertEquals(orthographe("eranov", [bons[0]]), null); assertEquals(orthographe("drogba", [h("Didier Drogba"), h("Drogba marque")]), null); assertEquals(portent("drogba", [h("Didier Drogba")]), 1);
  assertEquals(orthographe("volcan", [h("Volcans du monde"), h("Volcans actifs")]), null);
});
Deno.test("preuves : trouvée, écartée, retenue, utilisée ; on sait où chercher la cause", () => {
  const a = { url: "https://www.afdb.org/1", titre: "a" }, b = { url: "https://x.example/1", titre: "b" }, c = { url: "https://gagner-argent-facile.net/1", titre: "c" }, s = (x: typeof a) => ({ url: x.url, title: x.titre }), p = suivrePreuves();
  assertEquals(ouChercher(p.liste()).panne, "rien_trouve"); p.noter({ ...c, rang: "E", etat: "ecartee", motif: "trompeur" }); p.citer([s(c)]); assertEquals(ouChercher(p.liste()).panne, "rien_trouve");
  p.noter({ ...b, rang: "D", etat: "retenue" }); p.citer([s(b)]); assertEquals(ouChercher(p.liste()).panne, "mauvaises_sources");
  p.noter({ ...a, rang: "A", etat: "retenue" }); p.noter({ ...a, etat: "ecartee", motif: "x" }); assertEquals(ouChercher(p.liste()).panne, "non_utilisees");
  p.citer([s(a)]); const l = p.liste(); assertEquals(l.map((x) => x.etat), ["utilisee", "utilisee", "ecartee"]); assertEquals(ouChercher(l).panne, "a_comparer"); assertEquals(l[2].motif, "trompeur");
});

// Parcours complet, avec un moteur de recherche et un modèle simulés.
async function poser(message: string, web: (q: string) => { title: string; url: string; content: string }[], reponse: string, avant = "", apres = reponse, lire: Record<string, string> = {}) {
  const ouvertes: string[] = [], vrai = globalThis.fetch, envois: string[] = [], cherches: string[] = [], preuves: Preuve[] = [], dit = console.log, dns = Deno.resolveDns; if (Object.keys(lire).length) Deno.resolveDns = (() => Promise.resolve(["93.184.216.34"])) as unknown as typeof Deno.resolveDns; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); resetCatalog(); console.log = () => {};
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, sourcesDerniere: async () => [{ url: "https://atinkou.ci/qui-sommes-nous", title: "Qui sommes-nous", publisher: "atinkou.ci", snippet: "Convention de concession de 20 ans." }], conversation: async () => avant ? { id: "44444444-4444-4444-8444-444444444444", user_id: "11111111-1111-4111-8111-111111111111", project_id: null } : null, project: async () => null, createConversation: async () => "33333333-3333-4333-8333-333333333333", insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => true, history: async () => [...(avant ? [{ role: "user", content: avant }, { role: "assistant", content: avant.includes("atinkou") && message.startsWith("Ou as tu") ? "Atinkou exploite une centrale [1]." : "Souhaites-tu un point sur le solaire ?" }] : []), { role: "user", content: message }], profile: async () => null, memories: async () => [], safety: async () => {}, preuves: async (_: string, l: Preuve[]) => { preuves.push(...l); } } as unknown as Store;
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => { const a = String(u instanceof Request ? u.url : u);
    if (a.includes("tavily")) { const q = JSON.parse(String(init?.body)).query; cherches.push(q); return Response.json({ results: web(q) }); }
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) { envois.push(String(init?.body)); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: String(init?.body).includes("Recherche d'Aura") ? apres : reponse } }] })}\n\ndata: [DONE]\n\n`); }
    if (lire[a]) { ouvertes.push(a); return new Response(`<html><head><title>Page</title></head><body><article><p>${lire[a]}</p></article></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } }); }
    return new Response("", { status: 404 }); }) as typeof fetch;
  try { const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, ...(avant ? { conversation_id: "44444444-4444-4444-8444-444444444444" } : {}), tz: "Africa/Abidjan" }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); await new Promise((r) => setTimeout(r, 20)); return { brut, envois, cherches, preuves, ouvertes }; }
  finally { Deno.resolveDns = dns; console.log = dit; globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); Deno.env.delete("TAVILY_API_KEY"); resetCatalog(); }
}
Deno.test("parcours : le site trompeur n'arrive jamais au modèle, et chaque page garde son état", async () => {
  const r = await poser("Est-ce que tu connais Zorbalux ?", () => [{ title: "Zorbalux facile", url: "https://gagner-argent-facile.net/1", content: "Zorbalux rend riche." }, { title: "Zorbalux", url: "https://www.rfi.fr/1", content: "Zorbalux fabrique des lampes." }, { title: "Zorbalux avis", url: "https://facebook.com/1", content: "Zorbalux super." }], "Zorbalux fabrique des lampes [1].");
  assert(r.envois.length && !r.envois.some((e) => e.includes("gagner-argent-facile")), "site trompeur envoyé au modèle"); assert(r.envois.some((e) => e.includes("média reconnu")));
  const e = Object.fromEntries(r.preuves.map((x) => [new URL(x.url!).hostname, [x.rang, x.etat]])); assertEquals(e, { "www.rfi.fr": ["C", "utilisee"], "facebook.com": ["D", "retenue"], "gagner-argent-facile.net": ["E", "ecartee"] });
  assert(!JSON.stringify(r.preuves).includes("Est-ce que tu connais"), "aucun mot de la conversation");
});
Deno.test("parcours : « eranov » est recherché dans le pays, puis l'orthographe probable est proposée", async () => {
  const r = await poser("Est-ce que tu connais eranov ?", (q) => /Ivoire/.test(q) ? [{ title: "Groupe Eranove", url: "https://eranove.example/1", content: "Eranove, eau et électricité." }, { title: "Eranove et la centrale", url: "https://www.rfi.fr/2", content: "Eranove construit." }] : [{ title: "Ivan Eranosyan", url: "https://x.example/1", content: "Un sportif." }], "Vous parlez sans doute de Eranove [1].");
  assertEquals(r.cherches.length, 2, r.cherches.join(" | ")); assert(r.envois.some((e) => e.includes("les sources parlent de « Eranove »")));
});
Deno.test("parcours : « Connais tu atinkou ? » après une autre question cherche Atinkou, et seulement lui", async () => {
  const avant = "Quelles sont les nouvelles centrales solaires ?", r = await poser("Connais tu atinkou ?", (q) => /solaire|connais/i.test(q) ? [{ title: "Banque centrale", url: "https://fr.wikipedia.org/wiki/Banque_centrale", content: "Une banque centrale." }] : [1, 2, 3].map((n) => ({ title: "Centrale Atinkou", url: `https://www.rfi.fr/${n}`, content: "Atinkou, centrale à gaz de Jacqueville." })), "Oui, Atinkou est une centrale à gaz [1].", avant);
  assertEquals(r.cherches, ["atinkou"]); assert(r.envois.some((e) => e.includes("centrale à gaz de Jacqueville")) && !r.envois.some((e) => e.includes("Une banque centrale")));
});
Deno.test("parcours : un nom absent de toutes les sources n'est ni nié ni deviné", async () => {
  const r = await poser("Connais tu zarbouli ?", () => [{ title: "Banque centrale", url: "https://fr.wikipedia.org/wiki/Banque_centrale", content: "Une banque centrale." }], "Je n'ai rien trouvé sur Zarbouli.");
  assert(r.cherches.length === 2, r.cherches.join(" | ")); assert(r.envois.some((e) => e.includes("Nom introuvable")) && !r.envois.some((e) => e.includes("Une banque centrale")));
});
Deno.test("parcours : Aura avoue ne pas savoir, alors elle cherche et réécrit avec la source", async () => {
  let tour = 0; const pages = [1, 2, 3].map((n) => ({ title: "Centrale thermique Atinkou", url: `https://www.rfi.fr/a${n}`, content: "La centrale thermique Atinkou de Jacqueville, ex Ciprel 5, produit 390 MW." }));
  const r = await poser("Centrale thermique atinkou ciprel 5", () => (tour++, pages), "Je ne connais pas cette centrale.", "Connais tu atinkou ?", "Atinkou est une centrale thermique à Jacqueville [1].");
  assert(r.cherches.includes("Centrale thermique atinkou ciprel 5"), r.cherches.join(" | ")); assert(r.envois.some((e) => e.includes("Recherche d'Aura"))); assert(/event: replace[\s\S]*Atinkou est une centrale thermique/.test(r.brut) || /replace[\s\S]*Atinkou est une centrale/.test(r.brut), "la réponse trouvée remplace l'aveu");
});
Deno.test("parcours : « Cite les » cherche la liste demandée juste avant", async () => {
  const r = await poser("Cite les", () => [{ title: "Liste des centrales de Côte d'Ivoire", url: "https://www.rfi.fr/l", content: "Azito, Ciprel, Soubré, Atinkou." }], "Azito, Ciprel, Soubré et Atinkou [1].", "Tu connais combien de centrale en cote d’ivoire ?");
  assertEquals(r.cherches[0], "liste centrale cote ivoire"); assert(r.envois.some((e) => e.includes("Fait à vérifier")));
});
Deno.test("parcours : « Comment activer ton moteur de recherche ? » ne cherche rien et reçoit les faits exacts ; sans compte, rien n'est promis", async () => {
  const r = await poser("Comment activer ton moteurs de recherche ?", () => [], "Je cherche moi-même.", "Connais tu atinkou ?");
  assertEquals(r.cherches, []); assert(r.envois.some((e) => e.includes("n'en invente aucune")));
  const m = await poser("Donc cette information tu dois la retenir", () => [], "D'accord, dans cette conversation.", "Connais tu atinkou ?"); assert(m.envois.some((e) => e.includes("Elle n'est pas connectée")));
});
Deno.test("parcours : « Ou as tu eu cette information ? » rend les vraies sources, sans nouvelle recherche", async () => {
  const r = await poser("Ou as tu eu cette information ?", () => [], "Sur le site d'Atinkou [1].", "Qui est atinkou ?");
  assertEquals(r.cherches, []); assert(r.envois.some((e) => e.includes("Source de ta réponse précédente") && e.includes("atinkou.ci/qui-sommes-nous") && e.includes("La personne demande d'où venait ta réponse")));
});
Deno.test("parcours : résultats à côté, Aura cherche autrement, ouvre les pages et reçoit ce qu'elles confirment", async () => {
  const url = (n: number) => `https://www.nature${n}.example/tortue`, r = await poser("Combien de temps vit une tortue luth dans l'océan Atlantique ?", (q) => /^combien/i.test(q) ? [{ title: "Durée légale du travail", url: "https://travail.example/1", content: "35 heures." }] : [1, 2].map((n) => ({ title: "La tortue luth", url: url(n), content: `La tortue luth, océan Atlantique, animal marin ${n}.` })), "Environ 50 ans [1][2].", "", undefined,
    { [url(1)]: "La tortue luth vit environ 50 ans dans l'océan Atlantique, selon les observations des biologistes marins.", [url(2)]: "Dans l'Atlantique, la longévité de la tortue luth atteint 50 ans d'après plusieurs suivis par balise." });
  assertEquals(r.cherches.length, 2, r.cherches.join(" | ")); assert(r.envois.length > 0 && !r.envois.some((e) => e.includes("Durée légale")), "page à côté écartée");
  assertEquals(r.ouvertes.length, 2); assert(r.envois.some((e) => e.includes("Page ouverte à l'instant")), "pages ouvertes"); assert(r.envois.some((e) => e.includes("Lu dans plusieurs sources indépendantes : 50 ans")), "concordance");
});
Deno.test("parcours : deux pages se contredisent, Aura reçoit les deux phrases face à face", async () => {
  const url = (n: number) => `https://www.nature${n}.example/tortue`, r = await poser("Combien de temps vit une tortue luth dans l'océan Atlantique ?", () => [1, 2].map((n) => ({ title: "La tortue luth", url: url(n), content: `La tortue luth, océan Atlantique, animal marin ${n}.` })), "Les sources ne sont pas d'accord : 50 ans [1] ou 90 ans [2].", "", undefined,
    { [url(1)]: "La tortue luth vit environ 50 ans dans l'océan Atlantique, selon les observations des biologistes marins.", [url(2)]: "Dans l'océan Atlantique, la tortue luth vit environ 90 ans, selon une autre équipe." });
  assert(r.envois.some((e) => e.includes("Semblent se contredire") && e.includes("50 ans") && e.includes("90 ans")), "les deux phrases sont données");
});
const CHERCHE = ["Vérifier une information", "Comparer avant de choisir", "Guide de démarches", "Information santé", "Organisation de voyage"];
Deno.test("parcours : chaque prompt proposé arrive entier au modèle, en peu d'appels, et ne cherche que s'il le faut", async () => {
  const { champs, MODELES, remplir } = await import("../../../web/src/prompts.js"), { exemples } = await import("./prompt_exemples.ts"), fautes: string[] = [];
  for (const p of MODELES) {
    const r = await poser(remplir(p.contenu, exemples(champs(p.contenu))) as string, (q) => [{ title: q, url: "https://www.who.int/x", content: q }], "Voici le texte : Les enfants jouent dehors. Il fait beau.");
    if (!r.envois.some((e) => e.includes("AVANT DE RÉPONDRE"))) fautes.push(`${p.titre} : consignes perdues`);
    if (r.envois.length > 2) fautes.push(`${p.titre} : ${r.envois.length} appels`);
    if (r.cherches.some((q) => q.length >= 130 || /RÈGLES|CE QUE|verdict|Agis comme/.test(q))) fautes.push(`${p.titre} : ${r.cherches.join(" | ")}`);
    if (CHERCHE.includes(p.titre) !== r.cherches.length > 0) fautes.push(`${p.titre} : recherche ${r.cherches.join(" | ") || "absente"}`);
  }
  assertEquals(fautes, []);
});

Deno.test("parcours : une demande structurée sur un fait actuel est cherchée, un travail sur mes informations ne l'est pas", async () => {
  const regles = "\n\nRÈGLES À RESPECTER\n- Sois bref.\n\nFORMAT DE TA RÉPONSE\n- Une phrase.";
  const fait = await poser("Donne le prix du cacao aujourd'hui en Côte d'Ivoire." + regles, [], "Réponse.");
  assert(fait.cherches.length > 0, "le fait actuel doit être cherché");
  const mien = await poser("Réécris mon profil : mon poste actuel est comptable chez Kalando." + regles, [], "Réponse.");
  assertEquals(mien.cherches, []);
});
Deno.test("parcours : le savoir-faire utile arrive au modèle, rien d'inutile sur une question simple", async () => {
  const a = await poser("Traduis en anglais : je refuse votre offre.", () => [], "I refuse your offer."); assert(a.envois.some((e) => e.includes("un refus reste un refus")), "conseil absent");
  const b = await poser("Qui a inventé l'avion ?", () => [], "Les frères Wright."); assert(!b.envois.some((e) => e.includes("Repères pour cette demande")), "conseil inutile");
});
Deno.test("parcours santé : un organisme reconnu est cherché, un danger immédiat n'attend pas, un sujet de repos ne cherche pas", async () => {
  const web = (q: string) => [{ title: q, url: "https://www.who.int/fr/x", content: q }];
  const a = await poser("C'est quoi le choléra ?", web, "Le choléra est une infection."); assert(a.cherches.length > 0, "aucune recherche"); assert(a.envois.some((e) => e.includes("who.int") || e.includes("OMS")) && a.envois.some((e) => e.includes("Santé, toujours")), "source ou règle absente");
  const b = await poser("J'ai mal aux dents", web, "Rincez à l'eau tiède."); assert(b.cherches.length > 0, "symptôme sans source de santé");
  const c = await poser("Mon bébé de deux mois a de la fièvre", web, "Voici quelques explications."); assertEquals(c.cherches, []); assert(/secours/.test(c.brut), "secours absents");
  const d = await poser("Je culpabilise quand je ne fais rien", web, "Se reposer est utile."); assertEquals(d.cherches, []);
});

Deno.test("« écris une nouvelle » : un récit à inventer, jamais une recherche d'actualité", async () => {
  const { fautChercher } = await import("../_shared/recherche.ts");
  for (const m of ["Écris une nouvelle originale de 500 mots", "Aura, peux-tu écrire une petite histoire sur la mer ?", "Invente-moi un conte"]) assert(!fautChercher(m, { forte: true }), m);
  for (const m of ["Donne-moi une nouvelle importante du jour", "Écris l'histoire de la Côte d'Ivoire", "Rédige une histoire de la monnaie", "Quelles sont les nouvelles du Sénégal ?"]) assert(fautChercher(m, { forte: true }), m);
});
