import { assertEquals } from "jsr:@std/assert@1";
import { aRetirer } from "../_shared/store.ts";
const m = (id: string, role: string, content: string) => ({ id, role, content });
Deno.test("message modifié : lui et sa suite sortent de la conversation, rien d'autre", () => {
  const fil = [m("6", "assistant", "C"), m("5", "user", "oui"), m("4", "assistant", "B"), m("3", "user", "Un CV\n\n📎 photo.png"), m("2", "assistant", "A"), m("1", "user", "oui")];
  assertEquals(aRetirer(fil, "Un CV", 2), ["6", "5", "4", "3"]);
  assertEquals(aRetirer(fil, "oui", 1), ["6", "5"]); assertEquals(aRetirer(fil, "oui", 3), ["6", "5", "4", "3", "2", "1"]);
  assertEquals(aRetirer(fil, "inconnu", 1), []); assertEquals(aRetirer(fil, "oui", 9), []);
});
