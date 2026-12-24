// AURA — protections partagées : limites de débit (IP, compte, plafond global) et adresse sûre du serveur de modèles.
// Inspiré de l'audit externe, adapté à Aura (pas de dépendance réseau supplémentaire).

export function clientIp(req: Request): string {
  return (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "inconnue";
}

type Rpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;

/** Faux si la limite est dépassée. En cas d'erreur de la base, on refuse (échec fermé). */
export async function allow(rpc: Rpc, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await rpc("hit_rate", { p_key: key, p_limit: max, p_window_seconds: windowSeconds });
  return !error && data === true;
}

/** Barrière d'une question : par IP (minute et jour), puis plafond global du jour. Le débit par compte est vérifié à part. */
export async function guardAsk(rpc: Rpc, req: Request, isAnonymous: boolean): Promise<{ ok: boolean; status: number; reason: string }> {
  const ip = clientIp(req), day = new Date().toISOString().slice(0, 10);
  // Les trois comptages partent ensemble : l'attente est celle du plus lent, pas leur somme.
  const [minute, jour, global] = await Promise.all([
    allow(rpc, `ip:${ip}:min`, isAnonymous ? 15 : 30, 60),
    allow(rpc, `ip:${ip}:jour`, isAnonymous ? 300 : 1000, 86400),
    allow(rpc, `global:${day}`, Number(Deno.env.get("AURA_GLOBAL_DAILY_CAP") ?? 50000), 86400),
  ]);
  if (!minute) return { ok: false, status: 429, reason: "Trop de questions depuis cette connexion. Patientez une minute." };
  if (!jour) return { ok: false, status: 429, reason: "Limite quotidienne atteinte pour cette connexion. Revenez demain." };
  if (!global) return { ok: false, status: 503, reason: "Aura est très sollicitée aujourd'hui. Réessayez plus tard." };
  return { ok: true, status: 200, reason: "" };
}

// Protection contre la falsification de requêtes côté serveur (SSRF) : voir _shared/ssrf.ts.
