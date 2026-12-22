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
  if (!(await allow(rpc, `ip:${ip}:min`, isAnonymous ? 15 : 30, 60))) return { ok: false, status: 429, reason: "Trop de questions depuis cette connexion. Patientez une minute." };
  if (!(await allow(rpc, `ip:${ip}:jour`, isAnonymous ? 300 : 1000, 86400))) return { ok: false, status: 429, reason: "Limite quotidienne atteinte pour cette connexion. Revenez demain." };
  if (!(await allow(rpc, `global:${day}`, Number(Deno.env.get("AURA_GLOBAL_DAILY_CAP") ?? 50000), 86400))) return { ok: false, status: 503, reason: "Aura est très sollicitée aujourd'hui. Réessayez plus tard." };
  return { ok: true, status: 200, reason: "" };
}

/** Protection contre la falsification de requêtes côté serveur (SSRF) pour l'adresse saisie dans la console. */
export function safeModelUrl(raw: string): URL {
  const u = new URL(raw);
  if (u.protocol !== "https:") throw new Error("Adresse https obligatoire.");
  if (u.username || u.password) throw new Error("L'adresse ne doit pas contenir d'identifiants.");
  const h = u.hostname.toLowerCase();
  const allowed = (Deno.env.get("OLLAMA_ALLOWED_HOSTS") ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes(h)) throw new Error("Hôte non autorisé.");
  const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.startsWith("[");
  const priv = /^(localhost|.*\.local|.*\.localhost|.*\.internal|.*\.supabase\.(co|net|in))$/.test(h) ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h === "[::1]" || h.startsWith("[fc") || h.startsWith("[fd") || h.startsWith("[fe80") || h.startsWith("[::ffff:");
  if (priv) throw new Error("Adresse privée ou interne interdite.");
  if (isIp) throw new Error("Utilisez un nom de domaine (ex. https://modeles.mondomaine.com), pas une adresse IP.");
  return u;
}
