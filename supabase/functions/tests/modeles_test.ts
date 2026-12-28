// Sélecteur de modèles : liste publique, appel du modèle exact, remplacement annoncé.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { catalogueEnDirect, lireModeles, ListeModeles, MODELES_DEPART, modelesPublics, trouverModele } from "../_shared/modeles_ligne.ts";
import { hostedChat, memeModele, resetCatalog } from "../_shared/heberge.ts";

const envDe = (o: Record<string, string>) => (k: string) => o[k] ?? "";
const groq = { GROQ_API_KEY: "cle-test-groq-123456" }, or = { OPENROUTER_API_KEY: "cle-test-openrouter-1" };
const flux = (t: string) => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\ndata: [DONE]\n\n`);
/** Faux services : `refus` donne le code HTTP renvoyé pour un modèle. */
function services(refus: Record<string, number> = {}) {
  const vus: Record<string, unknown>[] = [];
  const f = (async (u: string | URL | Request, i?: RequestInit) => {
    if (String(u).endsWith("/models")) return Response.json({ data: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"].map((id) => ({ id })) });
    const b = JSON.parse(String(i?.body)); vus.push({ ...b, service: new URL(String(u)).host });
    return refus[b.model] ? new Response("{}", { status: refus[b.model] }) : flux("Oui.");
  }) as typeof fetch;
  return { f, vus };
}
const poser = async (o: Record<string, unknown>) => { resetCatalog(); try { return await hostedChat([{ role: "user", content: "x" }], () => {}, o); } finally { resetCatalog(); } };
const ULTRA = "nvidia/nemotron-3-ultra-550b-a55b:free";

Deno.test("liste : valide au départ, une valeur abîmée ne casse rien", () => {
  assert(ListeModeles.safeParse(MODELES_DEPART).success); assertEquals(lireModeles("abîmé"), MODELES_DEPART); assertEquals(lireModeles([]), []);
  assert(!ListeModeles.safeParse([MODELES_DEPART[0], MODELES_DEPART[0]]).success); assert(MODELES_DEPART.every((m) => !m.payant || !m.actif));
});
Deno.test("public : seulement les modèles activés dont la clé existe, sans détail technique", () => {
  const sans = modelesPublics(MODELES_DEPART, envDe(groq)), avec = modelesPublics(MODELES_DEPART, envDe({ ...groq, ...or }));
  assert(!sans.some((m) => /Nemotron/.test(m.nom)) && sans.some((m) => m.id === "gpt-oss-120b")); assert(avec.some((m) => m.nom === "Nemotron 3 Ultra 550B") && avec.some((m) => m.nom === "Nemotron 3.5 Super VL"));
  assert(!avec.some((m) => /ERNIE/.test(m.nom))); assertEquals(Object.keys(avec[0]).sort(), ["description", "id", "nom", "note", "payant"]);
  assertEquals(trouverModele(MODELES_DEPART, "ernie-5.5-flash", envDe(or)), null); assertEquals(trouverModele(MODELES_DEPART, "nemotron-3-ultra", envDe(groq)), null);
});
Deno.test("choix : le modèle demandé est appelé en premier, tel quel", async () => {
  const s = services(), r = await poser({ env: envDe({ ...groq, ...or }), fetchImpl: s.f, choisi: { fournisseur: "openrouter", modele: ULTRA }, effort: "high" });
  assertEquals([s.vus.length, s.vus[0].model, s.vus[0].service, r.model], [1, ULTRA, "openrouter.ai", ULTRA]); assertEquals(s.vus[0].reasoning, { effort: "high", exclude: true });
});
Deno.test("choix en panne ou payant refusé : un autre modèle répond et le résultat le dit ; l'essai de la console échoue", async () => {
  for (const code of [429, 402, 404]) {
    const s = services({ [ULTRA]: code }), o = { env: envDe({ ...groq, ...or }), fetchImpl: s.f, choisi: { fournisseur: "openrouter", modele: ULTRA } };
    assertEquals((await poser(o)).model, "openai/gpt-oss-120b", String(code));
    let echec = false; await poser({ ...o, seul: true }).catch(() => { echec = true; }); assert(echec, String(code));
  }
});
Deno.test("service plein : le même modèle est appelé chez un autre service, avant tout remplaçant", async () => {
  const cf = { CLOUDFLARE_API_TOKEN: "cle-test-cloudflare-123", CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef" };
  for (const m of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]) {
    const s = services({ [m]: 429 }), r = await poser({ env: envDe({ ...groq, ...cf }), fetchImpl: s.f, choisi: { fournisseur: "groq", modele: m } });
    assertEquals([r.model, r.provider, s.vus.length], [`@cf/${m}`, "Cloudflare", 2]); assert(memeModele(r.model, m));
  }
  assert(!memeModele("openai/gpt-oss-20b", "openai/gpt-oss-120b")); assert(memeModele(ULTRA, "nvidia/nemotron-3-ultra-550b-a55b"));
});
Deno.test("Auto n'envoie jamais une question aux modèles gratuits d'OpenRouter", async () => {
  const s = services({ "openai/gpt-oss-120b": 500, "openai/gpt-oss-20b": 500 }); await poser({ env: envDe({ ...groq, ...or }), fetchImpl: s.f }).catch(() => {});
  assert(s.vus.length > 0 && s.vus.every((v) => v.service === "api.groq.com"), JSON.stringify(s.vus.map((v) => v.service)));
});
Deno.test("catalogue : prix lus chez OpenRouter même sans clé, modèles hors conversation écartés", async () => {
  const f = (async (u: string | URL | Request) => Response.json({ data: String(u).includes("openrouter") ? [{ id: "a/b:free", name: "B", pricing: { prompt: "0", completion: "0" } }, { id: "a/c", name: "C", pricing: { prompt: "0.1", completion: "1" } }] : [{ id: "whisper-large-v3" }, { id: "openai/gpt-oss-120b" }] })) as typeof fetch;
  const c = await catalogueEnDirect({ env: envDe(groq), fetchImpl: f });
  assertEquals(c.modeles.map((m) => [m.modele, m.gratuit]), [["openai/gpt-oss-120b", null], ["a/b:free", true], ["a/c", false]].sort((x, y) => c.modeles.findIndex((m) => m.modele === x[0]) - c.modeles.findIndex((m) => m.modele === y[0])));
  assertEquals(c.services.find((x) => x.id === "openrouter"), { id: "openrouter", nom: "OpenRouter", pret: false, lu: true });
});

Deno.test("Gemma : aucun réglage de réflexion envoyé, raisonnement masqué ; essais manqués expliqués", async () => {
  const { modelOptions, PROVIDERS, stripThinking, hostedChat, resetCatalog } = await import("../_shared/heberge.ts");
  const { raisonEssai } = await import("../_shared/modeles_ligne.ts");
  const g = PROVIDERS.find((p) => p.id === "gemini")!;
  assertEquals(modelOptions(g, "gemma-4-31b-it"), {}); assertEquals(modelOptions(g, "gemini-3.5-flash-lite"), { reasoning_effort: "low" });
  assertEquals(stripThinking("<thought>je calcule</thought>Bonjour"), "Bonjour");
  resetCatalog();
  const vu: string[] = [], sse = ["<tho", "ught>secret", "</thought>", "Yamous", "soukro."].map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`).join("") + "data: [DONE]\n\n";
  const faux = (async (u: string) => u.includes("/models") ? new Response('{"data":[]}') : new Response(sse)) as unknown as typeof fetch;
  const r = await hostedChat([{ role: "user", content: "x" }], (t) => vu.push(t), { choisi: { fournisseur: "gemini", modele: "gemma-4-31b-it" }, seul: true, fetchImpl: faux, env: (k) => k === "GEMINI_API_KEY" ? "cle-test-gemini-12345" : "" });
  assertEquals([r.text, vu.join("")], ["Yamoussoukro.", "Yamoussoukro."]); resetCatalog();
  assert(/limite d’utilisation atteinte/.test(raisonEssai("groq/x : HTTP 429")) && /n’existe plus/.test(raisonEssai("HTTP 410")) && /Trop lent/.test(raisonEssai("Signal timed out.")));
});

