/**
 * Notifications d'appareil (Web Push), sans contenu : le message dit seulement qu'Aura a du nouveau, rien de personnel ne passe par Google, Apple ou Mozilla.
 * La clé qui signe est créée une fois par le serveur et reste dans Vault.
 */
export type ClePush = { publique: string; jwk: JsonWebKey };
export type MagasinPush = { cle(c?: ClePush): Promise<ClePush | null>; appareils(user: string): Promise<string[]>; oublier(adresse: string): Promise<void> };
const b64 = (d: ArrayBuffer | Uint8Array | string) => btoa(typeof d === "string" ? d : String.fromCharCode(...new Uint8Array(d as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const EC = { name: "ECDSA", namedCurve: "P-256" } as const;
/** Seuls les services de notification des navigateurs : jamais une autre adresse. */
export const adresseSure = (a: string) => { try { const u = new URL(a); return u.protocol === "https:" && !u.port && !u.username && /^(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com|web\.push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)$/.test(u.hostname); } catch { return false; } };
/** La clé gardée, créée à la première demande. Deux créations en même temps : la première gagne. */
export async function clePush(m: MagasinPush): Promise<ClePush> {
  const deja = await m.cle(); if (deja) return deja;
  const p = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]) as CryptoKeyPair;
  const c = await m.cle({ publique: b64(await crypto.subtle.exportKey("raw", p.publicKey)), jwk: await crypto.subtle.exportKey("jwk", p.privateKey) }); if (!c) throw new Error("clé de notification non gardée"); return c;
}
export async function signature(c: ClePush, adresse: string, maintenant = Date.now()): Promise<string> {
  const corps = `${b64(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${b64(JSON.stringify({ aud: new URL(adresse).origin, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: "https://aura-v12-autoheberge-mobile.vercel.app" }))}`;
  const k = await crypto.subtle.importKey("jwk", c.jwk, EC, false, ["sign"]);
  return `vapid t=${corps}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, new TextEncoder().encode(corps)))}, k=${c.publique}`;
}
/** Prévient les appareils de la personne. Rend le nombre d'appareils que le service a acceptés ; un appareil disparu est oublié. */
export async function prevenir(user: string, m: MagasinPush): Promise<number> {
  const l = (await m.appareils(user)).filter(adresseSure); if (!l.length) return 0;
  const c = await clePush(m);
  const r = await Promise.all(l.map(async (a) => {
    try {
      const x = await fetch(a, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000), headers: { Authorization: await signature(c, a), TTL: "86400", Urgency: "normal", "Content-Length": "0" } }); await x.body?.cancel();
      if (x.status === 404 || x.status === 410) await m.oublier(a); else if (!x.ok) console.error("aura-notification", x.status);
      return x.ok;
    } catch (e) { console.error("aura-notification", String((e as Error)?.message ?? e).slice(0, 120)); return false; }
  }));
  return r.filter(Boolean).length;
}
