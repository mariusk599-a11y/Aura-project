import { assert, assertEquals } from "jsr:@std/assert@1";
import { applicationDe, etapeApplication, lirePlan, numeroAppli, planDe, questionAppli, questionTechnique, SYSTEME_APPLI, tablesPerdues, texteApplication, textePlan } from "../_shared/applications.ts";
// @ts-ignore module JavaScript partagé
import { lireDefinition, lireFormule } from "../../../web/src/creer/definition.js";
import { handleFiches } from "../aura-fiches/fiches.ts";
import type { Store } from "../_shared/store.ts";
import { resetCatalog } from "../_shared/heberge.ts";

// L'exemple donné au modèle doit lui-même être juste.
const exemple = JSON.parse(/\{"genre":"gestion".*\}\]?\}?/.exec(SYSTEME_APPLI("français", 1, true))![0]);
const U = (content: string) => ({ role: "user", content }), A = (content: string) => ({ role: "assistant", content });

Deno.test("applications : l'exemple du modèle est valide, les descriptions fausses sont refusées avec la raison", () => {
  const { d, erreurs } = lireDefinition(exemple); assertEquals(erreurs, []); assertEquals(d.tables.length, 2); assertEquals(d.indicateurs.length, 1); assert(d.graphique);
  const faux = (f: (o: typeof exemple) => void) => { const o = structuredClone(exemple); f(o); return lireDefinition(o).erreurs.join(" "); };
  assert(faux((o) => o.tables[1].champs[2].formule = "quantite * produit.inconnu").includes("inconnu"));
  assert(faux((o) => o.tables[1].champs[2].formule = "alert(1)").length > 0);
  assert(faux((o) => o.tables[1].champs[0].table = "rien").includes("n'existe pas"));
  assert(faux((o) => { o.tables[0].champs[4].formule = "stock + 1"; }).includes("lui-même"));
  assert(faux((o) => { o.tables = []; }).includes("aucune table"));
  assertEquals(lireDefinition("pas du json").d, null);
  assertEquals(lireFormule("2 + 3 * (a - b.c)"), ["+", ["n", 2], ["*", ["n", 3], ["-", ["v", "a"], ["l", "b", "c"]]]]);
  const o = structuredClone(exemple); o.indicateurs.push({ nom: "Faux", table: "rien", champ: "x" }); assertEquals(lireDefinition(o).d.indicateurs.length, 1);
});
Deno.test("applications : demande, réponses, accord, changement et retouche sont reconnus ; le reste ne l'est pas", () => {
  for (const q of ["Crée-moi une application pour gérer les ventes de ma boutique", "je voudrais une application pour suivre mes dépenses", "Construis un site web pour mon salon de coiffure", "J'ai besoin d'une appli pour mes élèves"]) assertEquals(etapeApplication(q, [])?.etape, "entretien", q);
  for (const q of ["Crée un jeu de serpent en JavaScript", "Crée une application React", "Comment créer une application ?", "Écris une lettre de motivation", "Quelle application pour apprendre l'anglais ?", "Bonjour"]) assertEquals(etapeApplication(q, []), null, q);
  const fil = [U("Crée-moi une application pour ma boutique"), A(questionAppli(1, "Que vendez-vous ?", "français"))];
  assertEquals(numeroAppli(fil[1].content), 1);
  const r = etapeApplication("Du riz et du savon", fil); assert(r?.etape === "entretien" && r.n === 1 && r.fil.length === 2);
  assertEquals(etapeApplication("laisse tomber", fil), null); assertEquals(etapeApplication("C'est quoi la photosynthèse ?", fil), null);
  const plan = [...fil, U("Du riz"), A(textePlan(lireDefinition(exemple).d, "français"))]; assert(planDe(plan.at(-1)!.content));
  for (const q of ["oui", "Oui, construis l'application", "ok vas-y", "C'est bon", "je valide", "D'accord"]) assertEquals(etapeApplication(q, plan)?.etape, "construire", q);
  const ch = etapeApplication("Ajoute aussi les dépenses", plan); assert(ch?.etape === "replan" && ch.fil.length === 4 && ch.fil[0].content.startsWith("Crée-moi"));
  assertEquals(etapeApplication("Écris une lettre de motivation", plan), null);
  const fait = [...plan, U("oui"), A(texteApplication(lireDefinition(exemple).d, "français"))]; assert(applicationDe(fait.at(-1)!.content));
  assertEquals(etapeApplication("ajoute le téléphone des clients", fait)?.etape, "modifier");
  assertEquals(etapeApplication("Quel est le prix du riz ?", fait), null);
  assertEquals(etapeApplication("change la couleur de l'application", [...fait, U("merci"), A("Avec plaisir.")])?.etape, "modifier");
  assertEquals(etapeApplication("ajoute un paragraphe", [...fait, U("écris un mot"), A("Voici un mot.")]), null);
});
Deno.test("applications : jamais de question technique, monnaie du pays", () => {
  for (const q of ["Quelle couleur principale (exemple : #ff6600) ?", "Quelle monnaie utilisez-vous ?", "Quel nom pour l'application ?"]) assert(questionTechnique(q), q);
  for (const q of ["Que vendez-vous : du riz, du savon ?", "Quel est le nom de vos produits ?", "Quels sont vos horaires ?"]) assert(!questionTechnique(q), q);
  assert(SYSTEME_APPLI("français", 1, true, "Africa/Abidjan").includes("Africa/Abidjan") && SYSTEME_APPLI("français", 1, true).includes("Pays inconnu"));
});
Deno.test("applications : un site reste un site", async () => {
  const r = await parler("Construis un site web pour mon salon : coupe 2000 F, vas-y", [], [JSON.stringify(exemple), '{"genre":"libre","titre":"Salon","ecrans":["Tarifs : coupe 2000 F"]}']);
  assert(!r.envois[0].includes('"genre":"gestion"') && !r.envois[0].includes("Application de GESTION")); assertEquals(r.envois.length, 2); assert(r.texte.includes("Le plan de votre projet") && r.texte.includes("coupe 2000 F"), r.texte);
});
Deno.test("applications : plan lisible, retouche qui oublie une table repérée", () => {
  const d = lireDefinition(exemple).d, t = textePlan(d, "français");
  assert(t.includes("**Produits** : nom, prix de vente") && t.includes("Calculé automatiquement") && t.includes("restent sur cet appareil"));
  const sans = structuredClone(d); sans.tables.pop(); assertEquals(tablesPerdues(JSON.stringify(d), sans, "change la couleur"), ["ventes"]); assertEquals(tablesPerdues(JSON.stringify(d), sans, "supprime les ventes"), []);
  assertEquals(lirePlan('{"question":"Pour qui ?"}').question, "Pour qui ?"); assert(lirePlan('{"genre":"libre","titre":"Salon","ecrans":["Accueil"]}').plan); assert(lirePlan("rien").erreurs.length);
});

