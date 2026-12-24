// Voix de synthèse (Piper) côté application : un seul « worker », chargé seulement quand une voix naturelle sert.
// Règle : des voix dont la licence permet l'usage commercial, et vérifiées par écoute automatique. Exceptions et licences : docs/VOIX.md.
const F = 'voix féminine', M = 'voix masculine';
/** « #1 » : deuxième personne enregistrée dans la même voix. */
export const VOICES = [
  ['fr_FR-siwis-medium', 'Français (France)', F], ['fr_FR-tom-medium', 'Français (France)', M], ['fr_FR-upmc-medium', 'Français (France)', 'voix féminine 2'], ['fr_FR-upmc-medium#1', 'Français (France)', 'voix masculine 2'],
  ['en_US-kristin-medium', 'English (États-Unis)', F], ['en_US-norman-medium', 'English (États-Unis)', M], ['en_US-joe-medium', 'English (États-Unis)', 'voix masculine 2'], ['en_GB-alba-medium', 'English (Royaume-Uni)', F], ['en_GB-cori-medium', 'English (Royaume-Uni)', 'voix féminine 2'],
  ['es_ES-davefx-medium', 'Español (Espagne)', M], ['es_MX-ald-medium', 'Español (Mexique)', M], ['es_MX-claude-high', 'Español (Mexique)', F],
  ['pt_BR-faber-medium', 'Português (Brésil)', M], ['pt_BR-cadu-medium', 'Português (Brésil)', 'voix masculine 2'], ['pt_PT-tugão-medium', 'Português (Portugal)', 'voix naturelle'],
  ['sw_CD-lanfrica-medium', 'Kiswahili (Congo)', M], ['af_ZA-google-medium', 'Afrikaans (Afrique du Sud)', F],
  ['ar_JO-clartts-medium', 'العربية — Arabe', M], ['fa_IR-amir-medium', 'فارسی — Persan', M], ['tr_TR-dfki-medium', 'Türkçe — Turc', M],
  ['hi_IN-rohan-medium', 'हिन्दी — Hindi', M], ['bn_BD-google-medium', 'বাংলা — Bengali', 'voix naturelle'], ['ur_PK-fasih-medium', 'اردو — Ourdou', M], ['ta_IN-google-medium', 'தமிழ் — Tamoul', F], ['te_IN-padmavathi-medium', 'తెలుగు — Télougou', F], ['gu_IN-google-medium', 'ગુજરાતી — Gujarati', F], ['kn_IN-google-medium', 'ಕನ್ನಡ — Kannada', F], ['ml_IN-google-medium', 'മലയാളം — Malayalam', F], ['mr_IN-google-medium', 'मराठी — Marathi', F], ['ne_NP-chitwan-medium', 'नेपाली — Népalais', M], ['si_LK-google-medium', 'සිංහල — Cingalais', F],
  ['zh_CN-huayan-medium', '中文 — Chinois', F], ['vi_VN-vais1000-medium', 'Tiếng Việt — Vietnamien', F],
  ['de_DE-thorsten-medium', 'Deutsch (Allemagne)', M], ['it_IT-paola-medium', 'Italiano (Italie)', F], ['nl_NL-pim-medium', 'Nederlands (Pays-Bas)', M], ['nl_BE-nathalie-medium', 'Nederlands (Belgique)', F],
  ['pl_PL-gosia-medium', 'Polski (Pologne)', F], ['pl_PL-darkman-medium', 'Polski (Pologne)', M], ['ru_RU-dmitri-medium', 'Русский — Russe', M], ['uk_UA-lada-medium', 'Українська — Ukrainien', F], ['ro_RO-mihai-medium', 'Română (Roumanie)', M], ['el_GR-rapunzelina-medium', 'Ελληνικά — Grec', F],
  ['sv_SE-alma-medium', 'Svenska (Suède)', F], ['no_NO-talesyntese-medium', 'Norsk (Norvège)', M], ['fi_FI-harri-medium', 'Suomi (Finlande)', M], ['hu_HU-anna-medium', 'Magyar (Hongrie)', F], ['cs_CZ-jirka-medium', 'Čeština (Tchéquie)', M], ['sk_SK-lili-medium', 'Slovenčina (Slovaquie)', F], ['bg_BG-dimitar-medium', 'Български — Bulgare', M], ['ca_ES-upc_ona-medium', 'Català (Catalogne)', F],
].map(([id, lieu, voix]) => ({ id, lieu, voix, label: `${lieu} · ${voix}` }));

