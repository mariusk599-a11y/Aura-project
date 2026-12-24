// Code testé avant d'être donné : le code écrit par Aura est réellement exécuté, sur l'appareil, dans un espace isolé
// (iframe sans même origine : ni compte, ni données, ni Internet). Le verdict dit seulement ce qui a été constaté.
const LANGUES = { python: 'python', py: 'python', python3: 'python', javascript: 'js', js: 'js', node: 'js', html: 'html', htm: 'html', typescript: 'ts', ts: 'ts', sql: 'sql', sqlite: 'sql' };
export const langueEssai = (lang, code) => LANGUES[lang] ?? (/^\s*(<!doctype html|<html)/i.test(code) ? 'html' : null);

/** Le code principal de la réponse : le plus long bloc testable, sauf s'il s'agit du code envoyé par la personne. */
export function blocPrincipal(blocs, question = '') {
  let best = -1;
  blocs.forEach((b, i) => {
    if (!langueEssai(b.lang, b.code) || b.code.trim().split('\n').length < 3 || question.includes(b.code.trim())) return;
    if (best < 0 || b.code.length > blocs[best].code.length) best = i;
  });
  return best;
}

/** Ce qui manque à l'espace d'essai n'est pas une faute du code : on le dit, sans rien « corriger ». */
export function interpreter(langue, code, r) {
  const non = (raison) => ({ etat: 'non', raison });
  if (r.panne) return non('l’espace d’essai n’a pas pu démarrer sur ce navigateur');
  const sortie = (r.sortie ?? '').trim();
  if (r.ok) return { etat: 'ok', sortie, verifs: langue === 'python' ? (code.match(/^assert\b/gm) ?? []).length : r.verifs ?? 0 };
  let e = String(r.erreur ?? '');
  if (r.manque) return non(`ce code a besoin de : ${r.manque}`);
  if (langue === 'python') {
    const mod = /(?:ModuleNotFoundError|ImportError): .*?['"]([\w.]+)['"]/.exec(e);
    if (mod) return non(`ce code a besoin du module « ${mod[1]} », absent de l’espace d’essai`);
    if (/\binput\s*\(/.test(code) && /(OSError|EOFError)[^\n]*\s*$/.test(e)) return non('ce programme attend que vous tapiez une réponse');
    if (/FileNotFoundError/.test(e)) return non('ce code a besoin d’un fichier de votre appareil');
    if (/URLError|ConnectionError|gaierror|can't start new thread|asyncio\.run\(\) cannot|WebAssembly stack switching|run_until_complete/.test(e)) return non('ce code a besoin d’Internet ou d’une fonction absente de l’espace d’essai');
    const i = e.indexOf('File "<exec>"'); if (i >= 0) e = e.slice(i);
  } else if (langue === 'sql') {
    if (/no such (table|function|module)/i.test(e)) return non('cette requête a besoin de vos tables');
    // Une syntaxe propre à MySQL, PostgreSQL… n'est pas une faute.
    if (/auto_increment|engine\s*=|\b(big)?serial\b|\$\$|\b(procedure|function|declare|delimiter|database|schema|grant|user|top|identity|nvarchar|interval|extract|date_trunc|ilike|merge|enum|use|show|lateral|truncate|modify)\b|::|`|go\s*$/im.test(code)) return non('ce SQL est écrit pour un autre moteur que SQLite (MySQL, PostgreSQL…)');
  } else if (langue === 'js' || langue === 'ts') {
    if (/\b(document|window|alert|prompt|confirm|localStorage|sessionStorage|HTMLElement|React|\$|jQuery) is not defined/.test(e)) return non('ce code fonctionne dans une page web');
    if (/import statement outside a module|Unexpected token 'export'|import\.meta/.test(e) || (/SyntaxError/.test(e) && /^\s*(import|export)\s/m.test(code))) return non('ce code est un module à placer dans un projet');
  } else if (/<(script|link)[^>]+(src|href)=["']?(https?:)?\/\//i.test(code)) return non('cette page a besoin de ressources Internet');
  return { etat: 'erreur', sortie, erreur: e.trim().slice(-1500) };
}

let cadre = null, seq = 0, repos = 0; const attente = new Map();
function ouvrir() {
  if (cadre) return cadre.pret;
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = 'Espace d’essai isolé';
  f.style.cssText = 'position:fixed;left:-9999px;top:0;width:400px;height:720px;border:0;visibility:hidden';
  const c = { f }; cadre = c;
  c.pret = new Promise((ok, ko) => {
    const t = setTimeout(() => { fermer(); ko(new Error('délai')); }, 15000);
    c.voir = (e) => {
      if (e.source !== f.contentWindow) return;
      if (e.data?.pret) { clearTimeout(t); ok(); return; }
      attente.get(e.data?.id)?.(e.data.r ?? {}); attente.delete(e.data?.id);
    };
    addEventListener('message', c.voir);
  });
  f.src = 'executer.html'; document.body.append(f);
  return c.pret;
}
function fermer() { if (!cadre) return; removeEventListener('message', cadre.voir); cadre.f.remove(); cadre = null; for (const ok of attente.values()) ok({ panne: 'fermé' }); attente.clear(); }

export const essaiPossible = () => typeof Worker !== 'undefined' && /^https?:$/.test(location.protocol);
/** Python se télécharge une fois (environ 5 Mo) : jamais tout seul sur une connexion lente, mobile ou économe. */
export function pythonAuto() { const c = navigator.connection; return !c || !(c.saveData || c.type === 'cellular' || (c.effectiveType && c.effectiveType !== '4g')); }

export async function essayer(lang, code) {
  const langue = langueEssai(lang, code);
  if (!langue) return { etat: 'non', raison: 'ce langage ne peut pas être exécuté ici' };
  clearTimeout(repos);
  try {
    await ouvrir();
    const id = ++seq;
    const r = await new Promise((ok) => { attente.set(id, ok); cadre.f.contentWindow.postMessage({ id, langue, code }, '*'); });
    return interpreter(langue, code, r);
  } catch { return interpreter(langue, code, { panne: 'cadre' }); }
  finally { if (!attente.size) repos = setTimeout(fermer, 120000); }   // mémoire rendue au téléphone après deux minutes
}
