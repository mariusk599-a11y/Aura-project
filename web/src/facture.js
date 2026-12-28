// Devis et factures : la personne remplit, les calculs sont exacts et tout reste sur l'appareil (aucun modèle, aucun quota).
import { esc, renderMarkdown } from './markdown.js';
import { donner } from './creer/fichiers.js';
import { pdfPossible, versDocx, versPdf } from './creer/documents.js';

export const DEVISES = [['FCFA', 0], ['€', 2], ['$', 2], ['£', 2], ['DH', 2], ['DA', 2], ['DT', 3], ['GNF', 0], ['FC', 2]];
const decimales = (d) => DEVISES.find(([c]) => c === d)?.[1] ?? 2;
/** « 1 500 », « 1.500 » et « 12,50 » écrits comme on les écrit en français. NaN si ce n'est pas un nombre positif. */
export function nombre(v, prix = false) {
  let s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '');
  if (prix && /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
const arrondi = (n, d) => Number(`${Math.round(Number(`${n.toFixed(8)}e${d}`))}e-${d}`);
export function calculer({ lignes, devise = 'FCFA', remise = 0, taxe = 0, acompte = 0 }) {
  const d = decimales(devise), a = (n) => arrondi(n, d);
  const l = lignes.map((x) => ({ ...x, total: a(x.q * x.p) })), sous = a(l.reduce((s, x) => s + x.total, 0));
  const montantRemise = a(sous * remise / 100), ht = a(sous - montantRemise), montantTaxe = a(ht * taxe / 100), total = a(ht + montantTaxe);
  const montantAcompte = a(total * acompte / 100);
  return { lignes: l, sous, montantRemise, ht, montantTaxe, total, montantAcompte, reste: a(total - montantAcompte) };
}
export const argent = (n, devise) => { const d = decimales(devise), [e, f] = n.toFixed(d).split('.'); return `${e.replace(/\B(?=(\d{3})+$)/g, ' ')}${f && Number(f) ? `,${f}` : ''} ${devise}`; };
const net = (s) => String(s ?? '').replace(/[|*`<>#[\]\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
const pct = (n) => String(n).replace('.', ',');

/** Le document en texte mis en forme : il sert à l'aperçu, au PDF, à Word et au partage. */
export function rediger(f) {
  const c = calculer(f), m = (x) => argent(x, f.devise), n = (x) => argent(x, f.devise).slice(0, -f.devise.length - 1), fac = f.type === 'facture', v = f.vendeur, cl = f.client;
  const ident = [v.registre && `Registre du commerce : ${net(v.registre)}`, v.fiscal && `N° fiscal : ${net(v.fiscal)}`].filter(Boolean).join(' · ');
  return [
    `# ${fac ? 'Facture' : 'Devis'} n° ${net(f.numero)}`, `Date : ${net(f.date)}${fac ? '' : ` · Valable ${f.validite} jours`}`,
    `**${net(v.nom)}**\n${[v.adresse, v.tel && `Tél. : ${net(v.tel)}`].filter(Boolean).map(net).join('\n')}${ident ? `\n${ident}` : ''}`.trim(),
    `**Client :** ${net(cl.nom)}${cl.tel ? `\nTél. : ${net(cl.tel)}` : ''}`,
    `| Désignation | Qté | Prix unitaire (${f.devise}) | Total (${f.devise}) |\n|---|---|---|---|\n${c.lignes.map((l) => `| ${net(l.d)} | ${pct(l.q)} | ${n(l.p)} | ${n(l.total)} |`).join('\n')}`,
    [f.remise || f.taxe ? `Sous-total : ${m(c.sous)}` : '', f.remise ? `Remise ${pct(f.remise)} % : -${m(c.montantRemise)}` : '', f.taxe ? `Total hors taxe : ${m(c.ht)}\nTaxe ${pct(f.taxe)} % : ${m(c.montantTaxe)}` : '',
      `**Total à payer : ${m(c.total)}**`, f.acompte ? `Acompte ${pct(f.acompte)} % : ${m(c.montantAcompte)}\nReste à payer : ${m(c.reste)}` : ''].filter(Boolean).join('\n'),
    f.exclu ? `**Non compris :** ${net(f.exclu)}` : '', f.note ? net(f.note) : '', fac ? '' : 'Bon pour accord (date et signature du client) :',
  ].filter(Boolean).join('\n\n');
}

const CLE = 'aura-facture', VENDEUR = [['nom', 'Nom ou entreprise', 'organization'], ['adresse', 'Adresse', 'street-address'], ['tel', 'Téléphone', 'tel'], ['registre', 'Registre du commerce (facultatif)', 'off'], ['fiscal', 'Numéro fiscal (facultatif)', 'off']];
const garde = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
export const oublierFacture = () => { try { localStorage.removeItem(CLE); } catch { /* stockage fermé */ } };

export function renderFacture(body, { toast, partager }) {
  const g = garde(), an = new Date().getFullYear();
  const propose = (type) => `${type === 'facture' ? 'FAC' : 'DEV'}-${an}-${String((garde().suivant?.[type] ?? 1)).padStart(4, '0')}`;
  const f = { type: 'devis', numero: propose('devis'), date: new Date().toLocaleDateString('fr-FR'), validite: 30, devise: DEVISES.some(([c]) => c === g.devise) ? g.devise : 'FCFA', vendeur: { ...g.vendeur }, client: {}, lignes: [{ d: '', q: '1', p: '' }], remise: '0', taxe: String(g.taxe ?? '0'), acompte: '0', exclu: '', note: '' };
  const champ = (id, label, val, plus = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="input" maxlength="160" value="${esc(val ?? '')}" ${plus}></div>`;

  const ligne = (l, i) => `<fieldset class="fa-ligne"><legend>Ligne ${i + 1}</legend>
    <label>Désignation<input class="input" data-l="${i}" data-k="d" maxlength="160" value="${esc(l.d)}"></label>
    <label>Quantité<input class="input" data-l="${i}" data-k="q" inputmode="decimal" maxlength="12" value="${esc(l.q)}"></label>
    <label>Prix unitaire<input class="input" data-l="${i}" data-k="p" inputmode="decimal" maxlength="16" value="${esc(l.p)}"></label>
    ${f.lignes.length > 1 ? `<button type="button" class="btn small" data-f="oter" data-i="${i}" aria-label="Retirer la ligne ${i + 1}">Retirer</button>` : ''}</fieldset>`;
  const formulaire = () => {
    body.innerHTML = `<p class="small muted">Remplissez, Aura calcule. Vos informations restent sur cet appareil.</p>
      <div class="row-gap" role="group" aria-label="Type de document">${[['devis', 'Devis'], ['facture', 'Facture']].map(([k, t]) => `<button type="button" class="btn ${f.type === k ? 'primary' : ''}" data-f="type" data-v="${k}" aria-pressed="${f.type === k}">${t}</button>`).join('')}</div>
      <div class="fa-deux">${champ('faNumero', 'Numéro', f.numero)}<div class="field"><label for="faDevise">Monnaie</label><select id="faDevise" class="select">${DEVISES.map(([c]) => `<option ${c === f.devise ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div>
      <h3>Vous</h3>${VENDEUR.map(([k, t, a]) => champ(`faV_${k}`, t, f.vendeur[k], `autocomplete="${a}"`)).join('')}
      <h3>Votre client</h3>${champ('faC_nom', 'Nom du client', f.client.nom, 'autocomplete="off"')}${champ('faC_tel', 'Téléphone (facultatif)', f.client.tel, 'inputmode="tel" autocomplete="off"')}
      <h3>Articles ou travaux</h3>${f.lignes.map(ligne).join('')}<button type="button" class="btn" data-f="ajouter">+ Ajouter une ligne</button>
      <h3>Options</h3><div class="fa-deux">${champ('faRemise', 'Remise (%)', f.remise, 'inputmode="decimal"')}${champ('faAcompte', 'Acompte (%)', f.acompte, 'inputmode="decimal"')}</div>
      ${champ('faTaxe', 'Taxe ou TVA (%) : laissez 0 si vous n’y êtes pas soumis', f.taxe, 'inputmode="decimal"')}${champ('faExclu', 'Non compris (facultatif)', f.exclu, 'placeholder="Ex. : transport, peinture, retouches"')}${champ('faNote', 'Mention à ajouter (facultatif)', f.note, 'placeholder="Ex. : paiement par Mobile Money"')}
      <p class="fa-total" id="faTotal" aria-live="polite"></p><p class="small" id="faErreur" role="alert" style="color:var(--danger)"></p>
      <button type="button" class="btn primary big" data-f="creer">Créer le document</button>`;
    total();
  };
  const lireForm = () => {
    const v = (id) => body.querySelector(`#${id}`)?.value.trim() ?? '';
    f.numero = v('faNumero'); f.devise = v('faDevise'); for (const [k] of VENDEUR) f.vendeur[k] = v(`faV_${k}`);
    f.client = { nom: v('faC_nom'), tel: v('faC_tel') }; f.remise = v('faRemise'); f.acompte = v('faAcompte'); f.taxe = v('faTaxe'); f.exclu = v('faExclu'); f.note = v('faNote');
  };
  const valider = () => {
    const non = (m) => { throw new Error(m); }, taux = (x, n) => { const r = nombre(x || '0'); return r >= 0 && r <= 100 ? r : non(`${n} : écrivez un nombre entre 0 et 100.`); };
    const lignes = f.lignes.filter((l) => l.d.trim() || l.p.trim()).map((l, i) => { const q = nombre(l.q), p = nombre(l.p, true); if (!l.d.trim()) non(`Ligne ${i + 1} : écrivez la désignation.`); if (!(q > 0)) non(`Ligne ${i + 1} : la quantité n’est pas un nombre.`); if (Number.isNaN(p)) non(`Ligne ${i + 1} : le prix n’est pas un nombre.`); return { d: l.d, q, p }; });
    if (!lignes.length) non('Ajoutez au moins une ligne avec un prix.');
    return { ...f, lignes, remise: taux(f.remise, 'Remise'), taxe: taux(f.taxe, 'Taxe'), acompte: taux(f.acompte, 'Acompte') };
  };
  const total = () => { let t = ''; try { t = `Total : ${argent(calculer(valider()).total, f.devise)}`; } catch { /* formulaire incomplet */ } body.querySelector('#faTotal').textContent = t; };
  const memoriser = () => {
    const s = { ...garde() }, n = f.numero === propose(f.type); s.vendeur = f.vendeur; s.devise = f.devise; s.taxe = f.taxe;
    if (n) s.suivant = { ...s.suivant, [f.type]: (s.suivant?.[f.type] ?? 1) + 1 };
    try { localStorage.setItem(CLE, JSON.stringify(s)); } catch { /* stockage plein ou fermé : le document reste utilisable */ }
  };
  let md = '';
  const apercu = () => {
    body.innerHTML = `<div class="body fa-doc">${renderMarkdown(md).html}</div>
      ${f.type === 'facture' ? '<p class="notice">Vérifiez la règle de votre pays : une facture officielle doit parfois passer par une plateforme de l’État. En Côte d’Ivoire, c’est la <a href="https://www.fne.dgi.gouv.ci/" target="_blank" rel="noopener noreferrer">Facture normalisée électronique de la DGI</a>.</p>' : ''}
      <div class="row-gap"><button type="button" class="btn primary" data-f="pdf">PDF</button><button type="button" class="btn" data-f="word">Word</button><button type="button" class="btn" data-f="partager">Partager</button><button type="button" class="btn" data-f="modifier">Modifier</button></div>`;
    body.scrollTop = 0;
  };
  body.oninput = (e) => { const t = e.target; if (t.dataset.l !== undefined) f.lignes[Number(t.dataset.l)][t.dataset.k] = t.value; if (body.querySelector('#faTotal')) { lireForm(); total(); } };
  body.onclick = (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return; const a = b.dataset.f, nom = `${f.type === 'facture' ? 'Facture' : 'Devis'} ${f.numero}`;
    if (a === 'pdf' && !pdfPossible(md)) return toast('Cette écriture n’est pas possible en PDF : choisissez Word.', true);
    if (a === 'pdf') return donner(versPdf(md, nom), `${nom}.pdf`, 'application/pdf');
    if (a === 'word') return donner(versDocx(md), `${nom}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    if (a === 'partager') return partager(texteSimple(md));
    if (a === 'modifier') return formulaire();
    lireForm();
    if (a === 'type') { const auto = f.numero === propose(f.type); f.type = b.dataset.v; if (auto) f.numero = propose(f.type); return formulaire(); }
    if (a === 'ajouter') { if (f.lignes.length >= 40) return toast('40 lignes au maximum.', true); f.lignes.push({ d: '', q: '1', p: '' }); formulaire(); return body.querySelector(`[data-l="${f.lignes.length - 1}"]`).focus(); }
    if (a === 'oter') { f.lignes.splice(Number(b.dataset.i), 1); return formulaire(); }
    if (a === 'creer') {
      try { const manque = !f.numero ? 'Écrivez un numéro.' : !f.vendeur.nom ? 'Écrivez votre nom ou celui de votre entreprise.' : !f.client.nom ? 'Écrivez le nom du client.' : ''; if (manque) throw new Error(manque); md = rediger(valider()); }
      catch (err) { body.querySelector('#faErreur').textContent = err.message; return; }
      memoriser(); apercu();
    }
  };
  formulaire();
}
/** Texte lisible dans WhatsApp ou un SMS : ni dièses, ni barres de tableau, ni numéros de source. */
export function texteSimple(md) {
  return String(md ?? '').split('\n').filter((l) => !/^\s*\|?\s*:?-{2,}[-:|\s]*$/.test(l)).map((l) => (/^\s*\|.*\|\s*$/.test(l) ? `- ${l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).join(' · ')}` : l.replace(/^#{1,6}\s+(.+)$/, '*$1*'))).join('\n').replace(/\*\*([^*\n]+)\*\*/g, '*$1*').replace(/ ?\[\d{1,2}\](?!\()/g, '').trim();
}
