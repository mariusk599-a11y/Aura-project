// Une étape de sauvegarde : lire une page de la base, la ranger compressée, la relire, puis prouver qu'elle se restaure.
export type Coffre = {
  page(table: string, bloc: number, blocs: number): Promise<{ n: number; lignes: string | null; blocs: number }>;
  essai(table: string, lignes: string): Promise<number>;
  ecrire(nom: string, octets: Uint8Array): Promise<void>;
  lire(nom: string): Promise<Uint8Array>;
};
export type Fichier = { nom: string; table: string; n: number; octets: number; sha256: string };
export type Etat = { id: string; tables: string[]; position: number; bloc: number; fichiers: Fichier[] };

const passer = async (o: Uint8Array | string, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([o as BlobPart]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
export const compresser = (t: string) => passer(t, new CompressionStream("gzip"));
export const decompresser = async (o: Uint8Array) => new TextDecoder().decode(await passer(o, new DecompressionStream("gzip")));
const empreinte = async (o: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", o as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Copies à effacer : les échecs, et les copies terminées au-delà des plus récentes. Jamais celle en cours. Liste du plus récent au plus ancien. */
export const GARDEES = 3;
export const aEffacer = <T extends { etat: string }>(copies: T[]): T[] => {
  const finies = copies.filter((c) => c.etat === "terminee");
  return finies.length ? [...copies.filter((c) => c.etat === "echec"), ...finies.slice(GARDEES)] : [];
};
/** Les vecteurs et les textes de la bibliothèque sont lourds : peu de blocs à la fois. */
const pas = (table: string) => ({ knowledge_chunks: 40, knowledge_sources: 8 })[table] ?? 300;

export async function avancer(c: Coffre, s: Etat) {
  const table = s.tables[s.position], blocs = pas(table), p = await c.page(table, s.bloc, blocs), fichiers = [...s.fichiers];
  if (Number(p.n)) {
    const nom = `${s.id}/${table}/${String(s.bloc).padStart(7, "0")}.jsonl.gz`, lignes = p.lignes ?? "", octets = await compresser(lignes);
    await c.ecrire(nom, octets);
    const relu = await c.lire(nom), sha256 = await empreinte(octets);
    if (await empreinte(relu) !== sha256) throw new Error(`${nom} : fichier relu différent.`);
    const bonnes = await c.essai(table, await decompresser(relu));
    if (bonnes !== Number(p.n)) throw new Error(`${nom} : ${bonnes} lignes restaurables sur ${p.n}.`);
    fichiers.push({ nom, table, n: Number(p.n), octets: octets.length, sha256 });
  }
  const finTable = s.bloc + blocs >= Number(p.blocs), position = finTable ? s.position + 1 : s.position, bloc = finTable ? 0 : s.bloc + blocs;
  if (position < s.tables.length) return { position, bloc, fichiers, etat: "en_cours" as const };
  // Liste des fichiers, rangée à côté d'eux : la sauvegarde se suffit à elle-même.
  await c.ecrire(`${s.id}/liste.json.gz`, await compresser(JSON.stringify(fichiers)));
  return { position, bloc, fichiers, etat: "terminee" as const, fin: new Date().toISOString() };
}
