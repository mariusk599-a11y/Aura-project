// Console — Audit : qui utilise Aura, avec quel appareil, depuis quel réseau, et quels types de fichiers sont créés.
// Le contenu des conversations n'est jamais demandé au serveur, donc jamais affiché ici.
import { esc } from '../src/markdown.js';
import { appareil } from '../src/reseau.js';
import { csv } from './csv.js';

const nomsPays = new Intl.DisplayNames(['fr'], { type: 'region' });
export const pays = (c) => { if (!c) return 'Pays inconnu'; try { return nomsPays.of(c) ?? c; } catch { return c; } };
const RESEAU = { vpn: ['warn', 'VPN probable'], serveur: ['warn', 'VPN ou serveur possible'], abonne: ['local', 'Opérateur ordinaire'] };
const reseau = (n) => (RESEAU[n] ? `<span class="tag ${RESEAU[n][0]}">${RESEAU[n][1]}</span>` : '<span class="muted">Réseau inconnu</span>');
const ORIGINE = { document: 'Document ou programme (panneau)', image: 'Image créée', importe: 'Fichier importé par la personne', reponse: 'Code ou objet dans une réponse' };
const GENRE = { scene3d: 'Objet 3D', partition: 'Musique', markdown: 'Texte', html: 'Page web', js: 'JavaScript', javascript: 'JavaScript', python: 'Python', 'image/jpeg': 'Image JPEG', 'image/png': 'Image PNG', 'application/pdf': 'PDF' };
const genre = (g) => esc(GENRE[g] ?? g);
const taille = (o) => (o == null ? '—' : o < 1024 ? `${o} octets` : o < 1048576 ? `${(o / 1024).toFixed(0)} Ko` : `${(o / 1048576).toFixed(1).replace('.', ',')} Mo`);
const jour = (j) => String(j).split('-').reverse().join('/');
const nom = (c) => (c.invite ? `Invité ${c.id.slice(0, 8)}` : c.email ?? c.id.slice(0, 8));
const LOT = 30;