const ID = "22222222-2222-4222-8222-222222222222";
async function parler(message: string, histoire: { role: string; content: string }[], reponses: string[]) {
  const vrai = globalThis.fetch, envois: string[] = []; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    envois.push(String(init?.body)); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: reponses[Math.min(envois.length, reponses.length) - 1] } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => ({ id: ID, project_id: null }), project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false, history: async () => [...histoire, U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
  try {
    const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, conversation_id: ID }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text();
    return { envois, texte: [...brut.matchAll(/^event: (?:delta|replace)\ndata: (.+)$/gm)].map((m) => JSON.parse(m[1]).text).join("") };
  } finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
}
Deno.test("applications : de la demande à l'application, conversation complète rejouée", async () => {
  const h: { role: string; content: string }[] = [], tour = async (m: string, r: string[]) => { const x = await parler(m, h, r); h.push(U(m), A(x.texte)); return x; };
  const a = await tour("Crée-moi une application pour ma boutique", ['{"question":"Que vendez-vous ?"}']); assert(a.texte.startsWith("**Votre application · question 1**"), a.texte); assert(a.envois[0].includes("question 1 sur 3"));
  // Première description fausse : corrigée sans être montrée.
  const faux = structuredClone(exemple); faux.tables[1].champs[0].table = "rien";
  const b = await tour("Du riz et du savon", [JSON.stringify(faux), JSON.stringify(exemple)]); assertEquals(b.envois.length, 2); assert(b.envois[1].includes("n'existe pas")); assert(planDe(b.texte), b.texte);
  const c = await tour("oui", ["jamais appelé"]); assertEquals(c.envois.length, 0); assert(applicationDe(c.texte));
  const plus = structuredClone(exemple); plus.tables[1].champs.push({ id: "client", nom: "Client", type: "texte" });
  const uid = lireDefinition(applicationDe(c.texte)).d.uid; assert(/^[a-z0-9]{16}$/.test(uid));
  const d = await tour("ajoute le nom du client", [JSON.stringify(plus)]); assert(applicationDe(d.texte).includes('"client"') && d.texte.includes("conservé")); assertEquals(lireDefinition(applicationDe(d.texte)).d.uid, uid);
  const e = await tour("change la couleur en rouge", ["n'importe quoi"]); assert(e.texte.includes("application précédente est intacte"));
});
Deno.test("applications : site accepté → code écrit d'après le plan ; service en panne → question prévue", async () => {
  const p = lirePlan('{"genre":"libre","titre":"Salon Mina","description":"Un salon","ecrans":["Accueil : horaires"],"fonctions":["Voir les tarifs"],"style":"rose"}').plan;
  const r = await parler("oui", [U("Construis un site web pour mon salon"), A(textePlan(p, "français"))], ["Voici.\n```html\n<!doctype html><title>Salon Mina</title>\n```"]);
  assert(r.envois[0].includes("Projet accepté") && r.envois[0].includes("Salon Mina") && r.texte.includes("<title>Salon Mina</title>"));
  const q = await parler("Crée-moi une application pour ma boutique", [], ["pas de json"]); assert(q.texte.includes("question 1") && q.texte.includes("À quoi servira"));
});

