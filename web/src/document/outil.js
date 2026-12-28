// Écran « Document » : lire, comprendre, traduire, corriger et convertir un document.
import { donner, nomSur } from '../creer/fichiers.js';
import { esc, renderMarkdown } from '../markdown.js';
import { decouper, resumer, traiter } from './passages.js';
import { empeche, exporter, FORMATS, imagesEnPdf } from './exporter.js';
import { demander, ext, IMAGES, lire, LUS } from './lire.js';
import { ouvrirWord } from './word.js';
import { zip } from '../../admin/zip.js';

const LANGUES = 'français,anglais,espagnol,portugais,arabe,allemand,italien,néerlandais,russe,ukrainien,polonais,roumain,grec,turc,hébreu,persan,hindi,bengali,ourdou,tamoul,chinois simplifié,chinois traditionnel,japonais,coréen,vietnamien,thaï,indonésien,malais,tagalog,swahili,haoussa,yoruba,igbo,wolof,bambara,dioula,baoulé,peul,lingala,kinyarwanda,amharique,somali,zoulou,malgache,créole haïtien,suédois,norvégien,danois,finnois,tchèque,hongrois,bulgare,serbe,croate,catalan,latin,espéranto'.split(',');
const CODES = { français: 'fr', anglais: 'en', espagnol: 'es', portugais: 'pt', arabe: 'ar', allemand: 'de', italien: 'it', néerlandais: 'nl', russe: 'ru', ukrainien: 'uk', polonais: 'pl', roumain: 'ro', turc: 'tr', hébreu: 'he', persan: 'fa', hindi: 'hi', japonais: 'ja', coréen: 'ko', swahili: 'sw', wolof: 'wo', vietnamien: 'vi', ourdou: 'ur' };
const FRAGILES = /haoussa|yoruba|igbo|wolof|bambara|dioula|baoul|peul|lingala|kinyarwanda|somali|zoulou|malgache|amharique|cr[ée]ole|latin|esp[ée]ranto/i;
const QUESTIONS = { resumer: 'Résume ce document : l’essentiel d’abord, puis les points importants, les dates et les chiffres.', expliquer: 'Explique-moi ce document comme un professeur patient : l’idée générale, puis chaque partie avec des mots simples et un exemple, les mots difficiles, et une question pour vérifier que j’ai compris.', interroger: 'Interroge-moi sur ce document comme un professeur : pose une seule question à la fois, attends ma réponse, corrige-la avec une explication, puis passe à la suivante. Commence par la première question.' };

