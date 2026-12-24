// Aura productrice : idée → scénario (modifiable) → images des scènes → voix off → montage automatique → vidéo.
// Le scénario et les images viennent du serveur ; la voix et le montage se font dans le navigateur.
import { esc } from './markdown.js';
import { renderVideo, pickMime } from './studio.js';
import { speak, VOICES } from './voix.js';

const STYLES = [
  ['dessin-anime-3d', 'Dessin animé 3D'], ['dessin-anime-2d', 'Dessin animé 2D'], ['realiste', 'Film réaliste'],
  ['publicite', 'Publicité'], ['aquarelle', 'Livre illustré (aquarelle)'], ['manga', 'Manga / anime'],
];
export const PRODUCTION_REQUEST = /\b(cr[ée]e|cr[ée]er|fais|faire|produis|produire|r[ée]alise|r[ée]aliser|[ée]cris|tourne|monte|make|create|produce)\b[^.?!\n]{0,40}\b(dessin anim[ée]|film|court[- ]m[ée]trage|pub|publicit[ée]|clip|vid[ée]o|[ée]pisode|sc[ée]nario|spot|cartoon|movie|commercial|club des petits|histoire anim[ée]e)/i;

const audioLength = async (blob) => { const ac = new AudioContext(); try { return (await ac.decodeAudioData(await blob.arrayBuffer())).duration; } finally { ac.close().catch(() => {}); } };

