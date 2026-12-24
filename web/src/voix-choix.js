// Voix choisie par la personne, une par langue. « tel:Nom » : voix installée sur le téléphone. « aura:id » : voix naturelle d'Aura (téléchargée une fois).
// La langue parlée reste automatique : choisir une voix hindi veut dire « quand Aura parle hindi, elle prend cette voix ».
import { esc } from './markdown.js';
import { REMPLACEES, VOICES, courte } from './voix.js';
import { carteChoix } from './modeles.js';

/** Phrase d'essai par langue. */
const ESSAIS = {
  fr: 'Bonjour, je suis Aura. Voici ma voix.', en: 'Hello, I am Aura. This is my voice.', es: 'Hola, soy Aura. Esta es mi voz.', pt: 'Olá, sou a Aura. Esta é a minha voz.', de: 'Hallo, ich bin Aura. Das ist meine Stimme.', it: 'Ciao, sono Aura. Questa è la mia voce.',
  ar: 'مرحبا، أنا أورا. هذا صوتي.', sw: 'Habari, mimi ni Aura. Hii ni sauti yangu.', ru: 'Здравствуйте, я Аура. Это мой голос.', tr: 'Merhaba, ben Aura. Bu benim sesim.', zh: '你好，我是奥拉。这是我的声音。', vi: 'Xin chào, tôi là Aura. Đây là giọng nói của tôi.', nl: 'Hallo, ik ben Aura. Dit is mijn stem.', pl: 'Cześć, jestem Aura. To jest mój głos.',
  af: 'Goeie dag, ek is Aura. Dit is my stem.', fa: 'سلام، من آورا هستم. این صدای من است.', hi: 'नमस्ते, मैं ऑरा हूँ। यह मेरी आवाज़ है।', bn: 'নমস্কার, আমি অরা। এটা আমার কণ্ঠ।', ur: 'السلام علیکم، میں اورا ہوں۔ یہ میری آواز ہے۔', ta: 'வணக்கம், நான் ஆரா. இது என் குரல்.', te: 'నమస్కారం, నేను ఆరా. ఇది నా గొంతు.', gu: 'નમસ્તે, હું ઓરા છું. આ મારો અવાજ છે.', kn: 'ನಮಸ್ಕಾರ, ನಾನು ಆರಾ. ಇದು ನನ್ನ ಧ್ವನಿ.', ml: 'നമസ്കാരം, ഞാൻ ഓറ. ഇത് എന്റെ ശബ്ദമാണ്.', mr: 'नमस्कार, मी ऑरा आहे. हा माझा आवाज आहे.', ne: 'नमस्ते, म औरा हुँ। यो मेरो आवाज हो।', si: 'ආයුබෝවන්, මම ඕරා. මේ මගේ කටහඬ.',
  uk: 'Вітаю, я Аура. Це мій голос.', ro: 'Bună ziua, sunt Aura. Aceasta este vocea mea.', el: 'Γεια σας, είμαι η Άουρα. Αυτή είναι η φωνή μου.', sv: 'Hej, jag är Aura. Det här är min röst.', no: 'Hei, jeg er Aura. Dette er stemmen min.', fi: 'Hei, minä olen Aura. Tämä on minun ääneni.', hu: 'Szia, Aura vagyok. Ez az én hangom.', cs: 'Dobrý den, jsem Aura. Tohle je můj hlas.', sk: 'Dobrý deň, som Aura. Toto je môj hlas.', bg: 'Здравейте, аз съм Аура. Това е моят глас.', ca: 'Hola, soc l’Aura. Aquesta és la meva veu.',
  ja: 'こんにちは、オーラです。これが私の声です。', ko: '안녕하세요, 저는 아우라입니다. 이것이 제 목소리입니다.', id: 'Halo, saya Aura. Ini suara saya.', th: 'สวัสดีค่ะ ฉันชื่อออร่า นี่คือเสียงของฉัน', he: 'שלום, אני אאורה. זה הקול שלי.', da: 'Hej, jeg er Aura. Dette er min stemme.',
};
const CLE = 'aura-voix', court = courte;
const tout = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
export const voixChoisie = (code) => { const v = tout()[court(code)]; return typeof v !== 'string' ? '' : v.startsWith('aura:') ? `aura:${REMPLACEES[v.slice(5)] ?? v.slice(5)}` : v; };
export function choisirVoix(code, valeur) { const t = tout(); if (valeur) t[court(code)] = valeur; else delete t[court(code)]; try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* stockage fermé */ } }
/** Identifiant de la voix naturelle choisie, ou null. */
export const voixAura = (code) => { const v = voixChoisie(code); return v.startsWith('aura:') && VOICES.some((x) => x.id === v.slice(5)) ? v.slice(5) : null; };
/** Voix du téléphone choisie, si elle est toujours installée. */
export const voixTelChoisie = (code, voix) => { const v = voixChoisie(code); return v.startsWith('tel:') ? voix.find((x) => x.name === v.slice(4) && court(x.lang) === court(code)) ?? null : null; };