export async function audit(el, { api, table, fmt, dt, toast }) {
  const f = { jours: 30, robots: false, recherche: '', filtre: 'tous' }; let liste = { total: 0, comptes: [] }, tour = 0;
  el.innerHTML = `<section class="card"><h1>Audit</h1><p class="muted small">Comptes, appareils, réseaux et types de fichiers créés. Le contenu des conversations n’est pas affiché.</p>
      <form id="audForm" class="aud-filtres"><label>Période<select name="jours" class="select"><option value="1">24 heures</option><option value="7">7 jours</option><option value="30" selected>30 jours</option><option value="90">90 jours</option><option value="3650">Tout</option></select></label>
      <label>Comptes<select name="filtre" class="select"><option value="tous">Tous</option><option value="inscrits">Inscrits</option><option value="invites">Invités</option><option value="vpn">VPN ou serveur</option><option value="createurs">Ont créé un fichier</option></select></label>
      <label>Recherche<input name="recherche" class="input" type="search" maxlength="100" placeholder="E-mail, adresse IP, opérateur, CI…"></label>
      <label class="val-lu"><input type="checkbox" name="robots"> Afficher les robots et essais automatiques</label>
      <div class="row-gap"><button class="btn primary">Actualiser</button> <button type="button" class="btn" id="audCsv">Télécharger (Excel)</button></div></form><p id="audEtat" class="muted small" role="status"></p></section>
    <div id="audSynthese"></div><section class="card"><h2 id="audTitre">Comptes</h2><div id="audListe"></div><button type="button" class="btn" id="audPlus" hidden>Afficher plus</button></section>
    <section class="card"><h2>Bien lire cet audit</h2><ul class="small muted"><li>Le pays vient de l’adresse IP : il est approximatif, et faux derrière un VPN.</li><li>« VPN probable » est un indice, jamais une preuve. Un VPN qui passe par une ligne ordinaire ne se voit pas.</li><li>Chrome cache souvent le modèle exact du téléphone.</li><li>Une personne invitée qui change d’appareil ou efface son navigateur compte pour un nouveau compte.</li><li>Une déconnexion efface l’appareil et l’adresse IP. Les PDF, Word et vidéos fabriqués sur l’appareil de la personne ne passent pas par le serveur : ils ne sont pas comptés.</li><li>Ces informations sont personnelles : ne les partagez pas. Ouvrir une fiche ou télécharger la liste est inscrit au Journal.</li></ul></section>`;
  const $ = (s) => el.querySelector(s), etat = $('#audEtat');

  const synthese = (s) => {
    const app = new Map(); for (const a of s.agents) { const d = appareil(a.agent), k = `${d.nom}\t${d.navigateur}`; app.set(k, (app.get(k) ?? 0) + a.n); }
    $('#audSynthese').innerHTML = `<div class="kpis">${[['Comptes actifs', s.comptes, `${fmt(s.inscrits)} inscrits, ${fmt(s.invites)} invités`], ['Nouveaux comptes', s.nouveaux, 'sur la période'], ['Questions posées', s.questions, ''], ['Fichiers et codes créés', s.creations, ''], ['VPN ou serveur', s.vpn, 'comptes, à titre d’indice'], [f.robots ? 'Dont robots et essais' : 'Robots et essais écartés', s.robots, 'programmes automatiques']].map(([t, v, d]) => `<div class="kpi"><span>${t}</span><strong>${fmt(v)}</strong><small>${d}</small></div>`).join('')}</div>
      <section class="card" style="margin-top:16px"><h2>Où</h2>${table(['Pays', 'Comptes', 'Dont VPN ou serveur'], s.pays.map((p) => `<tr><td>${esc(pays(p.pays))}</td><td>${fmt(p.n)}</td><td>${fmt(p.vpn)}</td></tr>`))}<h3 style="margin-top:16px">Opérateurs</h3>${table(['Opérateur', 'Pays', 'Réseau', 'Comptes'], s.operateurs.map((o) => `<tr><td>${esc(o.operateur)}</td><td>${esc(pays(o.pays))}</td><td>${reseau(o.nature)}</td><td>${fmt(o.n)}</td></tr>`))}</section>
      <section class="card" style="margin-top:16px"><h2>Appareils</h2>${table(['Appareil', 'Navigateur', 'Comptes'], [...app].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${esc(k.split('\t')[0])}</td><td>${esc(k.split('\t')[1])}</td><td>${fmt(n)}</td></tr>`))}</section>
      <section class="card" style="margin-top:16px"><h2>Types de fichiers</h2>${table(['Origine', 'Type', 'Nombre', 'Taille'], s.types.map((t) => `<tr><td>${esc(ORIGINE[t.origine] ?? t.origine)}</td><td>${genre(t.genre)}</td><td>${fmt(t.n)}</td><td>${taille(t.octets)}</td></tr>`))}</section>
      <section class="card" style="margin-top:16px"><h2>Activité par jour</h2>${table(['Jour', 'Questions', 'Comptes'], s.jours.map((j) => `<tr><td>${jour(j.jour)}</td><td>${fmt(j.questions)}</td><td>${fmt(j.comptes)}</td></tr>`))}</section>`;
  };
  const ligne = (c) => { const a = appareil(c.agent); return `<details class="aud-compte" data-id="${esc(c.id)}"><summary><span class="row-gap"><strong>${esc(nom(c))}</strong>${c.robot ? '<span class="tag">Robot ou essai</span>' : ''}${c.role === 'admin' ? '<span class="tag local">Administrateur</span>' : ''}${c.nature && c.nature !== 'abonne' ? reseau(c.nature) : ''}</span>
      <span class="small">${c.agent ? `${esc(a.nom)}, ${esc(a.navigateur)}` : 'Déconnecté : appareil non connu'} · ${esc(pays(c.pays))}${c.operateur ? ` · ${esc(c.operateur)}` : ''}</span>
      <span class="small muted">Vu le ${dt(c.dernier)} · ${fmt(c.questions)} question(s) · ${fmt(c.creations)} création(s)${c.ip ? ` · IP ${esc(c.ip)}` : ''}</span></summary><div><p class="muted small">Chargement…</p></div></details>`; };
  const montrer = () => {
    $('#audTitre').textContent = `Comptes (${fmt(liste.total)})`;
    $('#audListe').innerHTML = liste.comptes.map(ligne).join('') || '<p class="muted">Aucun compte avec ces filtres.</p>';
    $('#audPlus').hidden = liste.comptes.length >= liste.total;
  };
  const charger = async () => {
    const n = ++tour; etat.textContent = 'Chargement…';
    try {
      const r = await api('audit', { ...f, limite: LOT }); if (n !== tour) return;
      liste = r.liste; synthese(r.synthese); montrer();
      etat.textContent = `À jour le ${dt(new Date().toISOString())}.${r.incomplets ? ' Le pays de certaines adresses n’a pas pu être trouvé : actualisez dans un instant.' : ''}`;
    } catch (e) { if (n === tour) etat.textContent = `Audit non chargé : ${e.message}`; }
  };
  const lireForm = () => { const d = new FormData($('#audForm')); Object.assign(f, { jours: Number(d.get('jours')), filtre: d.get('filtre'), recherche: String(d.get('recherche')).trim(), robots: d.has('robots') }); };
  $('#audForm').onsubmit = (e) => { e.preventDefault(); lireForm(); charger(); };
  $('#audForm').onchange = (e) => { if (e.target.name !== 'recherche') { lireForm(); charger(); } };
  $('#audPlus').onclick = async (e) => {
    const n = tour; e.target.disabled = true;
    try { const r = await api('audit_comptes', { ...f, limite: LOT, debut: liste.comptes.length }); if (n === tour) { const vus = new Set(liste.comptes.map((c) => c.id)), plus = r.comptes.filter((c) => !vus.has(c.id)); liste.comptes.push(...plus); $('#audListe').insertAdjacentHTML('beforeend', plus.map(ligne).join('')); e.target.hidden = !r.comptes.length || liste.comptes.length >= r.total; } } catch (err) { toast(err.message, true); }
    e.target.disabled = false;
  };
  $('#audListe').addEventListener('toggle', async (e) => {
    const d = e.target; if (!d.open || !d.dataset.id || d.dataset.lu) return;
    d.dataset.lu = '1'; const z = d.lastElementChild;
    try {
      const r = await api('audit_compte', { user_id: d.dataset.id }), c = liste.comptes.find((x) => x.id === d.dataset.id);
      z.innerHTML = `<p class="small">Compte créé le ${dt(c?.cree_le)}. ${fmt(r.conversations)} conversation(s).<br><span class="muted">Identifiant : ${esc(d.dataset.id)}</span></p>
        <div><h3>Connexions</h3>${table(['Appareil', 'Adresse IP', 'Pays et opérateur', 'Réseau', 'Première', 'Dernière'], r.connexions.map((s) => { const a = appareil(s.agent); return `<tr><td>${esc(a.nom)}<br><small class="muted">${esc(a.navigateur)}</small></td><td>${esc(s.ip ?? '—')}</td><td>${esc(pays(s.pays))}<br><small class="muted">${esc(s.operateur ?? '')}</small></td><td>${reseau(s.nature)}</td><td>${dt(s.debut)}</td><td>${dt(s.dernier)}</td></tr>`; }))}</div>
        <div><h3>Fichiers et codes</h3>${table(['Date', 'Origine', 'Type', 'Taille'], r.creations.map((x) => `<tr><td>${dt(x.le)}</td><td>${esc(ORIGINE[x.origine] ?? x.origine)}</td><td>${genre(x.genre)}</td><td>${taille(x.octets)}</td></tr>`))}</div>
        <div><h3>Activité</h3>${table(['Jour', 'Questions', 'Première', 'Dernière'], r.jours.map((j) => `<tr><td>${jour(j.jour)}</td><td>${fmt(j.questions)}</td><td>${dt(j.premiere)}</td><td>${dt(j.derniere)}</td></tr>`))}</div>`;
    } catch (err) { delete d.dataset.lu; z.innerHTML = `<p class="notice error">${esc(err.message)}</p>`; }
  }, true);
  $('#audCsv').onclick = async (e) => {
    const b = e.target; b.disabled = true;
    try {
      const tout = new Map(); let total = 1;
      for (let debut = 0; debut < total; debut += 500) { const r = await api('audit_comptes', { ...f, limite: 500, debut, export: true }); total = r.total; r.comptes.forEach((c) => tout.set(c.id, c)); if (!r.comptes.length) break; }
      const lignes = [...tout.values()].map((c) => { const a = appareil(c.agent); return [nom(c), c.id, c.invite ? 'invité' : 'inscrit', c.agent ? a.nom : '', c.agent ? a.navigateur : '', c.ip, c.pays ? pays(c.pays) : '', c.operateur, RESEAU[c.nature]?.[1] ?? '', c.robot ? 'oui' : 'non', c.questions, c.creations, dt(c.cree_le), dt(c.dernier)]; });
      const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([csv(['Compte', 'Identifiant', 'Statut', 'Appareil', 'Navigateur', 'Adresse IP', 'Pays', 'Opérateur', 'Réseau', 'Robot ou essai', 'Questions', 'Créations', 'Créé le', 'Vu le'], lignes)], { type: 'text/csv;charset=utf-8' }));
      l.download = `aura-audit-${new Date().toISOString().slice(0, 10)}.csv`; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 60000); toast(`${fmt(lignes.length)} compte(s) téléchargé(s).`);
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  };
  await charger();
}