export function renderProduction(body, { backend, toast, prefill = '' }) {
  const st = { step: 'idee', demande: prefill, style: 'dessin-anime-3d', duree: 60, voice: VOICES[0].id, format: '16:9', music: null, sc: null };
  const voice = () => VOICES.find((v) => v.id === st.voice) ?? VOICES[0];

  const idee = () => {
    body.innerHTML = `
      <p class="small muted">Décrivez votre idée : Aura écrit le scénario, dessine chaque scène, enregistre la voix off et monte la vidéo. Vous pouvez tout relire et modifier avant la fabrication.</p>
      <div class="field"><label for="pdDemande">Votre idée</label><textarea id="pdDemande" class="textarea" rows="4" maxlength="1500" placeholder="Ex. : un dessin animé de 1 minute pour enfants sur un petit lion qui apprend à partager">${esc(st.demande)}</textarea></div>
      <div class="row-gap">
        <label class="small">Style <select id="pdStyle" class="select" style="width:auto">${STYLES.map(([v, l]) => `<option value="${v}" ${v === st.style ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="small">Durée <select id="pdDuree" class="select" style="width:auto">${[30, 60, 90].map((d) => `<option value="${d}" ${d === st.duree ? 'selected' : ''}>${d} s</option>`).join('')}</select></label>
        <label class="small">Voix et langue <select id="pdVoix" class="select" style="width:auto">${VOICES.map((v) => `<option value="${v.id}" ${v.id === st.voice ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
        <label class="small">Format <select id="pdFormat" class="select" style="width:auto"><option value="16:9">Paysage 16:9</option><option value="9:16">Vertical 9:16</option><option value="1:1">Carré</option></select></label>
      </div>
      <button type="button" class="btn primary" data-p="ecrire">Écrire le scénario</button><p id="pdMsg" class="small" aria-live="polite"></p>`;
  };

  const scenario = () => {
    const sc = st.sc;
    body.innerHTML = `
      <h3 style="margin:0 0 4px">${esc(sc.titre)}</h3><p class="small muted" style="margin:0 0 12px">${esc(sc.resume)}</p>
      ${sc.personnages.length ? `<p class="small"><strong>Personnages :</strong> ${sc.personnages.map((p) => esc(p.nom)).join(', ')}</p>` : ''}
      <ol class="prod-scenes">${sc.scenes.map((s, i) => `<li><div class="small muted">Scène ${i + 1} — ${esc(s.lieu)}</div><div class="small">${esc(s.action)}</div>
        <label class="small">Voix off<textarea class="textarea" rows="2" maxlength="400" data-n="${i}">${esc(s.narration)}</textarea></label></li>`).join('')}</ol>
      <div class="row-gap"><button type="button" class="btn" data-s="music">${st.music ? '🎵 ' + esc(st.music.name) : '🎵 Ajouter une musique (facultatif)'}</button><input type="file" id="pdMusic" hidden accept="audio/*"></div>
      <div class="row-gap" style="margin-top:12px"><button type="button" class="btn primary" data-p="produire">🎬 Produire la vidéo</button><button type="button" class="btn" data-p="reecrire">Réécrire</button><button type="button" class="btn" data-p="idee">Modifier l’idée</button></div>
      <p class="small muted">La première production télécharge la voix choisie (environ 60 Mo, une seule fois). Gardez cette page ouverte pendant la fabrication.</p>`;
  };

  const produire = async () => {
    if (!pickMime()) return toast('Ce navigateur ne sait pas enregistrer de vidéo. Essayez Chrome, Edge, Firefox ou un Safari récent.', true);
    const sc = st.sc, n = sc.scenes.length;
    body.innerHTML = `<h3 style="margin:0 0 8px">${esc(sc.titre)}</h3><p class="small" id="pdEtat">Préparation…</p><progress id="pdBar" max="100" value="0" style="width:100%"></progress><div class="prod-thumbs" id="pdThumbs"></div>`;
    const etat = (t, p) => { body.querySelector('#pdEtat').textContent = t; body.querySelector('#pdBar').value = Math.round(p * 100); };
    const clips = [];
    try {
      for (let i = 0; i < n; i++) {
        const s = sc.scenes[i];
        etat(`Scène ${i + 1}/${n} : dessin de l’image…`, (i / n) * 0.75);
        const { image } = await backend.production({ action: 'image', prompt: s.image_en, style: st.style });
        body.querySelector('#pdThumbs').insertAdjacentHTML('beforeend', `<img src="${image}" alt="Scène ${i + 1}">`);
        etat(`Scène ${i + 1}/${n} : enregistrement de la voix…`, (i / n) * 0.75 + 0.05);
        const wav = await speak(s.narration, st.voice, { progress: (p) => { if (p.total) etat(`Téléchargement de la voix (une seule fois) : ${Math.round((p.loaded / p.total) * 100)} %`, (i / n) * 0.75 + 0.05); } });
        const len = await audioLength(wav);
        clips.push({ kind: 'photo', url: image, audio: wav, text: s.narration, duration: Math.max(3.5, len + 0.8, st.duree / n) });   // la durée demandée est respectée
      }
      etat('Montage de la vidéo…', 0.78);
      const blob = await renderVideo(clips, { format: st.format, music: st.music, musicVolume: 0.18, onProgress: (p) => etat(`Montage de la vidéo… ${Math.round(p * 100)} %`, 0.78 + p * 0.22) });
      const url = URL.createObjectURL(blob), ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      body.innerHTML = `<h3 style="margin:0 0 8px">${esc(sc.titre)}</h3><video class="studio-result" src="${url}" controls playsinline></video>
        <div class="row-gap"><a class="btn primary" href="${url}" download="${esc(sc.titre.replace(/[^\p{L}\p{N} _-]+/gu, '').slice(0, 60) || 'aura-video')}.${ext}">Télécharger la vidéo</a><button type="button" class="btn" data-p="scenario">Modifier et refaire</button><button type="button" class="btn" data-p="idee">Nouvelle idée</button></div>`;
    } catch (e) {
      body.insertAdjacentHTML('beforeend', `<p class="small" style="color:var(--danger)">${esc(e.message)}</p><button type="button" class="btn" data-p="scenario">Revenir au scénario</button>`);
    }
  };

  const ecrire = async () => {
    const msg = body.querySelector('#pdMsg'); const b = body.querySelector('[data-p="ecrire"]');
    if (body.querySelector('#pdDemande')) {
      st.demande = body.querySelector('#pdDemande').value.trim(); st.style = body.querySelector('#pdStyle').value;
      st.duree = Number(body.querySelector('#pdDuree').value); st.voice = body.querySelector('#pdVoix').value; st.format = body.querySelector('#pdFormat').value;
    }
    if (st.demande.length < 5) { if (msg) msg.textContent = 'Décrivez votre idée en une phrase au moins.'; return; }
    if (b) b.disabled = true; if (msg) msg.textContent = 'Aura écrit le scénario…';
    try { st.sc = await backend.production({ action: 'scenario', demande: st.demande, style: st.style, langue: voice().langue, duree: st.duree }); scenario(); }
    catch (e) { if (msg) msg.textContent = e.message; else toast(e.message, true); if (b) b.disabled = false; }
  };

  body.onclick = async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.s === 'music') return body.querySelector('#pdMusic').click();
    const p = t.dataset.p;
    if (p === 'ecrire') return ecrire();
    if (p === 'reecrire') { body.innerHTML = '<p class="small">Aura réécrit le scénario…</p>'; return ecrire(); }
    if (p === 'idee') return idee();
    if (p === 'scenario') return scenario();
    if (p === 'produire') return produire();
  };
  body.oninput = (e) => { const i = e.target.dataset?.n; if (i !== undefined && st.sc) st.sc.scenes[Number(i)].narration = e.target.value; };
  body.onchange = (e) => { if (e.target.id === 'pdMusic') { st.music = e.target.files?.[0] ?? null; scenario(); } };
  idee();
}
