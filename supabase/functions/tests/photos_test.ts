import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { chercherPhoto, photoConvient, recherches } from "../_shared/photos.ts";
import { parsePlan } from "../_shared/images.ts";
import { parseScenario, fixerPersonnages } from "../_shared/production.ts";

const CLE = "12345678-0123456789abcdef012345678";
const jpg = () => { const o = new Uint8Array(2000); o[0] = 0xff; o[1] = 0xd8; return o; };
const hit = (id: number, o = {}) => ({ id, user: "Awa](x)", pageURL: `https://pixabay.com/photos/marche-${id}/`, largeImageURL: `https://pixabay.com/get/${id}.jpg`, ...o });
async function avecCle<T>(f: () => Promise<T>): Promise<T> { Deno.env.set("PIXABAY_API_KEY", CLE); try { return await f(); } finally { Deno.env.delete("PIXABAY_API_KEY"); } }

Deno.test("photos : recherche élargie, photo déjà prise écartée, résultat gardé un jour, auteur nettoyé", () => avecCle(async () => {
  const vus: string[] = [], garde = new Map<string, any>();
  const fetchImpl = (async (u: string) => { vus.push(u); return u.includes("/api/") ? Response.json({ hits: u.includes("q=market+woman+fruit") ? [] : [hit(1), hit(2), hit(3, { pageURL: "https://mauvais.test/x" })] }) : new Response(jpg()); }) as unknown as typeof fetch;
  const memoire = { webMemoire: async (c: string) => garde.get(c) ?? null, retenirWeb: async (c: string, h: unknown) => { garde.set(c, h); } };
  const o = { recherche: "market woman fruit", prompt: "x", vertical: true, exclure: ["1"], memoire, fetchImpl };
  const p = await chercherPhoto(o);
  assertEquals([p?.id, p?.page, /[\[\]()]/.test(p!.auteur)], ["2", "https://pixabay.com/photos/marche-2/", false]);
  assert(vus[0].includes("safesearch=true") && vus[0].includes("orientation=vertical"));
  const n = vus.filter((u) => u.includes("market+woman&") || u.includes("q=market+woman&")).length; await chercherPhoto(o);
  assertEquals(vus.filter((u) => u.includes("q=market+woman&")).length, n, "la même recherche n'est pas refaite");
  assert(![...garde.values()].some((v) => JSON.stringify(v).includes(CLE)));
}));
Deno.test("photos : la clé n'apparaît jamais dans une erreur ; sans clé, rien n'est appelé", async () => {
  await avecCle(async () => { const e = await assertRejects(() => chercherPhoto({ prompt: "a lion", fetchImpl: (async (u: string) => { throw new Error(`échec ${u}`); }) as unknown as typeof fetch }), Error); assert(!e.message.includes(CLE)); });
  assertEquals(await chercherPhoto({ prompt: "a lion", fetchImpl: (() => { throw new Error("appelé"); }) as unknown as typeof fetch }), null);
});
Deno.test("photos : un dessin, un logo ou une affiche ne sont jamais remplacés ; mots utiles tirés de la description", () => {
  assert(photoConvient("Photorealistic market in Abidjan, 50mm lens"));
  for (const t of ["Vector logo of a lion, photographic light", "watercolor of a lion", "3D render of a photorealistic car", "photorealistic poster"]) assert(!photoConvient(t), t);
  assertEquals(recherches(undefined, "Photorealistic portrait of a woman selling fruit at the market")[0], "woman selling fruit market");
  assertEquals(recherches("beach sunset", "x"), ["beach sunset", "beach"]);
});
Deno.test("photos : mots de recherche gardés dans le plan et le scénario, facultatifs", () => {
  const p = parsePlan('{"ok":true,"prompt":"a long description here","legende":"l","recherche":"lion savanna"}'); assertEquals(p.ok && p.recherche, "lion savanna");
  const sc = parseScenario('{"ok":true,"titre":"t","scenes":[{"narration":"n","image_en":"a lion","recherche_en":"lion"},{"narration":"n","image_en":"b"}]}');
  assertEquals(sc.ok && fixerPersonnages(sc).scenes.map((s) => (s as { recherche_en?: string }).recherche_en), ["lion", undefined]);
});

import { chercherClip } from "../_shared/photos.ts";
Deno.test("extraits filmés : le plus ressemblant d'abord ; trop court, trop lourd, dénudé ou hors sujet écarté", () => avecCle(async () => {
  const vus: string[] = [], v = (id: number, duration: number, size: number, tags: string) => ({ id, duration, tags, user: "Awa", pageURL: `https://pixabay.com/videos/x-${id}/`, videos: { small: { url: `https://cdn.pixabay.com/${id}.mp4`, size } } });
  const mp4 = new Uint8Array(2000); mp4.set(new TextEncoder().encode("ftyp"), 4);
  const hits = [v(1, 2, 1e6, "fruits, market, vendor"), v(2, 9, 9e6, "fruits, market, vendor"), v(4, 9, 1e6, "street, city, market"), v(5, 9, 1e6, "sexy, fruits, market, vendor"), v(3, 9, 1e6, "fruit, vendors, market")];
  const fetchImpl = (async (u: string) => { vus.push(u); return u.includes("/api/") ? Response.json({ hits }) : new Response(mp4); }) as unknown as typeof fetch;
  const c = await chercherClip({ recherche: "morning market vendor fruits", prompt: "x", fetchImpl }); assertEquals(c?.id, "3"); assert(vus[0].includes("safesearch=true") && !vus.some((u) => u.includes("morning")));
  assertEquals(await chercherClip({ recherche: "snow mountain", prompt: "x", fetchImpl }), null);
}));