/** Vitesse de lecture, de 0,7 à 1,5. */
export const vitesse = () => { try { const v = Number(localStorage.getItem('aura-vitesse')); return v >= 0.7 && v <= 1.5 ? v : 1; } catch { return 1; } };
const garderVitesse = (v) => { try { v === 1 ? localStorage.removeItem('aura-vitesse') : localStorage.setItem('aura-vitesse', String(v)); } catch { /* stockage fermé */ } };

const region = (code) => String(code ?? '').split(/[-_]/).slice(1).find((x) => /^[a-z]{2}$/i.test(x))?.toUpperCase() ?? '';
const nomDe = (type, code) => { try { return new Intl.DisplayNames(['fr'], { type }).of(code) ?? ''; } catch { return ''; } };
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Côte d'Ivoire d'abord, puis France, puis les autres pays par ordre alphabétique.
const rang = (code) => { const i = ['CI', 'FR'].indexOf(region(code)); return i < 0 ? 9 : i; };
const voixTel = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((v) => v.name && v.lang)
  .sort((a, b) => rang(a.lang) - rang(b.lang) || nomDe('region', region(a.lang) || 'ZZ').localeCompare(nomDe('region', region(b.lang) || 'ZZ')) || b.localService - a.localService || a.name.localeCompare(b.name));

