// Conversation du 26/12/2026 : chaque faute constatée devient un contrôle.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { findLinks, liensUtiles, parleDuSite, siteDuFil } from "../_shared/liens.ts";
import { suiteDuFil } from "../_shared/fichiers.ts";
import { handleFiches } from "../aura-fiches/fiches.ts";
import { resetCatalog } from "../_shared/heberge.ts";
import type { Store } from "../_shared/store.ts";
import { parleDAura, prenomValable } from "../_shared/soi.ts";

const SITE = "https://boutique-essai.vercel.app/", fil = [{ role: "user", content: SITE }, { role: "assistant", content: "J'ai lu la page." }];
Deno.test("fil : une adresse coupée par le clavier est recollée, une phrase normale ne l'est pas", () => {
  assertEquals(findLinks("https://boutique-essai.vercel app/"), [SITE]);
  assertEquals(findLinks("https://boutique-essai.vercel app"), [SITE.slice(0, -1)]);
  assertEquals(findLinks("https://exemple.org app mobile"), ["https://exemple.org"]);
  assertEquals(findLinks("Regarde https://exemple.com/page fr"), ["https://exemple.com/page"]);
});
Deno.test("fil : « Pourquoi ? » et « oui fais le » reprennent la réponse d'avant", () => {
  for (const m of ["Pourquoi?", "Mais pourquoi ?", "Pourquoi refuse tu la tache que je tes donner ?", "pourquoi tu refuses"]) assertEquals(suiteDuFil(m), "pourquoi", m);
  for (const m of ["Oui fais le", "vas-y", "ok fais-le", "Oui, vas y"]) assertEquals(suiteDuFil(m), "faire", m);
  for (const m of ["Pourquoi le ciel est bleu ?", "Pourquoi les chats dorment autant ?", "Oui fais le résumé du livre", "continue le chapitre 3 de mon roman", "Pourquoi l'eau bout à 100 degrés", "Pourquoi mesurer la tension ?"]) assertEquals(suiteDuFil(m), null, m);
});
Deno.test("fil : « essaie de la modifier » vise le site donné plus haut", () => {
  for (const m of ["Essaie la modifier pour moi et envoie moi les images que tu vois", "améliore mon site", "corrige-la"]) { assert(parleDuSite(m), m); assertEquals(liensUtiles(m, fil), [SITE], m); }
  for (const m of ["Donne-moi une recette de gâteau", "le changement climatique", "Quelle est la modification du code du travail ?"]) assertEquals(liensUtiles(m, fil), [], m);
  assertEquals(siteDuFil([...fil, { role: "user", content: "Oui fais le" }]), SITE); assertEquals(siteDuFil([]), null);
});
Deno.test("identité : Aura Core, « tu es une IA », et un nom de modèle n'est pas un prénom", () => {
  for (const m of ["Je parle avec Aura core ?", "Tu est une IA et pas simplement un assistant textuelle tu peux tout faire et tu possède une memoire"]) assert(parleDAura(m), m);
  assert(!parleDAura("Explique-moi comment fonctionne une IA"));
  assertEquals(prenomValable("Qwen 2.5"), null); assertEquals(prenomValable(null), null);
  for (const n of ["Mina", "Claude", "Jean-Claude", "Laure"]) assertEquals(prenomValable(n), n);
});
Deno.test("fil : parcours complet — aucune recherche sur « Pourquoi ? », consigne reçue, nom de modèle jamais employé", async () => {
  const vrai = globalThis.fetch; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); resetCatalog(); let web = 0, envoye = "", demandeWeb = "", trouves: unknown[] = [];
  globalThis.fetch = (async (u: string | URL | Request, i?: RequestInit) => { const a = String(u instanceof Request ? u.url : u);
    if (a.includes("tavily")) { web++; demandeWeb = JSON.parse(String(i?.body)).query; return Response.json({ results: trouves }); }
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) { envoye += String(i?.body); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Voici la raison." } }] })}\n\ndata: [DONE]\n\n`); }
    return new Response("", { status: 404 }); }) as typeof fetch;
  const ID = "22222222-2222-4222-8222-222222222222"; let actus = 0;
  const poser = async (message: string, avant = fil) => { web = 0; actus = 0; envoye = ""; const h = [...avant, { role: "user", content: message }];
    const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => ({ id: ID, project_id: null }), project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => { actus++; return []; }, matchNews: async () => { actus++; return []; }, competence: async () => null, hostedQuota: async () => true, webQuota: async () => true, history: async () => h, profile: async () => ({ display_name: "Qwen 2.5", memory_enabled: false, proactive_enabled: false, private_docs_enabled: true, is_anonymous: true }), memories: async () => [], safety: async () => {} } as unknown as Store;
    await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, conversation_id: ID }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); };
  try {
    await poser("Pourquoi?"); assertEquals([web, actus], [0, 0]); assert(envoye.includes("porte sur ta réponse précédente"), envoye.slice(-900)); assert(!envoye.includes("Qwen 2.5"));
    await poser("Oui fais le"); assertEquals([web, actus], [0, 0]); assert(envoye.includes("accepte ce que tu viens de proposer") && envoye.includes("a déjà un site en ligne"), envoye.slice(-900));
    await poser("Donne moi tout le code en index.html"); assert(envoye.includes("ne dis jamais de remplacer un fichier existant"), envoye.slice(-900));
    await poser("Donne moi tout le code en index.html", [{ role: "user", content: "Crée une page pour un salon" }, { role: "assistant", content: "D'accord." }]); assert(!envoye.includes("a déjà un site en ligne"));
    // Discussion du 27/12 : une liste et une existence de centrales étaient données de mémoire, avec « 1 200 MW ».
    const rien = [{ role: "user", content: "Bonjour" }, { role: "assistant", content: "Bonjour, que puis-je faire pour vous ?" }];
    await poser("Est ce que la centrale thermique Atinkou existe en cote d'ivoire", rien); assert(web >= 1 && envoye.includes("dis en premier que tu n'as pas pu vérifier"), `${web} ${envoye.slice(-900)}`);
    // 28/12 : la personne devait dire « c'est faux » pour qu'Aura cherche.
    await poser("Quel type de programmation rapporte le plus d'argent ?", rien); assert(web >= 1, `première question : ${web}`);
    await poser("Alors dis-moi tout ce que tu sais de lui", [{ role: "user", content: "Parlons de Didier Drogba" }, { role: "assistant", content: "D'accord." }]); assert(web >= 1 && /Drogba/.test(demandeWeb), `${web} ${demandeWeb}`);
    await poser("Bien, tu deviens meilleur de jour en jour", rien); assertEquals(web, 0);
    trouves = [{ title: "Centrale d'Atinkou", url: "https://www.afdb.org/fr/atinkou", content: "La centrale thermique d'Atinkou, à Jacqueville, ajoute 390 mégawatts." }];
    await poser("Donne moi le nom de toutes les centrale electrique de Cote d'Ivoire", rien); assert(web >= 1 && envoye.includes("que s'il est dans les sources ci-dessus"), `${web} ${envoye.slice(-900)}`);
    await poser("Moi je veux savoir où est-ce que tu as pris cette information pour dire que la capacité était de 1200 MW ?", [{ role: "user", content: "Est ce que la centrale thermique Atinkou existe en cote d'ivoire" }, { role: "assistant", content: "Oui, environ 1 200 MW." }]);
    assert(web >= 1 && /Atinkou/.test(demandeWeb) && envoye.includes("Elle venait de ma mémoire") && envoye.includes("390 mégawatts"), `${web} ${demandeWeb} ${envoye.slice(-1200)}`);
  } finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); Deno.env.delete("TAVILY_API_KEY"); resetCatalog(); }
});