Deno.test("projet : les consignes écrites par la personne arrivent jusqu'au modèle", async () => {
  const vrai = globalThis.fetch, envois: string[] = []; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    envois.push(String(init?.body)); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Bien sûr." } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  let demande: { projet?: string | null } = {};
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => ({ id: ID, project_id: ID }), project: async () => ({ id: ID, name: "Riz d'Or", description: null, instructions: "Termine toujours par CONSIGNE-TEMOIN." }), passees: async (_u: string, _s: string, o: { projet?: string }) => { demande = o; return [{ conversation_id: "autre", role: "user", content: "Mon budget est de 800 000 FCFA pour la boutique.", created_at: "2026-12-01T10:00:00Z", projet: true }]; }, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false, history: async () => [U("Que penses-tu de mon budget ?")], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
  try {
    await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message: "Que penses-tu de mon budget ?", conversation_id: ID }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text();
  } finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
  const tout = envois.join(""); assert(tout.includes("CONSIGNE-TEMOIN"), "consignes"); assert(tout.includes("800 000 FCFA"), "mémoire du projet"); assertEquals(demande.projet, ID);
});

/** Une conversation entière, avec un modèle simulé : ce qui part à l'écran, ce qui est gardé, ce que le modèle reçoit. */
const passer = async (message: string, reponse: string, plus: Record<string, unknown> = {}, corps: Record<string, unknown> = {}) => {
  const vrai = globalThis.fetch, envois: string[] = [], logs: string[] = [], dit = console.log; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }, { id: "openai/gpt-oss-20b" }] });
    envois.push(String(init?.body)); const bouts = reponse.match(/[\s\S]{1,7}/g)!;
    return new Response(`${bouts.map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`).join("")}data: [DONE]\n\n`);
  }) as typeof fetch;
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {}, ...plus } as unknown as Store;
  console.log = (...a: unknown[]) => { logs.push(a.join(" ")); };
  try {
    const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, ...corps }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text();
    return { ecran: [...brut.matchAll(/event: delta\ndata: (.+)/g)].map((q) => JSON.parse(q[1]).text).join(""), fin: JSON.parse(/event: done\ndata: (.+)/.exec(brut)![1]).final_text as string, envois, logs };
  } finally { console.log = dit; globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
};
Deno.test("mémoire : la ligne interne n'arrive jamais à l'écran, avec ou sans chevrons ; les temps sont mesurés", async () => {
  for (const ligne of ["souvenir: La personne vend du riz.", "<<souvenir: La personne vend du riz.>>", "Souvenir : La personne vend du riz", "**souvenir** : La personne vend du riz"]) {
    const r = await passer("Je vends du riz, comment fidéliser mes clients ?", `Offrez un petit geste.\n\nVoulez-vous un exemple ?  \n${ligne}`);
    assert(!/souvenir|vend du riz/i.test(r.ecran), r.ecran); assert(!/souvenir/i.test(r.fin), r.fin); assert(/exemple \?/.test(r.ecran));
    assert(r.logs.some((l) => /^aura-temps .*"premier_mot":\d+/.test(l)), "temps de réponse mesurés");
  }
});
Deno.test("journal en panne : la réponse corrigée part quand même, la panne est notée, une seule ligne par correction", async () => {
  const recu: string[] = [], r = await passer("Combien coûtent 10 sacs à 500 F ? Explique le détail de ce budget pour ma boutique.", "Le budget : 10 × 500 = 6 000 F. Gardez une marge.", { tracerReecriture: async (x: { rewrite_id: string }) => { recu.push(x.rewrite_id); throw new Error("table absente"); } });
  assert(r.fin.includes("5 000 F") && !r.fin.includes("6 000"), r.fin); assertEquals(recu.length, 1); assert(r.logs.some((l) => l.startsWith("aura-reecrit-journal table absente")));
  assert(!r.logs.some((l) => /aura-reecrit .*(5 000|budget)/.test(l)), "aucun texte dans les journaux techniques");
});
Deno.test("atelier : le document ouvert avec « Modifier » arrive bien, au nom de son propriétaire, sans être recopié", async () => {
  const lus: string[] = [], gardes: string[] = [], doc = "44444444-4444-4444-8444-444444444444";
  const r = await passer("Change le titre en « Bienvenue ».", "```markdown\n# Bienvenue\nTexte rare.\n```\nLe titre a changé.", { document: async (u: string, id: string) => { lus.push(`${u} ${id}`); return { title: "Accueil", kind: "document", language: null, version: 1, content: "# Bonjour\nTexte rare." }; }, garderPiece: async (_: string, __: string, n: string) => { gardes.push(n); } }, { document_id: doc });
  assertEquals(lus, [`11111111-1111-4111-8111-111111111111 ${doc}`]); assert(r.envois.some((e) => e.includes("Texte rare") && e.includes("document ENTIER"))); assertEquals(gardes, []); assert(r.fin.includes("Bienvenue"));
});
// Chiffre isolé : posé par le Rewriter, sans modèle. Raisonnement arrêté en route (« brut ») : la réponse entière est refaite, une fois.
for (const [cas, premiere, appels] of [["chiffre isolé", "Votre bénéfice est de 37 500 FCFA. Conseil : négociez le transport.", 2], ["raisonnement incomplet", "Votre bénéfice brut est de 37 500 FCFA. Conseil : négociez le transport.", 3]] as const) Deno.test(`noyau : comprendre, calculer, répondre, corriger — parcours complet, ${cas}`, async () => {
  const plan = '{"but":"Calculer le bénéfice","difficulte":2,"recherches":[],"calculs":[{"nom":"bénéfice","operation":"25*(15000-13500)-20000"}],"points":[]}';
  const vrai = globalThis.fetch, envois: string[] = []; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
    if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }, { id: "openai/gpt-oss-20b" }] });
    const b = String(init?.body); envois.push(b);
    const t = b.includes("Tu prépares le travail") ? plan : b.includes("Un calculateur exact donne") ? "Votre bénéfice est de 17 500 FCFA. Conseil : négociez le transport." : premiere;
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  const message = "J'achète 25 sacs à 13 500 FCFA, je les revends 15 000 FCFA et le transport coûte 20 000 FCFA. Combien de bénéfice, et quel conseil ?";
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
  let brut = "";
  try { brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); }
  finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
  assertEquals(envois.length, appels); assert(envois[0].includes("gpt-oss-20b"), "le plan utilise un petit modèle"); assert(envois[1].includes("= 17 500"), "calcul transmis");
  const fin = JSON.parse(/event: done\ndata: (.+)/.exec(brut)![1]).final_text; assert(fin.includes("17 500") && !fin.includes("37 500"), fin);
});

