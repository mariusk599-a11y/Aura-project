// Prépare web/reseaux/ : à quel pays et à quel opérateur appartient une plage d'adresses IP.
// Source : iptoasn.com (domaine public, licence PDDL). Usage : node scripts/reseaux.mjs <ip2asn-v4.tsv.gz> <ip2asn-v6.tsv.gz>
// Un fichier par début d'adresse : le serveur ne lit que le morceau utile, et aucune adresse complète ne part ailleurs.
import { gunzipSync, gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { hexa } from '../web/src/reseau.js';

const [v4, v6] = process.argv.slice(2), sortie = new URL('../web/reseaux/', import.meta.url).pathname;
rmSync(sortie, { recursive: true, force: true }); mkdirSync(sortie, { recursive: true });
let fichiers = 0, plages = 0, octets = 0;
for (const [source, taille] of [[v4, 2], [v6, 4]]) {
  const morceaux = new Map(); let avant = null;
  const poser = (r) => { for (let i = parseInt(r.a.slice(0, taille), 16); i <= parseInt(r.b.slice(0, taille), 16); i++) { const k = i.toString(16).padStart(taille, '0'); if (!morceaux.has(k)) morceaux.set(k, []); morceaux.get(k).push(`${r.a}\t${r.b}\t${r.reste}`); } };
  for (const l of gunzipSync(readFileSync(source)).toString('utf8').split('\n')) {
    const [a, b, asn, pays, nom] = l.split('\t'); if (!b || asn === '0') continue;
    const r = { a: hexa(a), b: hexa(b), reste: `${asn}\t${/^[A-Z]{2}$/.test(pays) ? pays : ''}\t${(nom ?? '').slice(0, 70)}` };
    const n = r.a.length;
    if (avant && avant.reste === r.reste && BigInt(`0x${avant.b}`) + 1n === BigInt(`0x${r.a}`)) { avant.b = r.b.padStart(n, '0'); continue; }
    if (avant) poser(avant); avant = r;
  }
  if (avant) poser(avant);
  for (const [k, l] of morceaux) { const z = gzipSync(l.join('\n'), { level: 9 }); writeFileSync(`${sortie}${k}.gz`, z); fichiers++; plages += l.length; octets += z.length; }
}
writeFileSync(`${sortie}date.txt`, new Date().toISOString().slice(0, 10));
console.log(`${fichiers} fichiers, ${plages} plages, ${(octets / 1048576).toFixed(1)} Mo`);