Deno.test("images : réserve du jour vide reconnue, simple saturation non", async () => {
  const { generateImage, ImagesEpuisees } = await import("../_shared/images.ts");
  const essai = async (t: string) => { try { await generateImage("x", { fetchImpl: (async () => new Response(t, { status: 429 })) as unknown as typeof fetch }); } catch (e) { return e instanceof ImagesEpuisees; } };
  assertEquals(await essai('{"errors":[{"message":"you have used up your daily free allocation of 10,000 neurons"}]}'), true);
  assertEquals(await essai('{"errors":[{"message":"rate limited"}]}'), false);
});

Deno.test("créer une entreprise en Côte d'Ivoire mène à la page officielle, jamais pour un autre pays", async () => {
  const { reconnu } = await import("../_shared/modeles.ts"), { pagesDemarche } = await import("../_shared/pages_officielles.ts");
  const p = pagesDemarche("comment créer une entreprise en Côte d'Ivoire");
  if (p.length !== 1 || !reconnu(p[0].url)) throw new Error("page officielle attendue");
  for (const t of ["comment créer une entreprise au Sénégal", "histoire de la Côte d'Ivoire"]) if (pagesDemarche(t).length) throw new Error(t);
});

Deno.test("modèle Google ajouté depuis la console sans conseil : l'avertissement de confidentialité est montré", async () => {
  const { modelesPublics } = await import("../_shared/modeles_ligne.ts");
  const m = { id: "gemma-x", nom: "Gemma X", description: "", fournisseur: "gemini", modele: "gemma-x", note: "", reflexion: false, payant: false, actif: true };
  const [p] = modelesPublics([m], (k: string) => k === "GEMINI_API_KEY" ? "x".repeat(40) : "");
  if (!/Google/.test(p?.note ?? "")) throw new Error(JSON.stringify(p));
});

