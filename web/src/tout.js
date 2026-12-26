// Toute la conversation en une touche : le texte (Word, PDF, texte simple) et tout ce qui a été créé ou envoyé, dans une archive ZIP. Tout se fait sur l'appareil.
import { zip } from '../admin/zip.js';
import { donner, nomSur, tous } from './creer/fichiers.js';
import { pdfPossible, versDocx, versPdf, versXlsx } from './creer/documents.js';
import { estPresentation, versPptx } from './creer/diapos.js';
import { fabriquerApplication } from './creer/application.js';
import { fabriquer, versStl } from './creer/objet3d.js';
import { lire, versMidi, versWav } from './creer/musique.js';
import { lireFichier, renderMarkdown } from './markdown.js';
import { filEnDocument, filEnTexte, sansTechnique, titreDuFil } from './partage.js';

const POIDS_MAX = 300 * 1024 * 1024;   // au-delà, un téléphone manque de mémoire
const SPECIAUX = ['film', 'montage', 'application', 'plan-application', 'fichier', 'scene3d', 'partition'];
const base = (t, defaut) => nomSur(String(t ?? '').replace(/[*`_#]/g, '').replace(/\//g, '-')).slice(0, 60).trim() || defaut;
const octets = async (c) => c instanceof Uint8Array ? c : new Uint8Array(await new Blob([c]).arrayBuffer());

/**
 * @param {{role: string, content: string, complet?: string, fichiers?: File[], videos?: Blob[], perdus?: number}[]} fil
 * @returns {Promise<{blob: Blob, nom: string, fichiers: string[], manques: string[]}>}
 */
export async function preparerTout(fil, { image } = {}) {
  const sortie = [], vus = new Set(), rates = []; let poids = 0;
  const ajouter = async (nom, faire) => {
    try {
      const o = await octets(await faire());
      if (poids + o.length > POIDS_MAX) throw new Error('trop lourd');
      let n = nom; for (let i = 2; vus.has(n.toLowerCase()); i++) n = nom.replace(/(\.[^./]+)?$/, (e) => `-${i}${e}`);
      vus.add(n.toLowerCase()); poids += o.length; sortie.push({ nom: n, octets: o });
    } catch { rates.push(nom.split('/').pop()); }
  };
  const titre = base(titreDuFil(fil), 'Conversation'), md = sansTechnique(filEnDocument(fil.map((m) => ({ role: m.role, content: m.complet ?? m.content }))));
  await ajouter(`${titre}.docx`, () => versDocx(md));
  if (pdfPossible(md)) await ajouter(`${titre}.pdf`, () => versPdf(md, titre));
  await ajouter(`${titre}.txt`, () => filEnTexte(fil));
  const codes = []; let films = 0, videos = 0, perdus = 0;
  for (const m of fil) {
    perdus += m.perdus ?? (m.role === 'user' && /\n\n📎 [^\n]+$/.test(m.content) ? 1 : 0);
    for (const f of m.fichiers ?? []) await ajouter(`Vos fichiers/${base(f.name, 'fichier')}`, () => f);
    if (m.role === 'user') continue;
    const { html, blocks } = renderMarkdown(m.content), page = new DOMParser().parseFromString(html, 'text/html'), sujet = base(/^#+\s+(.+)$/m.exec(m.content)?.[1], 'Aura');
    for (const v of m.videos ?? []) { videos++; await ajouter(`Vidéos/${sujet}.${v.type.includes('mp4') ? 'mp4' : 'webm'}`, () => v); }
    for (const img of page.querySelectorAll('img[data-aura-file]')) await ajouter(`Images/${base(img.alt, 'Image').slice(0, 50).trim()}.${/\.(png|jpe?g|webp)$/i.exec(img.dataset.auraFile)?.[1].toLowerCase() ?? 'png'}`, () => image(img.dataset.auraFile));
    if (estPresentation(m.content)) await ajouter(`Documents/${sujet}.pptx`, () => versPptx(m.content));
    const tables = [...page.querySelectorAll('table')];
    if (tables.length) await ajouter(`Documents/${sujet}.xlsx`, () => versXlsx(tables.map((t, i) => ({ nom: `Tableau ${i + 1}`, lignes: [...t.rows].map((r) => [...r.cells].map((c) => c.textContent)) }))));
    for (const b of blocks) {
      if (b.lang === 'film' || b.lang === 'montage') films++;
      else if (b.lang === 'fichier') { const f = lireFichier(b.code); await ajouter(`Documents/${base(f.titre, sujet)}.docx`, () => versDocx(f.texte, true, 'moderne')); }
      else if (b.lang === 'application') await ajouter(`Applications/${sujet}.html`, () => new TextEncoder().encode(fabriquerApplication(b.code)));
      else if (b.lang === 'scene3d') await ajouter(`Objets 3D/${sujet}.stl`, () => versStl(fabriquer(b.code)));
      else if (b.lang === 'partition') { await ajouter(`Musiques/${sujet}.wav`, () => versWav(lire(b.code))); await ajouter(`Musiques/${sujet}.mid`, () => versMidi(lire(b.code))); }
      else if (b.code.trim()) codes.push(b);
    }
  }
  for (const f of tous(codes.filter((b) => !SPECIAUX.includes(b.lang)))) await ajouter(`Codes/${f.nom}`, () => f.octets);
  const manques = [];
  if (rates.length) manques.push(`${rates.length} fichier${rates.length > 1 ? 's' : ''} impossible${rates.length > 1 ? 's' : ''} à joindre (${rates.slice(0, 3).join(', ')})`);
  if (films > videos) manques.push('une vidéo n’est plus sur cet appareil ou n’a pas encore été créée');
  if (perdus) manques.push('les fichiers envoyés lors d’une visite précédente ne sont pas gardés');
  return { blob: zip(sortie), nom: `${titre}.zip`, fichiers: sortie.map((f) => f.nom), manques };
}
export async function toutTelecharger(fil, { image, toast }) {
  toast('Préparation de vos fichiers…');
  const r = await preparerTout(fil, { image });
  donner(r.blob, r.nom);
  toast(`${r.fichiers.length} fichiers dans une archive, dans vos téléchargements.${r.manques.length ? ` À noter : ${r.manques.join(' ; ')}.` : ''}`);
}
