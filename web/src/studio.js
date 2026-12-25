// Studio vidéo d'Aura : montage dans le navigateur, sans envoi de fichier (canvas + MediaRecorder + Web Audio).
// Plans vidéo (coupés au début/à la fin) et photos (zoom lent façon « Ken Burns »), texte par plan, fondus, musique de fond.
// La vidéo est enregistrée en temps réel : garder l'onglet ouvert et visible pendant la création.
import { esc } from './markdown.js';

const FORMATS = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [1080, 1080] };
const FADE = 0.35;   // secondes de fondu au début et à la fin de chaque plan

/** Format d'enregistrement accepté par ce navigateur (MP4 sur Safari, WebM ailleurs). */
export function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
  return null;
}

/** Dessine une image en remplissant tout le cadre (recadrage centré), avec un zoom facultatif. */
export function drawCover(ctx, src, sw, sh, W, H, zoom = 1) {
  const scale = Math.max(W / sw, H / sh) * zoom;
  const dw = sw * scale, dh = sh * scale;
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

/** Texte en bas de l'image, sur plusieurs lignes, lisible sur tout fond. */
export function drawCaption(ctx, text, W, H) {
  if (!text) return;
  const size = Math.round(Math.min(W, H) * 0.055);
  ctx.font = `700 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  const words = text.split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > W * 0.86 && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  const lh = size * 1.22, base = H - H * 0.07;
  lines.slice(-3).forEach((l, i, arr) => {
    const y = base - (arr.length - 1 - i) * lh;
    ctx.lineWidth = size * 0.18; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineJoin = 'round'; ctx.strokeText(l, W / 2, y);
    ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, y);
  });
}

const fadeAlpha = (t, d) => Math.min(1, t / FADE, (d - t) / FADE);
const loadImage = (url) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Photo illisible.')); i.src = url; });
const loadVideo = (url) => new Promise((ok, ko) => { const v = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; v.src = url; v.onloadedmetadata = () => ok(v); v.onerror = () => ko(new Error('Vidéo illisible par ce navigateur.')); });
const seek = (v, t) => new Promise((ok) => { v.onseeked = () => ok(); v.currentTime = t; });
const frame = () => new Promise((ok) => requestAnimationFrame(ok));

/** Extrait large dans une vidéo verticale : la moitié centrale reste visible, sur un fond flou, au lieu de couper les visages. */
const flou = typeof document === 'undefined' ? null : document.createElement('canvas');
function drawCadre(ctx, el, w, h, W, H, zoom = 1) {
  if (H <= W || w / h < 1.2) return drawCover(ctx, el, w, h, W, H, zoom);
  flou.width = 18; flou.height = 32; drawCover(flou.getContext('2d'), el, w, h, 18, 32);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(flou, 0, 0, W, H);
  const s = Math.min(H / h, W / (0.5 * w)) * zoom, l = w * s, a = h * s; ctx.drawImage(el, (W - l) / 2, (H - a) / 2, l, a);
}
/** Film : coupes nettes entre les scènes (pas de noir), fondu seulement à la toute fin, pour que l'aperçu montre la première scène. */
const fonduFilm = (i, n, t, d) => i === n - 1 && t > d / 2 ? fadeAlpha(t, d) : 1;

/** Monte les plans et renvoie la vidéo finale (Blob). */
export async function renderVideo(clips, { format = '16:9', music = null, musicVolume = 0.6, keepSound = true, onProgress = () => {} } = {}) {
  const mime = pickMime();
  if (!mime) throw new Error('Ce navigateur ne sait pas enregistrer de vidéo. Essayez Chrome, Edge, Firefox ou un Safari récent.');
  const [W, H] = FORMATS[format] ?? FORMATS['16:9'];
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const stream = canvas.captureStream(30);
  const ac = new AudioContext(); const dest = ac.createMediaStreamDestination();
  let musicNode = null;
  // Un silence continu : sans lui, une vidéo sans musique s'arrête d'enregistrer dès que personne ne parle.
  const fond = ac.createConstantSource(), muet = ac.createGain(); muet.gain.value = 0; fond.connect(muet).connect(dest); fond.start();
  if (music) {
    const buf = await ac.decodeAudioData(await music.arrayBuffer());
    musicNode = ac.createBufferSource(); musicNode.buffer = buf; musicNode.loop = true;
    const g = ac.createGain(); g.gain.value = musicVolume; musicNode.connect(g).connect(dest);
  }
  stream.addTrack(dest.stream.getAudioTracks()[0]);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const parts = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const stopped = new Promise((ok) => { rec.onstop = ok; });
  const total = clips.reduce((a, c) => a + c.duration, 0); let done = 0;
  // La scène suivante se charge pendant que la précédente passe : aucun écran noir entre les deux.
  const charger = (c) => { const x = c?.boucle ? (c.kind === 'photo' ? loadImage(c.url) : loadVideo(c.url)) : null; x?.catch(() => {}); return x; };
  let pret = charger(clips[0]); await pret?.catch(() => {});
  rec.start(250); musicNode?.start();
  try {
    for (const [k, c] of clips.entries()) {
      const charge = await pret; pret = charger(clips[k + 1]);
      if (c.kind === 'photo') {
        const img = charge ?? await loadImage(c.url);
        // Voix off du plan (production) : jouée dès le début du plan, mêlée à la musique.
        if (c.audio) { const src = ac.createBufferSource(); src.buffer = c.audio instanceof AudioBuffer ? c.audio : await ac.decodeAudioData(await c.audio.arrayBuffer()); src.connect(dest); src.start(); }
        const t0 = performance.now();
        for (;;) {
          const t = (performance.now() - t0) / 1000; if (t >= c.duration) break;
          ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = c.boucle ? fonduFilm(k, clips.length, t, c.duration) : fadeAlpha(t, c.duration); (c.boucle ? drawCadre : drawCover)(ctx, img, img.naturalWidth, img.naturalHeight, W, H, 1 + 0.08 * (t / c.duration));
          drawCaption(ctx, c.sous?.findLast((x) => x.a <= t)?.texte ?? c.text, W, H); ctx.globalAlpha = 1;
          onProgress((done + t) / total); await frame();
        }
      } else {
        const v = charge ?? await loadVideo(c.url);
        if (c.boucle) {   // extrait filmé d'un film : son coupé, voix d'Aura par-dessus, repris au début s'il est trop court
          v.muted = true; v.loop = true; await v.play();
          if (c.audio) { const src = ac.createBufferSource(); src.buffer = c.audio; src.connect(dest); src.start(); }
          const t0 = performance.now();
          for (;;) {
            const t = (performance.now() - t0) / 1000; if (t >= c.duration) break;
            ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = fonduFilm(k, clips.length, t, c.duration); drawCadre(ctx, v, v.videoWidth, v.videoHeight, W, H);
            drawCaption(ctx, c.sous?.findLast((x) => x.a <= t)?.texte ?? c.text, W, H); ctx.globalAlpha = 1;
            onProgress((done + t) / total); await frame();
          }
          v.pause(); v.removeAttribute('src'); v.load(); done += c.duration; continue;
        }
        const g = ac.createGain(); g.gain.value = keepSound ? 1 : 0; ac.createMediaElementSource(v).connect(g).connect(dest);
        await seek(v, c.start); await v.play();
        for (;;) {
          const t = v.currentTime - c.start; if (t >= c.duration || v.ended) break;
          ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = fadeAlpha(t, c.duration); drawCover(ctx, v, v.videoWidth, v.videoHeight, W, H);
          drawCaption(ctx, c.text, W, H); ctx.globalAlpha = 1;
          onProgress((done + t) / total); await frame();
        }
        v.pause(); v.removeAttribute('src'); v.load();
      }
      done += c.duration;
    }
  } finally {
    rec.stop(); musicNode?.stop(); await stopped; await ac.close().catch(() => {});
    stream.getTracks().forEach((t) => t.stop());
  }
  onProgress(1);
  return new Blob(parts, { type: mime.split(';')[0] });
}

/** Panneau du studio dans l'application. */
export function renderStudio(body, toast, fichiers = []) {
  const st = { clips: [], music: null, result: null };
  const fmt = (s) => (Math.round(s * 10) / 10).toString().replace('.', ',');
  const draw = () => {
    body.innerHTML = `
      <p class="small muted">Montez vos vidéos et photos ici, dans votre navigateur : rien n'est envoyé sur Internet. Pendant la création, gardez cette page ouverte.</p>
      <div class="row-gap"><button type="button" class="btn primary" data-s="add">+ Vidéos ou photos</button><button type="button" class="btn" data-s="music">${st.music ? '🎵 ' + esc(st.music.name) : '🎵 Musique (facultatif)'}</button>${st.music ? '<button type="button" class="btn small" data-s="nomusic" aria-label="Retirer la musique">×</button>' : ''}</div>
      <input type="file" id="stFiles" hidden multiple accept="video/*,image/*"><input type="file" id="stMusic" hidden accept="audio/*">
      <ol class="studio-list">${st.clips.map((c, i) => `<li class="studio-clip">
        <div class="studio-thumb">${c.kind === 'photo' ? `<img src="${c.url}" alt="">` : `<video src="${c.url}#t=${c.start}" muted playsinline></video>`}</div>
        <div class="studio-fields"><strong>${i + 1}. ${esc(c.name)}</strong>
          ${c.kind === 'photo'
            ? `<label class="small">Durée (s) <input class="input small" type="number" min="1" max="20" step="0.5" value="${c.duration}" data-f="duration" data-i="${i}"></label>`
            : `<label class="small">Début (s) <input class="input small" type="number" min="0" max="${c.length}" step="0.1" value="${Math.round(c.start * 10) / 10}" data-f="start" data-i="${i}"></label>
               <label class="small">Fin (s) <input class="input small" type="number" min="0.5" max="${c.length}" step="0.1" value="${Math.round((c.start + c.duration) * 10) / 10}" data-f="end" data-i="${i}"></label>
               <span class="small muted">sur ${fmt(c.length)} s</span>`}
          <label class="small">Texte à l'écran <input class="input small" maxlength="120" value="${esc(c.text)}" data-f="text" data-i="${i}" placeholder="Facultatif"></label>
        </div>
        <div class="studio-move"><button type="button" class="btn small" data-up="${i}" aria-label="Monter">↑</button><button type="button" class="btn small" data-down="${i}" aria-label="Descendre">↓</button><button type="button" class="btn small danger" data-del="${i}" aria-label="Retirer">×</button></div>
      </li>`).join('') || '<li class="muted small">Ajoutez au moins une vidéo ou une photo.</li>'}</ol>
      <div class="row-gap"><label class="small">Format <select id="stFormat" class="select" style="width:auto"><option value="16:9">Paysage 16:9 (YouTube)</option><option value="9:16">Vertical 9:16 (TikTok, stories)</option><option value="1:1">Carré 1:1</option></select></label>
        <label class="toggle small"><input type="checkbox" id="stSound" checked><span>Garder le son des vidéos</span></label></div>
      <p class="small muted">Durée totale : ${fmt(st.clips.reduce((a, c) => a + c.duration, 0))} s</p>
      <button type="button" class="btn primary" data-s="render" ${st.clips.length ? '' : 'disabled'}>Créer la vidéo</button>
      <div id="stOut"></div>`;
  };
  const addFiles = async (files) => {
    for (const f of files) {
      const url = URL.createObjectURL(f);
      if (f.type.startsWith('image/')) st.clips.push({ kind: 'photo', name: f.name, url, start: 0, duration: 3, length: 3, text: '' });
      else if (f.type.startsWith('video/')) {
        try { const v = await loadVideo(url); const len = Number.isFinite(v.duration) ? v.duration : 10; st.clips.push({ kind: 'video', name: f.name, url, start: 0, duration: Math.min(len, 60), length: len, text: '' }); }
        catch (e) { toast(`${f.name} : ${e.message}`, true); }
      }
    }
    draw();
  };
  body.onclick = async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.s === 'add') return body.querySelector('#stFiles').click();
    if (t.dataset.s === 'music') return body.querySelector('#stMusic').click();
    if (t.dataset.s === 'nomusic') { st.music = null; return draw(); }
    const move = (i, d) => { const j = i + d; if (j < 0 || j >= st.clips.length) return; [st.clips[i], st.clips[j]] = [st.clips[j], st.clips[i]]; draw(); };
    if (t.dataset.up) return move(Number(t.dataset.up), -1);
    if (t.dataset.down) return move(Number(t.dataset.down), 1);
    if (t.dataset.del) { st.clips.splice(Number(t.dataset.del), 1); return draw(); }
    if (t.dataset.s === 'render') {
      const out = body.querySelector('#stOut'); t.disabled = true;
      out.innerHTML = '<p class="small">Création en cours… <span id="stPct">0</span> %</p><progress id="stBar" max="100" value="0" style="width:100%"></progress>';
      try {
        const blob = await renderVideo(st.clips, { format: body.querySelector('#stFormat').value, music: st.music, keepSound: body.querySelector('#stSound').checked,
          onProgress: (p) => { const v = Math.round(p * 100); body.querySelector('#stPct').textContent = v; body.querySelector('#stBar').value = v; } });
        const url = URL.createObjectURL(blob); const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
        out.innerHTML = `<video class="studio-result" src="${url}" controls playsinline></video><div class="row-gap"><a class="btn primary" href="${url}" download="aura-video.${ext}">Télécharger la vidéo</a></div>`; out.querySelector('video')._blob = blob;
      } catch (err) { out.innerHTML = `<p class="small" style="color:var(--danger)">${esc(err.message)}</p>`; }
      t.disabled = false;
    }
  };
  body.onchange = (e) => {
    if (e.target.id === 'stFiles') { addFiles([...e.target.files]); e.target.value = ''; return; }
    if (e.target.id === 'stMusic') { st.music = e.target.files?.[0] ?? null; e.target.value = ''; return draw(); }
    const i = Number(e.target.dataset.i), f = e.target.dataset.f, c = st.clips[i]; if (!c) return;
    const n = Number(String(e.target.value).replace(',', '.'));
    if (f === 'text') c.text = e.target.value;
    if (f === 'duration' && n > 0) c.duration = Math.min(20, n);
    if (f === 'start' && n >= 0 && n < c.length) { const end = c.start + c.duration; c.start = n; c.duration = Math.max(0.5, Math.min(end, c.length) - n); }
    if (f === 'end' && n > c.start) c.duration = Math.min(n, c.length) - c.start;
    draw();
  };
  draw(); if (fichiers?.length) addFiles(fichiers);
}