Deno.test("lecture d'une page : en-tête sans accent, titres et puces vides retirés", async () => {
  const { readLink, htmlToText } = await import("../_shared/liens.ts");
  let ua = "";
  const page = `<title>T</title><ul><li>\r\n</li><li>Statuts</li></ul><h2>\r\n<span>Pièces</span></h2><p>${"texte ".repeat(30)}</p>`;
  const r = await readLink("https://exemple.org/a", { resolve: async () => ["93.184.216.34"], fetchImpl: (async (_u: unknown, i: RequestInit) => { ua = (i.headers as Record<string, string>)["User-Agent"]; return new Response(page, { headers: { "content-type": "text/html" } }); }) as typeof fetch });
  if (!r || /[^\x20-\x7e]/.test(ua) || !/AuraAssistant/.test(ua)) throw new Error(ua);
  const { text } = htmlToText(page);
  if (/^(-|##)$/m.test(text) || !/- Statuts/.test(text) || !/## Pièces/.test(text)) throw new Error(text);
  for (const f of ["../_shared/liens.ts", "../aura-veille/veille.ts", "../_shared/savoir.ts"]) {
    const s = await Deno.readTextFile(new URL(f, import.meta.url));
    for (const m of s.matchAll(/(?:"User-Agent": |UA = )"([^"]*)"/g)) if (/[^\x20-\x7e]/.test(m[1])) throw new Error(`${f} : ${m[1]}`);
  }
});

Deno.test("démarches ivoiriennes : la bonne page officielle, et rien pour un autre pays ou un autre sujet", async () => {
  const { pagesDemarche } = await import("../_shared/pages_officielles.ts"), { reconnu } = await import("../_shared/modeles.ts");
  const ou = (t: string, f?: string) => pagesDemarche(t, f).map((p) => { if (!reconnu(p.url)) throw new Error(p.url); return new URL(p.url).pathname.split("/").filter(Boolean).pop(); }).join(",");
  const A = "Africa/Abidjan";
  for (const [t, f, attendu] of [
    ["comment obtenir un passeport en Côte d'Ivoire", undefined, "passeport-en-cote-divoire"],
    ["je veux renouveler ma carte d'identité", A, "documents-a-fournir"],
    ["j'ai perdu ma CNI", A, "documents-a-fournir"],
    ["combien coûte le casier judiciaire", A, "cj"],
    ["certificat de nationalité ivoirienne : quelles pièces ?", undefined, "cni"],
    ["où demander un extrait d'acte de naissance à Bouaké", undefined, "1"],
    ["comment avoir mon extrait de naissance", A, "1"],
    ["prix du permis de conduire à Abidjan", undefined, "permis_de_conduire.pdf"],
    ["comment avoir le permis", A, "permis_de_conduire.pdf"],
    ["renouveler mon passeport", undefined, ""], ["renouveler mon passeport", "Europe/Paris", ""],
    ["passeport sénégalais, quelles pièces ?", A, ""], ["casier judiciaire en France", A, ""],
    ["pays sans visa avec un passeport ivoirien", undefined, ""], ["permis de construire à Abidjan", undefined, ""],
    ["le permis d'exploitation minière en Côte d'Ivoire", undefined, ""], ["déclarer la naissance de mon fils à Abidjan", undefined, ""],
    ["quelle est la capitale de la Côte d'Ivoire", A, ""],
  ] as [string, string | undefined, string][]) if (ou(t, f) !== attendu) throw new Error(`${t} → ${ou(t, f)} au lieu de ${attendu}`);
});

import { demandePresentation } from "../_shared/modeles.ts";
Deno.test("présentation : reconnue quand il faut la fabriquer, pas pour une question ou un montage de photos", () => {
  for (const m of ["Prépare une présentation sur le cacao", "crée un powerpoint pour mon entreprise", "fais-moi 8 slides sur l'eau", "Je veux un diaporama sur la santé", "Crée une présentation de mon projet"]) if (!demandePresentation(m)) throw new Error(m);
  for (const m of ["Comment faire une transition dans PowerPoint ?", "fais un diaporama avec mes photos", "Crée une vidéo de présentation", "écris une lettre de présentation", "Bonjour"]) if (demandePresentation(m)) throw new Error(m);
});

import { niveauExpert, reperes, trouver } from "../_shared/competences.ts";
Deno.test("niveau expert : propre à chaque famille, honnête, sans changer les fiches validées", () => {
  const n = ["metiers", "etudes", "administration", "creation", "quotidien"].map(niveauExpert);
  if (new Set(n).size !== 5 || n.some((t) => !t.includes("Ne prétends jamais avoir un diplôme") || !t.includes("absent des sources"))) throw new Error("niveau");
  if (trouver("creation-video-plan")!.fiche.includes("Niveau attendu")) throw new Error("fiche modifiée");
});

Deno.test("repères d'expert : au bon domaine, avec leur source ; chaque domaine existe", async () => {
  if (reperes("creation-presentation-plan").split("\n- ").length !== 3 || reperes("quotidien-cuisine-liste") !== "") throw new Error("choix");
  const src = await Deno.readTextFile(new URL("../_shared/competences.ts", import.meta.url)), ids = [...src.slice(src.indexOf("const REPERES"), src.indexOf("export const reperes")).matchAll(/"((?:creation|metiers)-[a-z]+)"/g)].map((x) => x[1]);
  if (ids.length < 15) throw new Error("lecture");
  for (const id of ids) if (!trouver(`${id}-${id.startsWith("creation") ? "plan" : "devis"}`) || !reperes(`${id}-x`).includes("Source : ")) throw new Error(id);
});
