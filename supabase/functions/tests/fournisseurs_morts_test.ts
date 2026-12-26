import { assert, assertEquals } from "jsr:@std/assert@1";
import { hostedChat, resetCatalog } from "../_shared/heberge.ts";

Deno.test("fournisseurs : clé refusée ou modèle retiré → plus jamais rappelés, la réponse arrive quand même", async () => {
  const appels: string[] = [], cles: Record<string, string> = { CEREBRAS_API_KEY: "cle-refusee-123456", GEMINI_API_KEY: "cle-valable-123456" };
  const fetchImpl = (async (u: string | URL | Request, init?: RequestInit) => {
    const url = String(u);
    if (url.includes("cerebras") && url.endsWith("/models")) return new Response("{}", { status: 401 });
    if (url.endsWith("/models")) return Response.json({ data: [{ id: "models/gemini-3.0-flash" }, { id: "models/gemini-2.5-flash" }] });
    const m = JSON.parse(String(init?.body)).model as string; appels.push(url.includes("cerebras") ? "cerebras" : m);
    if (m.includes("3.0")) return new Response("{}", { status: 404 });
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: "Bonjour." } }] })}\n\ndata: [DONE]\n\n`);
  }) as typeof fetch;
  resetCatalog();
  try {
    const poser = async () => (await hostedChat([{ role: "user", content: "Bonjour" }], () => {}, { env: (k) => cles[k] ?? "", fetchImpl })).text;
    assertEquals(await poser(), "Bonjour."); assertEquals(await poser(), "Bonjour.");
    assert(!appels.includes("cerebras"), "clé refusée, service rappelé");
    assertEquals(appels.filter((m) => m.includes("3.0")).length, 1);
  } finally { resetCatalog(); }
});