const CONTINENTS = [
  ['Afrique', 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW'],
  ['Amériques', 'AR BO BR CA CL CO CR CU DO EC GT GY HN HT JM MX NI PA PE PR PY SR SV TT US UY VE 419'],
  ['Asie', 'AF AM AZ BD BN BT CN GE HK ID IN JP KG KH KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM TW UZ VN'],
  ['Moyen-Orient', 'AE BH IL IQ IR JO KW LB OM PS QA SA SY TR YE'],
  ['Europe', 'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA XK'],
  ['Océanie', 'AU FJ NC NZ PF PG SB TO VU WS'],
].map(([nom, pays]) => [nom, new Set(pays.split(' '))]);
/** Pays le plus probable d'une voix sans pays (« fr » → FR). */
const paysDe = (code) => { if (region(code)) return region(code); try { return new Intl.Locale(String(code).replace('_', '-')).maximize().region ?? ''; } catch { return ''; } };
const continentDe = (code) => (/[-_]419$/.test(code) ? 'Amériques' : CONTINENTS.find(([, p]) => p.has(paysDe(code)))?.[0] ?? 'Autres');

/** Nom court de la voix choisie, pour le bouton. */
export function nomVoix(code) {
  const v = voixChoisie(code);
  return v.startsWith('tel:') ? v.slice(4) : v.startsWith('aura:') ? majuscule(VOICES.find((x) => x.id === v.slice(5))?.voix ?? 'Automatique') : 'Automatique';
}

const LIRE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

/**
 * `langue` : celle de la conversation, reconnue toute seule ; ses voix sont en premier, celles du reste du monde sont rangées par continent.
 * `ecouter(phrase, code, voix, progression)` fait entendre une voix sans la choisir ; `arreter()` la coupe.
 */
export function renderVoix(zone, { ecouter, arreter, langue: parlee, change }) {
  const langue = court(parlee), nomLangue = (l) => majuscule(nomDe('language', l) || l);
  const ouverts = new Set(); let vu = null, enCours = null;
  const voixDe = (tel) => [
    ...tel.map((v) => ({ val: `tel:${v.name}`, code: v.lang, nom: v.name, detail: [nomDe('region', region(v.lang) || paysDe(v.lang) || 'ZZ'), v.localService ? 'fonctionne sans Internet' : ''].filter(Boolean).join(' · ') })),
    ...VOICES.map((v) => ({ val: `aura:${v.id}`, code: v.id.split('-')[0], nom: majuscule(v.voix), detail: v.lieu, aura: true })),
  ];
  const ligne = (v) => `<div class="voix-ligne">${carteChoix(`voix-${court(v.code)}`, v.val, v.val === voixChoisie(v.code), v.nom, v.detail)}<button type="button" class="icon-btn" data-lire="${esc(v.val)}" data-code="${esc(v.code)}" aria-label="Écouter ${esc(v.nom)}, ${esc(v.detail)}">${LIRE}</button></div>`;
  const peindre = (force = false) => {
    const tel = voixTel(), signature = tel.map((v) => v.name + v.lang).join('|');
    if (signature === vu && !force) return;
    vu = signature;
    const toutes = voixDe(tel), ici = toutes.filter((v) => court(v.code) === langue), ailleurs = toutes.filter((v) => court(v.code) !== langue), telIci = ici.filter((v) => !v.aura), auraIci = ici.filter((v) => v.aura);
    const monde = [...CONTINENTS.map(([c]) => c), 'Autres'].map((c) => {
      const l = ailleurs.filter((v) => continentDe(v.code) === c), langues = [...new Set(l.map((v) => court(v.code)))].sort((a, b) => nomLangue(a).localeCompare(nomLangue(b)));
      return l.length ? `<details class="voix-continent" data-continent="${c}" ${ouverts.has(c) ? 'open' : ''}><summary>${c}<small>${langues.length} langue${langues.length > 1 ? 's' : ''} · ${l.length} voix</small></summary>${langues.map((x) => `<div role="radiogroup" aria-label="${esc(nomLangue(x))}"><h5>${esc(nomLangue(x))}</h5>${l.filter((v) => court(v.code) === x).map(ligne).join('')}</div>`).join('')}</details>` : '';
    }).join('');
    const foyer = document.activeElement?.closest?.('[data-lire], input') ?? null, cle = foyer && zone.contains(foyer) ? foyer.dataset.lire ?? foyer.value : null, v = vitesse();
    zone.innerHTML = `<h3>Voix d’Aura</h3>
      <label class="voix-vitesse">Vitesse <input type="range" min="0.7" max="1.5" step="0.1" value="${v}" data-vitesse aria-valuetext="${dire(v)}"><output>${dire(v)}</output></label>
      <div role="radiogroup" aria-label="Voix d’Aura en ${esc(nomLangue(langue).toLowerCase())}"><h4>${esc(nomLangue(langue))} · langue de votre conversation</h4>
      ${carteChoix(`voix-${langue}`, '', !voixChoisie(langue), 'Automatique', 'Aura choisit la voix')}
      ${telIci.length ? `<h4>Voix de votre téléphone</h4>${telIci.map(ligne).join('')}` : ''}
      ${auraIci.length ? `<h4>Voix naturelles d’Aura</h4>${auraIci.map(ligne).join('')}` : ''}</div>
      <h4>Voix du monde</h4>${monde}
      <button type="button" class="btn" data-voix-auto>Tout remettre en automatique</button>
      <p class="choix-note">Aura parle toujours dans la langue de votre conversation. Une voix d’une autre langue sert quand vous parlez cette langue. Une voix naturelle se télécharge une seule fois, environ 70 Mo : préférez le Wi-Fi.${telIci.length ? '' : ' Votre navigateur n’a donné aucune voix pour cette langue. Vous pouvez en ajouter dans les réglages du téléphone, rubrique « Synthèse vocale ».'}</p>`;
    if (cle !== null) [...zone.querySelectorAll('[data-lire], input[type="radio"]')].find((x) => (x.dataset.lire ?? x.value) === cle && x.matches('button') === foyer.matches('button'))?.focus({ preventScroll: true });
  };
  const dire = (v) => (v === 1 ? 'normale' : `× ${String(v).replace('.', ',')}`);
  const finir = () => { if (enCours) { enCours.innerHTML = LIRE; enCours.classList.remove('actif'); enCours = null; } };
  const essayer = async (code, val, bouton) => {
    const meme = bouton && enCours === bouton; finir(); arreter?.(); if (meme) return;
    enCours = bouton; bouton?.classList.add('actif');
    const ok = await ecouter(ESSAIS[court(code)] ?? 'Aura.', String(code).replace('_', '-'), val, (p) => { if (bouton && enCours === bouton && p.total) bouton.textContent = `${Math.round(p.loaded / p.total * 100)} %`; });
    if (enCours === bouton) { finir(); if (ok === false && bouton) bouton.textContent = 'Échec'; }
  };
  // Une voix du téléphone se présente dès qu'on la choisit ; une voix naturelle attend ▶, à cause du téléchargement.
  zone.onchange = (e) => {
    const c = e.target; if (c.type !== 'radio') return;
    const code = c.name.slice(5), b = c.closest('.voix-ligne')?.querySelector('[data-lire]') ?? null;
    choisirVoix(code, c.value); change?.();
    if (!c.value.startsWith('aura:')) essayer(b?.dataset.code ?? code, c.value, b);
  };
  zone.oninput = (e) => { if (e.target.dataset.vitesse === undefined) return; const v = Number(e.target.value); garderVitesse(v); e.target.setAttribute('aria-valuetext', dire(v)); e.target.nextElementSibling.textContent = dire(v); };
  zone.onclick = (e) => {
    const b = e.target.closest('[data-lire]'); if (b) return void essayer(b.dataset.code, b.dataset.lire, b);
    if (e.target.closest('[data-voix-auto]')) { try { localStorage.removeItem(CLE); } catch { /* stockage fermé */ } change?.(); peindre(true); }
  };
  zone.addEventListener('toggle', (e) => { const c = e.target.dataset?.continent; if (c) e.target.open ? ouverts.add(c) : ouverts.delete(c); }, true);
  peindre();
  // Android donne la liste des voix en retard, parfois sans prévenir : on la relit pendant dix secondes.
  let tours = 0; const relire = setInterval(() => { if (++tours > 25 || !zone.isConnected) return clearInterval(relire); peindre(); }, 400);
}
