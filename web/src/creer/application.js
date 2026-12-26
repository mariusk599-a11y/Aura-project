// Moteur des applications de gestion : à partir de la description contrôlée (definition.js), une page HTML complète et autonome,
// qui marche sans Internet. Écrit et testé une fois pour toutes : aucune ligne de code ne vient du modèle.
import { lireDefinition, lireFormule } from './definition.js';

/** Exécuté DANS l'application : cette fonction est recopiée telle quelle dans la page, elle ne doit rien utiliser d'extérieur. */
function moteur(D, P) {
  const fr = D.langue !== 'en', X = fr
    ? { accueil: 'Accueil', ajouter: 'Ajouter', nouveau: 'Ajouter : ', modifier: 'Modifier', enregistrer: 'Enregistrer', annuler: 'Annuler', supprimer: 'Supprimer', sur: 'Supprimer définitivement ?', chercher: 'Rechercher', tous: 'Tous', vide: 'Rien ici pour le moment.', premier: 'Touchez « Ajouter » pour commencer.', aucun: 'Aucun résultat.', oblig: 'À remplir.', nombre: 'Écrivez un nombre, zéro ou plus.', date: 'Date incorrecte.', choisir: 'Choisir…', dabord: 'Rien à choisir : ajoutez d’abord un élément dans ', utilise: 'Impossible : cet élément est utilisé dans ', oui: 'Oui', non: 'Non', donnees: 'Mes données', excel: 'Exporter pour Excel : ', sauver: 'Télécharger une sauvegarde', remettre: 'Remettre une sauvegarde', remplace: 'La sauvegarde remplacera les données actuelles.', mauvais: 'Ce fichier n’est pas une sauvegarde de cette application.', remis: 'Sauvegarde remise.', fait: 'Enregistré.', parti: 'Supprimé.', perdu: 'Les données n’ont pas pu être enregistrées sur cet appareil. Téléchargez une sauvegarde.', bas: 'Bas', alertes: 'À surveiller', fermer: 'Fermer', continuer: 'Continuer', note: 'Vos données restent sur cet appareil. Pensez à télécharger une sauvegarde de temps en temps.', total: 'Total' }
    : { accueil: 'Home', ajouter: 'Add', nouveau: 'Add: ', modifier: 'Edit', enregistrer: 'Save', annuler: 'Cancel', supprimer: 'Delete', sur: 'Delete permanently?', chercher: 'Search', tous: 'All', vide: 'Nothing here yet.', premier: 'Tap “Add” to start.', aucun: 'No results.', oblig: 'Required.', nombre: 'Enter a number, zero or more.', date: 'Invalid date.', choisir: 'Choose…', dabord: 'Nothing to choose: first add an item in ', utilise: 'Not possible: this item is used in ', oui: 'Yes', non: 'No', donnees: 'My data', excel: 'Export for Excel: ', sauver: 'Download a backup', remettre: 'Restore a backup', remplace: 'The backup will replace the current data.', mauvais: 'This file is not a backup of this app.', remis: 'Backup restored.', fait: 'Saved.', parti: 'Deleted.', perdu: 'The data could not be saved on this device. Download a backup.', bas: 'Low', alertes: 'Needs attention', fermer: 'Close', continuer: 'Continue', note: 'Your data stays on this device. Download a backup from time to time.', total: 'Total' };
  const loc = fr ? 'fr-FR' : 'en-GB', $ = (s, r) => (r || document).querySelector(s), e = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const T = (id) => D.tables.find((t) => t.id === id), C = (t, id) => t.champs.find((c) => c.id === id), nombre = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const pad = (n) => String(n).padStart(2, '0'), jourDe = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), CALC = ['calcul', 'total'], NUM = ['nombre', 'montant', 'calcul', 'total'];
  let B = {}, vue = 'accueil', cherche = '', filtre = '', minuterie = 0;
  /** N'accepte que des lignes et des champs connus : un fichier de sauvegarde abîmé ou piégé ne casse rien. */
  const propre = (o) => {
    const r = {};
    for (const t of D.tables) {
      r[t.id] = [];
      for (const x of Array.isArray(o && o[t.id]) ? o[t.id] : []) {
        if (!x || typeof x !== 'object') continue;
        const l = { id: String(x.id || nouvelId()).slice(0, 40), c: String(x.c || jourDe(new Date())).slice(0, 10), p: {} };
        for (const c of t.champs) if (!CALC.includes(c.type) && x[c.id] != null && typeof x[c.id] !== 'object') l[c.id] = NUM.includes(c.type) ? nombre(x[c.id]) : c.type === 'oui' ? x[c.id] === true : String(x[c.id]).slice(0, 5000);
        if (x.p && typeof x.p === 'object') for (const k of Object.keys(x.p)) if (/^[a-z0-9_]+\.[a-z0-9_]+$/.test(k)) l.p[k] = nombre(x.p[k]);
        r[t.id].push(l);
      }
    }
    return r;
  };
  const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const garder = () => {
    if (P.pont) { parent.postMessage({ aura: 'application', donnees: B }, '*'); return; }
    try { localStorage.setItem(P.cle, JSON.stringify(B)); } catch (x) { dire(X.perdu); }
  };
  // ---- Calculs
  const val = (t, r, c) => c.type === 'calcul' ? calc(t, r, c.arbre) : c.type === 'total' ? B[c.table].reduce((s, x) => s + (x[c.lien] === r.id ? nombre(val(T(c.table), x, C(T(c.table), c.champ))) : 0), 0) : r[c.id];
  const calc = (t, r, a) => {
    if (a[0] === 'n') return a[1];
    if (a[0] === 'v') return nombre(val(t, r, C(t, a[1])));
    if (a[0] === 'l') { const k = a[1] + '.' + a[2]; return r.p && k in r.p ? r.p[k] : ailleurs(t, r, a); }
    const x = calc(t, r, a[1]), y = calc(t, r, a[2]);
    return a[0] === '+' ? x + y : a[0] === '-' ? x - y : a[0] === '*' ? x * y : y ? x / y : 0;
  };
  const ailleurs = (t, r, a) => { const c = C(t, a[1]), l = B[c.table].find((x) => x.id === r[c.id]); return l ? nombre(val(T(c.table), l, C(T(c.table), a[2]))) : 0; };
  const liens = (a) => (a[0] === 'l' ? [a] : a[0] === 'n' || a[0] === 'v' ? [] : liens(a[1]).concat(liens(a[2])));
  /** Le prix du jour est retenu avec la ligne : changer un prix plus tard ne change pas les anciennes ventes. */
  const figer = (t, r, avant) => { const p = {}; for (const c of t.champs) if (c.type === 'calcul') for (const a of liens(c.arbre)) { const k = a[1] + '.' + a[2]; p[k] = avant && avant[a[1]] === r[a[1]] && avant.p && k in avant.p ? avant.p[k] : ailleurs(t, r, a); } r.p = p; };
  // ---- Affichage des valeurs
  const chiffre = (n, m) => (Math.round(n * 100) / 100).toLocaleString(loc, { maximumFractionDigits: 2 }) + (m && D.monnaie ? '\u00a0' + D.monnaie : '');
  const argent = (c) => c && (c.type === 'montant' || c.format === 'montant'), nomDe = (t, r) => { const c = t.champs.find((x) => !CALC.includes(x.type)); return montrer(t, r, c) || '—'; };
  const montrer = (t, r, c) => { const v = val(t, r, c); if (NUM.includes(c.type)) return v == null || v === '' ? '' : chiffre(nombre(v), argent(c)); if (c.type === 'oui') return v ? X.oui : X.non; if (v == null || v === '') return ''; if (c.type === 'date') { const d = new Date(v + 'T12:00'); return isNaN(d) ? '' : d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' }); } if (c.type === 'lien') { const l = B[c.table].find((x) => x.id === v); return l ? nomDe(T(c.table), l) : ''; } return String(v); };
  const bas = (t, r) => t.champs.find((c) => c.alerte != null && (CALC.includes(c.type) || r[c.id] != null) && nombre(val(t, r, c)) <= c.alerte);
  const dateDe = (t, r) => { const c = t.champs.find((x) => x.type === 'date'); return (c && r[c.id]) || r.c; };
  const dedans = (d, p) => { if (p === 'tout') return true; const a = new Date(), j = jourDe(a); if (p === 'jour') return d === j; if (p === 'mois') return d.slice(0, 7) === j.slice(0, 7); const l = new Date(a); l.setDate(a.getDate() - (a.getDay() + 6) % 7); const f = new Date(l); f.setDate(l.getDate() + 6); return d >= jourDe(l) && d <= jourDe(f); };
  const mesurer = (i) => { const t = T(i.table), c = i.champ && C(t, i.champ), l = B[t.id].filter((r) => dedans(dateDe(t, r), i.periode || 'tout') && (!i.filtre || (typeof i.filtre.valeur === 'boolean' ? Boolean(r[i.filtre.champ]) : r[i.filtre.champ]) === i.filtre.valeur)); if (i.operation === 'nombre') return l.length; const v = l.map((r) => nombre(val(t, r, c))), s = v.reduce((a, b) => a + b, 0); return i.operation === 'moyenne' ? (v.length ? s / v.length : 0) : i.operation === 'min' ? (v.length ? Math.min.apply(null, v) : 0) : i.operation === 'max' ? (v.length ? Math.max.apply(null, v) : 0) : s; };
  const dire = (m) => { const z = $('#dit'), b = $('dialog'); (b.open ? b : document.body).append(z); z.textContent = m; z.className = 'vu'; clearTimeout(minuterie); minuterie = setTimeout(() => { z.className = ''; }, 3500); };
  // ---- Écrans
  const graphique = () => {
    const g = D.graphique; if (!g) return ''; const t = T(g.table), par = C(t, g.par), c = C(t, g.champ), m = new Map();
    if (par.type === 'date') { const a = new Date(); for (let i = 6; i >= 0; i--) { const d = new Date(a.getFullYear(), a.getMonth(), a.getDate() - i); m.set(jourDe(d), { n: d.toLocaleDateString(loc, { weekday: 'short' }), v: 0 }); } for (const r of B[t.id]) { const x = m.get(r[par.id]); if (x) x.v += nombre(val(t, r, c)); } }
    else for (const r of B[t.id]) { const k = montrer(t, r, par) || '—', x = m.get(k) || { n: k, v: 0 }; x.v += nombre(val(t, r, c)); m.set(k, x); }
    let l = Array.from(m.values()); if (par.type !== 'date') l = l.sort((a, b) => b.v - a.v).slice(0, 6); if (!l.length) return '';
    const h = Math.max.apply(null, l.map((x) => x.v).concat(1));
    return '<section class="bloc"><h2>' + e(g.nom) + '</h2><ul class="barres">' + l.map((x) => '<li><span>' + e(x.n) + '</span><i><b style="width:' + Math.max(0, Math.round(x.v / h * 100)) + '%"></b></i><em>' + e(chiffre(x.v, argent(c))) + '</em></li>').join('') + '</ul></section>';
  };
  const ligne = (t, r) => {
    const cs = t.champs.filter((c) => !CALC.includes(c.type)), un = cs[0], fort = t.champs.filter((c) => NUM.includes(c.type)).reverse().find((c) => argent(c)) || t.champs.filter((c) => NUM.includes(c.type)).pop(), b = bas(t, r);
    const d = t.champs.filter((c) => c !== un && c !== fort && c.type !== 'long' && c.type !== 'oui').map((c) => { const v = montrer(t, r, c); return v && (NUM.includes(c.type) ? c.nom + ' : ' + v : v); }).filter(Boolean).slice(0, 3).join(' · ');
    return '<li><button class="ligne" data-t="' + t.id + '" data-r="' + e(r.id) + '"><span><b>' + e(nomDe(t, r)) + '</b><small>' + e(d) + '</small></span><span class="fin">' + (fort && fort !== un ? '<b>' + e(montrer(t, r, fort)) + '</b>' : '') + (b ? '<em class="bas">' + X.bas + ' : ' + e(b.nom) + '</em>' : '') + '</span></button></li>';
  };
  const accueil = () => {
    const al = D.tables.reduce((a, t) => a.concat(B[t.id].filter((r) => bas(t, r)).map((r) => ligne(t, r))), []);
    return (D.description ? '<p class="doux">' + e(D.description) + '</p>' : '') + (D.indicateurs.length ? '<section class="chiffres">' + D.indicateurs.map((i) => { const v = mesurer(i) - (i.moins ? mesurer({ table: i.moins.table, champ: i.moins.champ, operation: 'somme', periode: i.periode }) : 0); return '<div><span>' + e(i.nom) + '</span><strong>' + e(chiffre(v, i.operation !== 'nombre' && argent(C(T(i.table), i.champ)))) + '</strong></div>'; }).join('') + '</section>' : '')
      + '<section class="vite">' + D.tables.map((t) => '<button class="btn" data-plus="' + t.id + '">+ ' + e(t.singulier) + '</button>').join('') + '</section>' + graphique() + (al.length ? '<section class="bloc"><h2>' + X.alertes + '</h2><ul class="liste">' + al.slice(0, 10).join('') + '</ul></section>' : '');
  };
  const lignes = (t) => {
    const q = cherche.toLowerCase(), ch = t.champs.find((c) => c.type === 'choix'), l = B[t.id].filter((r) => (!filtre || (ch && r[ch.id] === filtre)) && (!q || t.champs.some((c) => montrer(t, r, c).toLowerCase().includes(q)))).map((r, i) => ({ r: r, d: dateDe(t, r), i: i })).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.i - a.i)).map((x) => x.r);
    const c = t.champs.filter(argent).pop();
    return l.length ? (c && t.champs.some((x) => x.type === 'date') ? '<p class="somme">' + X.total + ' <b>' + e(chiffre(l.reduce((s, r) => s + nombre(val(t, r, c)), 0), true)) + '</b></p>' : '') + '<ul class="liste bloc">' + l.slice(0, 300).map((r) => ligne(t, r)).join('') + '</ul>' : '<p class="vide">' + (B[t.id].length ? X.aucun : X.vide + '<br>' + X.premier) + '</p>';
  };
  const table = (t) => { const ch = t.champs.find((c) => c.type === 'choix'); return '<div class="outils"><input id="q" type="search" aria-label="' + X.chercher + '" placeholder="' + X.chercher + '" value="' + e(cherche) + '">' + (ch ? '<select id="f" aria-label="' + e(ch.nom) + '"><option value="">' + X.tous + '</option>' + ch.options.map((o) => '<option' + (o === filtre ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>' : '') + '</div><div id="lignes">' + lignes(t) + '</div><button class="btn fort rond" data-plus="' + t.id + '">+ ' + X.ajouter + '</button>'; };
  const peindre = () => { const t = T(vue); $('#titre').textContent = t ? t.nom : D.titre; $('main').innerHTML = t ? table(t) : accueil(); document.querySelectorAll('nav button').forEach((b) => { if (b.dataset.v === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); };
  const boite = (h) => { const b = $('dialog'); document.body.append($('#dit')); b.innerHTML = h; if (!b.open) b.showModal(); b.scrollTop = 0; };
  const saisie = (c, v) => {
    const a = 'id="c_' + c.id + '" data-c="' + c.id + '" aria-describedby="e_' + c.id + '"', x = v == null ? '' : v;
    if (c.type === 'long') return '<textarea rows="3" ' + a + '>' + e(x) + '</textarea>';
    if (c.type === 'oui') return '<select ' + a + '><option value="">' + X.non + '</option><option value="1"' + (x ? ' selected' : '') + '>' + X.oui + '</option></select>';
    if (c.type === 'choix') return '<select ' + a + '><option value="">' + X.choisir + '</option>' + c.options.map((o) => '<option' + (o === x ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>';
    if (c.type === 'lien') return B[c.table].length ? '<select ' + a + '><option value="">' + X.choisir + '</option>' + B[c.table].map((r) => '<option value="' + e(r.id) + '"' + (r.id === x ? ' selected' : '') + '>' + e(nomDe(T(c.table), r)) + '</option>').join('') + '</select>' : '<select ' + a + ' hidden></select><p class="doux">' + X.dabord + '« ' + e(T(c.table).nom) + ' ».</p>';
    return '<input ' + a + ' type="' + (c.type === 'date' ? 'date' : c.type === 'telephone' ? 'tel' : 'text') + '"' + (NUM.includes(c.type) ? ' inputmode="decimal"' : '') + ' autocomplete="off" value="' + e(NUM.includes(c.type) && x !== '' ? String(x).replace('.', fr ? ',' : '.') : x) + '">';
  };
  const lireForm = (t) => {
    const r = {}, faux = [];
    for (const c of t.champs) {
      if (CALC.includes(c.type)) continue; const v = $('#c_' + c.id).value.trim();
      if (!v) { if (c.obligatoire) faux.push([c, X.oblig]); if (c.type === 'oui') r[c.id] = false; continue; }
      if (NUM.includes(c.type)) { const n = Number(v.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); if (!Number.isFinite(n) || n < 0) faux.push([c, X.nombre]); else r[c.id] = n; }
      else if (c.type === 'date') { if (/^\d{4}-\d\d-\d\d$/.test(v)) r[c.id] = v; else faux.push([c, X.date]); }
      else r[c.id] = c.type === 'oui' ? true : v;
    }
    return { r: r, faux: faux };
  };
  const fiche = (t, r) => {
    const cs = t.champs.filter((c) => CALC.includes(c.type));
    boite('<h2>' + (r ? e(nomDe(t, r)) : X.nouveau + e(t.singulier)) + '</h2>' + t.champs.filter((c) => !CALC.includes(c.type)).map((c) => '<div class="champ"><label for="c_' + c.id + '">' + e(c.nom) + (c.obligatoire ? ' *' : '') + (c.type === 'montant' && D.monnaie ? ' (' + e(D.monnaie) + ')' : '') + '</label>' + saisie(c, r ? r[c.id] : c.type === 'date' ? jourDe(new Date()) : null) + '<p class="faux" id="e_' + c.id + '"></p></div>').join('') + (cs.length ? '<dl id="calc"></dl>' : '') + '<div class="bas-boite"><button class="btn fort" data-ok>' + X.enregistrer + '</button><button class="btn" data-non>' + X.annuler + '</button>' + (r ? '<button class="btn rouge" data-suppr>' + X.supprimer + '</button>' : '') + '</div>');
    const b = $('dialog'), recalcul = () => { if (!cs.length) return; const n = Object.assign({ id: r ? r.id : '' }, lireForm(t).r); figer(t, n, r); $('#calc').innerHTML = cs.map((c) => '<div><dt>' + e(c.nom) + '</dt><dd>' + e(montrer(t, n, c)) + '</dd></div>').join(''); };
    recalcul(); b.oninput = recalcul;
    $('[data-non]', b).onclick = () => b.close();
    $('[data-ok]', b).onclick = () => {
      const l = lireForm(t); b.querySelectorAll('.faux').forEach((x) => { x.textContent = ''; });
      if (l.faux.length) { l.faux.forEach((f) => { $('#e_' + f[0].id).textContent = f[1]; }); $('#c_' + l.faux[0][0].id).focus(); return; }
      const n = Object.assign({ id: r ? r.id : nouvelId(), c: r ? r.c : jourDe(new Date()) }, l.r); figer(t, n, r);
      if (r) B[t.id][B[t.id].indexOf(r)] = n; else B[t.id].push(n);
      garder(); b.close(); peindre(); dire(X.fait);
    };
    if (r) $('[data-suppr]', b).onclick = () => {
      const u = D.tables.find((x) => x.champs.some((c) => c.type === 'lien' && c.table === t.id && B[x.id].some((y) => y[c.id] === r.id)));
      if (u) { dire(X.utilise + '« ' + u.nom + ' ».'); return; }
      demander(X.sur, X.supprimer, () => { B[t.id].splice(B[t.id].indexOf(r), 1); garder(); peindre(); dire(X.parti); });
    };
  };
  const demander = (m, oui, faire) => { boite('<h2>' + m + '</h2><div class="bas-boite"><button class="btn fort" data-ok>' + oui + '</button><button class="btn" data-non>' + X.annuler + '</button></div>'); const b = $('dialog'); b.oninput = null; $('[data-non]', b).onclick = () => b.close(); $('[data-ok]', b).onclick = () => { b.close(); faire(); }; };
  const donner = (texte, nom, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type: type })); a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
  const fichier = (n) => n.normalize('NFD').replace(/[^\w -]/g, '').trim().replace(/\s+/g, '-') || 'application';
  // Un texte qui commence par = + - @ serait pris pour une formule par Excel : il est neutralisé.
  const cellule = (t, r, c) => { const v = val(t, r, c); if (NUM.includes(c.type)) return v == null ? '' : String(Math.round(nombre(v) * 100) / 100).replace('.', fr ? ',' : '.'); let s = c.type === 'date' ? String(v || '') : montrer(t, r, c); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const menu = () => {
    boite('<h2>' + X.donnees + '</h2><p class="doux">' + X.note + '</p><div class="menu">' + D.tables.map((t) => '<button class="btn" data-csv="' + t.id + '">' + X.excel + e(t.nom) + '</button>').join('') + '<button class="btn" data-sauver>' + X.sauver + '</button><button class="btn" data-remettre>' + X.remettre + '</button><input type="file" accept=".json,application/json" hidden></div><div class="bas-boite"><button class="btn fort" data-non>' + X.fermer + '</button></div>');
    const b = $('dialog'), f = $('input[type=file]', b); b.oninput = null; $('[data-non]', b).onclick = () => b.close();
    b.querySelectorAll('[data-csv]').forEach((x) => { x.onclick = () => { const t = T(x.dataset.csv), s = fr ? ';' : ','; donner('\ufeff' + [t.champs.map((c) => '"' + c.nom.replace(/"/g, '""') + '"').join(s)].concat(B[t.id].map((r) => t.champs.map((c) => cellule(t, r, c)).join(s))).join('\r\n'), fichier(t.nom) + '.csv', 'text/csv;charset=utf-8'); }; });
    $('[data-sauver]', b).onclick = () => donner(JSON.stringify({ application: D.titre, donnees: B }), fichier(D.titre) + '-' + jourDe(new Date()) + '.json', 'application/json');
    $('[data-remettre]', b).onclick = () => f.click();
    f.onchange = async () => { let o = null; try { o = JSON.parse(await f.files[0].text()).donnees; } catch (x) { /* fichier illisible */ } if (!o || typeof o !== 'object' || !D.tables.some((t) => Array.isArray(o[t.id]))) { dire(X.mauvais); return; } demander(X.remplace, X.continuer, () => { B = propre(o); garder(); peindre(); dire(X.remis); }); };
  };
  document.addEventListener('click', (ev) => {
    const x = ev.target.closest('button'); if (!x) return;
    if (x.dataset.v) { vue = x.dataset.v; cherche = filtre = ''; peindre(); scrollTo(0, 0); }
    else if (x.dataset.plus) fiche(T(x.dataset.plus), null);
    else if (x.dataset.r) { const t = T(x.dataset.t); fiche(t, B[t.id].find((r) => r.id === x.dataset.r)); }
    else if (x.id === 'menu') menu();
  });
  document.addEventListener('input', (ev) => { if (ev.target.id === 'q') cherche = ev.target.value; else if (ev.target.id === 'f') filtre = ev.target.value; else return; $('#lignes').innerHTML = lignes(T(vue)); });
  if (P.pont) addEventListener('message', (ev) => { if (ev.source !== parent || !ev.data) return; if (ev.data.aura === 'application-perdu') dire(X.perdu); if (ev.data.aura === 'application-donnees') { B = propre(ev.data.donnees); peindre(); } });
  let o = null; if (!P.pont) try { o = JSON.parse(localStorage.getItem(P.cle)); } catch (x) { o = null; }
  $('#menu').setAttribute('aria-label', X.donnees);
  $('nav').innerHTML = [{ id: 'accueil', nom: X.accueil }].concat(D.tables).map((t) => '<button data-v="' + t.id + '">' + e(t.nom) + '</button>').join('');
  B = propre(o); peindre(); if (P.pont) parent.postMessage({ aura: 'application-prete' }, '*');
}

const STYLE = `*{box-sizing:border-box}:root{color-scheme:light dark;--fond:#f4f6fa;--carte:#fff;--texte:#141a26;--doux:#566075;--trait:#dfe4ee;--rouge:#b3261e}
@media(prefers-color-scheme:dark){:root{--fond:#0f131b;--carte:#191f2b;--texte:#eef2fb;--doux:#a8b2c7;--trait:#2b3548;--rouge:#ff9a92}}
body{margin:0;background:var(--fond);color:var(--texte);font:16px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}h1,h2,p,dl,dd{margin:0}h1{font-size:1.35rem}h2{font-size:1.1rem}
button,input,select,textarea{font:inherit;color:inherit;min-height:46px}button{cursor:pointer}:focus-visible{outline:3px solid var(--accent);outline-offset:2px}[hidden]{display:none!important}
header{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 16px;background:var(--accent);color:var(--sur)}#menu{width:46px;border:0;border-radius:12px;background:none;font-size:1.4rem;line-height:1}header :focus-visible{outline-color:var(--sur)}
main{max-width:760px;margin:auto;padding:16px 16px 150px;display:grid;gap:16px}main>*{min-width:0}.doux,small{color:var(--doux)}
.chiffres{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}.chiffres div,.bloc{background:var(--carte);border:1px solid var(--trait);border-radius:16px;padding:14px}.chiffres span{display:block;color:var(--doux);font-size:.9rem}.chiffres strong{font-size:1.35rem;font-variant-numeric:tabular-nums}
.vite{display:flex;flex-wrap:wrap;gap:8px}.btn{border:1px solid var(--trait);border-radius:12px;background:var(--carte);padding:8px 16px}.fort{background:var(--accent);border-color:var(--accent);color:var(--sur);font-weight:600}.rouge{color:var(--rouge)}
.rond{position:fixed;right:16px;bottom:78px;border-radius:999px;padding:8px 22px;box-shadow:0 6px 20px #0004}
ul{list-style:none;margin:0;padding:0}.barres{display:grid;gap:8px;margin-top:10px}.barres li{display:grid;grid-template-columns:minmax(44px,24%) 1fr auto;gap:8px;align-items:center;font-size:.9rem}.barres i{height:14px;border-radius:7px;background:var(--fond);overflow:hidden}.barres i b{display:block;height:100%;background:var(--accent)}.barres em{font-style:normal;font-variant-numeric:tabular-nums}
.liste.bloc{padding:0 14px}.liste li+li{border-top:1px solid var(--trait)}.ligne{display:flex;width:100%;justify-content:space-between;gap:12px;align-items:center;padding:11px 0;border:0;background:none;text-align:left}.ligne span{min-width:0}.ligne b,.ligne small{display:block}.fin{flex:none;max-width:60%;text-align:right;font-variant-numeric:tabular-nums}.bas{color:var(--rouge);font-style:normal;font-size:.85rem;font-weight:600}
.outils{display:flex;gap:8px}input,select,textarea{width:100%;min-width:0;padding:10px 12px;border:1px solid var(--doux);border-radius:12px;background:var(--carte)}.outils select{flex:0 0 38%}.vide{text-align:center;color:var(--doux);padding:40px 10px}.somme{display:flex;justify-content:space-between;margin-bottom:10px}#lignes{min-width:0}
nav{position:fixed;z-index:2;left:0;right:0;bottom:0;display:flex;overflow-x:auto;background:var(--carte);border-top:1px solid var(--trait);padding-bottom:env(safe-area-inset-bottom)}nav button{flex:1 0 auto;min-width:76px;padding:14px 10px;border:0;border-top:3px solid transparent;background:none;color:var(--doux);font-size:.92rem}nav [aria-current]{color:var(--texte);font-weight:700;border-top-color:var(--accent)}
dialog{width:min(560px,100%);max-width:100%;max-height:92dvh;margin:auto auto 0;border:0;border-radius:20px 20px 0 0;padding:20px 16px;background:var(--fond);color:var(--texte);overflow:auto}dialog::backdrop{background:#0008}@media(min-width:620px){dialog{margin:auto;border-radius:20px}}
.champ{margin-top:12px}.champ label{display:block;margin-bottom:4px;font-weight:600;font-size:.94rem}.faux{color:var(--rouge);font-size:.9rem}#calc{margin-top:14px;padding:10px 14px;border-radius:12px;background:var(--carte)}#calc div{display:flex;justify-content:space-between;gap:12px}#calc dd{font-weight:700}
.bas-boite{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}.bas-boite .btn{flex:1 1 130px}.menu{display:grid;gap:8px;margin-top:14px}.menu .btn{text-align:left}
#dit{position:fixed;z-index:9;left:16px;right:16px;bottom:140px;margin:auto;max-width:420px;padding:12px 16px;border-radius:12px;background:var(--texte);color:var(--fond);text-align:center;opacity:0;pointer-events:none;transition:opacity .2s}#dit.vu{opacity:1}@media(prefers-reduced-motion:reduce){#dit{transition:none}}`;
const e = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), sur = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
/** Noir ou blanc, selon ce qui se lit le mieux sur la couleur choisie. */
function lisible(h) { const [r, v, b] = [1, 3, 5].map((i) => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * v + 0.0722 * b > 0.179 ? '#000' : '#fff'; }

/** @param {{pont?: boolean}} o pont : affichée dans Aura, qui garde les données à sa place. */
export function fabriquerApplication(entree, o = {}) {
  const { d, erreurs } = lireDefinition(entree); if (!d) throw new Error(erreurs[0]);
  for (const t of d.tables) for (const c of t.champs) if (c.type === 'calcul') c.arbre = lireFormule(c.formule);
  const p = { cle: `application.${d.uid || d.titre}`, pont: Boolean(o.pont) };
  return `<!DOCTYPE html>
<html lang="${d.langue}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(d.titre)}</title><style>:root{--accent:${d.couleur};--sur:${lisible(d.couleur)}}${STYLE}</style></head>
<body><header><h1 id="titre">${e(d.titre)}</h1><button id="menu" type="button">⋯</button></header><main></main><nav></nav><dialog></dialog><p id="dit" role="status"></p>
<script>(${moteur})(${sur(d)},${sur(p)})</script></body></html>`;
}

// ---- Dans Aura : l'application tourne dans un cadre isolé (ni compte, ni Internet) ; Aura garde ses données sur l'appareil.
const CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; form-action \'none\'">';
const cleApp = (uid) => `aura.application.${uid}`;
let ecoute = false;
function ecouter() {
  if (ecoute) return; ecoute = true;
  addEventListener('message', (ev) => {
    const quoi = ev.data?.aura; if (quoi !== 'application' && quoi !== 'application-prete') return;
    const f = [...document.querySelectorAll('iframe[data-app]')].find((x) => x.contentWindow === ev.source); if (!f) return;
    const k = cleApp(f.dataset.app), dire = (m) => f.contentWindow.postMessage(m, '*');
    if (quoi === 'application-prete') { let d = null; try { d = JSON.parse(localStorage.getItem(k)); } catch { /* rien de gardé */ } if (d) dire({ aura: 'application-donnees', donnees: d }); return; }
    try { const t = JSON.stringify(ev.data.donnees); if (t.length > 2_000_000) throw new Error('trop lourd'); localStorage.setItem(k, t); } catch { dire({ aura: 'application-perdu' }); }
  });
}
/** L'application prête à essayer, dans la réponse. Une ancienne version laisse la place à la nouvelle : elles partagent les mêmes données. */
export function montrerApplication(zone, code) {
  const { d, erreurs, uid } = lireDefinition(code); if (!d) throw new Error(erreurs[0]);
  ecouter();
  zone.innerHTML = '<div class="app-barre"><strong></strong><button type="button" class="btn small primary" data-act="app-plein" aria-expanded="false">Ouvrir</button><button type="button" class="btn small" data-act="app-donner">Télécharger</button></div>';
  zone.querySelector('strong').textContent = d.titre;
  const f = document.createElement('iframe'); f.dataset.app = uid || 'essai'; f.title = `Application ${d.titre}`; f.setAttribute('sandbox', 'allow-scripts allow-modals allow-downloads'); f.referrerPolicy = 'no-referrer';
  f.srcdoc = fabriquerApplication(code, { pont: true }).replace('<head>', `<head>${CSP}`); zone.append(f);
  const toutes = [...document.querySelectorAll('iframe[data-app]')].filter((x) => x.dataset.app === f.dataset.app);
  toutes.slice(0, -1).forEach((x) => { x.parentElement.innerHTML = '<p class="muted small">Version précédente, remplacée plus bas.</p>'; });
}
export function pleinEcran(zone, btn) {
  const on = !zone.classList.contains('plein');
  const regler = (x) => { zone.classList.toggle('plein', x); btn.textContent = x ? 'Réduire' : 'Ouvrir'; btn.setAttribute('aria-expanded', String(x)); document.documentElement.classList.toggle('app-ouverte', x); };
  regler(on);
  // Premier plan du navigateur : au-dessus de tout, sans déplacer le cadre (le déplacer relancerait l'application). Le bouton retour du téléphone la referme.
  if (!zone.showPopover) return;
  if (on) { zone.popover = 'auto'; zone.showPopover(); zone.ontoggle = (e) => { if (e.newState === 'closed') { zone.ontoggle = null; zone.removeAttribute('popover'); regler(false); } }; btn.focus(); }
  else if (zone.matches(':popover-open')) zone.hidePopover();
}
