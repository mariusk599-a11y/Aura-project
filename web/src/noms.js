// Noms choisis dans la discussion (« KORNEX ») : la transcription les écrit comme des mots connus (« Cornex », « Conex »).
// Aura retient ces noms, les souffle à l'écoute, puis remet la bonne écriture quand le mot entendu sonne pareil.

const plat = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
/** Comment un mot sonne en français, en gros : « Cornex » et « KORNEX » donnent la même clé. */
export const son = (mot) => plat(mot).replace(/ph/g, 'f').replace(/sch|ch/g, '6').replace(/h/g, '').replace(/ck|qu?/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks')
  .replace(/y/g, 'i').replace(/eaux?|aux?/g, 'o').replace(/ou/g, 'u').replace(/z/g, 's').replace(/(.)\1+/g, '$1').replace(/(?<=..)e?s?$/, (f) => f === 's' ? 's' : '');

/** Au plus une lettre d'écart (ajoutée, retirée ou changée). */
const proche = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1);
};

const EPELE = /(?<![\p{L}'’])(?:\p{Lu}[\s.,\-]{1,2}){3,14}\p{Lu}(?!\p{L})/gu;
const joindre = (t) => t.replace(/[^\p{L}]/gu, '');
/** « K O R N E X » → « KORNEX ». */
export const nomsEpeles = (t) => [...t.matchAll(EPELE)].map((m) => joindre(m[0]));
const DISTINCTIFS = /(?<![\p{L}\d])\p{Lu}{4,16}(?![\p{L}\d])|[«"“]\s*(\p{Lu}\p{L}{3,15})\s*[»"”]/gu;
/** Noms de la discussion, le plus récent en premier. `fil` : [{ texte, fort }], `fort` = mots en gras. */
export function nomsDiscussion(fil) {
  const vus = new Map();
  for (const { texte = '', fort = [] } of fil) {
    const noms = [...[...texte.matchAll(DISTINCTIFS)].map((m) => m[1] ?? m[0]), ...fort.filter((f) => /^\p{Lu}\p{L}{3,15}$/u.test(f.trim())).map((f) => f.trim()), ...nomsEpeles(texte)];
    for (const n of noms) { const c = son(n); if (c.length < 4) continue; vus.delete(c); vus.set(c, n); }   // la dernière écriture gagne
  }
  return [...vus.values()].reverse().slice(0, 8);
}

/** Remet la bonne écriture des noms de la discussion dans une phrase entendue. */
export function corrigerNoms(texte, noms) {
  // La personne est en train d'épeler ou de donner l'écriture : ses lettres passent avant tout.
  const epeles = nomsEpeles(texte), tous = [...epeles, ...noms.filter((n) => !epeles.some((e) => son(e) === son(n)))];
  if (!tous.length || /(?<!\p{L})avec (?:un |une )?\p{Lu}(?!\p{L})/u.test(texte) && !epeles.length) return texte;
  const cles = tous.map((n) => [son(n), n, plat(n)]);
  // « Korh N X. » : un nom épelé, entendu à moitié.
  const bouts = texte.match(/\p{L}+/gu) ?? [];
  if (bouts.length >= 2 && bouts.length <= 8 && bouts.filter((b) => b.length === 1).length >= 2 && bouts.every((b) => /^\p{Lu}/u.test(b))) {
    const c = son(bouts.join('')), n = cles.find(([k]) => k === c || k.length >= 6 && k[0] === c[0] && proche(k, c));
    if (n) return `${n[1]}.`;
  }
  return texte.replace(EPELE, joindre).replace(/(?<![\p{L}\d])\p{Lu}\p{L}{3,15}(?![\p{L}\d])/gu, (mot) => {
    const p = plat(mot), c = son(mot);
    if (cles.some(([, , q]) => q === p)) return mot;   // déjà bien écrit
    const pareil = cles.find(([k]) => k === c); if (pareil) return pareil[1];
    const presque = cles.find(([k]) => k.length >= 6 && c.length >= 6 && k.slice(0, 2) === c.slice(0, 2) && k.slice(-2) === c.slice(-2) && proche(k, c));
    return presque ? presque[1] : mot;
  });
}
/** Contexte donné à l'écoute : la discussion, puis les noms à bien écrire. */
export const contexteNoms = (contexte, noms) => noms.length ? `${String(contexte ?? '').slice(-300)} ${noms.slice(0, 5).join(', ')}.`.trim() : contexte;