Deno.test("noyau : « analyse ce fichier Excel… rapport PDF » est mené sans appeler aucun modèle", async () => {
  const vrai = globalThis.fetch, envois: string[] = []; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  globalThis.fetch = (async (u: string | URL | Request) => { envois.push(String(u instanceof Request ? u.url : u)); return Response.json({ data: [] }); }) as typeof fetch;
  const lignes = Array.from({ length: 12 }, (_, k) => `| F${k + 1} | ${k + 1} | 1500 | ${k === 4 ? 99 : (k + 1) * 1500} |`).join("\n"), message = "Analyse ce fichier Excel, trouve les anomalies et prépare un rapport PDF.";
  const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
  const poser = async (corps: Record<string, unknown>) => { const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, ...corps }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); return [...brut.matchAll(/event: delta\ndata: (.+)/g)].map((m) => JSON.parse(m[1]).text).join(""); };
  let avec = "", sans = "";
  try { avec = await poser({ attachment_name: "stock.xlsx", attachment_document: true, attachment_text: `| Facture | Quantité | Prix | Total |\n|---|---|---|---|\n${lignes}` }); sans = await poser({}); }
  finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
  assert(avec.includes("```fichier\npdf | ") && avec.includes("Calcul faux"), avec.slice(0, 900)); assert(sans.includes("Je n'ai pas encore votre fichier"), sans.slice(0, 600));
  assertEquals(envois.filter((u) => u.includes("chat/completions")), []);
});

