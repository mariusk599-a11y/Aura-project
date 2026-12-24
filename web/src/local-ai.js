// AURA — pilotage de l'IA locale (worker) depuis l'application.
// Règle d'or : un petit modèle peut se tromper. Il ne fait que REFORMULER des extraits sourcés
// (fiches vérifiées, Wikipédia, actualités) ou RÉDIGER un texte demandé (lettre, correction, résumé d'un texte fourni).
export const LOCAL_MODELS = {
  standard: { label: 'Standard — Qwen 2.5 (1,5 milliard de paramètres)', size: 'environ 1 Go', advice: 'ordinateurs : rédaction et reformulation contrôlée des réponses sourcées' },
};
const KEY = 'aura-ia-locale';

export class LocalAI {
  constructor() { this.worker = null; this.ready = false; this.device = null; this.model = null; this.pending = new Map(); this.seq = 0; }
  static available() { return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && location.protocol !== 'file:'; }
  static saved() { return localStorage.getItem(KEY); }
  static forget() { localStorage.removeItem(KEY); }

  async load(model, onProgress) {
    if (!LocalAI.available()) throw new Error('L’IA locale fonctionne depuis le site en ligne, dans un navigateur récent.');
    this.unload();
    let webgpu = false, f16 = false;
    try { const a = await navigator.gpu?.requestAdapter(); webgpu = Boolean(a); f16 = Boolean(a?.features?.has('shader-f16')); } catch { /* pas de WebGPU : processeur */ }
    this.worker = new Worker(new URL('ia/worker.js', location.href), { type: 'module' });
    this.model = model;
    await new Promise((resolve, reject) => {
      this.worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') onProgress?.(m.loaded, m.total);
        else if (m.type === 'ready') { this.ready = true; this.device = m.device; resolve(); }
        else if (m.type === 'error' && !this.ready) reject(new Error(m.message));
        else this.route(m);
      };
      this.worker.onerror = (e) => reject(new Error(e.message || 'Le module d’IA locale n’a pas pu démarrer.'));
      this.worker.postMessage({ type: 'load', model, webgpu, f16 });
    });
    this.worker.onmessage = (e) => this.route(e.data);
    localStorage.setItem(KEY, model);
  }
  route(m) {
    const p = this.pending.get(m.id); if (!p) return;
    if (m.type === 'token') p.onToken?.(m.text);
    if (m.type === 'done') { this.pending.delete(m.id); p.resolve(m.text); }
    if (m.type === 'error') { this.pending.delete(m.id); p.reject(new Error(m.message)); }
  }
  generate(messages, { maxTokens = 400, onToken } = {}) {
    if (!this.ready) return Promise.reject(new Error('IA locale non chargée.'));
    const id = ++this.seq;
    return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject, onToken }); this.worker.postMessage({ type: 'generate', id, messages, maxTokens }); });
  }
  unload() { this.worker?.terminate(); this.worker = null; this.ready = false; this.device = null; }
}

const GROUNDED = 'Tu es Aura, une assistante internationale. Réponds en français clair et bien écrit, en t’appuyant UNIQUEMENT sur les extraits vérifiés fournis. Après chaque phrase qui utilise un extrait, ajoute son numéro entre crochets, par exemple [1]. N’ajoute aucun fait, chiffre, date ou nom absent des extraits. Écris des phrases complètes qui répondent directement à la question (ne recopie pas les titres). Si les extraits ne répondent pas entièrement, dis où trouver l’information complète. Six phrases maximum.';
const WRITING = 'Tu es Aura, une assistante de rédaction professionnelle. Rédige un texte complet, poli et correctement orthographié, prêt à l’emploi. Utilise des champs entre crochets comme [Nom] ou [Date] pour les informations que l’utilisateur n’a pas données. N’invente aucun fait.';

