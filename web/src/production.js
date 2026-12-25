// Film fabriqué dans la réponse : scénario (écrit par le serveur) → images des scènes → voix off → montage → vidéo.
// Les images viennent du serveur ; la voix et le montage se font sur l'appareil.
import { esc } from './markdown.js';
import { renderVideo, pickMime } from './studio.js';
import { speak, VOICES } from './voix.js';

const audioLength = async (blob) => { const ac = new AudioContext(); try { return (await ac.decodeAudioData(await blob.arrayBuffer())).duration; } finally { ac.close().catch(() => {}); } };
const FORMATS = [['16:9', 'Paysage'], ['9:16', 'Vertical'], ['1:1', 'Carré']];
const VOIX_PRETE = 'aura-film-voix';
/** Une seule vidéo à la fois : l'appareil dessine et enregistre en direct. */
let enCours = false;

export function renderFilm(zone, film, { backend, toast, auto = false }) {
  const scenes = (film.scenes ?? []).filter((s) => s?.narration && s?.image_en);
  if (!scenes.length) throw new Error('scénario incomplet');
  const st = { format: film.format ?? '16:9', voix: (VOICES.find((v) => v.langue === film.langue) ?? VOICES[0]).id, sansVoix: !VOICES.some((v) => v.langue === film.langue), musique: null, images: [], credits: [], photos: false, offre: false, arret: false };
  const nom = (film.titre ?? 'aura-video').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'aura-video';

  const scenario = (message = '') => {
    zone.innerHTML = `<details class="film-scenes"><summary>Lire ou modifier le scénario (${scenes.length} scènes)</summary><ol class="prod-scenes">${scenes.map((s, i) => `<li><div class="small muted">${esc(s.lieu ?? '')}</div><div class="small">${esc(s.action ?? '')}</div>
        <label class="small">Voix off<textarea class="textarea" rows="2" maxlength="400" data-n="${i}">${esc(s.narration)}</textarea></label></li>`).join('')}</ol></details>
      <div class="row-gap"><label class="small">Voix <select class="select" data-f="voix">${VOICES.map((v) => `<option value="${v.id}" ${v.id === st.voix ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
        <label class="small">Format <select class="select" data-f="format">${FORMATS.map(([v, l]) => `<option value="${v}" ${v === st.format ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="row-gap"><button type="button" class="btn primary" data-film="creer">Créer la vidéo</button><button type="button" class="btn" data-film="musique">${st.musique ? esc(st.musique.name) : 'Ajouter une musique'}</button><input type="file" hidden accept="audio/*" data-f="musique"></div>
      ${message ? `<p class="small film-erreur" role="alert">${esc(message)}</p>` : ''}
      ${st.offre ? `<p class="small">Je peux aussi la faire tout de suite avec de vraies photos existantes. Vos personnages inventés n’y seront pas.</p><button type="button" class="btn" data-film="photos">Continuer avec de vraies photos</button>` : ''}
      <p class="small muted">${st.sansVoix ? 'Aucune voix naturelle n’existe encore pour cette langue : choisissez-en une autre. ' : ''}${localStorage.getItem(VOIX_PRETE) === st.voix ? '' : 'La première fois, la voix se télécharge (environ 60 Mo). '}Gardez cette page ouverte pendant la fabrication.</p>`;
  };

  // Photo existante pour une scène ; si rien ne correspond, la photo de la scène d'avant reste à l'écran.
  const photo = async (i) => {
    if (st.images[i]) return;
    const s = scenes[i];
    const r = await backend.production({ action: 'photo', prompt: s.image_en, recherche: s.recherche_en, format: st.format, exclure: st.credits.filter(Boolean).map((c) => c.id) }).catch((e) => { if (e.code === 'aucune' && st.images[i - 1]) return { image: st.images[i - 1] }; throw e; });
    st.images[i] = r.image; if (/^https:\/\/pixabay\.com\//.test(r.page ?? '')) st.credits[i] = { id: r.id, auteur: r.auteur, page: r.page };
  };

  const creer = async () => {
    if (enCours) return scenario('Une autre vidéo est en cours de fabrication. Attendez qu’elle soit finie.');
    if (!pickMime()) return scenario('Ce navigateur ne sait pas enregistrer de vidéo. Essayez Chrome, Edge ou Firefox.');
    enCours = true; st.arret = false;
    const n = scenes.length, clips = [];
    zone.innerHTML = `<p class="small" data-etat role="status">Préparation…</p><progress max="100" value="0" aria-label="Fabrication de la vidéo"></progress><div class="prod-thumbs"></div><button type="button" class="btn small" data-film="arreter">Arrêter</button>`;
    const etat = (t, p) => { const e = zone.querySelector('[data-etat]'); if (e && e.textContent !== t) e.textContent = t; const b = zone.querySelector('progress'); if (b) b.value = Math.round(p * 100); };
    const suivre = () => { if (st.arret || !zone.isConnected) throw Object.assign(new Error('Fabrication arrêtée.'), { arret: true }); };
    try {
      for (let i = 0; i < n; i++) {
        const s = scenes[i], base = (i / n) * 0.75;
        suivre(); etat(`Scène ${i + 1} sur ${n} : ${st.photos ? 'recherche d’une photo' : 'dessin de l’image'}…`, base);
        // Une image déjà dessinée est gardée : recommencer ne la redemande pas.
        if (st.photos) await photo(i); else st.images[i] ??= (await backend.production({ action: 'image', prompt: s.image_en, style: film.style }).catch(async (e) => { if (e.code === 'reserve' || /limite|refus|session/i.test(e.message)) throw e; return backend.production({ action: 'image', prompt: s.image_en, style: film.style }); })).image;
        suivre(); zone.querySelector('.prod-thumbs').insertAdjacentHTML('beforeend', `<img src="${st.images[i]}" alt="Scène ${i + 1}">`);
        etat(`Scène ${i + 1} sur ${n} : enregistrement de la voix…`, base + 0.05);
        const wav = await speak(s.narration, st.voix, { progress: (p) => { if (p.total) etat(`Téléchargement de la voix (une seule fois) : ${Math.round((p.loaded / p.total) * 100)} %`, base + 0.05); } });
        localStorage.setItem(VOIX_PRETE, st.voix);
        clips.push({ kind: 'photo', url: st.images[i], audio: wav, text: s.narration, duration: Math.max(3.5, await audioLength(wav) + 0.8, (film.duree ?? 30) / n) });
      }
      suivre();
      const blob = await renderVideo(clips, { format: st.format, music: st.musique, musicVolume: 0.18, onProgress: (p) => { suivre(); etat(`Montage de la vidéo… ${Math.round(p * 100)} %`, 0.78 + p * 0.22); } });
      const url = URL.createObjectURL(blob), ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      zone.innerHTML = `<video class="studio-result" src="${url}" poster="${st.images[0]}" controls playsinline></video>
        <div class="row-gap"><a class="btn primary" href="${url}" download="${esc(nom)}.${ext}">Télécharger la vidéo</a><button type="button" class="btn" data-film="scenario">Modifier et refaire</button></div>
        <p class="small muted">Téléchargez-la pour la garder : la vidéo n’est pas enregistrée sur nos serveurs.</p>${st.credits.some(Boolean) ? `<p class="small muted">Photos existantes, sur Pixabay : ${st.credits.filter(Boolean).map((c) => `<a href="${esc(c.page)}" target="_blank" rel="noopener noreferrer nofollow">${esc(c.auteur)}</a>`).join(', ')}.</p>` : ''}`;
    } catch (e) { st.offre = e.code === 'reserve' && e.photos; if (zone.isConnected) scenario(e.arret ? '' : e.message); else if (!e.arret) toast(e.message, true); } finally { enCours = false; }
  };

  zone.onclick = (e) => {
    const a = e.target.closest('[data-film]')?.dataset.film; if (!a) return;
    if (a === 'photos') { st.photos = true; st.offre = false; }
    if (a === 'creer' || a === 'photos') creer(); else if (a === 'scenario') scenario(); else if (a === 'arreter') { st.arret = true; e.target.closest('button').disabled = true; } else zone.querySelector('[data-f="musique"]').click();
  };
  zone.oninput = (e) => { const i = e.target.dataset.n; if (i !== undefined) scenes[Number(i)].narration = e.target.value; };
  zone.onchange = (e) => { const f = e.target.dataset.f; if (f === 'musique') { st.musique = e.target.files?.[0] ?? null; scenario(); } else if (f === 'voix' || f === 'format') st[f] = e.target.value; };
  scenario();
  if (auto && film.auto && !st.sansVoix) creer();
}