Deno.test("outils : un lien donné est ouvert sans dépenser une recherche web ; une vraie question en dépense une", async () => {
  const vrai = globalThis.fetch; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); resetCatalog(); let web = 0;
  globalThis.fetch = (async (u: string | URL | Request) => { const a = String(u instanceof Request ? u.url : u);
    if (a.includes("tavily")) { web++; return Response.json({ results: [] }); }
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Voici la réponse." } }] })}\n\ndata: [DONE]\n\n`);
    return new Response("", { status: 404 }); }) as typeof fetch;
  const poser = async (message: string) => { web = 0; const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => true, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
    await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); return web; };
  try { assertEquals(await poser("Que contient cette page ? https://example.invalid/a"), 0); assert(await poser("Quel est le prix du cacao aujourd'hui ?") > 0); }
  finally { globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); Deno.env.delete("TAVILY_API_KEY"); resetCatalog(); }
});

Deno.test("vérificateur : parcours complet, calcul réparé sans modèle, action et lien inventés retirés", async () => {
  const vrai = globalThis.fetch, dns = Deno.resolveDns; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog(); let chats = 0, dit = "";
  (Deno as unknown as { resolveDns: unknown }).resolveDns = (h: string) => h.includes("invente") ? Promise.reject(new Error("absent")) : Promise.resolve(["93.184.216.34"]);
  globalThis.fetch = (async (u: string | URL | Request) => { const a = String(u instanceof Request ? u.url : u);
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) { chats++; return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: dit } }] })}\n\ndata: [DONE]\n\n`); }
    return new Response("", { status: 404 }); }) as typeof fetch;
  const poser = async (message: string, reponse: string) => { dit = reponse; chats = 0; const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
    const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text();
    return JSON.parse(/event: done\ndata: (.+)/.exec(brut)![1]).final_text as string; };
  try {
    const a = await poser("Je vends 40 sacs à 13500 francs, aide-moi à préparer ma journée", "Votre recette : 40 × 13500 = 530000 francs. J'ai créé votre fichier PDF. Voir [le guide](https://guide-invente-aura.ci/x).");
    assert(/540 ?000 francs/.test(a) && !a.includes("530000"), a); assert(!a.includes("J'ai créé") && a.includes("Les boutons **Word**"), a); assert(!a.includes("guide-invente") && a.includes("Voir le guide"), a); assertEquals(chats, 1);
    // Nombre inventé par le modèle : deux essais au plus ; toujours faux, la personne est prévenue.
    const b = await poser("Aide-moi à préparer ma journée de vente au marché", "Votre recette : 40 × 14000 = 530000 francs."); assertEquals(chats, 3); assert(b.includes("À vérifier"), b);
  } finally { globalThis.fetch = vrai; (Deno as unknown as { resolveDns: unknown }).resolveDns = dns; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
});

Deno.test("raisonnement : une équation mal résolue est refaite avant la réponse finale ; une énigme est contrôlée par une seconde résolution", async () => {
  const jouer = async (message: string, dits: (b: string) => string) => {
    const vrai = globalThis.fetch, envois: string[] = [], logs: string[] = [], dit = console.log; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog(); console.log = (...a: unknown[]) => { logs.push(a.join(" ")); };
    globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
      if (String(u instanceof Request ? u.url : u).endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }, { id: "qwen/qwen3-32b" }] });
      const b = String(init?.body); envois.push(b); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: dits(b) } }] })}\n\ndata: [DONE]\n\n`); }) as typeof fetch;
    const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => false, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
    try { const brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); return { fin: JSON.parse(/event: done\ndata: (.+)/.exec(brut)![1]).final_text as string, envois, logs }; }
    finally { console.log = dit; globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
  };
  let r = await jouer("Résous l'équation 2x + 3 = 11", (b) => b.includes("Un calculateur exact donne") ? "x = 4 : on retire 3, puis on divise par 2." : "La solution est x = 7.");
  assert(r.fin.includes("x = 4") && !r.fin.includes("x = 7"), r.fin); assert(r.envois.some((e) => e.includes("a déjà résolu : x = 4")), "résultat exact donné avant de rédiger"); assert(r.logs.some((l) => /aura-raisonnement .*"etat":"corrige"/.test(l)), r.logs.join("\n"));
  const enigme = "Paul est plus grand que Jean, et Jean est plus grand que Luc. Qui est le plus petit ?";
  r = await jouer(enigme, (b) => b.includes("Tu résous un problème seul") ? "CONCLUSION : Luc" : b.includes("ne concordent pas") ? "VERDICT : B\nLuc est le plus petit : Jean le dépasse." : "Jean est le plus petit.");
  assert(r.fin.startsWith("Luc est le plus petit"), r.fin); assert(!/VERDICT|CONCLUSION/.test(r.fin)); assertEquals(r.envois.length, 3);
  r = await jouer(enigme, (b) => b.includes("Tu résous un problème seul") ? "CONCLUSION : Luc" : "Luc est le plus petit des trois."); assertEquals(r.envois.length, 2); assert(/"etat":"confirme"/.test(r.logs.join()));
  r = await jouer("Comment fidéliser mes clients ?", () => "Offrez un petit geste."); assert(!r.logs.some((l) => l.startsWith("aura-raisonnement")), "aucun coût de plus pour une question courante");
});