export function renderDocument(body, { backend, toast, fichiers = null, corriger = false, demanderAura, garder, rediger }) {
  let doc = null, nom = '', octets = null, fichier = null, arret = null, etat = null, original = null, langueDoc = 'fr', word = null;
  const $ = (s) => body.querySelector(s), titre = () => nomSur(nom.replace(/\.[a-z0-9]{1,8}$/i, '')) || 'Document', enLigne = backend.kind === 'remote';
  const faire = (corps, signal) => backend.document(corps, signal), dire = (t) => { const e = $('[data-etat]'); if (e) e.textContent = t; };
  function accueil() {
    body.innerHTML = `<p class="small muted">PDF, Word, Excel, PowerPoint, OpenDocument, EPUB, page web, CSV, texte, sous-titres ou photo. Le fichier est lu sur votre appareil.</p>
      <button type="button" class="btn primary big" data-choisir>Choisir un document</button><input type="file" hidden multiple accept="${LUS}"><p class="small" role="status" data-etat></p>${rediger ? '<p>Pas encore de document ? <button type="button" class="link-btn" data-rediger>Rédiger un rapport ou un courrier</button></p>' : ''}`;
    if (rediger) $('[data-rediger]').onclick = rediger;
    brancher();
  }
  const brancher = () => { $('input[type=file]').onchange = (e) => ouvrir([...e.target.files]); };
  async function ouvrir(liste) {
    if (!liste.length) return; const images = liste.filter((f) => IMAGES.test(ext(f.name)) || f.type.startsWith('image/'));
    if (liste.reduce((n, f) => n + f.size, 0) > 40 * 1024 * 1024) return toast('Trop lourd : 40 Mo au maximum.', true);
    arret?.abort(); dire('Lecture du document…');
    try {
      if (images.length > 1) { const pages = []; for (const f of images.slice(0, 60)) { dire(`Image ${pages.length + 1} sur ${images.length}`); pages.push(await jpeg(f)); } donner(imagesEnPdf(pages), 'images.pdf', 'application/pdf'); dire(`${pages.length} images réunies dans un PDF.`); return; }
      fichier = liste[0]; nom = fichier.name; octets = null; etat = null; original = null; word = null; langueDoc = 'fr'; doc = await lire(fichier); afficher(); if (corriger) { corriger = false; await traduire('corriger'); }
    } catch (e) { dire(e.message); }
  }
  async function jpeg(f) { const b = await createImageBitmap(f).catch(() => { throw new Error(`« ${f.name} » ne s’ouvre pas. Essayez en JPG ou en PNG.`); }), k = Math.min(1, 2400 / Math.max(b.width, b.height)), r = await toile(b, k, 'image/jpeg'); return { octets: new Uint8Array(await r.arrayBuffer()), l: Math.round(b.width * k), h: Math.round(b.height * k) }; }
  const toile = (b, k, type) => new Promise((oui, non) => { const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } g.drawImage(b, 0, 0, c.width, c.height); c.toBlob((x) => (x && x.type === type ? oui(x) : non(new Error('Votre navigateur ne sait pas fabriquer ce format.'))), type, 0.92); });
  function afficher(message = '') {
    const mots = doc.md.match(/[\p{L}\p{N}]+/gu)?.length ?? 0, pdf = ext(nom) === 'pdf', vide = !doc.md.trim(), extrait = doc.md.slice(0, 6000).replace(/\n[^\n]*$/, (m) => (doc.md.length > 6000 ? '' : m));
    body.innerHTML = `<div class="doc-tete"><strong>${esc(nom)}</strong><span class="small muted">${[doc.pages > 1 ? `${doc.pages} pages` : '', mots ? `${mots.toLocaleString('fr')} mots` : ''].filter(Boolean).join(' · ')}</span><button type="button" class="btn small" data-choisir>Changer</button>${original ? '<button type="button" class="btn small" data-original>Revenir à l’original</button>' : ''}<input type="file" hidden multiple accept="${LUS}"></div>
      ${doc.scan && !doc.lu ? `<section class="doc-bloc"><h3>Lire le texte</h3><p class="small muted">${doc.image ? 'C’est une photo.' : 'Ce PDF semble scanné : ses pages sont des images.'} Aura peut en reconnaître le texte imprimé, sur votre appareil. La première fois, environ 6 Mo sont téléchargés.</p>${choixOcr()}</section>` : ''}
      ${doc.lu ? `<p class="small muted">Texte reconnu sur l’image (fiabilité ${doc.confiance} %${doc.lues < doc.pages ? `, ${doc.lues} premières pages sur ${doc.pages}` : ''}). Relisez les noms et les chiffres. Mauvaise langue ?</p>${choixOcr()}` : ''}
      ${word ? corrections() : ''}
      ${vide ? '' : `<details class="doc-apercu"${word ? '' : ' open'}><summary>Texte du document</summary><div class="md">${renderMarkdown(extrait).html}</div>${doc.md.length > 6000 ? '<p class="small muted">Début du document. Le reste a bien été lu.</p>' : ''}</details>
      <section class="doc-bloc"><h3>Comprendre</h3><div class="row-gap"><button type="button" class="btn" data-q="resumer">Résumer</button><button type="button" class="btn" data-q="expliquer">M’expliquer</button><button type="button" class="btn" data-q="interroger">M’interroger</button><button type="button" class="btn" data-q="libre">Poser une question</button></div></section>
      <section class="doc-bloc"><h3>Traduire tout le document</h3><label class="small" for="docLangue">Langue voulue</label><div class="row-gap"><input id="docLangue" class="input" list="docLangues" maxlength="40" autocomplete="off" placeholder="Ex. : anglais"><datalist id="docLangues">${LANGUES.map((l) => `<option value="${l}">`).join('')}</datalist><button type="button" class="btn primary" data-traduire>Traduire</button><button type="button" class="btn" data-corriger>Corriger les fautes</button></div></section>`}
      <div class="row-gap" data-avance hidden><progress max="1" value="0"></progress><button type="button" class="btn small" data-stop>Arrêter</button></div><p class="small" role="status" data-etat>${esc(message)}</p>
      <section class="doc-bloc"><h3>Convertir et télécharger</h3><div class="row-gap">${vide ? '' : FORMATS.map(([f, n]) => `<button type="button" class="btn small" data-f="${f}" ${empeche(f, doc) ? `data-non` : ''}>${n}</button>`).join('')}${doc.image ? [['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP'], ['pdf', 'PDF (image)']].map(([t, n]) => `<button type="button" class="btn small" data-image="${t}">${n}</button>`).join('') : ''}${pdf ? '<button type="button" class="btn small" data-pages>Pages en images</button>' : ''}</div>
      ${vide ? '' : `<p class="small muted">Les textes, titres, listes et tableaux sont gardés. Les images et la mise en page exacte ne le sont pas.</p>${garder ? '<button type="button" class="btn small" data-garder>Garder dans l’atelier</button>' : ''}`}</section>`;
    brancher();
  }
  /** Les corrections, une par une : ce qui est décoché ne sera pas changé. */
  const corrections = () => { const n = word.liste.length, m = (t) => esc(t); return `<section class="doc-bloc doc-word"><h3>${n ? `${n} correction${n > 1 ? 's' : ''}` : 'Aucune faute trouvée'}</h3>
      ${n ? `<p class="small muted">Votre Word d’origine est gardé : police, images, tableaux et mise en page. Décochez ce que vous ne voulez pas changer.</p>
      <ul class="doc-corrections">${word.liste.slice(0, 300).map((c, i) => `<li><label><input type="checkbox" data-mot="${i}" ${c.non ? '' : 'checked'}><span>${m(c.gauche)}${c.avant ? `<del>${m(c.avant)}</del>` : ''}${c.apres ? `<ins>${m(c.apres)}</ins>` : ''}${m(c.droite)}</span></label></li>`).join('')}</ul>${n > 300 ? `<p class="small muted">Les ${n - 300} suivantes sont aussi appliquées. La version avec corrections visibles les montre toutes.</p>` : ''}
      <div class="row-gap"><button type="button" class="btn primary" data-word="net">Word corrigé</button><button type="button" class="btn" data-word="visible">Word avec corrections visibles</button></div><p class="small muted">Dans la version « corrections visibles », Word vous laisse accepter ou refuser chaque mot (onglet Révision).</p>` : ''}</section>`; };
  async function corrigerWord() {
    if (!besoin()) return; const cle = 'word'; if (etat?.cle !== cle) { dire('Lecture du fichier Word…'); etat = { cle, w: await ouvrirWord(await fichierOctets()) }; }
    const e = etat; if (!e.w.passages.length) return dire('Aucun texte à corriger dans ce document.'); arret = new AbortController(); occupe(true); progres('Correction')(e.textes?.filter((t) => t !== null).length ?? 0, e.w.passages.length);
    try {
      const r = await traiter({ passages: e.w.passages, faire, action: 'corriger', etat: e, progres: progres('Correction'), signal: arret.signal }); if (e !== etat) return;
      const { liste, refuses } = e.w.changements(e.textes); word = { liste, w: e.w }; etat = null;
      const reste = r.manquants.length + refuses.length;
      afficher(reste ? `${reste} passage${reste > 1 ? 's n’ont' : ' n’a'} pas pu être corrigé${reste > 1 ? 's' : ''} avec certitude : le texte d’origine y est resté. À relire : « ${(refuses[0] ?? e.w.passages[r.manquants[0]]).slice(0, 80)} ».` : 'Tout le document a été relu.'); body.closest('.sheet, #sheet')?.scrollTo?.({ top: 0 });
    } catch (x) { if (!$('[data-avance]')) return; occupe(false); const n = e.textes?.filter((t) => t !== null).length ?? 0; dire(`${arret.signal.aborted ? 'Arrêté.' : x.message}${n ? ` ${Math.round((n / e.w.passages.length) * 100)} % est déjà fait : relancez pour continuer.` : ''}`); }
  }
  const choixOcr = () => `<div class="row-gap"><select class="input" data-ocrl aria-label="Langue du texte">${[['fra+eng', 'Français ou anglais'], ['ara', 'Arabe'], ['spa', 'Espagnol'], ['por', 'Portugais']].map(([v, t]) => `<option value="${v}" ${v === doc.langues ? 'selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn ${doc.lu ? '' : 'primary'}" data-ocr>${doc.lu ? 'Relire' : 'Lire le texte'}</button></div>`;
  const occupe = (oui) => { $('[data-avance]').hidden = !oui; for (const b of body.querySelectorAll('button:not([data-stop]),select,input')) b.disabled = oui; };
  const progres = (mot) => (n, t) => { const p = $('progress'); if (p) p.value = n / t; dire(`${mot} : ${Math.round((n / t) * 100)} %`); };
  const besoin = () => { if (!enLigne) toast('Cette fonction nécessite la connexion au serveur Aura.', true); return enLigne; };
  async function traduire(action, langue) {
    if (action === 'corriger' && ext(nom) === 'docx' && !original) return corrigerWord();
    if (!besoin()) return; const cle = `${action}:${langue}`; if (etat?.cle !== cle) etat = { cle, source: doc, d: decouper(doc.md, /^(srt|vtt)$/.test(ext(nom))) };
    if (!etat.d.passages.length) return dire('Aucun texte à traiter.');
    const e = etat; arret = new AbortController(); occupe(true); progres(action === 'traduire' ? 'Traduction' : 'Correction')(e.textes?.filter((t) => t !== null).length ?? 0, e.d.passages.length);
    try {
      const r = await traiter({ passages: e.d.passages, faire, action, langue, etat: e, progres: progres(action === 'traduire' ? 'Traduction' : 'Correction'), signal: arret.signal });
      if (e !== etat) return; const md = e.d.refaire(e.textes); original ??= { doc, nom, langueDoc }; word = null; doc = { md, pages: doc.pages, ...(/^(srt|vtt)$/.test(ext(nom)) ? { brut: md } : {}) }; if (!/^(srt|vtt)$/.test(ext(nom))) doc.brut = undefined;
      nom = `${titre()} (${action === 'traduire' ? langue : 'corrigé'}).${ext(nom)}`; langueDoc = action === 'traduire' ? CODES[langue.toLowerCase()] ?? 'und' : langueDoc; etat = null;
      const l = [action === 'traduire' ? `Document traduit en ${langue}.` : 'Document corrigé.']; if (r.manquants.length) l.push(`${r.manquants.length} passage${r.manquants.length > 1 ? 's n’ont' : ' n’a'} pas pu être traité${r.manquants.length > 1 ? 's' : ''} : le texte d’origine est resté.`); if (r.douteux.length) l.push(`Vérifiez les chiffres de ${r.douteux.length} passage${r.douteux.length > 1 ? 's' : ''}, par exemple : « ${e.textes[r.douteux[0]].slice(0, 80)} ».`); if (action === 'traduire') l.push(FRAGILES.test(langue) ? 'Cette langue est moins bien maîtrisée : faites relire par une personne qui la parle.' : 'Pour un usage officiel, il faut un traducteur assermenté.');
      afficher(l.join(' ')); body.closest('.sheet, #sheet')?.scrollTo?.({ top: 0 });
    } catch (x) { if (!$('[data-avance]')) return; occupe(false); const n = e.textes?.filter((t) => t !== null).length ?? 0; dire(`${arret.signal.aborted ? 'Arrêté.' : x.message}${n ? ` ${Math.round((n / e.d.passages.length) * 100)} % est déjà fait : relancez pour continuer.` : ''}`); }
  }
  async function questionner(q) {
    if (!besoin()) return; arret = new AbortController(); occupe(true);
    try { const r = await resumer({ md: doc.md, faire, signal: arret.signal, progres: progres('Lecture de tout le document') }); demanderAura({ nom, texte: r.texte, question: QUESTIONS[q] ?? '', note: r.complet ? '' : 'Document très long : seules les 40 premières parties ont été lues.' }); }
    catch (x) { if ($('[data-avance]')) { occupe(false); dire(arret.signal.aborted ? 'Arrêté.' : x.message); } }
  }
  const fichierOctets = async () => (octets ? octets.slice() : (octets = new Uint8Array(await fichier.arrayBuffer())).slice());
  body.onclick = async (ev) => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    try {
      if ('choisir' in d) return $('input[type=file]').click(); if ('stop' in d) return arret?.abort();
      if ('original' in d) { ({ doc, nom, langueDoc } = original); original = null; etat = null; return afficher(); }
      if (d.q) return await questionner(d.q); if ('corriger' in d) return await traduire('corriger');
      if ('traduire' in d) { const l = $('#docLangue').value.trim(); if (!/^\p{L}[\p{L}\p{M} '’()-]+$/u.test(l)) { $('#docLangue').focus(); return dire('Écrivez la langue voulue, par exemple « anglais ».'); } return await traduire('traduire', l); }
      if (d.word) {
        const choisis = word.liste.filter((c) => !c.non); if (!choisis.length) return dire('Aucune correction n’est cochée.');
        dire('Préparation du Word…'); donner(await word.w.appliquer(choisis, { visibles: d.word === 'visible' }), `${titre()} (${d.word === 'visible' ? 'corrections visibles' : 'corrigé'}).docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        return dire(`${choisis.length} correction${choisis.length > 1 ? 's' : ''} dans votre Word, relu après écriture. Il est dans vos téléchargements.`);
      }
      if ('garder' in d) return await garder(titre(), doc.md);
      if (d.f) { const non = empeche(d.f, doc); if (non) return dire(non); const st = doc.brut && /^(srt|vtt)$/.test(ext(nom)); donner(d.f === 'txt' && st ? doc.brut : exporter(d.f, doc, titre(), langueDoc), `${titre()}.${d.f === 'txt' && st ? ext(nom) : d.f}`); return dire('Fichier prêt dans vos téléchargements.'); }
      if (d.image) { const bmp = await createImageBitmap(fichier).catch(() => { throw new Error('Cette image ne s’ouvre pas dans votre navigateur.'); }); if (d.image === 'pdf') donner(imagesEnPdf([await jpeg(fichier)]), `${titre()}.pdf`, 'application/pdf'); else donner(await toile(bmp, 1, d.image), `${titre()}.${{ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[d.image]}`); return dire('Fichier prêt dans vos téléchargements.'); }
      if ('pages' in d) { occupe(true); $('[data-stop]').hidden = true; const r = await demander('images', { octets: await fichierOctets() }, dire); occupe(false); donner(zip(r.images.map((o, i) => ({ nom: `page-${String(i + 1).padStart(3, '0')}.jpg`, octets: o }))), `${titre()} pages.zip`); return dire(`${r.images.length} image${r.images.length > 1 ? 's' : ''} dans un fichier ZIP${r.images.length < r.pages ? ` (sur ${r.pages} pages)` : ''}.`); }
      if ('ocr' in d) { const langues = $('[data-ocrl]').value; occupe(true); $('[data-stop]').hidden = true; const r = await demander('ocr', { octets: await fichierOctets(), pdf: !doc.image, langues }, dire); if (!r.md.trim()) { occupe(false); return dire('Aucun texte reconnu. Essayez une photo plus nette, bien droite et bien éclairée.'); } doc = { ...doc, ...r, lu: true, langues }; etat = null; afficher(); }
    } catch (x) { if ($('[data-avance]')) occupe(false); dire(x.message); }
  };
  body.onchange = (ev) => { const i = ev.target.dataset?.mot; if (i !== undefined) word.liste[i].non = !ev.target.checked; };
  accueil(); if (fichiers?.length) ouvrir(fichiers);
}
