// Envoi d'un gros fichier par morceaux : une coupure du réseau ne fait renvoyer que le morceau en cours.
// Le dossier porte l'empreinte SHA-256 du fichier complet : elle sert à reprendre l'envoi, puis à prouver qu'il est intact.
import { LoraErreur } from "./lora.ts";

export type Rangement = {
  lister(dossier: string): Promise<string[]>;
  ecrire(chemin: string, contenu: Blob): Promise<void>;
  lire(chemin: string): Promise<Blob>;
  effacer(chemins: string[]): Promise<void>;
};
export const TAILLE_MAX = 1024 * 1024, MORCEAUX_MAX = 400;
const nom = (n: number) => String(n).padStart(4, "0");
const verifier = (e: string) => { if (!/^[0-9a-f]{64}$/.test(e)) throw new LoraErreur("Envoi non reconnu : rechargez la page."); };

/** Morceaux déjà reçus ; les restes d'un autre fichier sont effacés. */
export async function dejaRecus(r: Rangement, empreinte: string): Promise<number[]> {
  verifier(empreinte);
  for (const d of await r.lister("")) if (d !== empreinte) await r.effacer((await r.lister(d)).map((f) => `${d}/${f}`));
  return (await r.lister(empreinte)).map(Number).filter(Number.isInteger);
}
export async function recevoir(r: Rangement, empreinte: string, n: number, morceau: Blob): Promise<void> {
  verifier(empreinte);
  if (!Number.isInteger(n) || n < 0 || n >= MORCEAUX_MAX || !morceau.size || morceau.size > TAILLE_MAX) throw new LoraErreur("Morceau de fichier invalide.");
  await r.ecrire(`${empreinte}/${nom(n)}`, new Blob([morceau], { type: "application/octet-stream" }));
}
export async function assembler(r: Rangement, empreinte: string, total: number): Promise<Blob> {
  verifier(empreinte);
  if (!Number.isInteger(total) || total < 1 || total > MORCEAUX_MAX) throw new LoraErreur("Envoi incomplet.");
  const la = new Set(await r.lister(empreinte)), parts: Blob[] = [];
  for (let i = 0; i < total; i++) if (!la.has(nom(i))) throw new LoraErreur("Envoi incomplet : touchez de nouveau le bouton, il reprendra où il s'est arrêté.");
  for (let i = 0; i < total; i += 6) parts.push(...await Promise.all(Array.from({ length: Math.min(6, total - i) }, (_, k) => r.lire(`${empreinte}/${nom(i + k)}`))));
  const octets = await new Blob(parts).arrayBuffer();
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", octets))].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (h !== empreinte) { await effacer(r, empreinte); throw new LoraErreur("Le fichier reçu est abîmé. Touchez de nouveau le bouton pour le renvoyer."); }
  return new Blob([octets]);
}
export async function effacer(r: Rangement, empreinte: string): Promise<void> {
  const f = await r.lister(empreinte); if (f.length) await r.effacer(f.map((x) => `${empreinte}/${x}`));
}
