// Audit : adresses, réseaux et appareils (vrais fichiers de web/reseaux).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { resoudre } from "../_shared/audit.ts";
// @ts-ignore module partagé avec la console
import { adresse, appareil, hexa, natureReseau } from "../../../web/src/reseau.js";
const lire = (n: string) => Deno.readFile(new URL(`../../../web/reseaux/${n}.gz`, import.meta.url)).catch(() => null);

Deno.test("adresses : IPv4, IPv6 courtes ou longues, adresses fausses refusées", () => {
  assertEquals(hexa("160.154.1.2"), "a09a0102"); assertEquals(adresse("a09a0102"), "160.154.1.2"); assertEquals(hexa("::ffff:8.8.8.8"), "08080808");
  assertEquals(hexa("2001:4860:4860::8888"), "20014860486000000000000000008888"); assertEquals(hexa("::1").length, 32);
  for (const x of ["", "300.1.1.1", "1.2.3", "a:b", "1::2::3", "../../etc", null]) assertEquals(hexa(x), "", String(x));
});
Deno.test("réseaux : pays, opérateur et nature d'adresses publiques connues", async () => {
  const { reseaux, manques } = await resoudre(["160.154.1.2", "8.8.8.8", "2001:4860:4860::8888", "n'importe quoi", "10.0.0.1"], lire);
  const ci = reseaux.find((r) => r.debut.startsWith("160.154."));
  assertEquals(ci?.pays, "CI"); assertEquals(ci?.nature, "abonne"); assertEquals(reseaux.filter((r) => /GOOGLE/.test(r.operateur ?? "") && r.nature === "serveur").length, 2); assert(manques <= 1);
  assertEquals((await resoudre(["8.8.8.8"], () => Promise.reject(new Error("panne")))), { reseaux: [], manques: 1 });
});
Deno.test("nature d'un réseau : VPN et serveurs reconnus, opérateurs mobiles laissés tranquilles", () => {
  for (const n of ["M247 - M247 Europe SRL", "CDNEXT - Datacamp Limited"]) assertEquals(natureReseau(n), "vpn", n);
  for (const n of ["AMAZON-02 - Amazon.com, Inc.", "HETZNER-AS", "DIGITALOCEAN-ASN", "OVH"]) assertEquals(natureReseau(n), "serveur", n);
  for (const n of ["AFRICATEL", "ORANGE-COTE-IVOIRE", "MTNCI-AS", "MOOV-CI", "FREE-SAS", "COMCAST-7922", "VODACOM"]) assertEquals(natureReseau(n), "abonne", n);
});
Deno.test("appareils : téléphone, ordinateur, modèle caché, robot", () => {
  const w = "AppleWebKit/537.36 (KHTML, like Gecko)";
  assertEquals(appareil(`Mozilla/5.0 (Linux; Android 10; K) ${w} Chrome/143.0.0.0 Mobile Safari/537.36`), { type: "telephone", nom: "Android (modèle caché par le navigateur)", navigateur: "Chrome 143" });
  assertEquals(appareil(`Mozilla/5.0 (Linux; Android 14; SM-A546B) ${w} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`), { type: "telephone", nom: "Android, SM-A546B", navigateur: "Samsung Internet 28" });
  assertEquals(appareil(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${w} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`).navigateur, "Edge 143");
  assertEquals(appareil("node").type, "robot"); assertEquals(appareil(null).type, "inconnu");
});