Deno.test("sources : l'officiel est numéroté en premier, sa page est ouverte, le numéro d'un chiffre est corrigé dans la réponse finale", async () => {
  const vrai = globalThis.fetch, envois: string[] = [], ouvertes: string[] = [], logs: string[] = [], dit = console.log; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); Deno.env.set("TAVILY_API_KEY", "tvly-cle-de-test-123456"); resetCatalog(); console.log = (...a: unknown[]) => { logs.push(a.join(" ")); };
  const message = "Quel est le tarif du SMIG actuel au Portugal ?", s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => null, project: async () => null, createConversation: async () => ID, insertMessage: async () => "m1", insertSources: async () => {}, touchConversation: async () => {}, matchLocal: async () => [], matchNews: async () => [], competence: async () => null, hostedQuota: async () => true, webQuota: async () => true, history: async () => [U(message)], profile: async () => null, memories: async () => [], safety: async () => {} } as unknown as Store;
  globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => { const a = String(u instanceof Request ? u.url : u);
    if (a.includes("tavily")) return Response.json({ results: String(init?.body).includes("include_domains") ? [{ title: "Organisation internationale", url: "https://www.ilo.org/smig", content: "Salaire minimum au Portugal.", published_date: "2026-10-02" }] : [{ title: "Un blog", url: "https://example.com/smig", content: "Le salaire minimum au Portugal a changé de 5 pour cent.", published_date: "2026-11-02" }] });
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) { envois.push(String(init?.body)); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Le SMIG est de 920 euros [2]." } }] })}\n\ndata: [DONE]\n\n`); }
    ouvertes.push(a); return new Response(`<html><head><title>SMIG</title></head><body><main><p>${a.includes("ilo.org") ? "Le tarif du SMIG au Portugal est de 920 euros par mois depuis janvier." : "Le SMIG au Portugal a augmenté cette année, dit ce blog personnel."}</p><p>${"Le salaire minimum protège les travailleurs et change selon les pays et les années. ".repeat(8)}</p></main></body></html>`, { headers: { "content-type": "text/html" } }); }) as typeof fetch;
  let brut = "";
  try { brut = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({ query: { search: [] } })) as unknown as typeof fetch })).text(); }
  finally { console.log = dit; globalThis.fetch = vrai; Deno.env.delete("GROQ_API_KEY"); Deno.env.delete("TAVILY_API_KEY"); resetCatalog(); }
  const redige = envois.find((e) => e.includes("Juger les sources"))!; assert(redige, `${ouvertes}\n${logs.join("\n")}`);
  assert(redige.includes("[1] (organisme officiel) Organisation internationale"), redige.slice(-3000)); assert(redige.includes("Page ouverte à l'instant") && redige.includes("920 euros"), `${ouvertes}\n${logs.join("\n")}`);
  const fin = JSON.parse(/event: done\ndata: (.+)/.exec(brut)![1]).final_text; assert(fin.includes("920 euros [1]"), fin); assert(logs.some((l) => /^aura-sources .*"officielles":1.*"lues":2/.test(l)), logs.join("\n"));
});
