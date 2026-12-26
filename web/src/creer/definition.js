// Application de gestion : Aura n'écrit que sa description (JSON court) ; ce fichier la contrôle, sans jamais exécuter de code venu du modèle.
// Partagé entre le serveur (contrôle avant de répondre) et le navigateur (contrôle avant de fabriquer l'application).
export const TYPES = ['texte', 'long', 'nombre', 'montant', 'date', 'choix', 'oui', 'telephone', 'lien', 'calcul', 'total'];
const NUM = ['nombre', 'montant', 'calcul', 'total'], OPS = ['somme', 'nombre', 'moyenne', 'min', 'max'], PERIODES = ['jour', 'semaine', 'mois', 'tout'];
const dit = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '');
const liste = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
export const cleDe = (v) => dit(v, 60).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^(?:_|\d)+|_+$/g, '').slice(0, 30);

/** « quantite * produit.prix » → arbre. Seuls les nombres, les champs, + - * / et les parenthèses sont compris. */
export function lireFormule(texte) {
  const jetons = String(texte ?? '').slice(0, 200).match(/\d+(?:[.,]\d+)?|[\p{L}_][\p{L}\d_]*(?:\.[\p{L}_][\p{L}\d_]*)?|[-+*/()×÷]|\S/gu) ?? []; let i = 0, profondeur = 0;
  const erreur = () => { throw new Error(`formule illisible « ${dit(texte, 80)} »`); };
  const facteur = () => {
    if (++profondeur > 60) erreur();
    const j = jetons[i++];
    if (j === undefined) erreur();
    if (j === '(') { const a = somme(); if (jetons[i++] !== ')') erreur(); return a; }
    if (j === '-') return ['-', ['n', 0], facteur()];
    if (/^\d/.test(j)) return ['n', Number(j.replace(',', '.'))];
    if (!/^[\p{L}_]/u.test(j)) erreur();
    const [a, b] = j.split('.').map(cleDe);
    return b ? ['l', a, b] : ['v', a];
  };
  const produit = () => { let a = facteur(); while ('*/×÷'.includes(jetons[i] ?? ' ')) { const o = '*×'.includes(jetons[i++]) ? '*' : '/'; a = [o, a, facteur()]; } return a; };
  const somme = () => { let a = produit(); while ('+-'.includes(jetons[i] ?? ' ')) { const o = jetons[i++]; a = [o, a, produit()]; } return a; };
  const a = somme(); if (i < jetons.length) erreur();
  return a;
}
const refs = (a) => (a[0] === 'v' || a[0] === 'l' ? [a] : a[0] === 'n' ? [] : [...refs(a[1]), ...refs(a[2])]);