/** Anciennes voix dont la licence interdit l'usage commercial ou n'est pas connue, ou qui parlent mal : le choix déjà fait passe à la voix la plus proche. */
export const REMPLACEES = { 'en_US-hfc_female-medium': 'en_US-kristin-medium', 'en_US-ryan-medium': 'en_US-norman-medium', 'it_IT-riccardo-x_low': 'it_IT-paola-medium', 'ar_JO-kareem-medium': 'ar_JO-clartts-medium', 'ru_RU-irina-medium': 'ru_RU-dmitri-medium', 'nl_NL-mls-medium': 'nl_NL-pim-medium' };

/** Langues parlées par Aura : nom donné par l'écoute → nom français, code de la voix du téléphone, voix naturelles. */
export const LANGUES = Object.fromEntries([
  ['french', 'français', 'fr-FR'], ['english', 'anglais', 'en-US'], ['spanish', 'espagnol', 'es-ES'], ['portuguese', 'portugais', 'pt-BR'], ['german', 'allemand', 'de-DE'], ['italian', 'italien', 'it-IT'], ['arabic', 'arabe', 'ar-SA'], ['swahili', 'swahili', 'sw-KE'], ['russian', 'russe', 'ru-RU'], ['turkish', 'turc', 'tr-TR'], ['chinese', 'chinois', 'zh-CN'], ['vietnamese', 'vietnamien', 'vi-VN'], ['dutch', 'néerlandais', 'nl-NL'], ['polish', 'polonais', 'pl-PL'],
  ['afrikaans', 'afrikaans', 'af-ZA'], ['persian', 'persan', 'fa-IR'], ['hindi', 'hindi', 'hi-IN'], ['bengali', 'bengali', 'bn-BD'], ['urdu', 'ourdou', 'ur-PK'], ['tamil', 'tamoul', 'ta-IN'], ['telugu', 'télougou', 'te-IN'], ['gujarati', 'gujarati', 'gu-IN'], ['kannada', 'kannada', 'kn-IN'], ['malayalam', 'malayalam', 'ml-IN'], ['marathi', 'marathi', 'mr-IN'], ['nepali', 'népalais', 'ne-NP'], ['sinhala', 'cingalais', 'si-LK'],
  ['ukrainian', 'ukrainien', 'uk-UA'], ['romanian', 'roumain', 'ro-RO'], ['greek', 'grec', 'el-GR'], ['swedish', 'suédois', 'sv-SE'], ['norwegian', 'norvégien', 'nb-NO'], ['danish', 'danois', 'da-DK'], ['finnish', 'finnois', 'fi-FI'], ['hungarian', 'hongrois', 'hu-HU'], ['czech', 'tchèque', 'cs-CZ'], ['slovak', 'slovaque', 'sk-SK'], ['bulgarian', 'bulgare', 'bg-BG'], ['catalan', 'catalan', 'ca-ES'],
  ['japanese', 'japonais', 'ja-JP'], ['korean', 'coréen', 'ko-KR'], ['thai', 'thaï', 'th-TH'], ['hebrew', 'hébreu', 'he-IL'],
].map(([l, name, code]) => [l, { name, code, voices: VOICES.filter((v) => courte(v.id) === courte(code)).map((v) => v.id) }]));

/** Langue sur deux lettres. Le norvégien a deux codes selon les téléphones, l'hébreu et l'indonésien aussi. */
export function courte(code) { const c = String(code ?? 'fr').toLowerCase().split(/[-_]/)[0]; return { nb: 'no', nn: 'no', iw: 'he', in: 'id' }[c] ?? c; }
for (const { name, voices } of Object.values(LANGUES)) for (const v of VOICES) if (voices.includes(v.id)) v.langue = name;

let worker = null; let seq = 0; const waiting = new Map();
function ensure() {
  if (worker) return worker;
  worker = new Worker('/voix/worker.js', { type: 'module' });
  worker.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'progress') { for (const w of waiting.values()) if (w.modele === d.voiceId) w.progress?.(d); return; }
    const w = waiting.get(d.id); if (!w) return; waiting.delete(d.id);
    if (d.type === 'audio') w.ok(d.wav); else w.ko(new Error(d.message || 'Voix indisponible.'));
  };
  worker.onerror = () => { for (const w of waiting.values()) w.ko(new Error('Le moteur de voix n’a pas pu démarrer sur ce navigateur.')); waiting.clear(); worker = null; };
  return worker;
}

/** Lit un texte avec la voix choisie ; renvoie un fichier WAV. Le premier appel télécharge la voix (une seule fois). */
export function speak(text, voiceId, { progress, vitesse = 1 } = {}) {
  const id = ++seq;
  return new Promise((ok, ko) => { waiting.set(id, { ok, ko, progress, modele: voiceId.split('#')[0] }); ensure().postMessage({ id, text, voiceId, vitesse }); });
}
