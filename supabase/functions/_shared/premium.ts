// Aura Premium : limites quotidiennes. Gratuit pour tous ; Premium = limites plus hautes et une réserve séparée,
// donc pas de blocage quand le quota gratuit du site est épuisé. Chaque valeur peut être changée par variable
// d'environnement : AURA_LIMIT_<TYPE>_<FREE|PREMIUM|SITE|SITE_PREMIUM> (ex. AURA_LIMIT_IMAGE_PREMIUM=80).
export type LimitKind = "image" | "vision" | "media" | "scenario" | "prodimage" | "web" | "conversation" | "lecon" | "emploi" | "emploiweb" | "demarche" | "candidature" | "oral" | "document";
export interface Limit { free: number; premium: number; site: number; sitePremium: number }

export const LIMITS: Record<LimitKind, Limit> = {
  conversation: { free: 100, premium: 600, site: 3000, sitePremium: 5000 },   // réponses par jour ; chaque service gratuit a sa propre limite et le suivant prend le relais
  image: { free: 10, premium: 60, site: 200, sitePremium: 1000 },           // images dans la conversation
  vision: { free: 20, premium: 100, site: 150, sitePremium: 600 },           // photos jointes regardées par Aura
  media: { free: 15, premium: 60, site: 150, sitePremium: 600 },            // transcriptions audio / vidéo
  scenario: { free: 10, premium: 40, site: 300, sitePremium: 2000 },        // scénarios de la productrice
  prodimage: { free: 40, premium: 200, site: 400, sitePremium: 3000 },      // images des scènes
  web: { free: 20, premium: 40, site: 30, sitePremium: 300 },                // recherches web
  lecon: { free: 10, premium: 60, site: 400, sitePremium: 3000 },           // leçons et révisions du mode Apprendre
  emploi: { free: 3, premium: 20, site: 500, sitePremium: 3000 },           // recherches d'offres lancées à la main
  emploiweb: { free: 2, premium: 6, site: 20, sitePremium: 60 },            // recherches web d'offres locales (quota web limité)
  demarche: { free: 5, premium: 30, site: 300, sitePremium: 2000 },         // plans de démarches pas à pas
  candidature: { free: 10, premium: 60, site: 500, sitePremium: 3000 },     // dossiers de candidature
  document: { free: 60, premium: 600, site: 300, sitePremium: 3000 },         // passages de documents traduits, corrigés ou résumés (environ 1 page chacun)
  oral: { free: 120, premium: 600, site: 1500, sitePremium: 4000 },         // phrases de la conversation orale (transcription)
};

/** Limite effective, avec les éventuelles valeurs de l'exploitant. */
export function limitFor(kind: LimitKind, env: (k: string) => string | undefined = (k) => Deno.env.get(k)): Limit {
  const base = LIMITS[kind], out = { ...base };
  for (const [field, name] of [["free", "FREE"], ["premium", "PREMIUM"], ["site", "SITE"], ["sitePremium", "SITE_PREMIUM"]] as const) {
    const v = Number(env(`AURA_LIMIT_${kind.toUpperCase()}_${name}`));
    if (Number.isFinite(v) && v > 0) out[field] = Math.round(v);
  }
  return out;
}

/** Clés de comptage du jour : par personne et pour le site (réserve gratuite ou réserve Premium). */
export function limitKeys(kind: LimitKind, userId: string, premium: boolean, day = new Date().toISOString().slice(0, 10)) {
  return { user: `${kind}:user:${userId}:${day}`, site: `${kind}:${premium ? "premium" : "jour"}:${day}` };
}

/** État d'un abonnement carte (Lemon Squeezy) → état Aura. Résilié = actif jusqu'à la fin de la période payée. */
export function cardStatus(status: string, renewsAt: string | null, endsAt: string | null): { status: "active" | "cancelled" | "expired"; end: string | null } {
  const end = endsAt ?? renewsAt ?? null;
  if (["active", "on_trial", "past_due"].includes(status)) return { status: "active", end };
  if (status === "cancelled") return { status: "cancelled", end };
  return { status: "expired", end: endsAt ?? new Date().toISOString() };
}

/** Vérifie la signature HMAC-SHA256 (hexadécimale) d'une notification, en temps constant. */
export async function validSignature(raw: string, signature: string, secret: string) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  let diff = 0; const s = signature.toLowerCase();
  for (let i = 0; i < 64; i++) diff |= hex.charCodeAt(i) ^ s.charCodeAt(i);
  return diff === 0;
}
