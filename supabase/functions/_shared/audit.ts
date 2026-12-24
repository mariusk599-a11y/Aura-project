// Audit : retrouve le pays et l'opérateur d'une adresse IP avec nos propres fichiers. Aucune adresse n'est envoyée à un autre service.
// @ts-ignore module partagé avec la console
import { adresse, hexa, morceau, natureReseau, trouver } from "../../../web/src/reseau.js";

export type Reseau = { debut: string; fin: string; asn: number; pays: string | null; operateur: string | null; nature: string | null; vu_le: string };
type Lire = (nom: string) => Promise<Uint8Array | null>;

const lignes = async (z: Uint8Array): Promise<string[]> => {
  const clair = z[0] === 0x1f && z[1] === 0x8b ? await new Response(new Blob([z as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(z);
  return clair.split("\n");
};

/** Réseaux des adresses données. `manques` : fichiers illisibles ; les autres adresses sont tout de même traitées. */
export async function resoudre(ips: string[], lire: Lire): Promise<{ reseaux: Reseau[]; manques: number }> {
  const groupes = new Map<string, string[]>(), sortie = new Map<string, Reseau>();
  for (const h of new Set(ips.map((ip) => hexa(ip) as string).filter(Boolean))) { const k = morceau(h); groupes.set(k, [...(groupes.get(k) ?? []), h]); }
  const noms = [...groupes.keys()]; let manques = 0;
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let k; (k = noms.shift());) {
      const z = await lire(k).catch(() => null); if (!z) { manques++; continue; }
      const l = await lignes(z);
      for (const h of groupes.get(k)!) {
        const r = trouver(l, h); if (!r) continue;
        sortie.set(r.debut, { debut: adresse(r.debut), fin: adresse(r.fin), asn: r.asn, pays: r.pays, operateur: r.nom, nature: natureReseau(r.nom), vu_le: new Date().toISOString() });
      }
    }
  }));
  return { reseaux: [...sortie.values()], manques };
}

export const lireDuSite = (site: string): Lire => async (nom) => {
  if (!/^[0-9a-f]{2}([0-9a-f]{2})?$/.test(nom)) return null;
  const r = await fetch(`${site}/reseaux/${nom}.gz`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) { await r.body?.cancel(); return null; }
  return new Uint8Array(await r.arrayBuffer());
};
