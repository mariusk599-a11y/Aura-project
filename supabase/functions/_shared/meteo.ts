// Météo en direct par Open-Meteo : gratuit et sans clé pour un usage non commercial (10 000 appels par jour).
// À revoir avant une offre payante : https://open-meteo.com/en/terms
import { safeFetch } from "./ssrf.ts";

const DEMANDE = /(?<!\p{L})(?:m[ée]t[ée]o|quel temps (?:il )?(?:fait|fera|va)(?![- ]on)|quelle temp[ée]rature (?:fait|fera)|(?:il )?va[- ]t[- ]il pleuvoir|(?:est-ce qu['’]il |il )(?:va pleuvoir|pleut|pleuvra)|pr[ée]visions? (?:du temps|m[ée]t[ée]o\p{L}*)|weather|will it rain)(?!\p{L})/iu;
const AUTRE = /(?<!\p{L})(?:expliqu\p{L}+|m[ée]tier|m[ée]t[ée]orologu?e|application|appli|site|code|programme|script|api|pourquoi|comment|image|vid[ée]o|po[èe]me|histoire|chanson)(?!\p{L})/iu;
export const demandeMeteo = (m: string) => DEMANDE.test(m) && !AUTRE.test(m) && m.length < 160;

/** La ville nommée après « à », « de », « sur »… ; null si la personne n'en dit aucune. */
export function villeDite(m: string): string | null {
  const t = m.replace(/[?!.;:]+/g, " ").replace(/(?<!\p{L})(?:aujourd['’]hui|demain|apr[èe]s[- ]demain|ce (?:soir|matin|week[- ]?end)|cette (?:semaine|nuit|apr[èe]s[- ]midi)|cet apr[èe]s[- ]midi|en ce moment|maintenant|actuellement|(?:la semaine|les jours?) (?:prochaine?s?|[àa] venir)|du jour|de la semaine|svp|stp|s['’]il (?:te|vous) pla[îi]t|today|tomorrow|now|this week)(?!\p{L})/giu, " ").replace(/\s+/g, " ").trim();
  const v = /(?:^|\s)(?:[àa] la|[àa]|au|aux|de|d['’]|du|sur|pour|en|in|at|for)\s*((?!(?:quel|la|le|les|il|jour|semaine|temps|pluie|moment)(?!\p{L}))\p{L}[\p{L}'’ -]{1,40})$/iu.exec(t)?.[1] ?? /m[ée]t[ée]o\s+((?!(?:de|du|des|[àa]|au|pour|sur|en|la|le|les)(?!\p{L}))\p{L}[\p{L}'’ -]{1,40})$/iu.exec(t)?.[1];
  const net = v?.replace(/^.*(?<!\p{L})(?:[àa]|sur|in)\s+/iu, "").replace(/\s+(?:et|ou|avec)\s.*$/iu, "").trim();
  return net && net.length > 1 ? net : null;
}

const CIEL: [number, string][] = [[0, "ciel dégagé"], [2, "peu nuageux"], [3, "couvert"], [48, "brouillard"], [57, "bruine"], [67, "pluie"], [77, "neige"], [82, "averses"], [86, "averses de neige"], [99, "orage"]];
export const ciel = (code: number) => CIEL.find(([c]) => code <= c)?.[1] ?? "temps variable";

export type Meteo = { lieu: string; texte: string };
export async function meteo(ville: string, charger: typeof safeFetch = safeFetch): Promise<Meteo | null> {
  const lire = async (u: string, h: string) => { const r = await charger(u, {}, [h], undefined, 4000); return r.ok ? await r.json() : null; };
  const l = (await lire(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=${encodeURIComponent(ville)}`, "geocoding-api.open-meteo.com"))?.results?.[0];
  if (!l) return null;
  const p = await lire(`https://api.open-meteo.com/v1/forecast?latitude=${l.latitude}&longitude=${l.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto`, "api.open-meteo.com");
  if (!p?.current || !p?.daily) return null;
  const lieu = [l.name, l.country].filter(Boolean).join(", "), c = p.current, d = p.daily, n = (x: number) => Math.round(x);
  const jour = (s: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${s}T12:00:00Z`));
  return { lieu, texte: `Météo à ${lieu}, relevée à ${String(c.time).slice(11, 16)} heure locale : ${n(c.temperature_2m)} °C (ressenti ${n(c.apparent_temperature)} °C), ${ciel(c.weather_code)}, humidité ${n(c.relative_humidity_2m)} %, vent ${n(c.wind_speed_10m)} km/h.\nPrévisions :\n${(d.time as string[]).map((t, i) => `- ${i === 0 ? "aujourd'hui" : i === 1 ? "demain" : jour(t)} : ${n(d.temperature_2m_min[i])} à ${n(d.temperature_2m_max[i])} °C, ${ciel(d.weather_code[i])}, risque de pluie ${d.precipitation_probability_max[i] ?? "inconnu"}${d.precipitation_probability_max[i] == null ? "" : " %"}`).join("\n")}` };
}

/** Le ciel du moment pour le décor « Météo réelle » : type de temps et température, gardés 20 minutes par ville. */
export type Ciel = { lieu: string; temps: "clair" | "voile" | "couvert" | "brouillard" | "pluie" | "neige" | "orage"; texte: string; degres: number };
const TYPES: [number, Ciel["temps"]][] = [[1, "clair"], [2, "voile"], [3, "couvert"], [48, "brouillard"], [67, "pluie"], [77, "neige"], [82, "pluie"], [86, "neige"], [99, "orage"]];
const gardes = new Map<string, { a: number; v: Ciel | null }>();
export async function cielDe(ville: string, charger: typeof safeFetch = safeFetch): Promise<Ciel | null> {
  const cle = ville.trim().toLowerCase(), g = gardes.get(cle); if (g && Date.now() - g.a < 1_200_000) return g.v;
  const lire = async (u: string, h: string) => { const r = await charger(u, {}, [h], undefined, 4000); if (!r.ok) throw new Error(`météo ${r.status}`); return await r.json(); };
  const l = (await lire(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=${encodeURIComponent(ville)}`, "geocoding-api.open-meteo.com"))?.results?.[0];
  const c = l ? (await lire(`https://api.open-meteo.com/v1/forecast?latitude=${l.latitude}&longitude=${l.longitude}&current=temperature_2m,weather_code`, "api.open-meteo.com"))?.current : null;
  const v: Ciel | null = c && typeof c.weather_code === "number" ? { lieu: String(l.name).slice(0, 60), temps: TYPES.find(([n]) => c.weather_code <= n)?.[1] ?? "voile", texte: ciel(c.weather_code), degres: Math.round(c.temperature_2m) } : null;
  if (gardes.size > 500) gardes.clear(); gardes.set(cle, { a: Date.now(), v });
  return v;
}