/** Prépare la demande à l'IA locale, ou null si elle ne doit pas intervenir (calcul, liste, absence de source…). */
export function localPrompt({ question, kind, sources, serverText, intent, model = 'standard' }) {
  // Seul le modèle standard est assez fiable (le léger, mesuré en test, écrit des lettres incohérentes et invente).
  if (model !== 'standard') return null;
  if (['courrier', 'reecriture'].includes(kind)) return { messages: [{ role: 'system', content: WRITING }, { role: 'user', content: question }], maxTokens: 380, grounded: false };
  if (kind === 'resume' && question.length > 400) return { messages: [{ role: 'system', content: `${WRITING} Résume fidèlement le texte fourni, en 5 points maximum, sans rien ajouter.` }, { role: 'user', content: question }], maxTokens: 350, grounded: false };
  if (!sources?.length || ['accueil', 'aucune_source', 'outil'].includes(intent)) return null;
  const extracts = String(serverText ?? '').replace(/^>.*\n+/m, '').replace(/\n+Ces informations proviennent[\s\S]*$/, '').replace(/^\*✅[\s\S]*?\*$/m, '').trim();
  if (extracts.length < 40) return null;
  return { messages: [{ role: 'system', content: GROUNDED }, { role: 'user', content: `Extraits vérifiés :\n${extracts.slice(0, 6000)}\n\nQuestion : ${question}` }], maxTokens: 320, grounded: true, extracts };
}

const nrm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
const COMMON = new Set(['aura', 'je', 'vous', 'pour', 'selon', 'en', 'le', 'la', 'les', 'il', 'elle', 'ces', 'cette', 'ce', 'si', 'pour', 'avant', 'ensuite', 'enfin', 'de', 'des', 'un', 'une', 'qwen']);

/**
 * Contrôle de fidélité d'une reformulation : refusée si elle ne cite aucune source,
 * ou si elle mentionne un nom propre, un organisme ou un chiffre absent des extraits et de la question.
 * Renvoie la liste des éléments inventés (vide = fidèle).
 */
export function unfaithfulParts(answer, extracts, question) {
  const ref = nrm(`${extracts} ${question}`);
  // Les numéros de liste (« 1. », « ### 2) ») ne sont pas des faits.
  const body = String(answer).replace(/\[\d{1,2}\]/g, ' ').replace(/\*\*|__/g, '').replace(/^[ \t]*(?:#{1,6}[ \t]*)?(?:[-*•][ \t]+|\d{1,2}[.)][ \t]+)?/gm, '\n');
  const bad = [];
  if (!/\[\d{1,2}\]/.test(answer)) bad.push('aucune source citée');
  for (const n of body.match(/\d[\d\s.,]*\d|\d/g) ?? []) if (!ref.includes(nrm(n.replace(/\s/g, '')).slice(0, 6)) && !ref.replace(/\s/g, '').includes(nrm(n.replace(/\s/g, '')))) bad.push(n.trim());
  // Mots à majuscule au milieu d'une phrase (noms propres, organismes, lieux).
  for (const m of body.matchAll(/(?<![.!?:]\s|^|\n)(?<![\p{L}\d])(\p{Lu}[\p{L}'-]{2,})/gu)) {
    const w = nrm(m[1]);
    if (!COMMON.has(w) && !ref.includes(w)) bad.push(m[1]);
  }
  return [...new Set(bad)];
}

/** Retire les numéros de source qui n'existent pas (le petit modèle peut en inventer). */
/** Applique un nettoyage au texte seul : le code (blocs et `extraits`) n'est jamais modifié, car t[0] n'y est pas une source. */
export function horsCode(text, f) {
  return String(text).split(/(^```[\s\S]*?(?:^```[ \t]*$|(?![\s\S]))|`[^`\n]+`)/m).map((p, i) => (i % 2 ? p : f(p))).join('');
}
export function keepValidCitations(text, count) {
  // Certains modèles écrivent 【5】 ou 【5†source】 au lieu de [5].
  return horsCode(text, (t) => t.replace(/【(\d{1,2})[^】]{0,40}】/g, '[$1]').replace(/\[(\d{1,2})\]/g, (m, n) => (Number(n) >= 1 && Number(n) <= count ? m : '')).replace(/ +([.,])/g, '$1'));
}
