// Film fabriqué dans la réponse : scénario (écrit par le serveur) → images des scènes → voix off → montage → vidéo.
// Les images viennent du serveur ; la voix et le montage se font sur l'appareil.
import { esc } from './markdown.js';
import { renderVideo, pickMime } from './studio.js';
import { distribuer, jouer, musiqueDe } from './film-voix.js';

/** Images déjà dessinées depuis l'ouverture de la page : changer une voix ou la musique ne les redemande pas. */
const dessins = new Map();
/** Une seule vidéo à la fois : l'appareil dessine et enregistre en direct. */
let enCours = false;
/** Le dernier choix d'images et ses fichiers (jamais envoyés) : changer une voix ne les redemande pas. */
let dernier = null;

export function renderFilm(zone, film, { backend, toast, auto = false }) {
  const scenes = (film.scenes ?? []).filter((s) => s?.narration && s?.image_en);
  if (!scenes.length) throw new Error('scénario incomplet');
  const st = { format: film.format ?? '16:9', voix: distribuer({ ...film, scenes }), musique: null, images: [], credits: [], extraits: [], photos: film.images === 'filmees', perso: null, choix: Boolean(film.choix) || film.images === 'perso', offre: false, arret: false };
  const nom = (film.titre ?? 'aura-video').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'aura-video';

  // Aucun réglage ici : l'histoire, les voix, le format et la musique se décident dans la conversation.
  const scenario = (message = '') => {
    zone.innerHTML = `<details class="film-scenes"><summary>Lire le scénario (${scenes.length} scènes)</summary><ol class="prod-scenes">${scenes.map((s) => `<li><div class="small muted">${esc(s.lieu ?? '')}</div><div class="small">${esc(s.action ?? '')}</div>
        ${(s.repliques ?? [{ qui: 'Narrateur', texte: s.narration }]).map((r) => `<p>${esc(r.qui)} : « ${esc(r.texte)} »</p>`).join('')}</li>`).join('')}</ol></details>
      ${message ? `<p class="small film-erreur" role="alert">${esc(message)}</p>` : ''}
      ${st.offre ? `<p class="small">Je peux aussi la faire tout de suite avec de vrais extraits filmés : ça bouge, mais ce ne seront pas vos personnages.</p><button type="button" class="btn" data-film="photos">Continuer avec de vrais extraits</button>` : ''}
      ${st.choix ? `<p class="film-choix"><strong>Qui fournit les images ?</strong></p><div class="row-gap"><button type="button" class="btn primary" data-film="mesimages">Mes photos ou mes vidéos</button><input type="file" hidden multiple accept="image/*,video/*" data-f="images">${film.images === 'perso' ? '' : `<button type="button" class="btn" data-film="photos">Aura choisit de vrais extraits filmés</button><button type="button" class="btn" data-film="creees">Aura crée les images</button>`}</div>
      <p class="small muted">Pour vos images : choisissez-en jusqu’à ${scenes.length}, dans l’ordre de l’histoire. Vos vidéos bougent ; vos photos sont animées par un léger zoom. Elles restent sur votre appareil.</p>` : ''}
      <div class="row-gap">${st.choix ? '' : `<button type="button" class="btn primary" data-film="creer">Créer la vidéo</button>`}${film.musique === 'perso' ? `<button type="button" class="btn" data-film="musique">${st.musique ? esc(st.musique.name) : 'Choisir ma musique'}</button><input type="file" hidden accept="audio/*" data-f="musique">` : ''}</div>
      <p class="small muted">Pour changer l’histoire, une voix, le format ou la musique, dites-le dans la conversation.</p>`;
  };

  // Extrait filmé ou photo existante pour une scène ; si rien ne correspond, l'image de la scène d'avant reste à l'écran.
  const photo = async (i) => {
    if (st.images[i] || st.extraits[i]) return;
    const s = scenes[i], pris = st.credits.filter(Boolean).map((c) => c.id);
    // D'abord un vrai extrait filmé ; une photo seulement si aucun extrait ne convient.
    const x = await backend.extrait({ prompt: s.image_en, recherche: s.recherche_en, exclure: pris }).catch(() => null);
    if (x?.blob?.size > 1000) { st.extraits[i] = URL.createObjectURL(x.blob); if (/^https:\/\/pixabay\.com\//.test(x.page ?? '')) st.credits[i] = { id: x.id, auteur: x.auteur, page: x.page }; return; }
    const r = await backend.production({ action: 'photo', prompt: s.image_en, recherche: s.recherche_en, format: st.format, exclure: pris }).catch((e) => { if (e.code === 'aucune' && (st.images[i - 1] || st.extraits[i - 1])) { st.extraits[i] = st.extraits[i - 1]; return { image: st.images[i - 1] }; } throw e; });
    st.images[i] = r.image; if (/^https:\/\/pixabay\.com\//.test(r.page ?? '')) st.credits[i] = { id: r.id, auteur: r.auteur, page: r.page };
  };

  const creer = async () => {
    if (enCours) return scenario('Une autre vidéo est en cours de fabrication. Attendez qu’elle soit finie.');
    if (!pickMime()) return scenario('Ce navigateur ne sait pas enregistrer de vidéo. Essayez Chrome, Edge ou Firefox.');
    enCours = true; st.arret = false;
    // Les personnes filmées ne sont pas les personnages : une seule voix raconte.
    const voix = st.photos ? distribuer({ ...film, scenes, personnages: [] }) : st.voix;
    const n = scenes.length, clips = [];
    zone.innerHTML = `<p class="small" data-etat role="status">Préparation…</p><p class="small muted">Gardez cette page ouverte. La première fois, les voix se téléchargent (60 à 120 Mo).</p><progress max="100" value="0" aria-label="Fabrication de la vidéo"></progress><div class="prod-thumbs"></div><button type="button" class="btn small" data-film="arreter">Arrêter</button>`;
    const etat = (t, p) => { const e = zone.querySelector('[data-etat]'); if (e && e.textContent !== t) e.textContent = t; const b = zone.querySelector('progress'); if (b) b.value = Math.round(p * 100); };
    const suivre = () => { if (st.arret || !zone.isConnected) throw Object.assign(new Error('Fabrication arrêtée.'), { arret: true }); };
    try {
      for (let i = 0; i < n; i++) {
        const s = scenes[i], base = (i / n) * 0.75;
        suivre(); etat(`Scène ${i + 1} sur ${n} : ${st.perso ? 'vos images' : st.photos ? 'recherche d’un extrait filmé' : 'dessin de l’image'}…`, base);
        // Une image déjà dessinée est gardée : recommencer ne la redemande pas.
        const cle = `${film.style}|${s.image_en}`;
        if (st.perso) { const f = st.perso[i % st.perso.length]; (f.type.startsWith('video/') ? st.extraits : st.images)[i] = f.url; } else if (st.photos) await photo(i); else st.images[i] ??= dessins.get(cle) ?? (await backend.production({ action: 'image', prompt: s.image_en, style: film.style }).catch(async (e) => { if (e.code === 'reserve' || /limite|refus|session/i.test(e.message)) throw e; return backend.production({ action: 'image', prompt: s.image_en, style: film.style }); })).image;
        if (!st.photos && !st.perso) { dessins.set(cle, st.images[i]); if (dessins.size > 30) dessins.delete(dessins.keys().next().value); }
        suivre(); zone.querySelector('.prod-thumbs').insertAdjacentHTML('beforeend', st.extraits[i] ? `<video src="${st.extraits[i]}" muted playsinline aria-label="Scène ${i + 1}"></video>` : `<img src="${st.images[i]}" alt="Scène ${i + 1}">`);
        etat(`Scène ${i + 1} sur ${n} : enregistrement des voix…`, base + 0.05);
        const dit = voix && await jouer(s, voix, { progress: (p) => { if (p.total) etat(`Téléchargement de la voix (une seule fois) : ${Math.round((p.loaded / p.total) * 100)} %`, base + 0.05); } });
        clips.push({ kind: st.extraits[i] ? 'video' : 'photo', boucle: true, start: 0, url: st.extraits[i] ?? st.images[i], audio: dit?.son, sous: dit?.sous, text: s.narration, duration: Math.max(3.5, dit ? dit.duree + 0.6 : s.narration.length / 14, (film.duree ?? 30) / n) });
      }
      suivre();
      const blob = await renderVideo(clips, { format: st.format, music: st.musique ?? musiqueDe(film.musique), musicVolume: 0.18, onProgress: (p) => { suivre(); etat(`Montage de la vidéo… ${Math.round(p * 100)} %`, 0.78 + p * 0.22); } });
      const url = URL.createObjectURL(blob), ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      zone.innerHTML = `<video class="studio-result" preload="auto" src="${url}"${st.images[0] ? ` poster="${st.images[0]}"` : ''} controls playsinline></video>
        <div class="row-gap"><a class="btn primary" href="${url}" download="${esc(nom)}.${ext}">Télécharger la vidéo</a></div>
        <p class="small muted">Téléchargez-la pour la garder : la vidéo n’est pas enregistrée sur nos serveurs. Quelque chose à changer ? Dites-le-moi : une voix, la musique, le format, la fin…</p>${st.voix ? '' : '<p class="small muted">Aucune voix naturelle n’existe encore dans cette langue : la vidéo a des sous-titres.</p>'}${st.credits.some(Boolean) ? `<details class="small muted film-credits"><summary>Crédits</summary><p>Pixabay : ${st.credits.filter(Boolean).map((c) => `<a href="${esc(c.page)}" target="_blank" rel="noopener noreferrer nofollow">${esc(c.auteur)}</a>`).join(', ')}.</p></details>` : ''}`;
      zone.querySelector('.studio-result')._blob = blob;   // repris par « Tout télécharger »
    } catch (e) { st.offre = e.code === 'reserve' && e.photos; if (zone.isConnected) scenario(e.arret ? '' : e.message); else if (!e.arret) toast(e.message, true); } finally { enCours = false; }
  };

  zone.onclick = (e) => {
    const a = e.target.closest('[data-film]')?.dataset.film; if (!a) return;
    if (a === 'mesimages') return zone.querySelector('[data-f="images"]').click();
    if (a === 'photos' || a === 'creees') choisir({ photos: a === 'photos', perso: null });
    if (a === 'creer' || a === 'photos' || a === 'creees') creer(); else if (a === 'arreter') { st.arret = true; e.target.closest('button').disabled = true; } else zone.querySelector('[data-f="musique"]').click();
  };
  const choisir = (d) => { dernier = d; st.photos = d.photos; st.perso = d.perso; st.offre = st.choix = false; st.images = []; st.extraits = []; st.credits = []; };
  zone.onchange = (e) => {
    if (e.target.dataset.f === 'images') { const f = [...(e.target.files ?? [])].filter((x) => /^(image|video)\//.test(x.type)).slice(0, scenes.length).map((x) => ({ type: x.type, url: URL.createObjectURL(x) })); if (f.length) { choisir({ photos: false, perso: f }); creer(); } return; }
    if (e.target.dataset.f === 'musique') { st.musique = e.target.files?.[0] ?? null; scenario(); } };
  if (film.choix === 'garder' && dernier) choisir(dernier);
  scenario();
  if (auto && film.auto && !st.choix) creer();
}