/** @returns {{ d: any, erreurs: string[], uid?: string }} d est complète et sûre, ou null avec ce qui ne va pas. */
export function lireDefinition(entree) {
  const erreurs = []; let o = entree;
  if (typeof o === 'string') {
    const a = o.indexOf('{'), z = o.lastIndexOf('}');
    try { o = JSON.parse(o.slice(a, z + 1).replace(/,\s*([}\]])/g, '$1')); } catch { return { d: null, erreurs: ['JSON illisible'] }; }
  }
  if (!o || typeof o !== 'object') return { d: null, erreurs: ['JSON illisible'] };
  const uid = /^[a-z0-9]{8,20}$/.test(String(o.uid)) ? o.uid : '', titre = dit(o.titre, 50); if (!titre) erreurs.push('titre manquant');
  const tables = [];
  for (const t of liste(o.tables).slice(0, 8)) {
    const id = cleDe(t.id ?? t.nom), nom = dit(t.nom, 24) || dit(t.id, 24);
    if (!id || tables.some((x) => x.id === id)) continue;
    const champs = [];
    for (const c of liste(t.champs).slice(0, 16)) {
      const cid = cleDe(c.id ?? c.nom), type = TYPES.includes(c.type) ? c.type : 'texte';
      if (!cid || champs.some((x) => x.id === cid)) continue;
      const f = { id: cid, nom: dit(c.nom, 40) || cid, type };
      if (c.obligatoire === true && !['calcul', 'total', 'oui'].includes(type)) f.obligatoire = true;
      if (type === 'choix') { f.options = [...new Set((Array.isArray(c.options) ? c.options : []).map((x) => dit(x, 40)).filter(Boolean))].slice(0, 20); if (!f.options.length) { erreurs.push(`${id}.${cid} : options manquantes`); continue; } }
      if (type === 'lien') f.table = cleDe(c.table);
      if (type === 'calcul') { f.formule = dit(c.formule, 200); f.format = c.format === 'montant' ? 'montant' : 'nombre'; }
      if (type === 'total') { f.table = cleDe(c.table); f.lien = cleDe(c.lien); f.champ = cleDe(c.champ); f.format = c.format === 'montant' ? 'montant' : 'nombre'; }
      if (NUM.includes(type) && Number.isFinite(c.alerte)) f.alerte = c.alerte;
      champs.push(f);
    }
    if (champs.some((c) => !['calcul', 'total'].includes(c.type))) tables.push({ id, nom, singulier: dit(t.singulier, 24).toLowerCase() || nom.toLowerCase(), champs });
    else erreurs.push(`table ${id} : aucun champ à remplir`);
  }
  if (!tables.length) erreurs.push('aucune table');
  const T = (id) => tables.find((t) => t.id === id), C = (t, id) => T(t)?.champs.find((c) => c.id === id), num = (c) => c && NUM.includes(c.type);
  // Chaque lien, calcul et total doit viser quelque chose qui existe ; un calcul qui tourne en rond est refusé.
  const suite = new Map();
  for (const t of tables) for (const c of t.champs) {
    const ici = `${t.id}.${c.id}`;
    if (c.type === 'lien' && !T(c.table)) erreurs.push(`${ici} : la table « ${c.table} » n'existe pas`);
    if (c.type === 'total') {
      const l = C(c.table, c.lien), x = C(c.table, c.champ);
      if (l?.type !== 'lien' || l.table !== t.id) erreurs.push(`${ici} : « ${c.table}.${c.lien} » doit être un champ lien vers ${t.id}`);
      else if (!num(x)) erreurs.push(`${ici} : « ${c.table}.${c.champ} » doit être un nombre`);
      else suite.set(ici, [`${c.table}.${c.champ}`]);
    }
    if (c.type === 'calcul') try {
      suite.set(ici, refs(lireFormule(c.formule)).map(([k, a, b]) => {
        const lien = k === 'l' ? C(t.id, a) : null, cible = k === 'l' ? (lien?.type === 'lien' ? C(lien.table, b) : null) : C(t.id, a);
        if (!num(cible)) throw new Error(`« ${b ? `${a}.${b}` : a} » n'est pas un nombre connu`);
        return k === 'l' ? `${lien.table}.${b}` : `${t.id}.${a}`;
      }));
    } catch (e) { erreurs.push(`${ici} : ${e.message}`); }
  }
  const boucle = (n, vus) => vus.includes(n) || (suite.get(n) ?? []).some((x) => boucle(x, [...vus, n]));
  for (const n of suite.keys()) if (boucle(n, [])) { erreurs.push(`${n} : calcul qui dépend de lui-même`); break; }
  const mesure = (x, op = 'somme') => { const t = cleDe(x?.table), c = cleDe(x?.champ); return T(t) && (op === 'nombre' || num(C(t, c))) ? { table: t, champ: op === 'nombre' ? '' : c } : null; };
  // Un chiffre d'accueil mal décrit est simplement retiré : il ne doit pas empêcher l'application d'exister.
  const indicateurs = liste(o.indicateurs).map((x) => {
    const operation = OPS.includes(x.operation) ? x.operation : 'somme', m = mesure(x, operation); if (!m || !dit(x.nom, 40)) return null;
    const f = x.filtre && C(m.table, cleDe(x.filtre.champ)), moins = operation === 'somme' && x.moins ? mesure(x.moins) : null;
    if (x.filtre && !['choix', 'oui'].includes(f?.type) || x.moins && !moins) return null;
    return { nom: dit(x.nom, 40), ...m, operation, periode: PERIODES.includes(x.periode) ? x.periode : 'tout', ...(f ? { filtre: { champ: f.id, valeur: f.type === 'oui' ? x.filtre.valeur === true || /^(oui|true|yes)$/i.test(String(x.filtre.valeur)) : dit(x.filtre.valeur, 40) } } : {}), ...(moins ? { moins } : {}) };
  }).filter(Boolean).slice(0, 6);
  const g = o.graphique, gm = g ? mesure(g) : null, gp = gm && C(gm.table, cleDe(g.par));
  const graphique = gp && ['date', 'choix', 'lien'].includes(gp.type) ? { nom: dit(g.nom, 50) || gp.nom, ...gm, par: gp.id } : null;
  const d = { genre: 'gestion', uid, titre, description: dit(o.description, 160), couleur: /^#[0-9a-f]{6}$/i.test(dit(o.couleur, 9)) ? dit(o.couleur, 7) : '#2757d6', monnaie: dit(o.monnaie, 8), langue: /^[a-z]{2}$/.test(String(o.langue)) ? o.langue : 'fr', tables, indicateurs, graphique };
  return erreurs.length ? { d: null, erreurs: erreurs.slice(0, 8), uid } : { d, erreurs, uid };
}
