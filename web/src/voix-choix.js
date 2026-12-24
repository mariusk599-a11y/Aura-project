// Voix choisie par la personne, une par langue. « tel:Nom » : voix installée sur le téléphone. « aura:id » : voix naturelle d'Aura (téléchargée une fois).
import { esc } from './markdown.js';
import { VOICES } from './voix.js';
import { carteChoix } from './modeles.js';

export const LANGUES_VOIX = [['fr', 'Français', 'Bonjour, je suis Aura. Voici ma voix.'], ['en', 'English', 'Hello, I am Aura. This is my voice.'], ['es', 'Español', 'Hola, soy Aura. Esta es mi voz.'], ['pt', 'Português', 'Olá, sou a Aura. Esta é a minha voz.'], ['de', 'Deutsch', 'Hallo, ich bin Aura. Das ist meine Stimme.'], ['it', 'Italiano', 'Ciao, sono Aura. Questa è la mia voce.'], ['ar', 'العربية', 'مرحبا، أنا أورا. هذا صوتي.'], ['sw', 'Kiswahili', 'Habari, mimi ni Aura. Hii ni sauti yangu.'], ['ru', 'Русский', 'Здравствуйте, я Аура. Это мой голос.'], ['tr', 'Türkçe', 'Merhaba, ben Aura. Bu benim sesim.'], ['zh', '中文', '你好，我是 Aura。这是我的声音。'], ['vi', 'Tiếng Việt', 'Xin chào, tôi là Aura. Đây là giọng nói của tôi.'], ['nl', 'Nederlands', 'Hallo, ik ben Aura. Dit is mijn stem.'], ['pl', 'Polski', 'Cześć, jestem Aura. To jest mój głos.']];
const CLE = 'aura-voix', court = (code) => String(code ?? 'fr').slice(0, 2).toLowerCase();
const tout = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
export const voixChoisie = (code) => { const v = tout()[court(code)]; return typeof v === 'string' ? v : ''; };
export function choisirVoix(code, valeur) { const t = tout(); if (valeur) t[court(code)] = valeur; else delete t[court(code)]; try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* stockage fermé */ } }
/** Identifiant de la voix naturelle choisie, ou null. */
export const voixAura = (code) => { const v = voixChoisie(code); return v.startsWith('aura:') && VOICES.some((x) => x.id === v.slice(5)) ? v.slice(5) : null; };
/** Voix du téléphone choisie, si elle est toujours installée. */
export const voixTelChoisie = (code, voix) => { const v = voixChoisie(code); return v.startsWith('tel:') ? voix.find((x) => x.name === v.slice(4) && court(x.lang) === court(code)) ?? null : null; };

const voixTel = (langue) => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((v) => court(v.lang) === langue).sort((a, b) => b.localService - a.localService || a.name.localeCompare(b.name));
const connue = (l) => (LANGUES_VOIX.some(([c]) => c === l) ? l : 'fr');
/** Nom court de la voix choisie, pour le bouton. */
export function nomVoix(code) {
  const v = voixChoisie(connue(code));
  return v.startsWith('tel:') ? v.slice(4) : v.startsWith('aura:') ? VOICES.find((x) => x.id === v.slice(5))?.label.split(' — ').at(-1) ?? 'Automatique' : 'Automatique';
}
const pays = (code) => { try { const r = code.replace('_', '-').split('-')[1]; return r ? new Intl.DisplayNames(['fr'], { type: 'region' }).of(r.toUpperCase()) : ''; } catch { return ''; } };

/** `langue` : celle de la conversation, reconnue toute seule. La personne ne choisit que la voix. */
export function renderVoix(zone, { ecouter, langue: parlee, change }) {
  const langue = connue(parlee), [, nomLangue, essai] = LANGUES_VOIX.find(([c]) => c === langue);
  const phrase = () => ecouter(essai, langue);
  let vu = null;
  const peindre = () => {
    const tel = voixTel(langue), signature = tel.map((v) => v.name).join('|');
    if (signature === vu) return;
    vu = signature;
    const aura = VOICES.filter((v) => court(v.id) === langue), choix = voixChoisie(langue), carte = (val, nom, detail) => carteChoix('voix', val, val === choix, nom, detail);
    zone.innerHTML = `<div role="radiogroup" aria-label="Voix d’Aura"><h3>Voix d’Aura · ${esc(nomLangue)}</h3>
      ${carte('', 'Automatique', 'Aura choisit la voix')}
      ${tel.length ? `<h4>Voix de votre téléphone</h4>${tel.map((v) => carte(`tel:${v.name}`, v.name, [pays(v.lang), v.localService ? 'fonctionne sans Internet' : ''].filter(Boolean).join(' · '))).join('')}` : ''}
      ${aura.length ? `<h4>Voix naturelles d’Aura</h4>${aura.map((v) => carte(`aura:${v.id}`, v.label, 'Environ 60 Mo à télécharger la première fois : préférez le Wi-Fi')).join('')}` : ''}</div>
      <button type="button" class="btn" data-voix-test>Écouter cette voix</button>
      <p class="choix-note">La langue est automatique : Aura parle dans la langue de votre conversation.${tel.length ? '' : ' Votre navigateur n’a donné aucune voix pour cette langue. Vous pouvez en ajouter dans les réglages du téléphone, rubrique « Synthèse vocale ».'}</p>`;
  };
  // Une voix du téléphone se présente dès qu'on la touche ; une voix naturelle attend « Écouter », à cause du téléchargement.
  zone.onchange = (e) => { if (e.target.name === 'voix') { choisirVoix(langue, e.target.value); change?.(); if (!e.target.value.startsWith('aura:')) phrase(); } };
  zone.onclick = (e) => { if (e.target.closest('[data-voix-test]')) phrase(); };
  peindre();
  // Android donne la liste des voix en retard, parfois sans prévenir : on la relit pendant dix secondes.
  let tours = 0; const relire = setInterval(() => { if (++tours > 25 || !zone.isConnected) return clearInterval(relire); peindre(); }, 400);
}
