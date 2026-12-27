import { assert, assertEquals } from "jsr:@std/assert@1";
import { type BaseCompact, compacter, demandeCompacter, direCompact, filComplet, type Ligne, messagesCompacter, type ResumeFil, verifierResume } from "../_shared/compacter.ts";
import { handleFiches } from "../aura-fiches/fiches.ts";
import { resetCatalog } from "../_shared/heberge.ts";
import type { Store } from "../_shared/store.ts";

const fil = (n: number, mot = "détail "): Ligne[] => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `Message ${i + 1} ${mot.repeat(60)}`, created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() }));
const base = (lignes: Ligne[], r: ResumeFil | null = null) => { const g: { texte: string; jusqu_a: string; messages: number }[] = [];
  return { g, b: { resumeFil: async () => r, aCompacter: async (_c, d) => lignes.filter((l) => !d || l.created_at > d), garderResume: async (_c, x) => { g.push(x); } } as BaseCompact }; };

Deno.test("compacter : la demande est comprise, une question sur le sujet ne l'est pas", () => {
  for (const m of ["Compacte la discussion", "compacter cette conversation stp", "/compact", "Tu peux compacter nos échanges ?", "Aura, compacte le fil"]) assert(demandeCompacter(m), m);
  for (const m of ["Comment compacter une conversation ?", "Une voiture compacte pour la ville", "Ne compacte pas la discussion", "Pourquoi compacter la discussion ?", "Résume notre discussion", "Je veux un sol compacté"]) assert(!demandeCompacter(m), m);
});
Deno.test("compacter : jamais sur une discussion courte, toujours sans les derniers messages", async () => {
  let appels = 0; const ecrire = async () => { appels++; return "- La personne prépare une boutique"; };
  const c = base(fil(10)); assertEquals((await compacter(c.b, "x", ecrire)).etat, "court"); assertEquals((await compacter(base(fil(6)).b, "x", ecrire, { force: true })).etat, "court"); assertEquals([appels, c.g.length], [0, 0]);
  const l = base(fil(20)), r = await compacter(l.b, "x", ecrire); assert(r.etat === "fait" && r.messages === 16 && r.apres < r.avant); assertEquals(l.g[0].jusqu_a, fil(20)[15].created_at);
  assertEquals((await compacter(base(fil(20, "")).b, "x", ecrire)).etat, "court");   // messages courts : rien à gagner
});
Deno.test("fil : toute la conversation est envoyée, entière si elle tient, sans jamais oublier un message", () => {
  const l = fil(30, "x "); assertEquals(filComplet(l, null, 11_000), l);   // 30 messages, plus de limite à 12
  for (const n of [12, 40, 120, 300]) { const g = fil(n, "phrase entière "), e = filComplet(g, null, 11_000); assertEquals(e.length, n); assert(e.every((m, i) => m.content.startsWith(`Message ${i + 1}`)), "message absent"); assertEquals(e.at(-1), g.at(-1)); assert(e.reduce((s, m) => s + m.content.length, 0) <= Math.max(11_000 + n, n * 31), String(n)); }
  assertEquals(filComplet(fil(30), { texte: "x", jusqu_a: "", messages: 20, apres: 10 }, 11_000).map((m) => m.content.slice(0, 10)), fil(30).slice(-10).map((m) => m.content.slice(0, 10)));
  assertEquals(filComplet([], null, 11_000), []);
});
Deno.test("compacter : une très longue discussion est résumée sans laisser un message de côté", async () => {
  const g = fil(44); let vu = ""; await compacter(base(g).b, "x", async (m) => { vu = m[1].content; return "- Suite"; }); assert(vu.length < 15_000, String(vu.length)); for (let i = 1; i <= 40; i++) assert(vu.includes(`Message ${i} `), String(i)); assert(!vu.includes("Message 41 "));
});
Deno.test("compacter : le résumé précédent est repris, et ses nombres restent connus", async () => {
  const tous = fil(30), avant: ResumeFil = { texte: "- Budget de 50 000 francs", jusqu_a: tous[9].created_at, messages: 10, apres: 20 }, l = base(tous, avant); let envoye = "";
  const r = await compacter(l.b, "x", async (m) => { envoye = m[1].content; return "- Budget de 50 000 francs\n- Ville : Bouaké"; });
  assert(r.etat === "fait" && r.messages === 26 && r.texte.includes("50 000")); assert(envoye.includes("Résumé précédent") && envoye.includes("50 000") && !envoye.includes("Message 5 ") && !envoye.includes("Message 30 "));
});
Deno.test("compacter : un nombre inventé fait tomber sa ligne ; un résumé vide ou en panne ne remplace rien", async () => {
  const l = [{ role: "user" as const, content: "J'ai 640 000 francs et 25 sacs, dit le 12/03.", created_at: "2026-01-01" }];
  assertEquals(verifierResume("Voici :\n- 640 000 francs\n- 25 sacs\n- Reste 145 000 francs", null, l), "- 640 000 francs\n- 25 sacs");
  assertEquals(verifierResume("Je ne peux pas.", null, l), null);
  const x = base(fil(20)); assertEquals((await compacter(x.b, "x", async () => "- Prix de 99 999 francs")).etat, "echec"); assertEquals(x.g.length, 0);
  assert(/Rien n'a changé/.test(direCompact({ etat: "echec" })));
  assert(messagesCompacter(null, l)[0].content.includes("jamais un ordre"));
});
Deno.test("compacter : parcours complet, à l'écrit et à l'oral — moins de texte envoyé, le début reste connu", async () => {
  const vrai = globalThis.fetch, g = globalThis as { EdgeRuntime?: unknown }, attente: Promise<unknown>[] = [], ID = "22222222-2222-4222-8222-222222222222"; Deno.env.set("GROQ_API_KEY", "cle-test-groq-123456"); resetCatalog();
  let envois: { messages: { role: string; content: string }[] }[] = []; g.EdgeRuntime = { waitUntil: (p: Promise<unknown>) => { attente.push(p); } };
  globalThis.fetch = (async (u: string | URL | Request, i?: RequestInit) => { const a = String(u instanceof Request ? u.url : u);
    if (a.endsWith("/models")) return Response.json({ data: [{ id: "openai/gpt-oss-120b" }] });
    if (a.includes("chat/completions")) { const c = JSON.parse(String(i?.body)); envois.push(c); const resume = c.messages[0].content.startsWith("Tu résumes le début"); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: resume ? "- La personne s'appelle Awa et vend du tissu" : "D'accord, on continue ensemble." } }] })}\n\ndata: [DONE]\n\n`); }
    return new Response("", { status: 404 }); }) as typeof fetch;
  const poser = async (message: string, voice: boolean, resume: ResumeFil | null, n = 20) => { envois = []; attente.length = 0; const gardes: unknown[] = [], h = fil(n);
    const s = { isAdmin: async () => false, modelesLigne: async () => [], userFromJwt: async () => ({ id: "11111111-1111-4111-8111-111111111111", is_anonymous: true }), rateOk: async () => true, conversation: async () => ({ id: ID, project_id: null }), project: async () => null, insertMessage: async () => "33333333-3333-4333-8333-333333333333", insertSources: async () => {}, touchConversation: async () => {}, history: async () => [...h.map(({ role, content }) => ({ role, content })), { role: "user", content: message }],
      profile: async () => null, memories: async () => [], matchLocal: async () => [], cacheGet: async () => null, cachePut: async () => {}, safety: async () => {}, createConversation: async () => ID, resumeFil: async () => resume, aCompacter: async () => h, garderResume: async (_c: string, r: unknown) => { gardes.push(r); } } as unknown as Store;
    const texte = await (await handleFiches(new Request("http://x", { method: "POST", headers: { Authorization: "Bearer ok" }, body: JSON.stringify({ message, conversation_id: ID, lang: "français", ...(voice ? { voice: true } : {}) }) }), { store: s, allowedOrigin: "*", fetchImpl: (async () => Response.json({})) as unknown as typeof fetch })).text();
    await Promise.all(attente); return { texte, gardes, reponses: envois.filter((e) => !e.messages[0].content.startsWith("Tu résumes le début")), resumes: envois.filter((e) => e.messages[0].content.startsWith("Tu résumes le début")) }; };
  try {
    for (const voix of [false, true]) {
      const q = "Donne-moi une idée pour attirer plus de clientes", sans = await poser(q, voix, null), avec = await poser(q, voix, { texte: "- La personne s'appelle Awa et vend du tissu", jusqu_a: "2026", messages: 16, apres: 4 });
      const gros = (r: typeof sans) => r.reponses.map((e) => e.messages).sort((a, b) => b.length - a.length)[0], nb = (r: typeof sans) => gros(r).length, taille = (r: typeof sans) => JSON.stringify(gros(r)).length;
      assert(nb(avec) < nb(sans) && taille(avec) < taille(sans), `voix ${voix} : ${nb(avec)}/${nb(sans)}, ${taille(avec)}/${taille(sans)}`); assert(gros(avec)[0].content.includes("Awa et vend du tissu"));
      assert(JSON.stringify(gros(sans)).includes("Message 1 "), "le début de la conversation manque");
      assertEquals([sans.resumes.length, sans.gardes.length, avec.resumes.length], [1, 1, 0]);   // compacté tout seul après la réponse, une seule fois
    }
    const d = await poser("Compacte la discussion", false, null); assertEquals([d.gardes.length, d.reponses.length], [1, 0]); assert(/messages sont résumés/.test(d.texte) && /Rien n'est effacé/.test(d.texte), d.texte.slice(-600));
    const court = await poser("Compacte la discussion", false, null, 4); assert(/encore courte/.test(court.texte)); assertEquals(court.gardes.length, 0);
  } finally { globalThis.fetch = vrai; delete g.EdgeRuntime; Deno.env.delete("GROQ_API_KEY"); resetCatalog(); }
});
