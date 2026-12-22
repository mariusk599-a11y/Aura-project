// Veille emploi : lecture des offres des différentes sources et correspondance avec une alerte.
export interface Offre { title: string; company: string | null; location: string | null; url: string; source: string; snippet: string | null; posted_at: string | null }
export interface Alerte { metier: string; lieu: string; teletravail: boolean }

const clean = (s: unknown, max: number) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "’").replace(/&quot;/g, "\"").replace(/\s+/g, " ").trim().slice(0, max);
const httpsUrl = (u: unknown) => { try { const x = new URL(String(u)); return x.protocol === "https:" ? x.toString().slice(0, 1000) : null; } catch { return null; } };
const date = (d: unknown) => { const t = Date.parse(String(d ?? "")); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Offre en télétravail (source Remotive : lien vers l'offre et mention de la source obligatoires). */
export function fromRemotive(j: Record<string, unknown>): Offre | null {
  const url = httpsUrl(j.url); const title = clean(j.title, 200);
  if (!url || !title) return null;
  return { title, company: clean(j.company_name, 160) || null, location: `Télétravail${j.candidate_required_location ? ` (${clean(j.candidate_required_location, 120)})` : ""}`, url, source: "Remotive", snippet: clean(`${j.category ?? ""}${j.salary ? ` · ${j.salary}` : ""} · ${clean(j.description, 400)}`, 500) || null, posted_at: date(j.publication_date) };
}
/** Offre Jooble (agrégateur mondial). */
export function fromJooble(j: Record<string, unknown>): Offre | null {
  const url = httpsUrl(j.link); const title = clean(j.title, 200);
  if (!url || !title) return null;
  return { title, company: clean(j.company, 160) || null, location: clean(j.location, 160) || null, url, source: `Jooble${j.source ? ` · ${clean(j.source, 40)}` : ""}`.slice(0, 60), snippet: clean(`${j.salary ? `${clean(j.salary, 60)} · ` : ""}${clean(j.snippet, 400)}`, 500) || null, posted_at: date(j.updated) };
}
/** Résultat de la recherche web : on ne garde que les pages qui ressemblent à une offre. */
export function fromWeb(r: { title: string; url: string; content: string; date: string | null }): Offre | null {
  // « Offre d'emploi : Offre d'emploi : Comptable » → « Comptable » ; le nom du site en fin de titre est retiré.
  const url = httpsUrl(r.url); const title = clean(r.title, 200).replace(/^((offres?\s+d['’´]emploi[^:]{0,30}|recrutement)\s*:\s*)+/i, '').replace(/\s+[|–-]\s+[^|–-]{2,40}$/, '').trim();
  if (!url || !title) return null;
  if (!/(emploi|job|offre|recrut|career|carri[eè]re|vacanc|hiring|poste|stage|cdi|cdd)/i.test(`${title} ${url} ${r.content.slice(0, 300)}`)) return null;
  return { title, company: null, location: null, url, source: new URL(url).hostname.replace(/^www\./, "").slice(0, 60), snippet: clean(r.content.replace(/[#*>_|]+/g, " "), 400) || null, posted_at: date(r.date) };
}

/** L'offre correspond-elle au métier recherché ? Tous les mots importants du métier doivent apparaître dans le titre ou la catégorie. */
export function matches(offre: Pick<Offre, "title" | "snippet">, metier: string): boolean {
  const mots = fold(metier).split(/[^a-z0-9+#]+/).filter((w) => w.length >= 3 && !["les", "des", "pour", "and", "the", "avec"].includes(w));
  if (!mots.length) return false;
  const t = fold(`${offre.title} ${offre.snippet?.slice(0, 80) ?? ""}`);
  return mots.every((w) => t.includes(w.length > 5 ? w.slice(0, w.length - 1) : w));
}

/** Requête web pour une alerte locale. */
export const webQuery = (a: Alerte) => `offre d'emploi ${a.metier}${a.lieu ? ` ${a.lieu}` : ""} recrutement`;
