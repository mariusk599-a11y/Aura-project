// Voix choisie par la personne, une par langue. « tel:Nom » : voix installée sur le téléphone. « aura:id » : voix naturelle d'Aura (téléchargée une fois).
import { esc } from './markdown.js';
import { VOICES } from './voix.js';

export const LANGUES_VOIX = [['fr', 'Français', 'Bonjour, je suis Aura. Voici ma voix.'], ['en', 'English', 'Hello, I am Aura. This is my voice.'], ['es', 'Español', 'Hola, soy Aura. Esta es mi voz.'], ['pt', 'Português', 'Olá, sou a Aura. Esta é a minha voz.'], ['de', 'Deutsch', 'Hallo, ich bin Aura. Das ist meine Stimme.'], ['it', 'Italiano', 'Ciao, sono Aura. Questa è la mia voce.'], ['ar', 'العربية', 'مرحبا، أنا أورا. هذا صوتي.'], ['sw', 'Kiswahili', 'Habari, mimi ni Aura. Hii ni sauti yangu.'], ['ru', 'Русский', 'Здравствуйте, я Аура. Это мой голос.'], ['tr', 'Türkçe', 'Merhaba, ben Aura. Bu benim sesim.'], ['zh', '中文', '你好，我是 Aura。这是我的声音。'], ['vi', 'Tiếng Việt', 'Xin chào, tôi là Aura. Đây là giọng nói của tôi.'], ['nl', 'Nederlands', 'Hallo, ik ben Aura. Dit is mijn stem.'], ['pl', 'Polski', 'Cześć, jestem Aura. To jest mój głos.']];
const CLE = 'aura-voix', court = (code) => String(code ?? 'fr').slice(0, 2).toLowerCase();
const tout = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
export const voixChoisie = (code) => { const v = tout()[court(code)]; return typeof v === 'string' ? v : ''; };
export function choisirVoix(code, valeur) { const t = tout(); if (valeur) t[court(code)] = valeur; else delete t[court(code)]; try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* stockage fermé */ } }
/** Identifiant de la voix naturelle choisie, ou null. */
export const voixAura = (code) => { const v = voixChoisie(code); return v.startsWith('aura:') && VOICES.some((x) => x.id === v.slice(5)) ? v.slice(5) : null; };
/** Voix du téléphone choisie, si elle est toujours installée. */
export const voixTelChoisie = (code, voix) => { const v = voixChoisie(code); return v.startsWith('tel:') ? voix.find((x) => x.name === v.slice(4) && court(x.lang) === court(code)) ?? null : null; };

export function renderVoix(zone, { ecouter }) {
  let langue = 'fr';
  const peindre = () => {
    const tel = ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((v) => court(v.lang) === langue), aura = VOICES.filter((v) => court(v.id) === langue), choix = voixChoisie(langue);
    const opt = (val, t) => `<option value="${esc(val)}" ${val === choix ? 'selected' : ''}>${esc(t)}</option>`;
    zone.innerHTML = `<div class="field"><label for="voixLangue">Langue de la voix</label><select id="voixLangue" class="select">${LANGUES_VOIX.map(([c, n]) => `<option value="${c}" ${c === langue ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field"><label for="voixNom">Voix d’Aura</label><select id="voixNom" class="select">${opt('', 'Automatique')}${aura.length ? `<optgroup label="Voix naturelles">${aura.map((v) => opt(`aura:${v.id}`, v.label)).join('')}</optgroup>` : ''}${tel.length ? `<optgroup label="Voix de votre téléphone">${tel.map((v) => opt(`tel:${v.name}`, `${v.name} (${v.lang})${v.localService ? ' · sans Internet' : ''}`)).join('')}</optgroup>` : ''}</select>
      <span class="help">Une voix naturelle se télécharge une seule fois (environ 60 Mo) : préférez le Wi-Fi.${tel.length ? '' : ' Aucune voix de votre téléphone trouvée pour cette langue : vous pouvez en ajouter dans les réglages du téléphone, rubrique « Synthèse vocale ».'}</span></div>
      <button type="button" class="btn" data-voix-test>Écouter cette voix</button>`;
  };
  const phrase = () => ecouter(LANGUES_VOIX.find(([c]) => c === langue)[2], langue);
  zone.onchange = (e) => { if (e.target.id === 'voixLangue') { langue = e.target.value; peindre(); zone.querySelector('#voixLangue').focus(); } else if (e.target.id === 'voixNom') { choisirVoix(langue, e.target.value); if (!e.target.value.startsWith('aura:')) phrase(); } };
  zone.onclick = (e) => { if (e.target.closest('[data-voix-test]')) phrase(); };
  // Sur Android, la liste des voix arrive après l'ouverture de la page.
  if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', function maj() { if (!zone.isConnected) return speechSynthesis.removeEventListener('voiceschanged', maj); if (!zone.contains(document.activeElement)) peindre(); });
  peindre();
}
