import { assert, assertEquals } from "jsr:@std/assert@1";
import { aPrevenir, bilan, courrielAlerte, limiteEnVigueur, plafondMois } from "../_shared/quotas.ts";
import { SupabaseStore } from "../_shared/store.ts";
const rien = () => undefined;
Deno.test("quota : la console décide, une valeur illisible est ignorée", () => {
  assertEquals(limiteEnVigueur("conversation", { limites: { conversation: { free: 40 } } }, rien).free, 40);
  // deno-lint-ignore no-explicit-any
  for (const v of [0, -3, 2.5, "9" as any, NaN]) assertEquals(limiteEnVigueur("conversation", { limites: { conversation: { free: v } } }, rien).free, 100);
  assertEquals(limiteEnVigueur("conversation", null, rien).premium, 600);
});
Deno.test("alerte à 80 %, puis zéro", () => { assertEquals(aPrevenir(79, 100), null); assertEquals(aPrevenir(80, 100), { reste: 20, max: 100 }); assertEquals(aPrevenir(130, 100), { reste: 0, max: 100 }); });
Deno.test("bilan : des nombres, jamais une personne", () => {
  const j = "2026-12-25", r = bilan([{ key: `conversation:user:SECRET1:${j}`, n: 85 }, { key: `conversation:user:SECRET2:${j}`, n: 120 }, { key: `conversation:user:SECRET3:2026-12-24`, n: 99 }, { key: `conversation:jour:${j}`, n: 2500 }], null, j);
  const c = r.find((x) => x.type === "conversation")!; assertEquals([c.total, c.personnes, c.record, c.proches, c.atteints, c.niveau], [2500, 2, 120, 1, 1, "attention"]); assert(!JSON.stringify(r).includes("SECRET"));
  assert(/83 %/.test(courrielAlerte("Questions", 2500, 3000, "https://x.test").sujet));
});
Deno.test("une personne qui a fini son quota n'entame plus la part des autres ; l'alerte ne part qu'une fois", async () => {
  const n: Record<string, number> = {}; const suite = (cle: string) => { const o: Record<string, unknown> = {}; let k = ""; for (const m of ["select", "in", "order", "limit"]) o[m] = () => o; o.eq = (_: string, v: string) => { k = v; return o; }; o.maybeSingle = async () => ({ data: cle === "rate_hits" ? { n: n[k] ?? 0 } : null, error: null }); o.then = (ok: (v: unknown) => void) => ok({ data: cle === "app_settings" ? [{ key: "quotas", value: { limites: { conversation: { free: 3, site: 5 } } } }] : [], error: null }); return o; };
  // deno-lint-ignore no-explicit-any
  const s = new SupabaseStore({ rpc: async (_: string, a: any) => ({ data: (n[a.p_key] = (n[a.p_key] ?? 0) + 1) <= a.p_limit, error: null }), from: (t: string) => suite(t) } as any);
  s.isAdmin = async () => false; s.premiumUntil = async () => null;
  const r = []; for (let i = 0; i < 6; i++) r.push(await s.dailyLimit("conversation", "u1")); assertEquals(r, [true, true, true, false, false, false]);
  const site = () => Object.entries(n).find(([k]) => k.startsWith("conversation:jour:"))![1]; assertEquals(site(), 3);
  assertEquals(await s.quotaReste("u1"), { reste: 0, max: 3 }); assertEquals(await s.quotaReste("u2"), null);
  await s.dailyLimit("conversation", "u2"); await s.dailyLimit("conversation", "u2"); await new Promise((o) => setTimeout(o, 20)); assertEquals(await s.dailyLimit("conversation", "u3"), false, "limite du site");
  assert(Object.keys(n).some((k) => k.startsWith("alerte:conversation:jour:")));
});

Deno.test("plafond du mois : éteint sans réglage, puis refus propre et réponse simplifiée", async () => {
  for (const m of [null, undefined, { free: 0, premium: 2, site: 3 }, { free: 1.5, premium: 2, site: 3 }, { free: 1, premium: 2 }]) assertEquals(plafondMois({ mois: m as never }), null);
  const essai = async (mois: unknown, reponse: unknown, error: unknown = null) => {
    const appels: { f: string; a: Record<string, unknown> }[] = [], o: Record<string, unknown> = {}; for (const m of ["select", "in", "eq", "order", "limit"]) o[m] = () => o;
    o.maybeSingle = async () => ({ data: { n: 590 }, error: null }); o.then = (ok: (v: unknown) => void) => ok({ data: [{ key: "quotas", value: { mois } }], error: null });
    // deno-lint-ignore no-explicit-any
    const s = new SupabaseStore({ rpc: async (f: string, a: any) => { appels.push({ f, a }); return f === "aura_compter_mois" ? { data: reponse, error } : { data: true, error: null }; }, from: () => o } as any);
    s.isAdmin = async () => false; s.premiumUntil = async () => null; (SupabaseStore as unknown as { regles: { expire: number } }).regles.expire = 0;
    return { r: await s.hostedQuota("u1"), oral: await s.hostedQuota("u1", true), reste: await s.quotaReste("u1"), mois: appels.filter((x) => x.f === "aura_compter_mois"), alerte: appels.some((x) => String(x.a.p_key).startsWith("alerte:mois:")) };
  };
  const P = { free: 600, premium: 1500, site: 4500 };
  const eteint = await essai(undefined, null); assertEquals([eteint.r, eteint.mois.length], [true, 0]);
  const libre = await essai(P, { ok: true, personne: 5, site: 40 }); assertEquals([libre.r, libre.oral, libre.alerte, libre.mois[0].a], [true, true, false, { p_user: "u1", p_max: 600, p_site: 4500 }]);
  assertEquals((await essai(P, { ok: false, raison: "personne" })).r, "eco"); const site = await essai(P, { ok: false, raison: "site" }); assertEquals([site.r, site.oral, site.alerte], ["eco", "eco", true]);
  assertEquals((await essai(P, null, { message: "table absente" })).r, true, "une panne du compteur ne prive personne");
  assertEquals((SupabaseStore as unknown as { regles: { expire: number } }).regles.expire > 0, true); (SupabaseStore as unknown as { regles: { expire: number } }).regles.expire = 0;
  assert(/limite du mois/.test(courrielAlerte("Questions", 4000, 4500, "https://x.test", "mois").sujet));
});
