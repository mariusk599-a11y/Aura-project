// AURA — lecture des documents sur l'appareil : texte des PDF, reconnaissance du texte des photos et des pages scannées.
// Rien n'est envoyé : le lecteur PDF et la reconnaissance (Tesseract) sont servis par le site et tournent dans ce « worker ».
import { extractTextItems, getDocumentProxy } from 'unpdf';
import { createWorker } from 'tesseract.js';
import { pagesEnMarkdown } from './pages.js';

const base = new URL('./', self.location.href).href, MAX_PAGES = 300, MAX_OCR = 30;
let ocr = null, langue = '';
async function lecteur(l, dire) {
  if (ocr && langue === l) return ocr;
  await ocr?.terminate(); ocr = null;
  ocr = await createWorker(l.split('+'), 1, { workerPath: `${base}tesseract-worker.js`, corePath: base.slice(0, -1), langPath: base.slice(0, -1), workerBlobURL: false, logger: (m) => m.status === 'recognizing text' && dire.part?.(m.progress) });
  langue = l; return ocr;
}
class Toiles { create(w, h) { const canvas = new OffscreenCanvas(w, h); return { canvas, context: canvas.getContext('2d') }; } reset(c, w, h) { c.canvas.width = w; c.canvas.height = h; } destroy(c) { c.canvas.width = c.canvas.height = 0; } }
class Filtres { addFilter() { return 'none'; } addHCMFilter() { return 'none'; } addAlphaFilter() { return 'none'; } addLuminosityFilter() { return 'none'; } addHighlightHCMFilter() { return 'none'; } destroy() {} }
const ouvrir = (o) => getDocumentProxy(o, { CanvasFactory: Toiles, FilterFactory: Filtres, isOffscreenCanvasSupported: true, disableFontFace: true, useSystemFonts: false });
async function image(pdf, n, large) {
  const page = await pdf.getPage(n), v1 = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: Math.min(4, large / v1.width) });
  const canvas = new OffscreenCanvas(Math.round(viewport.width), Math.round(viewport.height)), canvasContext = canvas.getContext('2d'); canvasContext.fillStyle = '#fff'; canvasContext.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext, canvas: null, viewport }).promise; page.cleanup(); return canvas;
}
const propre = (t) => t.replace(/([^\n])\n(?=[^\n])/g, (_m, a) => (a === '-' ? '' : `${a} `)).replace(/\n{2,}/g, '\n\n').trim();

const FAIRE = {
  async pdf({ octets }) {
    const pdf = await ouvrir(octets);
    if (pdf.numPages > MAX_PAGES) throw new Error(`Ce PDF a ${pdf.numPages} pages : ${MAX_PAGES} au maximum.`);
    const { items } = await extractTextItems(pdf), md = pagesEnMarkdown(items);
    return { md, pages: pdf.numPages, scan: (md.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 15 * pdf.numPages };
  },
  async images({ octets, type = 'image/jpeg' }, dire) {
    const pdf = await ouvrir(octets), out = [], n = Math.min(pdf.numPages, 60);
    for (let i = 1; i <= n; i++) { dire(`Page ${i} sur ${n}`); out.push(new Uint8Array(await (await (await image(pdf, i, 1400)).convertToBlob({ type, quality: 0.9 })).arrayBuffer())); }
    return { images: out, pages: pdf.numPages };
  },
  async ocr({ octets, pdf: estPdf, langues = 'fra+eng' }, dire) {
    const l = langues.split('+').filter((x) => ['fra', 'eng', 'ara', 'spa', 'por'].includes(x)).join('+') || 'fra+eng'; dire('Préparation de la lecture…');
    const w = await lecteur(l, dire), out = []; let sure = 0;
    const lire = async (canvas) => { const { data } = await w.recognize(await canvas.convertToBlob({ type: 'image/png' })); out.push(propre(data.text)); sure += data.confidence; };
    if (estPdf) {
      const pdf = await ouvrir(octets), n = Math.min(pdf.numPages, MAX_OCR);
      for (let i = 1; i <= n; i++) { dire.part = (p) => dire(`Lecture de la page ${i} sur ${n} : ${Math.round(p * 100)} %`); await lire(await image(pdf, i, 1700)); }
      return { md: out.filter(Boolean).join('\n\n'), pages: pdf.numPages, lues: n, confiance: Math.round(sure / n) };
    }
    const bmp = await createImageBitmap(new Blob([octets])), k = Math.min(2.5, Math.max(1, 1400 / bmp.width), 2600 / Math.max(bmp.width, bmp.height)), c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); dire.part = (p) => dire(`Lecture de la photo : ${Math.round(p * 100)} %`); await lire(c);
    return { md: out[0], pages: 1, lues: 1, confiance: Math.round(sure) };
  },
};
self.onmessage = async ({ data }) => {
  const dire = (texte) => self.postMessage({ id: data.id, etape: texte });
  try { self.postMessage({ id: data.id, ok: await FAIRE[data.quoi](data, dire) }); }
  catch (e) { self.postMessage({ id: data.id, erreur: /password/i.test(`${e?.name} ${e?.message}`) ? 'Ce PDF est protégé par un mot de passe : retirez-le d’abord.' : /source image could not be decoded|InvalidStateError/i.test(`${e?.name} ${e?.message}`) ? 'Cette image ne s’ouvre pas. Essayez en JPG ou en PNG.' : e?.message || String(e) || 'Lecture impossible.' }); }
};
