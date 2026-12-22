// supabase/functions/tests/ssrf_test.ts — lancé avec les autres tests du serveur
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { assertPublicHttpsUrl, isBlockedIp, safeFetch, type Resolver } from "../_shared/ssrf.ts";

const DNS: Record<string, string[]> = {
  "ollama.exemple.com": ["203.0.113.10"],
  "mixte.exemple.com": ["203.0.113.10", "10.0.0.5"],      // un seul résultat interne suffit à refuser
  "rebind.exemple.com": ["127.0.0.1"],
  "meta.exemple.com": ["169.254.169.254"],
  "v6.exemple.com": ["2001:4860:4860::8888"],
  "v6local.exemple.com": ["fd12:3456::1"],
};
const resolve: Resolver = (h) => Promise.resolve(DNS[h] ?? []);
const OK = ["ollama.exemple.com", "mixte.exemple.com", "rebind.exemple.com", "meta.exemple.com", "v6.exemple.com", "v6local.exemple.com"];

Deno.test("isBlockedIp : adresses internes IPv4", () => {
  for (const ip of ["127.0.0.1", "127.255.255.254", "10.0.0.1", "172.16.0.1", "172.31.255.255", "192.168.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255"]) {
    assertEquals(isBlockedIp(ip), true, ip);
  }
});
Deno.test("isBlockedIp : limites des plages (pas de faux positif)", () => {
  for (const ip of ["172.15.255.255", "172.32.0.0", "8.8.8.8", "41.202.1.1", "100.63.255.255", "100.128.0.1", "169.253.1.1", "192.169.0.1"]) {
    assertEquals(isBlockedIp(ip), false, ip);
  }
});
Deno.test("isBlockedIp : IPv6 internes et IPv4 déguisées en IPv6", () => {
  for (const ip of ["::1", "::", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "::ffff:10.0.0.1", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "64:ff9b::7f00:1", "2002:7f00:1::", "[::1]", "n'importe quoi"]) {
    assertEquals(isBlockedIp(ip), true, ip);
  }
});
Deno.test("isBlockedIp : IPv6 publiques autorisées", () => {
  for (const ip of ["2001:4860:4860::8888", "::ffff:8.8.8.8", "2606:4700:4700::1111"]) assertEquals(isBlockedIp(ip), false, ip);
});
Deno.test("assertPublicHttpsUrl : refuse les écritures déguisées de 127.0.0.1 et des métadonnées cloud", async () => {
  for (const u of ["https://2130706433/", "https://0x7f000001/", "https://0177.0.0.1/", "https://127.1/", "https://[::ffff:127.0.0.1]/", "https://[::1]/",
                   "https://169.254.169.254/latest/meta-data/", "https://2852039166/", "https://0xa9fea9fe/"]) {
    await assertRejects(() => assertPublicHttpsUrl(u, ["127.0.0.1", "169.254.169.254", "[::1]"], resolve), Error, undefined, u);
  }
});
Deno.test("assertPublicHttpsUrl : hôtes internes par le nom", async () => {
  for (const u of ["https://localhost/", "https://app.localhost/", "https://nas.local/", "https://db.internal/"]) {
    await assertRejects(() => assertPublicHttpsUrl(u, ["localhost", "app.localhost", "nas.local", "db.internal"], resolve), Error, "interne");
  }
});
Deno.test("assertPublicHttpsUrl : un nom qui résout vers une adresse interne est refusé", async () => {
  for (const h of ["mixte.exemple.com", "rebind.exemple.com", "meta.exemple.com", "v6local.exemple.com"]) {
    await assertRejects(() => assertPublicHttpsUrl(`https://${h}/`, OK, resolve), Error, "interne");
  }
});
Deno.test("assertPublicHttpsUrl : cas acceptés", async () => {
  assertEquals((await assertPublicHttpsUrl("https://ollama.exemple.com/api/chat", OK, resolve)).hostname, "ollama.exemple.com");
  assertEquals((await assertPublicHttpsUrl("https://OLLAMA.exemple.com./x", OK, resolve)).hostname.startsWith("ollama.exemple.com"), true);
  assertEquals((await assertPublicHttpsUrl("https://v6.exemple.com/", OK, resolve)).hostname, "v6.exemple.com");
});
Deno.test("assertPublicHttpsUrl : protocole, identifiants, port, allowlist", async () => {
  await assertRejects(() => assertPublicHttpsUrl("http://ollama.exemple.com/", OK, resolve), Error, "https");
  await assertRejects(() => assertPublicHttpsUrl("ftp://ollama.exemple.com/", OK, resolve), Error, "https");
  await assertRejects(() => assertPublicHttpsUrl("https://admin:mdp@ollama.exemple.com/", OK, resolve), Error, "identifiants");
  await assertRejects(() => assertPublicHttpsUrl("https://ollama.exemple.com:11434/", OK, resolve), Error, "port");
  await assertRejects(() => assertPublicHttpsUrl("https://autre.exemple.com/", OK, resolve), Error, "autorisé");
  await assertRejects(() => assertPublicHttpsUrl("https://ollama.exemple.com/", [], resolve), Error, "vide");
  await assertRejects(() => assertPublicHttpsUrl("https://exemple.com/", ["exemple.com"], resolve), Error, "introuvable");
  await assertRejects(() => assertPublicHttpsUrl("pas une url", OK, resolve));
});
Deno.test("assertPublicHttpsUrl : l'astuce « autorisé@interne » ne passe pas", async () => {
  // Le vrai hôte est ce qui suit le @ ; il n'est pas dans la liste.
  await assertRejects(() => assertPublicHttpsUrl("https://ollama.exemple.com@127.0.0.1/", OK, resolve));
  await assertRejects(() => assertPublicHttpsUrl("https://ollama.exemple.com#@127.0.0.1/", ["127.0.0.1"], resolve));
});
Deno.test("safeFetch : redirections interdites et délai posé", async () => {
  const orig = globalThis.fetch; let seen: RequestInit | undefined;
  globalThis.fetch = ((_u: unknown, init?: RequestInit) => { seen = init; return Promise.resolve(new Response("ok")); }) as typeof fetch;
  try {
    const r = await safeFetch("https://ollama.exemple.com/api/tags", { method: "GET" }, OK, resolve);
    assertEquals(await r.text(), "ok");
    assertEquals(seen?.redirect, "error");
    assertEquals(seen?.signal instanceof AbortSignal, true);
    await assertRejects(() => safeFetch("https://rebind.exemple.com/", {}, OK, resolve), Error, "interne");
  } finally { globalThis.fetch = orig; }
});
