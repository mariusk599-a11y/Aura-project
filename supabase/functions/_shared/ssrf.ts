// supabase/functions/_shared/ssrf.ts — empêche une URL saisie (ex. serveur Ollama) de viser le réseau interne.
// Principe : (1) allowlist d'hôtes, (2) https seulement, (3) résolution DNS puis contrôle de CHAQUE adresse obtenue,
// (4) aucune redirection suivie, (5) délai court. Une liste de chaînes (« localhost », « 127. ») ne suffit pas :
// 2130706433, 0x7f000001, 127.1 et ::ffff:127.0.0.1 désignent la même machine. L'analyseur d'URL du runtime
// normalise les formes décimales, hexadécimales et courtes en 127.0.0.1 ; on contrôle donc l'adresse, pas le texte.

const V4_BLOCKED: [number, number][] = [   // [adresse de réseau, longueur du masque]
  [0x00000000, 8],    // 0.0.0.0/8   « ce réseau »
  [0x0a000000, 8],    // 10.0.0.0/8  privé
  [0x64400000, 10],   // 100.64.0.0/10 CGNAT
  [0x7f000000, 8],    // 127.0.0.0/8 boucle locale
  [0xa9fe0000, 16],   // 169.254.0.0/16 lien local, métadonnées cloud (169.254.169.254)
  [0xac100000, 12],   // 172.16.0.0/12 privé
  [0xc0000000, 24],   // 192.0.0.0/24
  [0xc0a80000, 16],   // 192.168.0.0/16 privé
  [0xc6120000, 15],   // 198.18.0.0/15 tests
  [0xe0000000, 4],    // 224.0.0.0/4 multicast
  [0xf0000000, 4],    // 240.0.0.0/4 réservé, dont 255.255.255.255
];

function v4ToInt(ip: string): number | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  if (p.some((x) => x > 255)) return null;
  return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
}
function v4Blocked(n: number): boolean {
  return V4_BLOCKED.some(([net, bits]) => ((n ^ net) >>> (32 - bits)) === 0);
}

// Développe une adresse IPv6 en 8 groupes de 16 bits (accepte « :: » et la fin en notation pointée).
function v6Groups(ip: string): number[] | null {
  let s = ip.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const n = v4ToInt(dotted[1]); if (n === null) return null;
    s = s.slice(0, -dotted[1].length) + ((n >>> 16) & 0xffff).toString(16) + ":" + (n & 0xffff).toString(16);
  }
  const parts = s.split("::"); if (parts.length > 2) return null;
  const head = parts[0] ? parts[0].split(":") : [], tail = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const fill = parts.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0 || (parts.length === 1 && head.length !== 8)) return null;
  const all = [...head, ...Array(fill).fill("0"), ...tail].map((g) => parseInt(g, 16));
  return all.length === 8 && all.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? all : null;
}

export function isBlockedIp(ip: string): boolean {
  const v4 = v4ToInt(ip);
  if (v4 !== null) return v4Blocked(v4);
  const g = v6Groups(ip);
  if (!g) return true;                                            // adresse illisible : on refuse
  const embedded = ((g[6] << 16) | g[7]) >>> 0;                    // les 32 derniers bits, lus comme une adresse IPv4
  const zeros5 = g.slice(0, 5).every((x) => x === 0);
  if (zeros5 && g[5] === 0xffff) return v4Blocked(embedded);        // ::ffff:a.b.c.d (IPv4 mappée)
  if (zeros5 && g[5] === 0) return embedded <= 1 || v4Blocked(embedded); // ::, ::1 et ::a.b.c.d (IPv4 compatible)
  if (g[0] === 0x64 && g[1] === 0xff9b) return true;              // NAT64 64:ff9b::/96
  if (g[0] === 0x2002) return true;                               // 6to4
  if ((g[0] & 0xfe00) === 0xfc00) return true;                    // fc00::/7 adresses locales uniques
  if ((g[0] & 0xffc0) === 0xfe80) return true;                    // fe80::/10 lien local
  if ((g[0] & 0xff00) === 0xff00) return true;                    // ff00::/8 multicast
  return false;
}

export type Resolver = (host: string) => Promise<string[]>;
const denoResolver: Resolver = async (host) => {
  const out: string[] = [];
  for (const type of ["A", "AAAA"] as const) { try { out.push(...(await Deno.resolveDns(host, type))); } catch { /* type absent */ } }
  return out;
};

// Valide l'URL ; renvoie l'URL normalisée. Lance une erreur si elle vise autre chose qu'un hôte public autorisé.
export async function assertPublicHttpsUrl(raw: string, allowedHosts: string[], resolve: Resolver = denoResolver, allowedPorts: number[] = [443]): Promise<URL> {
  if (!allowedHosts.length) throw new Error("liste d'hôtes autorisés vide");   // échec fermé : sans allowlist, on refuse tout
  const u = new URL(raw);                                          // normalise 2130706433 → 127.0.0.1, etc.
  if (u.protocol !== "https:") throw new Error("https obligatoire");
  if (u.username || u.password) throw new Error("identifiants dans l'URL interdits");
  if (!allowedPorts.includes(Number(u.port || 443))) throw new Error("port non autorisé");
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!allowedHosts.map((h) => h.toLowerCase()).includes(host)) throw new Error("hôte non autorisé");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("hôte interne interdit");
  const literal = v4ToInt(host) !== null || host.includes(":");
  const ips = literal ? [host] : await resolve(host);
  if (!ips.length) throw new Error("hôte introuvable");
  if (ips.some(isBlockedIp)) throw new Error("adresse interne interdite");
  return u;
}

// À utiliser pour CHAQUE appel sortant vers une URL saisie par un administrateur.
export async function safeFetch(raw: string, init: RequestInit = {}, allowedHosts: string[], resolve?: Resolver, timeoutMs = 15_000): Promise<Response> {
  const u = await assertPublicHttpsUrl(raw, allowedHosts, resolve);   // contrôle refait à chaque appel, pas seulement à l'enregistrement
  const timeout = AbortSignal.timeout(timeoutMs);                     // plus long pour un téléchargement de modèle ou une réponse en flux
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return await fetch(u, { ...init, redirect: "error", signal });      // une redirection devient une erreur
}

/** Hôtes autorisés pour le serveur de modèles : OLLAMA_ALLOWED_HOSTS s'il est défini, sinon le seul hôte enregistré par l'administrateur. */
export function modelServerHosts(serverUrl: string): string[] {
  const env = (Deno.env.get("OLLAMA_ALLOWED_HOSTS") ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (env.length) return env;
  try { return [new URL(serverUrl).hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "")]; } catch { return []; }
}
