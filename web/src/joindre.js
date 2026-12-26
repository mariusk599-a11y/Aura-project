// Pièces jointes au message, comme dans une messagerie : le fichier est préparé sur l'appareil et part avec la demande.
import { demander, ext, IMAGES, lire } from './document/lire.js';
import { resumer } from './document/passages.js';
import { controler } from './securite.js';

export const MAX_PIECES = 5, MAX_IMAGES = 3, PLACE = 8600;
export const estImage = (f) => IMAGES.test(ext(f.name)) || f.type?.startsWith('image/');
export const estSon = (f) => /^(audio|video)\//.test(f.type) || /\.(mp3|m4a|wav|ogg|oga|opus|flac|aac|mp4|webm|mov|mpeg)$/i.test(f.name);

async function reduire(source, cote, qualite) {
  const b = await createImageBitmap(source).catch(() => { throw new Error('Cette image ne s’ouvre pas. Essayez en JPG ou en PNG.'); });
  const k = Math.min(1, cote / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); b.close?.();
  return c.toDataURL('image/jpeg', qualite);
}
/** L'image pour Aura (texte lisible) et sa petite copie (vignette et générateur : moins de 512 points). */
export const preparerImage = async (f) => ({ images: [await reduire(f, 1400, 0.82)], reference: await reduire(f, 508, 0.85) });

/** @returns {Promise<{texte?: string, images?: string[], reference?: string, note?: string}>} */
export async function preparer(f, { transcrire }) {
  if (estSon(f) || estImage(f)) controler(f.name, new Uint8Array(await f.slice(0, 4096).arrayBuffer()));   // un programme peut porter un nom de photo
  if (estSon(f)) {
    if (f.size > 25 * 1024 * 1024) throw new Error('Audio ou vidéo trop lourd : 25 Mo au maximum.');
    return { texte: (await transcrire(f)).text, son: true };
  }
  if (f.size > 40 * 1024 * 1024) throw new Error('Fichier trop lourd : 40 Mo au maximum.');
  if (estImage(f)) return preparerImage(f);
  const d = await lire(f);
  const alertes = d.alertes ?? [];
  if (d.md.trim()) return { texte: alertes.length ? `(Contrôle de sécurité de ce fichier : ${alertes.join(' ')})\n\n${d.md}` : d.md, note: alertes[0] };
  if (!d.scan) throw new Error('Aucun texte lisible dans ce fichier.');
  // PDF scanné : Aura regarde ses premières pages.
  const r = await demander('images', { octets: new Uint8Array(await f.arrayBuffer()) }), pages = r.images.slice(0, MAX_IMAGES);
  if (!pages.length) throw new Error('Aucune page lisible dans ce PDF.');
  return { images: await Promise.all(pages.map((o) => reduire(new Blob([o], { type: 'image/jpeg' }), 1400, 0.8))), note: (d.pages ?? r.pages) > pages.length ? `PDF scanné : Aura regarde les ${pages.length} premières pages.` : '' };
}

/** « Corrige les fautes de ce document » et rien d'autre : ni réécriture, ni traduction, ni question. */
export const corrigeSeulement = (t) => { const p = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return p.split(/\s+/).length <= 16 && /\bcorrig\w*|\bcorrection\b|\bfautes?\b|\borthograph\w*|\bcorrect (?:the|my|this)\b|\bproofread\b/.test(p) && !/\b(?:amelior|reformul|reecri|resum|tradui|translat|moderni|explique|combien|exercice|devoir|calcul|reponse|copie|note|ajout|supprim|chang|remplac|cv|curriculum|code|pourquoi|comment)\w*/.test(p); };

const TOUT = /(?<!\p{L})(r[ée]sum|synth[èe]|analys|expliqu|interrog|quiz|fiche|points? (?:cl[ée]s?|importants?)|de quoi (?:parle|s['’]agit)|summar|explain)/iu;
const simple = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Un long document ne tient pas dans une question : le début et les passages qui parlent de la demande, dans l'ordre. */
export function passagesUtiles(texte, demande, place = PLACE) {
  if (texte.length <= place) return texte;
  const mots = [...new Set(simple(demande).match(/[\p{L}\p{N}]{4,}/gu) ?? [])].map((m) => m.slice(0, 7)), parts = [];
  let c = ''; for (const l of texte.split('\n').flatMap((x) => (x.length > 900 ? x.match(/[\s\S]{1,900}/g) : [x]))) { if (c.length + l.length > 900) { parts.push(c); c = ''; } c += `${l}\n`; } if (c.trim()) parts.push(c);
  const note = parts.map((p, i) => { const s = simple(p); return { i, n: mots.filter((m) => s.includes(m)).length + (i < 2 ? 100 : 0) - i / 1e4 }; }).sort((a, b) => b.n - a.n);
  const garde = new Set(); let n = 0; for (const { i } of note) { if (n + parts[i].length > place - 200) break; garde.add(i); n += parts[i].length + 6; }
  return [...garde].sort((a, b) => a - b).map((i, k, t) => `${k && t[k - 1] !== i - 1 ? '[…]\n' : ''}${parts[i]}`).join('');
}
/** Texte des documents joints, ramené à la place disponible ; « résume » fait lire le document entier, partie par partie. */
export async function texteUtile(texte, demande, { faire, progres, signal }) {
  const l = texte.split('\n').filter((x) => x.trim()), tableau = l.filter((x) => /^\s*\|.*\|\s*$/.test(x)).length > l.length * 0.6;   // Aura Core calcule sur le tableau entier : le résumer partie par partie ne servirait à rien
  if (texte.length <= PLACE || tableau || !TOUT.test(demande)) return passagesUtiles(texte, demande);
  try { return (await resumer({ md: texte, faire, progres, signal })).texte; } catch (e) { if (signal?.aborted) throw e; return passagesUtiles(texte, demande); }
}
/** Une nouvelle image est voulue à partir de la photo déjà envoyée : elle doit repartir avec la demande. */
export const reparleImage = (t) => /(?<!\p{L})(images?|photos?|logos?|affiches?|visuels?|dessins?|mod[èe]les?|versions?|variantes?|fond|couleurs?|plut[oô]t|refais|change|modifie|ajoute|enl[èe]ve|remplace|vas[- ]?y)(?!\p{L})/iu.test(t);
