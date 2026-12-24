// Découpe un document en passages numérotés, les fait traiter par lots, et les remet exactement à leur place.
const LETTRES = /\p{L}/u, LOT = 2400, MAX = 30, PASSAGE = 1800;
const couper = (t) => { if (t.length <= PASSAGE) return [t]; const out = []; let c = ''; for (const p of t.match(/[\s\S]+?(?:[.!?…;:。！？]+\s+|$)/g) ?? [t]) for (const q of p.length > PASSAGE ? p.match(new RegExp(`[\\s\\S]{1,${PASSAGE}}`, 'g')) : [p]) { if (c && c.length + q.length > PASSAGE) { out.push(c); c = ''; } c += q; } if (c) out.push(c); return out; };

/** @returns {{refaire: (textes: (string|null)[]) => string, passages: string[]}} */
export function decouper(md, sousTitres = false) {
  const plan = [], passages = []; let code = false;
  for (const l of md.split('\n')) {
    if (/^```/.test(l)) { code = !code; plan.push([l]); continue; }
    if (code || !LETTRES.test(l) || /^\s*\|?\s*:?-{2,}/.test(l) || (sousTitres && /^(WEBVTT|NOTE\b)|-->/.test(l))) { plan.push([l]); continue; }
    const m = /^(\s*(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+|>\s*)?)([\s\S]*?)(\s*)$/.exec(l), n = [];
    for (const t of couper(m[2])) { n.push(passages.length); passages.push(t); }
    plan.push([m[1], n, m[3]]);
  }
  return { passages, refaire: (t) => plan.map(([a, n, b = '']) => (n ? a + n.map((i) => { const p = passages[i], r = t[i] ?? p; return r.trim() + (/\s$/.test(p) && n.at(-1) !== i ? ' ' : ''); }).join('') + b : a)).join('\n') };
}
export function lots(passages, garder = () => true) { const out = []; let l = [], n = 0; passages.forEach((p, i) => { if (!garder(i)) return; if (l.length && (n + p.length > LOT || l.length >= MAX)) { out.push(l); l = []; n = 0; } l.push(i); n += p.length; }); if (l.length) out.push(l); return out; }

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function appeler(faire, corps, signal, attente) { for (let k = 0; ; k++) { if (signal?.aborted) throw new Error('Arrêté.'); try { return await faire(corps, signal); } catch (e) { if (e.code !== 'attendre' || k >= 5) throw e; await pause(attente * (k + 1)); } } }
/** Traite tout le document. « etat » garde ce qui est déjà fait : une reprise ne recommence pas. */
export async function traiter({ passages, faire, action, langue, etat, progres = () => {}, signal, attente = 8000 }) {
  etat.textes ??= Array(passages.length).fill(null); etat.douteux ??= new Set();
  for (let tour = 0; tour < 3; tour++) {
    const reste = lots(passages, (i) => etat.textes[i] === null); if (!reste.length) break;
    // Deux lots à la fois ; aux tours suivants, seulement les passages manquants.
    const file = tour === 2 ? reste.flat().map((i) => [i]).slice(0, 12) : reste;
    const suivant = async () => { for (let l; (l = file.shift());) { const r = await appeler(faire, { action, passages: l.map((i) => passages[i]), ...(langue ? { langue } : {}), ...(etat.textes[l[0] - 1] ? { avant: etat.textes[l[0] - 1].slice(-600) } : {}) }, signal, attente); l.forEach((i, k) => { if (r.textes?.[k] != null) { etat.textes[i] = r.textes[k]; if (r.a_verifier?.includes(k)) etat.douteux.add(i); } }); progres(etat.textes.filter((t) => t !== null).length, passages.length); } };
    const fin = await Promise.allSettled([suivant(), suivant()]), rate = fin.find((f) => f.status === 'rejected'); if (rate) throw rate.reason;
  }
  return { manquants: etat.textes.flatMap((t, i) => (t === null ? [i] : [])), douteux: [...etat.douteux] };
}
/** Un long document est lu en entier, partie par partie ; ses notes tiennent ensuite dans une question. */
export async function resumer({ md, faire, progres = () => {}, signal, attente = 8000, place = 8600 }) {
  if (md.length <= place) return { texte: md, complet: true };
  const parts = []; let c = ''; for (const l of md.split('\n').flatMap((l) => (l.length > 7000 ? l.match(/[\s\S]{1,7000}/g) : [l]))) { if (c.length + l.length > 7500) { parts.push(c); c = ''; } c += `${l}\n`; } if (c.trim()) parts.push(c);
  const lues = parts.slice(0, 40), max = Math.max(200, Math.floor(place / lues.length) - 20), notes = [];
  for (const p of lues) { notes.push((await appeler(faire, { action: 'notes', passages: [p], max }, signal, attente)).notes.slice(0, max + 60)); progres(notes.length, lues.length); }
  return { texte: notes.map((n, i) => `(Partie ${i + 1}) ${n}`).join('\n').slice(0, place + 400), complet: lues.length === parts.length, notes: true };
}
