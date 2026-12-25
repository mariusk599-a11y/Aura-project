// Lecture d'un e-mail enregistré (.eml) : expéditeur réel, texte, vraies adresses des liens, noms des pièces jointes (jamais ouvertes).
import { estProgramme } from '../securite.js';

const octets = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const lireTexte = (o, jeu) => { try { return new TextDecoder(jeu || 'utf-8').decode(o); } catch { return new TextDecoder().decode(o); } };
const b64 = (s) => { try { return octets(atob(s.replace(/[^A-Za-z0-9+/]/g, ''))); } catch { return new Uint8Array(); } };
const qp = (s) => octets(s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
const mots = (s) => String(s ?? '').replace(/(=\?[^?]+\?[bq]\?[^?]*\?=)\s+(?==\?)/gi, '$1').replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_, j, m, t) => lireTexte(/b/i.test(m) ? b64(t) : qp(t.replace(/_/g, ' ')), j));
const entetes = (s) => { const m = new Map(); for (const l of s.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) { const k = l.slice(0, i).toLowerCase(); m.set(k, m.has(k) ? `${m.get(k)} ; ${l.slice(i + 1).trim()}` : l.slice(i + 1).trim()); } } return m; };
const param = (v, n) => new RegExp(`${n}\\*?=(?:"([^"]*)"|([^;\\s]+))`, 'i').exec(v ?? '')?.slice(1).find(Boolean) ?? '';
const adresse = (v) => (/<([^<>\s]+@[^<>\s]+)>\s*$/.exec(v ?? '')?.[1] ?? /[^\s<>"',;]+@[^\s<>"',;]+/.exec(v ?? '')?.[0] ?? '').toLowerCase();
const domaine = (a) => a.split('@')[1] ?? '';
const racine = (h) => h.split('.').slice(-2).join('.');
export const memeSite = (a, b) => a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`) || racine(a) === racine(b) && racine(a).length > 6;

function parties(brut, out, fond = 0) {
  const c = /\r?\n\r?\n/.exec(brut), h = entetes(c ? brut.slice(0, c.index) : brut), corps = c ? brut.slice(c.index + c[0].length) : '', type = h.get('content-type') ?? 'text/plain', borne = param(type, 'boundary');
  if (/^multipart\//i.test(type) && borne && fond < 6) { for (const x of corps.split(`--${borne}`).slice(1, 60)) if (!x.startsWith('--')) parties(x.replace(/^\r?\n/, ''), out, fond + 1); return h; }
  const nom = mots(param(h.get('content-disposition'), 'filename') || param(type, 'name'));
  if (nom || /^attachment/i.test(h.get('content-disposition') ?? '') || !/^text\//i.test(type)) { out.pieces.push(nom || type.split(';')[0]); return h; }
  const mode = h.get('content-transfer-encoding') ?? '', t = lireTexte(/base64/i.test(mode) ? b64(corps) : /quoted/i.test(mode) ? qp(corps) : octets(corps), param(type, 'charset'));
  (/html/i.test(type) ? out.html : out.texte).push(t); return h;
}

/** @param {Uint8Array} o @param {(html: string) => string} enTexte @returns {{md: string, alertes: string[]}} */
export function lireCourriel(o, enTexte) {
  const out = { texte: [], html: [], pieces: [] }, h = parties(new TextDecoder('latin1').decode(o), out), alertes = [];
  if (!h.has('from') && !h.has('subject')) throw new Error('Cet e-mail est abîmé ou incomplet.');
  const de = mots(h.get('from')), a = adresse(de), rep = adresse(mots(h.get('reply-to'))), aff = adresse(de.replace(/<[^>]*>\s*$/, '')), page = out.html.join('\n'), liens = [];
  if (page) for (const l of new DOMParser().parseFromString(page, 'text/html').querySelectorAll('a[href]')) {
    let u; try { u = new URL(l.getAttribute('href')); } catch { continue; } if (!/^https?:$/.test(u.protocol)) continue;
    const t = l.textContent.replace(/\s+/g, ' ').trim(), vu = /^(?:https?:\/\/)?((?:[\w-]+\.)+[a-z]{2,})(?:[/:?#]|$)/i.exec(t)?.[1]?.toLowerCase(), faux = vu && !memeSite(vu, u.hostname);
    if (faux) alertes.push(`Un lien affiche ${vu} mais mène à ${u.hostname}.`);
    if (liens.length < 25) liens.push(`- ${t.slice(0, 80) || 'image'} → ${u.href.slice(0, 200)}`);
  }
  if (aff && a && aff !== a) alertes.push(`Le nom affiché montre ${aff}, mais le message vient de ${a}.`);
  if (rep && a && !memeSite(domaine(rep), domaine(a))) alertes.push(`La réponse partirait vers une autre adresse : ${rep}.`);
  if (/\b(spf|dkim|dmarc)=fail/i.test(h.get('authentication-results') ?? '')) alertes.push('La messagerie n’a pas pu confirmer l’expéditeur.');
  const mauvaises = out.pieces.filter(estProgramme); if (mauvaises.length) alertes.push(`Pièce jointe dangereuse, à ne pas ouvrir : ${mauvaises.join(', ')}.`);
  const texte = out.texte.join('\n').trim() || enTexte(page);
  return { alertes: [...new Set(alertes)].slice(0, 6), md: [`# ${mots(h.get('subject')) || 'E-mail sans objet'}`, `- De : ${de}\n- Date : ${h.get('date') ?? 'inconnue'}`, texte.replace(/\r/g, ''), liens.length ? `## Liens (vraies adresses)\n${liens.join('\n')}` : '', out.pieces.length ? `## Pièces jointes (non ouvertes)\n${out.pieces.map((p) => `- ${p}`).join('\n')}` : ''].filter(Boolean).join('\n\n') };
}
