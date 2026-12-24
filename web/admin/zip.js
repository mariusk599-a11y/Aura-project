// Archive ZIP sans compression (les fichiers de la sauvegarde sont déjà compressés). Tout se passe dans le navigateur.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export const crc32 = (o) => { let c = 0xFFFFFFFF; for (let i = 0; i < o.length; i++) c = TABLE[(c ^ o[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
/** @param {{nom: string, octets: Uint8Array}[]} fichiers */
export function zip(fichiers) {
  const morceaux = [], index = []; let pos = 0;
  const entete = (sig, champs, nom) => { const b = new Uint8Array(champs.reduce((n, [t]) => n + t, 4) + nom.length), v = new DataView(b.buffer); v.setUint32(0, sig, true); let p = 4; for (const [t, x] of champs) { t === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += t; } b.set(nom, p); return b; };
  for (const f of fichiers) {
    const nom = new TextEncoder().encode(f.nom), n = f.octets.length, commun = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, 0x21], [4, crc32(f.octets)], [4, n], [4, n], [2, nom.length], [2, 0]];
    const local = entete(0x04034b50, commun, nom); morceaux.push(local, f.octets);
    index.push(entete(0x02014b50, [[2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]], nom)); pos += local.length + n;
  }
  const taille = index.reduce((n, x) => n + x.length, 0);
  return new Blob([...morceaux, ...index, entete(0x06054b50, [[2, 0], [2, 0], [2, index.length], [2, index.length], [4, taille], [4, pos], [2, 0]], new Uint8Array())], { type: 'application/zip' });
}
