import { assert, assertEquals } from "jsr:@std/assert@1";
import { adminClient, corpsValide } from "../_shared/store.ts";

Deno.test("envoi à la base : un émoji coupé ou un caractère nul est retiré, le reste ne bouge pas", () => {
  assertEquals(JSON.parse(corpsValide(JSON.stringify({ a: "CNI \ud83c", b: ["x\u0000y", 3, null], c: "🇨🇮 ok" }))), { a: "CNI ", b: ["xy", 3, null], c: "🇨🇮 ok" });
  for (const c of ['{"a":"🇨🇮 été","n":12345}', "pas du json \\ud83c", JSON.stringify({ code: "\\ud83c" })]) assertEquals(corpsValide(c), c);
});
Deno.test("envoi à la base : le client du serveur passe bien par ce contrôle", async () => {
  Deno.env.set("SUPABASE_URL", "http://base.test"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "cle-de-test");
  const vrai = globalThis.fetch; let recu = "";
  globalThis.fetch = (async (_: unknown, i?: RequestInit) => { recu = String(i?.body); return new Response("[]", { status: 201, headers: { "Content-Type": "application/json" } }); }) as typeof fetch;
  try { await adminClient().from("procedures").insert({ titre: "coupé \ud83c" }); } finally { globalThis.fetch = vrai; }
  assert(/coupé/.test(recu) && !/\\ud83c/i.test(recu), recu);
});
