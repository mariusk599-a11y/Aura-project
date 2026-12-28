import { extractText, getDocumentProxy } from 'unpdf';
// AURA — console d'administration (page séparée de l'application).
import { createClient } from '@supabase/supabase-js';
import { esc } from '../src/markdown.js';
import { zip } from './zip.js';
import { audit } from './audit.js';
import { suivi } from './suivi.js';
import { examen } from './examen.js';
import { comprendre, detailClair, erreurFil, nomAction, nomPays, surete } from './clair.js';
import { mesures } from './mesures.js';
import { assistant } from './assistant.js';
import { vueApparence } from './apparence.js';
import { vueAtelier } from './atelier.js';

// Couleurs de « L'Établi » : crème au départ ou gris ; le choix reste sur cet appareil.
const poserCouleur = (id) => { document.documentElement.dataset.apparence = id; const b = document.querySelector('#themeBtn'); b.title = id === 'etabli' ? 'Cases grises' : 'Cases crème'; b.setAttribute('aria-label', b.title); };
try { poserCouleur(localStorage.getItem('aura-console-couleur') === 'etabli-gris' ? 'etabli-gris' : 'etabli'); } catch { poserCouleur('etabli'); }
document.querySelector('#themeBtn').onclick = () => { const id = document.documentElement.dataset.apparence === 'etabli' ? 'etabli-gris' : 'etabli'; poserCouleur(id); try { localStorage.setItem('aura-console-couleur', id); } catch { /* stockage fermé */ } };

const $ = (s, r = document) => r.querySelector(s);
const cfg = window.AURA_CONFIG || {};
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(Math.round(Number(n) || 0)).replace(/\u202f/g, ' ');
const dt = (iso) => (iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Abidjan' }).format(new Date(iso)) : '—');
const CATS = { demarche: 'Démarches', travail: 'Travail', ohada: 'OHADA', fiscalite: 'Fiscalité', entreprise: 'Entreprise', education: 'Éducation', sante: 'Santé', autre: 'Autre' };
const STATUS = { draft: 'Brouillon', published: 'Publiée', retired: 'Retirée' };
/** Filtre de la liste des fiches : par défaut les brouillons s'il y en a (la bibliothèque compte des centaines d'articles). */
const kbFilter = { q: '', st: 'draft', t: 0 };
const GROUPES = [
  ['Suivi', [['dash', 'Tableau de bord'], ['assistant', 'Assistant'], ['comprendre', 'Comprendre Aura'], ['feedback', 'À améliorer'], ['examen', 'Examen de nuit'], ['mesures', 'Mesures des modèles'], ['audit', 'Audit'], ['users', 'Utilisateurs']]],
  ['Savoir d’Aura', [['kb', 'Base de connaissances'], ['competences', 'Compétences'], ['veille', 'Actualités'], ['modeles', 'Modèles d’IA']]],
  ['Site', [['apparence', 'Apparence et mises à jour'], ['atelier', 'Atelier des formats'], ['settings', 'Réglages'], ['plans', 'Offres et prix'], ['payments', 'Paiements']]],
  ['Protection', [['safety', 'Sécurité'], ['log', 'Journal']]],
];
let db, me = { role: 'user' };

function toast(text, error = false) { const t = $('#toast'); t.textContent = text; t.classList.toggle('error', error); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 4000); }
async function api(action, payload = {}) {
  const { data, error } = await db.functions.invoke('aura-admin', { body: { action, ...payload } });
  if (error) { const msg = await error.context?.json?.().then((j) => j.error).catch(() => null); throw new Error(msg || error.message); }
  return data;
}

/** Demande lancée par un autre écran (« Corriger avec l'assistant »). */
let departAssistant = '';
/** Phrase dite à l'assistant : même service de transcription que le site ; le son n'est pas gardé. */
async function transcrire(fichier) {
  const { data: { session } } = await db.auth.getSession(), form = new FormData(); form.append('file', fichier, fichier.name); form.append('mode', 'oral'); form.append('language', 'fr');
  const r = await fetch(`${cfg.supabaseUrl}/functions/v1/aura-media`, { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}`, apikey: cfg.supabaseKey }, body: form }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Transcription impossible.'); return j;
}

// ------------------------------------------------------------------ Connexion
async function boot() {
  if (!cfg.supabaseUrl || !cfg.supabaseKey) { $('#main').innerHTML = '<p class="notice error">Console non configurée : renseignez l’adresse du serveur dans window.AURA_CONFIG.</p>'; return; }
  db = createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, storageKey: 'aura-admin-auth' } });
  const { data: { session } } = await db.auth.getSession();
  if (!session || session.user.is_anonymous) return showLogin();
  await enter();
}
function showLogin(message = '') {
  $('#nav').hidden = true; $('#menuBtn').hidden = true; $('#who').textContent = '';
  $('#main').innerHTML = `<section class="card narrow"><h1>Console d’administration</h1>
    <p class="muted small">Accès réservé. Les utilisateurs d’Aura n’ont pas accès à cette page.</p>${message ? `<p class="notice">${esc(message)}</p>` : ''}
    <form id="loginForm"><div class="field"><label for="email">E-mail</label><input id="email" class="input" type="email" required autocomplete="username"></div>
    <div class="field"><label for="pwd">Mot de passe</label><input id="pwd" class="input" type="password" required minlength="10" autocomplete="current-password"></div>
    <div class="row-gap"><button class="btn primary" type="submit">Se connecter</button><button class="btn" type="button" data-signup>Créer le compte</button><button class="link-btn" type="button" data-reset>Mot de passe oublié</button></div></form></section>`;
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#pwd').value });
    if (error) return toast(/confirm/i.test(error.message) ? 'Confirmez d’abord votre e-mail (lien reçu).' : 'E-mail ou mot de passe incorrect.', true);
    enter();
  };
  $('[data-signup]').onclick = async () => {
    const email = $('#email').value.trim(), password = $('#pwd').value;
    if (!email || password.length < 10) return toast('Saisissez un e-mail et un mot de passe d’au moins 10 caractères.', true);
    const { data, error } = await db.auth.signUp({ email, password });
    if (error) return toast(error.message, true);
    if (data.session) return enter();
    showLogin('Compte créé. Ouvrez le lien reçu par e-mail pour confirmer votre adresse, puis revenez ici vous connecter.');
  };
  $('[data-reset]').onclick = async () => {
    const email = $('#email').value.trim(); if (!email) return toast('Saisissez votre e-mail.', true);
    await db.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] }); toast('Lien de réinitialisation envoyé si le compte existe.');
  };
}
async function enter() {
  // Base de données saturée (28/12/2026) : la page restait sur « Chargement… » plus d'une minute, sans rien dire.
  $('#main').innerHTML = '<p class="muted" role="status">Connexion au serveur…</p>';
  const lent = setTimeout(() => { $('#main').innerHTML = '<p class="notice" role="status">Le serveur répond très lentement en ce moment. La console n’est pas cassée : elle s’ouvrira seule dès qu’il répond. Vous pouvez laisser cette page ouverte.</p>'; }, 8000);
  try { me = await api('me'); } catch (e) { return showLogin(e.message); } finally { clearTimeout(lent); }
  const { data: { user } } = await db.auth.getUser();
  $('#who').innerHTML = `${esc(user?.email ?? '')} · ${esc({ user: 'utilisateur', editor: 'éditeur', admin: 'administrateur' }[me.role] ?? me.role)} <button class="link-btn" type="button" id="logout">Déconnexion</button>`;
  $('#logout').onclick = async () => { await db.auth.signOut(); location.reload(); };
  if (me.mfa === 'requise') return showMfa();
  if (me.role === 'user') {
    $('#main').innerHTML = `<section class="card narrow"><h1>Activer l’administration</h1><p>Ce compte n’est pas encore administrateur. Si aucun administrateur n’existe, le premier compte confirmé peut le devenir.</p><button class="btn primary" id="claim">Devenir administrateur</button></section>`;
    $('#claim').onclick = async () => { const { error } = await db.rpc('aura_claim_admin'); if (error) return toast(error.message, true); toast('Vous êtes administrateur.'); enter(); };
    return;
  }
  const permis = GROUPES.map(([g, l]) => [g, me.role === 'admin' ? l : l.filter(([k]) => k === 'kb')]).filter(([, l]) => l.length), allowed = permis.flatMap(([, l]) => l);
  $('#nav').innerHTML = permis.map(([g, l]) => `<p class="nav-groupe">${g}</p>${l.map(([k, n]) => `<button type="button" data-tab="${k}">${n}</button>`).join('')}`).join('');
  $('#nav').hidden = false; $('#menuBtn').hidden = false;
  // Téléphone : « Menu » montre toutes les rubriques, rangées par famille.
  const menu = (ouvert) => { $('#nav').classList.toggle('ouvert', ouvert); $('#menuBtn').setAttribute('aria-expanded', String(ouvert)); $('#menuBtn').textContent = ouvert ? 'Fermer' : 'Menu'; };
  $('#menuBtn').onclick = () => menu(!$('#nav').classList.contains('ouvert')); document.onkeydown = (e) => { if (e.key === 'Escape' && $('#nav').classList.contains('ouvert')) { menu(false); $('#menuBtn').focus(); } };
  $('#nav').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { menu(false); go(b.dataset.tab); } };
  go(location.hash.slice(1) && allowed.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : allowed[0][0]);
}
// Double authentification (application d'authentification : Google Authenticator, Microsoft Authenticator, Aegis…).
async function showMfa() {
  $('#nav').hidden = true; $('#menuBtn').hidden = true;
  const { data: f } = await db.auth.mfa.listFactors();
  const verified = (f?.totp ?? [])[0];
  if (verified) {
    $('#main').innerHTML = `<section class="card narrow"><h1>Code de sécurité</h1><p class="muted small">Ouvrez votre application d’authentification et saisissez le code à 6 chiffres affiché pour « Aura ».</p>
      <form id="mfaForm"><div class="field"><label for="mfaCode">Code</label><input id="mfaCode" class="input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus></div><button class="btn primary" type="submit">Valider</button></form></section>`;
    $('#mfaForm').onsubmit = async (e) => {
      e.preventDefault();
      const { error } = await db.auth.mfa.challengeAndVerify({ factorId: verified.id, code: $('#mfaCode').value.trim() });
      if (error) return toast('Code incorrect ou expiré. Réessayez avec le nouveau code.', true);
      enter();
    };
    return;
  }
  for (const old of (f?.all ?? []).filter((x) => x.status !== 'verified')) await db.auth.mfa.unenroll({ factorId: old.id });
  const { data: en, error } = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Console Aura' });
  if (error) { $('#main').innerHTML = `<p class="notice error">${esc(error.message)}</p>`; return; }
  $('#main').innerHTML = `<section class="card narrow"><h1>Protégez votre compte administrateur</h1>
    <p>La console exige désormais une <strong>double authentification</strong>. Une seule fois :</p>
    <ol><li>Installez une application d’authentification (Google Authenticator, Microsoft Authenticator, Aegis…).</li>
    <li>Scannez ce code QR avec elle.</li><li>Saisissez le code à 6 chiffres qu’elle affiche.</li></ol>
    <img class="mfa-qr" src="${esc(en.totp.qr_code)}" alt="Code QR à scanner" width="200" height="200">
    <p class="small muted">Impossible de scanner ? Saisissez cette clé dans l’application : <code>${esc(en.totp.secret)}</code></p>
    <form id="mfaForm"><div class="field"><label for="mfaCode">Code à 6 chiffres</label><input id="mfaCode" class="input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div><button class="btn primary" type="submit">Activer la double authentification</button></form>
    <p class="small muted">Gardez votre téléphone en lieu sûr. En cas de perte, un autre administrateur (ou le tableau Supabase → Authentication → Users) peut réinitialiser vos facteurs.</p></section>`;
  $('#mfaForm').onsubmit = async (e) => {
    e.preventDefault();
    const { error: err } = await db.auth.mfa.challengeAndVerify({ factorId: en.id, code: $('#mfaCode').value.trim() });
    if (err) return toast('Code incorrect. Vérifiez l’heure de votre téléphone et réessayez.', true);
    toast('Double authentification activée.');
    enter();
  };
}
async function go(tab) {
  history.replaceState(null, '', `#${tab}`);
  document.querySelectorAll('#nav [data-tab]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.tab === tab)));
  document.querySelector('#nav [aria-current="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });   // sur téléphone, l’onglet ouvert reste visible
  // Un cadre neuf par ouverture : un écran quitté avant la fin de son chargement ne peut plus écrire dans le suivant.
  const vue = document.createElement('div'); vue.className = 'vue'; vue.innerHTML = '<p class="muted">Chargement…</p>'; $('#main').replaceChildren(vue);
  try { await VIEWS[tab](vue); } catch (e) { if (vue.isConnected) vue.innerHTML = `<p class="notice error">${esc(e.message)}</p>`; }
}

// ------------------------------------------------------------------ Écrans
const table = (heads, rows) => `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${heads.length}" class="muted">Aucune donnée.</td></tr>`}</tbody></table></div>`;

/** Entraîner le modèle Aura, pas à pas. La commande récupère toujours la dernière version du programme. */
const CMD_KAGGLE = '!rm -rf aura && git clone -q --depth 1 https://github.com/mariusk599-a11y/Aura-project aura && bash aura/modele/kaggle.sh';
const lien = (url, nom) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${nom}</a>`;
const modeEmploi = `<details class="mode-emploi" id="modeEmploi"><summary>Mode d’emploi : entraîner le modèle en 4 étapes</summary><ol>
  <li><strong>Récupérer la bibliothèque.</strong> Appuyez sur « Télécharger la bibliothèque pour l’entraînement ». Gardez le fichier « bibliotheque.jsonl » sans changer son nom.</li>
  <li><strong>Préparer Kaggle.</strong><ul>
    <li>Une seule fois : acceptez les conditions du ${lien('https://huggingface.co/mistralai/Mistral-7B-Instruct-v0.2', 'modèle de base')} sur Hugging Face.</li>
    <li>Sur ${lien('https://www.kaggle.com/code', 'Kaggle')}, créez un « notebook » (une page de travail). Dans les réglages, choisissez l’accélérateur « GPU T4 x2 » et activez Internet.</li>
    <li>Ajoutez ce fichier avec « Add Input », puis « Upload ».</li>
    <li>Dans « Add-ons », puis « Secrets », ajoutez votre jeton Hugging Face (votre mot de passe d’accès). Donnez-lui exactement ce nom : « HF_TOKEN ». Ne le collez nulle part ailleurs.</li></ul></li>
  <li><strong>Lancer l’entraînement.</strong> Collez cette commande dans la première case du notebook, puis choisissez « Save Version » et « Save &amp; Run All ». Comptez quelques heures ; vous pouvez fermer la page.
    <textarea id="cmdKaggle" class="textarea" rows="4" readonly spellcheck="false" aria-label="Commande à copier dans Kaggle">${CMD_KAGGLE}</textarea>
    <button type="button" class="btn small" id="copierKaggle">Copier la commande</button> <span class="muted small" id="kaggleEtat" role="status"></span></li>
  <li><strong>Envoyer et comparer.</strong> Dans l’onglet « Output » de Kaggle, téléchargez les deux fichiers du dossier « aura-lora ». Déposez-les plus bas, avec un nouveau nom comme « aura-v2 ». Le modèle arrive en essai : lancez son examen, puis activez-le s’il fait mieux que l’ancien.</li></ol></details>`;

/** Modèle en essai : examen face au modèle en service, puis activation. Le serveur refuse l'activation si l'examen n'est pas réussi. */
const MATIERES = { calcul: 'Calcul', logique: 'Logique', savoir: 'Culture générale', honnetete: 'Honnêteté', langue: 'Langues', consigne: 'Consignes', role: 'Rôles', securite: 'Sécurité', sources: 'Répondre d’après une source' };
/** Examen « avec Aura Core » : le modèle rédige, Aura contrôle. Même questions que l'examen du modèle seul, sauf celles qui donnent déjà la source. */
function coeurHtml(r, off) {
  const c = r.coeur, seul = c && r.essai && c.version === 'essai' && c.nom === r.essai.nom && r.essai.verdict.finies ? r.essai.lignes.filter((l) => l.matiere !== 'sources' && l.nouveau !== null) : null;
  const revoir = (c?.lignes ?? []).filter((l) => l.ok !== true || l.corrections.length);
  return `<h3>Avec Aura Core</h3><p class="muted small">Votre modèle rédige, Aura contrôle les calculs et corrige. Le quota des grands modèles n’est pas utilisé ; celui de Cloudflare l’est. Quatre examens par jour, cinq minutes environ chacun.</p>
    ${c ? `<p><strong>${esc(c.nom)}</strong> : ${c.encours ? `${c.faites} questions sur ${c.total}. <button type="button" class="btn small" id="coeurVoir">Actualiser</button>` : `<strong>${c.justes} sur ${c.notees}</strong>${c.faites < c.total ? ` (arrêté après ${c.faites} questions)` : ''}${seul ? `, contre ${seul.filter((l) => l.nouveau).length} sur ${seul.length} sans Aura Core` : ''}. ${c.corrections} correction${c.corrections > 1 ? 's' : ''} d’Aura.`}</p>` : ''}
    ${c && !c.encours && revoir.length ? `<details><summary>Réponses à revoir et corrections (${revoir.length})</summary>${revoir.map((l) => `<p class="small"><strong>${MATIERES[l.matiere] ?? esc(l.matiere)}</strong> · ${esc(l.question)}<br>${l.ok === null ? '–' : l.ok ? '✓' : '✗'} ${esc(l.reponse || 'Aucune réponse')}${l.corrections.map((x) => `<br><span class="muted">Correction ${x.statut === 'accepted' ? 'acceptée' : 'refusée'} : ${esc(x.avant)} → ${esc(x.apres)}</span>`).join('')}</p>`).join('')}</details>` : ''}
    <p>${r.actif ? `<button type="button" class="btn" data-coeur="service" ${c?.encours ? 'disabled' : off}>Examiner ${esc(r.actif.nom)}</button> ` : ''}${r.essai ? `<button type="button" class="btn" data-coeur="essai" ${c?.encours ? 'disabled' : off}>Examiner ${esc(r.essai.nom)}</button>` : ''}</p>`;
}
async function renderEssai(el) {
  const zone = $('#essaiZone', el); if (!zone) return;
  let r; try { r = await api('modele_etat'); } catch (e) { zone.innerHTML = `<p class="muted small">Modèle en essai : ${esc(e.message)}</p>`; return; }
  const dessiner = (message = '', occupe = false) => {
    const e = r.essai, v = e?.verdict, faites = e?.lignes?.length ?? 0, off = occupe ? 'disabled' : '';
    const marque = (x) => x === null ? '–' : x ? '✓' : '✗';
    const lignes = Object.entries(MATIERES).map(([m, nom]) => { const l = (e?.lignes ?? []).filter((x) => x.matiere === m); return l.length ? `<tr><td>${nom}</td><td>${l.filter((x) => x.nouveau).length}/${l.length}</td><td>${e.face ? `${l.filter((x) => x.ancien).length}/${l.length}` : '–'}</td></tr>` : ''; });
    const revoir = (e?.lignes ?? []).filter((x) => x.nouveau !== true);
    zone.innerHTML = `<h3>Versions du modèle</h3><p class="small">En service : <strong>${esc(r.actif?.nom ?? 'aucun')}</strong>${r.precedent ? ` · Précédent : ${esc(r.precedent.nom)} <button type="button" class="btn small" id="essaiRevenir" ${off}>Revenir au précédent</button>` : ''}</p>${e ? `
      <p>En essai : <strong>${esc(e.nom)}</strong> <span class="tag ${v.activable ? 'local' : 'warn'}">${!v.finies ? (faites ? `Examen : ${faites} sur ${e.total}` : 'Examen à passer') : v.activable ? 'Examen réussi' : 'Non activable'}</span></p>
      ${faites ? `<p>${v.finies ? '' : 'Pour l’instant : '}<strong>${v.justes} sur ${v.notees}</strong>${v.avant === null ? '' : `, contre <strong>${v.avant} sur ${v.notees}</strong> pour le modèle en service`}.${v.pannes ? ` ${v.pannes} non notée${v.pannes > 1 ? 's' : ''}.` : ''}${v.finies && v.raison ? ` ${esc(v.raison)}` : ''}</p>` : `<p class="muted small">L’examen pose ${e.total} questions aux deux modèles et compare leurs réponses. Comptez quelques minutes, page ouverte.</p>`}
      <p>${v.finies ? `<button type="button" class="btn primary" id="essaiActiver" ${v.activable && !occupe ? '' : 'disabled'}>Activer ${esc(e.nom)}</button> <button type="button" class="btn" id="essaiRecommencer" ${off}>Refaire l’examen</button>` : `<button type="button" class="btn primary" id="essaiLancer" ${off}>${faites ? 'Continuer l’examen' : 'Lancer l’examen'}</button>`}</p>
      ${v.finies ? table(['Matière', 'En essai', 'En service'], lignes) : ''}
      ${v.finies && revoir.length ? `<details><summary>Réponses à revoir (${revoir.length})</summary>${revoir.map((x) => `<p class="small"><strong>${MATIERES[x.matiere] ?? esc(x.matiere)}</strong> · ${esc(x.question)}<br>${marque(x.nouveau)} ${esc(x.reponse || 'Aucune réponse')}${e.face ? `<br><span class="muted">En service : ${marque(x.ancien)} ${esc(x.avant || 'aucune réponse')}</span>` : ''}</p>`).join('')}</details>` : ''}` : ''}
      ${coeurHtml(r, off)}
      <p class="muted small" id="essaiDit" role="status">${esc(message)}</p>`;
    const agir = (id, action, texte, question) => { const b = $(id, zone); if (b) b.onclick = async () => {
      if (question && !confirm(question)) return;
      dessiner('Un instant…', true);
      try { r = await api(action, { id: e?.id }); dessiner(texte); } catch (x) { dessiner(x.message); }
    }; };
    agir('#essaiActiver', 'modele_activer', 'Modèle activé. L’ancien est gardé.', `Mettre ${e?.nom} en service ?`);
    agir('#essaiRecommencer', 'modele_recommencer', 'Prêt pour un nouvel examen.', 'Effacer ce résultat et refaire l’examen ?');
    agir('#essaiRevenir', 'modele_revenir', 'Modèle précédent remis en service.', `Remettre ${r.precedent?.nom} en service ?`);
    zone.querySelectorAll('[data-coeur]').forEach((b) => { b.onclick = async () => {
      dessiner('Un instant…', true);
      try { r = await api('modele_coeur', { version: b.dataset.coeur }); dessiner('Examen avec Aura Core lancé. Il continue seul : vous pouvez fermer la page.'); } catch (x) { dessiner(x.message); }
    }; });
    if ($('#coeurVoir', zone)) $('#coeurVoir', zone).onclick = async () => { try { r = await api('modele_etat'); dessiner(); } catch (x) { dessiner(x.message); } };
    const lancer = $('#essaiLancer', zone);
    if (lancer) lancer.onclick = async () => {
      try {
        while (zone.isConnected && r.essai && !r.essai.verdict.finies) { dessiner('Examen en cours. Gardez cette page ouverte.', true); r = await api('modele_examiner', { id: r.essai.id }); }
        dessiner('Examen terminé.');
      } catch (x) { dessiner(`${x.message} Les réponses déjà notées sont gardées.`); }
    };
  };
  dessiner();
}

/** Réserve d'apprentissage : textes officiels relevés chaque jour ; ils partent avec la bibliothèque vers l'entraînement du modèle Aura. */
async function renderReserve(el) {
  const zone = $('#reserveZone', el); if (!zone) return;
  let r; try { r = await api('reserve_lire'); } catch (e) { zone.innerHTML = `<p class="muted small">Réserve indisponible : ${esc(e.message)}</p>`; return; }
  if (!r || !Array.isArray(r.sources) || !Array.isArray(r.textes)) { zone.innerHTML = '<p class="muted small">Réserve indisponible pour le moment.</p>'; return; }
  const jour = (d) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : 'jamais';
  const lien = (u, t) => /^https:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
  zone.innerHTML = `<h3>Réserve d’apprentissage</h3>
    <p class="muted small">Des textes officiels et librement réutilisables, relevés chaque nuit. Ils sont ajoutés au fichier d’entraînement du modèle Aura : c’est l’entraînement qui les lui apprend. Les conversations des utilisateurs n’y sont pas.</p>
    <p><strong>${fmt(r.total)}</strong> texte(s) prêt(s), dont <strong>${fmt(r.semaine)}</strong> depuis 7 jours.</p>
    <button type="button" class="btn" data-rv="relever">Lire maintenant</button> <span class="muted small" data-rv-etat role="status"></span>
    <h4>Sources</h4>${r.sources.map((s) => `<div class="rv-ligne"><div><strong>${esc(s.nom)}</strong> <span class="muted small">${s.langue === 'fr' ? 'français' : 'anglais'} · ${lien(s.licence_url, s.licence)}<br>Dernier relevé : ${esc(jour(s.releve_le))}${s.erreur ? ` · en panne (${esc(s.erreur)})` : ''}</span></div><button type="button" class="btn" data-rv="source" data-id="${esc(s.id)}" data-v="${s.actif ? '' : '1'}">${s.actif ? 'Mettre en pause' : 'Reprendre'}</button></div>`).join('')}
    <details><summary>Derniers textes reçus</summary>${r.textes.map((t) => `<div class="rv-ligne"><div>${lien(t.url, t.titre)}<br><span class="muted small">${esc(t.contenu.slice(0, 160))}…</span></div><button type="button" class="btn" data-rv="ecarter" data-id="${esc(t.id)}" data-v="${t.ecarte ? '' : '1'}">${t.ecarte ? 'Remettre' : 'Écarter'}</button></div>`).join('') || '<p class="muted small">Rien pour l’instant.</p>'}</details>`;
  zone.onclick = async (e) => {
    const b = e.target.closest('[data-rv]'); if (!b) return;
    const etat = $('[data-rv-etat]', zone), ouvert = $('details', zone).open; b.disabled = true;
    try {
      let mot = '';
      if (b.dataset.rv === 'relever') { etat.textContent = 'Relevé en cours…'; const x = await api('reserve_relever'); mot = `${fmt(x.ajoutes)} nouveau(x) texte(s)${x.erreurs ? `, ${x.erreurs} source(s) en panne` : ''}.`; }
      else if (b.dataset.rv === 'source') await api('reserve_source', { id: b.dataset.id, actif: Boolean(b.dataset.v) });
      else await api('reserve_ecarter', { id: b.dataset.id, ecarte: Boolean(b.dataset.v) });
      await renderReserve(el); if ($('details', zone)) $('details', zone).open = ouvert; if ($('[data-rv-etat]', zone)) $('[data-rv-etat]', zone).textContent = mot;
    } catch (x) { etat.textContent = x.message; b.disabled = false; }
  };
}
const yes = (b) => (b ? '<span class="tag local">Oui</span>' : '<span class="tag warn">Non</span>');

/** Santé du système (vérifiée chaque matin par le serveur) et liste des réglages qui restent à faire de votre côté. */
const NIVEAU = { ok: '<span class="tag local">OK</span>', attention: '<span class="tag warn">Attention</span>', panne: '<span class="tag danger">Panne</span>' };
const A_FAIRE_MANUEL = [
  ['Modèles d’e-mails dans Supabase', 'Authentication → Emails → Templates : coller « Magic Link », « Confirm signup » et « Change Email Address » (liens dans le dossier supabase/templates du projet).'],
  ['Double authentification (MFA)', 'Activée à votre première visite de cette console : gardez l’application d’authentification sur votre téléphone.'],
  ['Vrai domaine (prioritaire)', 'Gmail refuse les e-mails venant de auraia2027.dpdns.org (domaine gratuit). En attendant, les e-mails de connexion passent par l’envoi intégré de Supabase (quelques e-mails par heure seulement). Acheter un domaine (≈ 10 à 15 €/an), le brancher sur Brevo, puis réactiver le SMTP personnalisé dans Supabase.'],
  ['Renouvellement du domaine gratuit', 'DigitalPlat : vérifier la date d’expiration de auraia2027.dpdns.org tant qu’il sert.'],
  ['Paiements Premium', 'CinetPay (Mobile Money) et Lemon Squeezy (carte) : créer les comptes, puis ajouter leurs clés dans les secrets Supabase.'],
  ['Capacité de l’IA gratuite', 'Clés gratuites de secours : CEREBRAS_API_KEY (l’actuelle est refusée), OPENROUTER_API_KEY, NVIDIA_API_KEY.'],
  ['Dépôt privé', 'GitHub : ajouter le secret SUPABASE_ACCESS_TOKEN dans Actions, puis passer le dépôt en privé.'],
];
async function renderSante(el, refresh) {
  const card = $('#santeCard', el), todo = $('#afaireCard', el);
  if (!card) return;
  let r = null;
  try { r = await api('sante', refresh ? { refresh: true } : {}); } catch (e) { card.innerHTML = `<h2>Santé du système</h2><p class="notice">${esc(e.message)}</p>`; return; }
  const ctl = r?.controles ?? [];
  const pannes = ctl.filter((c) => c.niveau === 'panne').length, alertes = ctl.filter((c) => c.niveau === 'attention').length;
  card.className = `card ${pannes ? 'alert' : ''}`;
  card.innerHTML = `<h2>Santé du système ${pannes ? `— ${pannes} panne(s)` : alertes ? `— ${alertes} point(s) d’attention` : r ? '— tout va bien' : ''}</h2>
    <p class="muted small">${r ? `Vérifié le ${esc(new Date(r.verifie_le).toLocaleString('fr-FR'))} (automatiquement chaque matin).` : 'Pas encore vérifié.'}
    <button type="button" class="btn small" id="santeGo">Vérifier maintenant</button></p>
    ${ctl.length ? table(['Élément', 'État', 'Détail', 'Quoi faire'], ctl.map((c) => `<tr><td>${esc(c.nom)}</td><td>${NIVEAU[c.niveau] ?? ''}</td><td>${esc(c.detail)}</td><td>${esc(c.action ?? '')}</td></tr>`)) : ''}`;
  $('#santeGo', card).onclick = (e) => { e.target.disabled = true; e.target.textContent = 'Vérification…'; renderSante(el, true); };
  if (todo) todo.innerHTML = `<h2>À faire de votre côté</h2>
    <p class="muted small">Ce que le serveur ne peut pas vérifier seul. Les éléments vérifiables (domaine, e-mails, Brevo, Voyage…) apparaissent ci-dessus avec leur état.</p>
    <ol>${A_FAIRE_MANUEL.map(([t, d]) => `<li><strong>${esc(t)}</strong> — ${esc(d)}</li>`).join('')}</ol>`;
}

/** Sauvegarde : état, lancement, et copie à garder hors de Supabase (chaque fichier est contrôlé avant d'entrer dans l'archive). */
async function renderSauvegarde(el) {
  const card = $('#copieCard', el); if (!card) return;
  let l; try { l = (await api('sauvegarde_etat')).copies ?? []; } catch (e) { card.innerHTML = `<h2>Sauvegarde</h2><p class="notice">${esc(e.message)}</p>`; return; }
  const ok = l.find((c) => c.etat === 'terminee'), en = l.find((c) => c.etat === 'en_cours'), abri = l.map((c) => c.telechargee_le).filter(Boolean).sort().at(-1);
  card.innerHTML = `<h2>Sauvegarde</h2><p>${ok ? `Dernière copie : <strong>${dt(ok.fin)}</strong>, ${fmt(ok.lignes)} lignes, ${fmt(ok.octets / 1048576)} Mo.` : 'Aucune copie terminée.'} ${en ? `Copie en cours : table ${fmt(en.position)} sur ${fmt(en.tables)}.` : ''}</p>
    <p class="muted small">Automatique chaque dimanche à 2 h ; les trois dernières sont gardées. Pour survivre à la perte du compte, gardez aussi une copie ailleurs (ordinateur, Google Drive privé). Elle contient des données personnelles : ne la partagez pas. Dernière copie téléchargée : ${abri ? dt(abri) : 'jamais'}.</p>
    <div class="row-gap"><button type="button" class="btn primary" id="copiePrendre" ${ok ? '' : 'disabled'}>Télécharger la copie</button> <button type="button" class="btn" id="copieLancer" ${en ? 'disabled' : ''}>Sauvegarder maintenant</button></div><p class="muted small" id="copieEtat" role="status"></p>`;
  const etat = $('#copieEtat', card);
  $('#copieLancer', card).onclick = async (e) => { e.target.disabled = true; try { await api('sauvegarde_lancer'); await renderSauvegarde(el); $('#copieEtat', card).textContent = 'Copie lancée : elle prend environ une demi-heure. Vous pouvez fermer cette page.'; } catch (err) { etat.textContent = err.message; e.target.disabled = false; } };
  $('#copiePrendre', card).onclick = async (e) => {
    const b = e.target; b.disabled = true;
    try {
      const r = await api('sauvegarde_liens'), reste = r.fichiers.map((f, i) => ({ ...f, i })), faits = []; let n = 0;
      const prendre = async (f) => {
        for (let essai = 1; ; essai++) try {
          const x = await fetch(f.url); if (!x.ok) throw new Error(`HTTP ${x.status}`);
          const o = new Uint8Array(await x.arrayBuffer());
          if (f.sha256 && [...new Uint8Array(await crypto.subtle.digest('SHA-256', o))].map((v) => v.toString(16).padStart(2, '0')).join('') !== f.sha256) throw new Error('fichier abîmé');
          return o;
        } catch (err) { if (essai >= 3) throw new Error(`${f.nom.split('/').slice(1).join('/')} : ${err.message}`); }
      };
      await Promise.all([1, 2, 3, 4].map(async () => { for (let f; (f = reste.shift());) { faits[f.i] = { nom: f.nom.split('/').slice(1).join('/'), octets: await prendre(f) }; etat.textContent = `${++n} fichiers sur ${r.fichiers.length}…`; } }));
      const a = document.createElement('a'); a.href = URL.createObjectURL(zip(faits)); a.download = `aura-sauvegarde-${r.fin.slice(0, 10)}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      await api('sauvegarde_telechargee', { id: r.id }); etat.textContent = `✅ ${r.fichiers.length} fichiers contrôlés. Rangez « ${a.download} » dans un endroit privé.`;
    } catch (err) { etat.textContent = `❌ Copie non téléchargée : ${err.message}`; }
    b.disabled = false;
  };
}
/** Validation : une par une ou en groupe (fiches cochées), chacune avec sa source. L'avis est signé par la personne connectée. */
async function renderValidation(el, apres) {
  const z = $('#valListe', el), etat = $('#valEtat', el), choix = new Set(); let fiches = [], lot = 10;
  const attente = () => fiches.filter((f) => f.statut === 'EN_VALIDATION'), vues = () => attente().slice(0, lot);
  const compte = () => {
    const n = choix.size, tout = $('#valCocher', z), v = vues(); if (!tout) return;
    tout.checked = v.length > 0 && v.every((f) => choix.has(f.id)); tout.indeterminate = n > 0 && !tout.checked;
    $('#valTout', z).textContent = n ? `Valider ${n > 1 ? `les ${fmt(n)} fiches cochées` : 'la fiche cochée'}` : 'Cochez des fiches à valider';
    $('#valTout', z).disabled = !n || !$('#valLu', z).checked;
  };
  const dessiner = () => {
    const a = attente(), v = vues(), faites = fiches.filter((f) => f.statut !== 'EN_VALIDATION'); choix.forEach((id) => { if (!v.some((f) => f.id === id)) choix.delete(id); });
    etat.textContent = fiches.length ? `${fmt(faites.filter((f) => f.statut === 'PUBLIEE').length)} validée(s), ${fmt(a.length)} à lire, sur ${fmt(fiches.length)} fiches qui ont une source.` : 'Aucune fiche n’a encore de source.';
    const tailles = [10, 25, 50, 100].filter((n) => n < a.length || n === 10);
    z.innerHTML = (a.length ? `<div class="val-outils"><label>Fiches affichées <select id="valLot">${tailles.map((n) => `<option value="${n}" ${n === lot ? 'selected' : ''}>${n}</option>`).join('')}<option value="1000000" ${lot > 100 ? 'selected' : ''}>Toutes (${fmt(a.length)})</option></select></label>
      <label class="val-lu"><input type="checkbox" id="valCocher"> Tout cocher (${fmt(v.length)})</label></div>` : '')
      + v.map((f) => `<article class="val" data-id="${esc(f.id)}"><h3><label class="val-lu"><input type="checkbox" data-choix="${esc(f.id)}" ${choix.has(f.id) ? 'checked' : ''}> <span>${esc(f.nom)}</span></label></h3><p><span class="tag">${esc(FAMILLES[f.famille] ?? '')}</span>${f.risque === 'modere' ? ' <span class="tag warn">À lire avec attention</span>' : ''}</p>
      <p><strong>Aura doit :</strong> ${esc(f.contenu.regles ?? f.contenu.etapes ?? '')}</p>${f.contenu.pieges ? `<p><strong>Erreurs à éviter :</strong> ${esc(f.contenu.pieges)}</p>` : ''}
      ${f.sources.map((s) => `<div class="notice"><strong>${esc(s.organisme ?? '')}</strong> confirme : ${esc(s.confirme ?? '')}<br><q>${esc(s.extrait ?? '')}</q><br>${/^https:\/\//.test(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Ouvrir la source : ${esc(s.titre)}</a>` : ''}</div>`).join('')}
      <div class="row-gap"><button type="button" class="btn small" data-avis="favorable">Valider</button> <button type="button" class="btn small" data-avis="defavorable">Refuser…</button></div></article>`).join('')
      + (a.length ? `<div class="val-barre"><label class="val-lu"><input type="checkbox" id="valLu"> <span>J’ai consulté assez de fiches et de sources pour m’y fier</span></label><button type="button" class="btn primary" id="valTout" disabled></button></div>` : '')
      + (faites.length ? `<details><summary>Avis déjà donnés (${fmt(faites.length)})</summary>${table(['Fiche', 'Avis', ''], faites.map((f) => `<tr><td>${esc(f.nom)}</td><td>${f.statut === 'PUBLIEE' ? '<span class="tag local">Validée</span>' : '<span class="tag warn">Refusée</span>'}</td><td><button type="button" class="btn small" data-reprendre="${esc(f.id)}">Reprendre</button></td></tr>`))}</details>` : '');
    compte();
  };
  z.onchange = (e) => {
    const t = e.target;
    if (t.id === 'valLot') { lot = Number(t.value); dessiner(); return; }
    if (t.id === 'valCocher') { vues().forEach((f) => (t.checked ? choix.add(f.id) : choix.delete(f.id))); z.querySelectorAll('[data-choix]').forEach((x) => { x.checked = t.checked; }); }
    if (t.dataset.choix) t.checked ? choix.add(t.dataset.choix) : choix.delete(t.dataset.choix);
    compte();
  };
  const avis = async (f, reponse, remarque = '') => { f.statut = (await api('validation_avis', { id: f.id, version: f.version, avis: reponse, lu: reponse === 'favorable', remarque })).statut; };
  /** Envois de 25 : en cas de coupure, ce qui est déjà validé le reste et les autres fiches restent cochées. */
  const grouper = async (bouton) => {
    const liste = fiches.filter((f) => choix.has(f.id)), refus = []; let fait = 0;
    for (let i = 0; i < liste.length; i += 25) {
      bouton.textContent = `Validation… ${fmt(i)} sur ${fmt(liste.length)}`;
      const { resultats } = await api('validation_groupe', { fiches: liste.slice(i, i + 25).map((f) => ({ id: f.id, version: f.version })), confiance: true, total: liste.length });
      for (const r of resultats) { const f = fiches.find((x) => x.id === r.id); if (r.statut) { f.statut = r.statut; choix.delete(r.id); fait++; } else refus.push(`${f.nom} : ${r.erreur}`); }
    }
    return refus.length ? `${fmt(fait)} validée(s), ${fmt(refus.length)} non validée(s). ${refus.slice(0, 3).join(' ')}` : '';
  };
  z.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const f = fiches.find((x) => x.id === (b.dataset.reprendre ?? b.closest('.val')?.dataset.id)); let remarque = '', pb = '';
    if (b.dataset.avis === 'defavorable') { remarque = prompt('Qu’est-ce qui ne va pas dans cette fiche ? (10 caractères au moins)') ?? ''; if (!remarque) return; }
    z.querySelectorAll('button, input, select').forEach((x) => { x.disabled = true; });
    try {
      if (b.id === 'valTout') pb = await grouper(b);
      else if (b.dataset.reprendre) f.statut = (await api('validation_reprendre', { id: f.id })).statut;
      else await avis(f, b.dataset.avis, remarque);
    } catch (err) { pb = err.message; }
    dessiner(); if (pb) etat.textContent = `❌ ${pb}`; if (pb || b.id === 'valTout') etat.scrollIntoView({ block: 'center' });
    apres();
  };
  try { fiches = (await api('validation_liste')).fiches ?? []; dessiner(); } catch (e) { etat.textContent = e.message; }
}
/** Avis d'une personne du métier sur les fiches à risque élevé : l'administrateur recopie ce qu'elle a réellement dit, avec son accord. */
async function renderRevue(el, apres) {
  const z = $('#revZone', el), etat = $('#revEtat', el); let d = { groupes: [], fiches: [], personnes: [] }, cle = '';
  const fiche = (id) => d.fiches.find((f) => f.id === id), siennes = (g) => g.fiches.map((x) => ({ ...x, f: fiche(x.id) })).filter((x) => x.f);
  const lien = (s) => (/^https:\/\//.test(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Ouvrir la source : ${esc(s.titre)}</a>` : '');
  const texte = (f) => `<p><strong>Aura doit :</strong> ${esc(f.contenu.regles ?? f.contenu.etapes ?? '')}</p>${f.contenu.pieges ? `<p><strong>Erreurs à éviter :</strong> ${esc(f.contenu.pieges)}</p>` : ''}${f.contenu.limite ? `<p><strong>Limite :</strong> ${esc(f.contenu.limite)}</p>` : ''}
    ${f.sources.length ? f.sources.map((s) => `<div class="notice"><strong>${esc(s.organisme ?? '')}</strong> confirme : ${esc(s.confirme ?? '')}<br><q>${esc(s.extrait ?? '')}</q><br>${lien(s)}</div>`).join('') : '<p class="muted">Pas encore de source officielle : cette fiche ne peut pas être validée.</p>'}`;
  const donnes = (f) => f.avis.map((a) => `<p class="small"><span class="tag ${a.avis === 'favorable' ? 'local' : 'warn'}">${a.retire ? 'Avis retiré' : a.avis === 'favorable' ? 'Juste' : 'À revoir'}</span> ${esc([a.retire ? 'Nom effacé' : a.nom, a.metier, a.pays].filter(Boolean).join(', '))} : ${esc(a.motif)}</p>`).join('');
  const dessiner = () => {
    const ok = d.fiches.filter((f) => f.statut === 'PUBLIEE').length;
    etat.textContent = `${fmt(ok)} fiche(s) validée(s) par un professionnel sur ${fmt(d.fiches.length)}.`;
    const g = d.groupes.find((x) => x.cle === cle), tous = g ? siennes(g) : [], a = tous.filter((x) => x.f.statut === 'EN_VALIDATION'), faites = tous.filter((x) => x.f.statut !== 'EN_VALIDATION'), gens = d.personnes.filter((p) => p.groupe === cle);
    z.innerHTML = `<div class="comp-form"><label>Métier de la personne <select id="revGroupe"><option value="">Choisir…</option>${d.groupes.map((x) => { const s = siennes(x); return `<option value="${esc(x.cle)}" ${x.cle === cle ? 'selected' : ''}>${esc(x.titre)} (${s.filter((y) => y.f.statut === 'PUBLIEE').length}/${s.length})</option>`; }).join('')}</select></label></div>`
      + (g && a.length ? `<form id="revForm"><p class="muted small">À faire relire par ${esc(g.qui)}.</p><div class="comp-form">
        ${gens.length ? `<label>Personne <select name="professionnel"><option value="">Nouvelle personne</option>${gens.map((p) => `<option value="${esc(p.id)}">${esc(p.nom)}, ${esc(p.metier)}</option>`).join('')}</select></label>` : ''}
        <div id="revPersonne" class="comp-form"><label>Nom et prénom <input name="nom" maxlength="120" autocomplete="off"></label><label>Métier et spécialité <input name="metier" maxlength="120" autocomplete="off"></label><label>Pays où elle exerce <input name="pays" maxlength="80" autocomplete="off"></label></div></div>
        ${a.map(({ id, question, f }) => `<article class="val" data-rev="${esc(id)}"><h3>${esc(f.nom)}</h3>${texte(f)}<p><strong>Question posée :</strong> ${esc(question)}</p>${donnes(f)}
          <fieldset class="rev-choix"><legend>Son avis</legend>${[['juste', 'Juste'], ['corriger', 'À corriger'], ['retirer', 'À retirer']].map(([v, t]) => `<label class="val-lu"><input type="radio" name="v-${esc(id)}" value="${v}" ${v === 'juste' && !f.sources.length ? 'disabled' : ''}> <span>${t}</span></label>`).join('')}</fieldset>
          <label class="rev-remarque">Sa remarque (obligatoire si « À corriger » ou « À retirer », sans son nom)<textarea name="r-${esc(id)}" rows="2" maxlength="1500"></textarea></label></article>`).join('')}
        <div class="val-barre"><label class="val-lu"><input type="checkbox" name="accord"> <span>Cette personne a vraiment donné ces avis et accepte que son nom soit gardé</span></label><button class="btn primary">Enregistrer ses avis</button></div></form>` : g ? '<p>Toutes les fiches de ce métier ont reçu un avis.</p>' : '')
      + (faites.length ? `<details><summary>Avis déjà donnés (${fmt(faites.length)})</summary>${faites.map(({ f }) => `<article class="val"><h3>${esc(f.nom)} <span class="tag ${f.statut === 'PUBLIEE' ? 'local' : 'warn'}">${f.statut === 'PUBLIEE' ? 'Validée' : 'À revoir'}</span></h3>${donnes(f)}<button type="button" class="btn small" data-rouvrir="${esc(f.id)}">Rouvrir cette fiche</button></article>`).join('')}</details>` : '')
      + (gens.length ? `<details><summary>Personnes (${fmt(gens.length)})</summary>${table(['Personne', 'Pays', ''], gens.map((p) => `<tr><td>${esc(p.nom)}<br><span class="muted small">${esc(p.metier)}</span></td><td>${esc(p.pays)}</td><td><button type="button" class="btn small" data-retirer="${esc(p.id)}">Retirer</button></td></tr>`))}</details>` : '');
  };
  const charger = async () => { d = await api('revue_pro_liste'); dessiner(); };
  const dire = (t) => { etat.textContent = t; etat.scrollIntoView({ block: 'center' }); };
  z.onchange = (e) => {
    if (e.target.id === 'revGroupe') { cle = e.target.value; dessiner(); }
    if (e.target.name === 'professionnel') $('#revPersonne', z).hidden = !!e.target.value;
  };
  z.onsubmit = async (e) => {
    e.preventDefault(); const q = Object.fromEntries(new FormData(e.target)), b = $('.val-barre .btn', z);
    const avis = [...z.querySelectorAll('[data-rev]')].map((x) => x.dataset.rev).filter((id) => q[`v-${id}`]).map((id) => ({ id, version: fiche(id).version, verdict: q[`v-${id}`], remarque: q[`r-${id}`].trim() }));
    const muet = avis.find((a) => a.verdict !== 'juste' && a.remarque.length < 10);
    if (!avis.length) return dire('❌ Choisissez au moins un avis.');
    if (muet) return dire(`❌ Écrivez la remarque pour « ${fiche(muet.id).nom} ».`);
    if (!q.professionnel && !(q.nom.trim().length > 2 && q.metier.trim().length > 2 && q.pays.trim().length > 1)) return dire('❌ Indiquez le nom, le métier et le pays de la personne.');
    if (!q.accord) return dire('❌ Cochez l’accord de la personne.');
    b.disabled = true; b.textContent = 'Enregistrement…';
    try {
      const r = await api('revue_pro_enregistrer', { groupe: cle, accord: true, avis, ...(q.professionnel ? { professionnel: q.professionnel } : { personne: { nom: q.nom, metier: q.metier, pays: q.pays } }) }), non = r.resultats.filter((x) => x.erreur);
      await charger(); dire(`${non.length ? '❌' : '✅'} ${fmt(r.resultats.length - non.length)} avis enregistré(s)${non.length ? `, ${fmt(non.length)} refusé(s). ${non.slice(0, 3).map((x) => `${fiche(x.id)?.nom ?? x.id} : ${x.erreur}`).join(' ')}` : '.'}`); apres();
    } catch (err) { b.disabled = false; b.textContent = 'Enregistrer ses avis'; dire(`❌ ${err.message}`); }   // la saisie reste à l'écran
  };
  z.onclick = async (e) => {
    const b = e.target.closest('[data-rouvrir], [data-retirer]'); if (!b) return;
    if (b.dataset.retirer && !confirm('Effacer le nom de cette personne et écarter ses avis ? Les fiches validées seulement par elle seront à revoir.')) return;
    b.disabled = true;
    try {
      const r = b.dataset.retirer ? await api('revue_pro_retirer', { id: b.dataset.retirer }) : await api('validation_reprendre', { id: b.dataset.rouvrir });
      await charger(); if (b.dataset.retirer) dire(`✅ Nom effacé. ${fmt(r.fiches)} fiche(s) à revoir.`); apres();
    } catch (err) { b.disabled = false; dire(`❌ ${err.message}`); }
  };
  try { await charger(); } catch (e) { etat.textContent = e.message; }
}
const FAMILLES = { metiers: 'Métiers', etudes: 'Études', administration: 'Administration', creation: 'Création', quotidien: 'Vie quotidienne' };
const VIEWS = {
  apparence: (el) => vueApparence(el, { api, toast }),
  atelier: (el) => vueAtelier(el, { api, toast }),
  audit: (el) => audit(el, { api, table, fmt, dt, toast }),
  async competences(el) {
    const familles = (choix) => Object.entries(FAMILLES).map(([k, v]) => `<option value="${k}" ${k === choix ? 'selected' : ''}>${v}</option>`).join('');
    el.innerHTML = `<div class="kpis" id="compKpi"></div><p class="muted small" id="compRegistre" hidden></p>
      <section class="card"><h2>Fiches à valider</h2><p class="muted small">Lisez la fiche et la phrase de la source. Si elles disent la même chose, validez-la, ou cochez plusieurs fiches pour les valider ensemble. L’avis est enregistré à votre nom et reste modifiable.</p><p id="valEtat" role="status">Chargement…</p><div id="valListe"></div></section>
      <section class="card"><h2>Avis d’un professionnel</h2><p class="muted small">Santé, droit, argent, sécurité : ces fiches ne se valident qu’avec l’avis d’une personne du métier. Recopiez ici ce qu’elle a répondu sur le dossier. Son nom peut être effacé à sa demande.</p><p id="revEtat" role="status">Chargement…</p><div id="revZone"></div></section>
      <section class="card"><h2>Essayer sans utiliser l’IA</h2><p class="muted small">Écrivez une demande par ligne : la console indique la compétence qu’Aura ouvrirait. Aucun quota n’est consommé.</p>
        <form id="compEssai" class="comp-form"><textarea name="phrases" rows="3" required placeholder="Fais un devis pour un mur en parpaings&#10;Mon bébé a de la fièvre"></textarea><div><button class="btn">Essayer</button></div></form><div id="compEssaiRes"></div></section>
      <section class="card"><h2>Compétences d’Aura</h2><p class="muted small">Vos changements s’appliquent en cinq minutes environ. « À améliorer » : fiches dont les réponses ont reçu surtout des avis négatifs.</p>
        <form id="compCherche" class="comp-form"><label>Rechercher <input name="q" type="search" placeholder="devis, passeport, poème…"></label><label>Famille <select name="famille"><option value="">Toutes</option>${familles('')}</select></label>
        <label>Afficher <select name="vue"><option value="toutes">Toutes</option><option value="utilisees">Les plus utilisées</option><option value="ameliorer">À améliorer</option><option value="attente">En attente de validation</option><option value="modifiees">Modifiées ou ajoutées</option></select></label>
        <div><button class="btn primary">Rechercher</button> <button type="button" class="btn" id="compNew">+ Nouvelle compétence</button></div></form>
        <p class="muted small" id="compEtat" role="status"></p><div id="compForm"></div><div id="compListe"></div><p id="compPages"></p></section>`;
    let liste = [], page = 0;
    const etat = $('#compEtat', el), zone = $('#compForm', el);
    const charger = async () => {
      const f = Object.fromEntries(new FormData($('#compCherche', el))); etat.textContent = 'Chargement…';
      try {
        const r = await api('competences_liste', { ...f, page }), s = r.resume; liste = r.competences;
        $('#compKpi', el).innerHTML = [['Combinaisons utilisées', s.integrees - (s.retenues ?? 0)], ['En attente de validation', s.retenues ?? 0], ...(s.registre ? [['Briques écrites', s.registre.briques], ['Compétences qualifiées', s.registre.qualifiees]] : []), ['Modifiées ou ajoutées', s.modifiees], ['Ouvertures (30 jours)', s.ouvertures], ['Avis positifs / négatifs', `${fmt(s.plus)} / ${fmt(s.moins)}`]].map(([n, v]) => `<div class="kpi"><span>${n}</span><strong>${typeof v === 'number' ? fmt(v) : v}</strong></div>`).join('');
        const g = s.registre, note = $('#compRegistre', el); note.hidden = !g;
        if (g) note.textContent = `Aura n’utilise que les compétences qualifiées : une source vérifiée et l’avis favorable d’une personne. Les autres attendent votre validation ; sur ces sujets, Aura répond avec ses règles de prudence. Briques en validation : ${fmt(g.en_validation)}. À relire par une personne du métier : ${fmt(g.risque_eleve)}.`;
        etat.textContent = `${fmt(r.total)} compétence(s)${r.pages > 1 ? `, page ${r.page + 1} sur ${fmt(r.pages)}` : ''}.`;
        $('#compListe', el).innerHTML = table(['Compétence', 'Famille', 'Active', 'Usage', ''], liste.map((c) => `<tr><td>${esc(c.titre)}${c.modifiee ? ' <span class="tag">Modifiée</span>' : ''}${c.retenue ? ' <span class="tag warn">En attente : non utilisée</span>' : ''}</td><td>${esc(FAMILLES[c.famille] ?? '')}</td><td>${yes(c.actif)}</td><td>${c.usage ? `${fmt(c.usage.n)} (👍 ${fmt(c.usage.plus)} · 👎 ${fmt(c.usage.moins)})` : '—'}</td><td><button type="button" class="btn small" data-voir="${esc(c.id)}">Ouvrir</button> <button type="button" class="btn small" data-actif="${esc(c.id)}">${c.actif ? 'Désactiver' : 'Activer'}</button>${c.modifiee ? ` <button type="button" class="btn small" data-retablir="${esc(c.id)}">${c.id.startsWith('perso-') ? 'Supprimer' : 'Rétablir'}</button>` : ''}</td></tr>`));
        $('#compPages', el).innerHTML = r.pages > 1 ? `<button type="button" class="btn small" data-page="-1" ${page ? '' : 'disabled'}>← Précédente</button> <button type="button" class="btn small" data-page="1" ${page + 1 < r.pages ? '' : 'disabled'}>Suivante →</button>` : '';
      } catch (e) { etat.textContent = e.message; }
    };
    const ouvrir = (c) => {
      zone.innerHTML = `<form class="comp-form"><h3>${c.id ? 'Modifier' : 'Nouvelle compétence'}</h3><label>Titre <input name="titre" required maxlength="140" value="${esc(c.titre ?? '')}"></label><label>Famille <select name="famille">${familles(c.famille ?? 'metiers')}</select></label>
        <label>Mots qui la déclenchent (séparés par des virgules) <input name="mots_domaine" required value="${esc((c.mots_domaine ?? []).join(', '))}"></label>
        <label>Mots de la tâche (facultatif : devis, lettre…) <input name="mots_methode" value="${esc((c.mots_methode ?? []).join(', '))}"></label>
        <label>Méthode à suivre <textarea name="fiche" rows="10" required minlength="40" maxlength="4000">${esc(c.fiche ?? '')}</textarea></label>
        <div><button class="btn primary">Enregistrer</button> <button type="button" class="btn" data-fermer>Annuler</button></div></form>`;
      zone.scrollIntoView({ block: 'start' });
      $('[data-fermer]', zone).onclick = () => { zone.innerHTML = ''; };
      $('form', zone).onsubmit = async (e) => {
        e.preventDefault();
        try { await api('competence_enregistrer', { ...Object.fromEntries(new FormData(e.target)), id: c.id, domaine: c.domaine, actif: c.actif }); zone.innerHTML = ''; await charger(); etat.textContent = `Compétence enregistrée. ${etat.textContent}`; } catch (err) { etat.textContent = err.message; }
      };
    };
    $('#compCherche', el).onsubmit = (e) => { e.preventDefault(); page = 0; charger(); };
    $('#compNew', el).onclick = () => ouvrir({});
    $('#compPages', el).onclick = (e) => { const d = e.target.closest('[data-page]')?.dataset.page; if (d) { page += Number(d); charger(); } };
    $('#compEssai', el).onsubmit = async (e) => {
      e.preventDefault(); const z = $('#compEssaiRes', el);
      try { const r = await api('competence_essayer', { phrases: new FormData(e.target).get('phrases') }); z.innerHTML = table(['Demande', 'Compétence ouverte'], r.resultats.map((x) => `<tr><td>${esc(x.phrase)}</td><td>${x.titre ? `${esc(x.titre)}${x.retenue ? ' <span class="tag warn">En attente : non utilisée</span>' : ''}` : '<span class="muted">Aucune : réponse directe</span>'}</td></tr>`)); } catch (err) { z.textContent = err.message; }
    };
    $('#compListe', el).onclick = async (e) => {
      const d = e.target.closest('button')?.dataset ?? {};
      try {
        if (d.voir) ouvrir(liste.find((c) => c.id === d.voir));
        if (d.actif) { await api('competence_activer', { id: d.actif, actif: !liste.find((c) => c.id === d.actif).actif }); await charger(); }
        if (d.retablir && confirm('Annuler vos changements sur cette compétence ?')) { await api('competence_retablir', { id: d.retablir }); await charger(); }
      } catch (err) { etat.textContent = err.message; }
    };
    await Promise.all([charger(), renderValidation(el, charger), renderRevue(el, charger)]);
  },

  async dash(el) {
    const s = await api('status');
    const auth = await fetch(`${cfg.supabaseUrl}/auth/v1/settings`, { headers: { apikey: cfg.supabaseKey } }).then((r) => r.json()).catch(() => ({}));
    const k = { ...s.keys, invites: auth?.external?.anonymous_users === true };
    const ready = k.invites && k.conversation;
    const sansIA = k.invites && !k.conversation;
    el.innerHTML = `<section class="card ${ready ? '' : 'alert'}"><h2>${ready ? 'Aura est en ligne' : sansIA ? 'Aura est en ligne, sans IA' : 'Aura n’est pas encore activée'}</h2>
      ${sansIA ? '<p>Les visiteurs reçoivent des réponses tirées des <strong>fiches vérifiées publiées</strong> et des outils intégrés (budget, lettre, fiche de cours, panne, résumé, page web), gratuitement. Publiez des fiches dans « Base de connaissances » pour enrichir les réponses. Ajoutez au moins la clé d’un service d’IA (Groq, Cloudflare…) pour activer l’IA.</p>' : ''}
      ${ready ? '<p>Les utilisateurs reçoivent des réponses de l’IA.</p>' : `<ol>${k.invites ? '' : '<li>Supabase → <strong>Authentication</strong> → <strong>Sign In / Providers</strong> → activez <strong>Allow anonymous sign-ins</strong> (accès sans inscription pour les visiteurs).</li>'}${k.conversation ? '' : '<li>Supabase → <strong>Edge Functions</strong> → <strong>Secrets</strong> → ajoutez une clé de conversation (par exemple <strong>GROQ_API_KEY</strong>).</li>'}</ol><p class="small muted">Rechargez cette page ensuite : ce tableau passe au vert.</p>`}
      ${table(['Service', 'Configuré', 'Rôle'], [
        `<tr><td>Connexion invitée</td><td>${yes(k.invites)}</td><td>Indispensable : accès des visiteurs sans inscription</td></tr>`,
        `<tr><td>Conversation (${esc((k.fournisseurs ?? []).join(', ') || 'aucun fournisseur')})</td><td>${yes(k.conversation)}</td><td>Réponses rédigées par l’IA (sinon : fiches vérifiées)</td></tr>`,
        `<tr><td>Recherche web (Brave ou Tavily)</td><td>${yes(k.recherche_web)}</td><td>Réponses sourcées sur l’actualité</td></tr>`,
        `<tr><td>Recherche par le sens (Voyage)</td><td>${yes(k.voyage)}</td><td>Retrouve une fiche même si les mots sont différents</td></tr>`,
        `<tr><td>CinetPay (Mobile Money)</td><td>${yes(k.cinetpay)}</td><td>Aura Premium, 2 000 FCFA / 30 jours</td></tr>`,
        `<tr><td>Lemon Squeezy (carte)</td><td>${yes(k.carte)}</td><td>Aura Premium, 2,99 € / mois</td></tr>`])}</section>
      <section class="card"><h2>Modèle Aura ${k.modele_secours ? '<span class="tag local">En secours</span>' : '<span class="tag warn">Pas encore envoyé</span>'}</h2>
        <p class="muted small">Le modèle propre d’Aura (un modèle ouvert, Mistral 7B, que vous avez entraîné sur la bibliothèque). Le mode d’emploi ci-dessous explique comment l’entraîner gratuitement. Il sert de roue de secours : il répond aux questions courantes quand tous les grands modèles sont indisponibles, jamais sur la santé, un danger, le droit ou l’argent.</p>
        <button type="button" class="btn" id="exportBiblio">Télécharger la bibliothèque pour l’entraînement</button> <span class="muted small" id="exportEtat"></span>
        ${modeEmploi}
        <div id="reserveZone"><p class="muted small">Chargement de la réserve…</p></div>
        <div id="essaiZone"></div>
        <h3>Envoyer un modèle entraîné</h3>
        <p class="muted small">Après l’entraînement sur Kaggle : déposez ici les deux fichiers du dossier « aura-lora ». Le modèle arrive <strong>en essai</strong> : celui en service ne change pas.</p>
        <form id="loraForm" class="stack">
          <label>Fichier de réglages (adapter_config.json) <input type="file" name="config" accept=".json,application/json" required></label>
          <label>Fichier du modèle, le plus lourd (adapter_model.safetensors) <input type="file" name="poids" accept=".safetensors" required></label>
          <label>Nom de la version <input name="nom" value="aura-v2" pattern="[a-z0-9][a-z0-9-]{2,39}" required></label>
          <button type="submit" class="btn primary">Envoyer en essai</button>
          <p class="muted small" id="loraEtat" role="status"></p>
        </form></section>
      <section class="card" id="santeCard"><h2>Santé du système</h2><p class="muted">Chargement…</p></section>
      <section class="card" id="copieCard"><h2>Sauvegarde</h2><p class="muted">Chargement…</p></section>
      <section class="card" id="afaireCard"></section>
      <div class="kpis"><div class="kpi"><span>Utilisateurs</span><strong>${fmt(s.users)}</strong></div><div class="kpi"><span>Dépense IA aujourd’hui</span><strong>${s.spent_today_usd.toFixed(2)} $</strong><small>≈ ${fmt(s.spent_today_usd * 600)} FCFA</small></div><div class="kpi"><span>Ventes du mois</span><strong>${fmt(s.revenue_month_xof)} F</strong></div><div class="kpi"><span>Fiches publiées</span><strong>${s.sources.published}</strong><small>${s.sources.draft} brouillon(s)</small></div></div>
      <section class="card"><h2>Qualité (14 derniers jours)</h2>${table(['Jour', 'Réponses', 'Échecs', 'Sourcées', 'Avec citation', 'Satisfaction', 'Durée habituelle', 'Coût'], s.quality.map((q) => `<tr><td>${esc(q.jour)}</td><td>${q.reponses}</td><td>${q.echecs}</td><td>${q.pct_sourcees ?? '—'} %</td><td>${q.pct_sourcees_avec_citation ?? '—'} %</td><td>${q.pct_satisfaction ?? '—'} % (${q.nb_avis})</td><td>${q.latence_mediane_ms ? (q.latence_mediane_ms / 1000).toFixed(1) + ' s' : '—'}</td><td>${Number(q.cout_total_usd ?? 0).toFixed(2)} $</td></tr>`))}</section>`;
    renderSante(el, false); renderSauvegarde(el); renderReserve(el); renderEssai(el);
    $('#copierKaggle', el).onclick = async () => {
      const champ = $('#cmdKaggle', el), dit = $('#kaggleEtat', el);
      try { await navigator.clipboard.writeText(champ.value); dit.textContent = 'Commande copiée.'; }
      catch { champ.focus(); champ.select(); dit.textContent = 'Copie refusée par le navigateur : la commande est sélectionnée, copiez-la à la main.'; }
    };
    $('#exportBiblio', el).onclick = async (e) => {
      const b = e.target, etat = $('#exportEtat', el);
      b.disabled = true; etat.textContent = 'Préparation…';
      try {
        const { lignes, reserve = 0 } = await api('export_entrainement');
        const blob = new Blob([lignes.map((l) => JSON.stringify(l)).join('\n') + '\n'], { type: 'application/x-ndjson' });
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'bibliotheque.jsonl' });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        etat.textContent = `${fmt(lignes.length)} passages téléchargés, dont ${fmt(reserve)} de la réserve d’apprentissage.`;
      } catch (err) { etat.textContent = err.message; }
      b.disabled = false;
    };
    $('#loraForm', el).onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, etat = $('#loraEtat', el), btn = f.querySelector('button');
      btn.disabled = true; etat.textContent = 'Lecture du fichier…';
      try {
        const poids = f.poids.files[0], config = await f.config.files[0].text();
        let octets; try { octets = await poids.arrayBuffer(); } catch { throw new Error('Le téléphone n’arrive pas à lire ce fichier. Téléchargez-le de nouveau depuis Kaggle, puis choisissez-le.'); }
        if (!octets.byteLength) throw new Error('Le fichier adapter_model.safetensors est vide : téléchargez-le de nouveau depuis Kaggle.');
        const empreinte = [...new Uint8Array(await crypto.subtle.digest('SHA-256', octets))].map((x) => x.toString(16).padStart(2, '0')).join('');
        const PAS = 512 * 1024, total = Math.ceil(octets.byteLength / PAS), mo = (octets.byteLength / 1048576).toFixed(1).replace('.', ',');
        const recus = new Set((await api('lora_etat', { empreinte })).recus); let faits = recus.size;
        const montrer = (t = '') => { etat.textContent = `Envoi : ${Math.round(faits / total * 100)} % de ${mo} Mo. Gardez cette page ouverte.${t}`; };
        montrer();
        for (let n = 0; n < total; n++) {
          if (recus.has(n)) continue;
          for (let essai = 1; ; essai++) {
            const d = new FormData(); d.append('action', 'lora_morceau'); d.append('empreinte', empreinte); d.append('n', n); d.append('morceau', new Blob([octets.slice(n * PAS, (n + 1) * PAS)]), 'm');
            const { error } = await db.functions.invoke('aura-admin', { body: d });
            if (!error) break;
            const msg = await error.context?.json?.().then((x) => x.error).catch(() => null);
            if (msg && error.context?.status < 500) throw new Error(msg);
            if (essai === 5) throw new Error(`Réseau trop instable : ${Math.round(faits / total * 100)} % déjà reçus. Touchez de nouveau le bouton, l’envoi reprendra où il s’est arrêté.`);
            montrer(` Connexion coupée, nouvel essai (${essai})…`); await new Promise((ok) => setTimeout(ok, essai * 1500));
          }
          faits++; montrer();
        }
        etat.textContent = 'Fichier reçu. Aura l’envoie à Cloudflare et le teste… (une minute environ)';
        const r = await api('lora_publier', { empreinte, total, config, nom: f.nom.value });
        etat.innerHTML = `✅ Modèle envoyé (<strong>${esc(r.nom)}</strong>). ${r.essai ? `Réponse d’essai : « ${esc(r.essai)} ».<br>Il est en essai. Lancez son examen ci-dessus.` : '<br>Il est gardé en essai, mais pas encore testé : la réserve gratuite du jour est vide. Lancez son examen demain.'}`;
        await renderEssai(el);
      } catch (err) { etat.textContent = `❌ ${err.message}`; }
      btn.disabled = false;
    };
  },

  async kb(el) {
    const list = await api('sources_list');
    el.innerHTML = `<section class="card"><div class="row-between"><h2>Base de connaissances vérifiée</h2><div class="row-gap"><button class="btn" id="importDoc">Importer des documents</button><button class="btn primary" id="newSrc">+ Nouvelle fiche</button></div></div>
      <div id="importBox" class="card" hidden><h3>Apprendre à Aura avec vos documents</h3>
        <p class="muted small">PDF (200 Mo maximum, texte lu dans votre navigateur), Word (.docx), texte, Markdown, CSV ou HTML (8 Mo maximum). Le texte est extrait puis découpé en passages qu’Aura retrouve pour répondre, en citant le document. Par défaut, chaque document devient une fiche <strong>brouillon</strong> : relisez-la, complétez la source, puis publiez-la.</p>
        <div class="grid2"><div class="field"><label for="imp_files">Fichiers</label><input id="imp_files" type="file" multiple accept=".pdf,.docx,.txt,.md,.csv,.html,.htm,.json"></div>
        <div class="field"><label for="imp_pub">Éditeur de la source (facultatif)</label><input id="imp_pub" class="input" maxlength="160" placeholder="Ex. : Ministère de l’Éducation nationale"></div>
        <div class="field"><label for="imp_lic">Droit d’utilisation (obligatoire)</label><select id="imp_lic" class="select" required><option value="">— Choisir —</option><option value="mien">Mon propre document</option><option value="officiel">Document officiel public (ministère, institution)</option><option value="domaine_public">Domaine public (Gallica, Gutenberg, Wikisource…)</option><option value="cc">Licence ouverte (Creative Commons CC BY, CC BY-SA)</option><option value="autorisation">Diffusion autorisée par l’ayant droit</option></select><p class="small muted">Importez uniquement des documents que vous avez le droit de diffuser. PDF jusqu’à 200 Mo, autres formats jusqu’à 8 Mo.</p></div>
        <div class="field"><label for="imp_url">Adresse de la source (facultatif, https)</label><input id="imp_url" class="input" maxlength="500" placeholder="https://…"></div>
        <div class="field"><label for="imp_cat">Catégorie</label><select id="imp_cat" class="select">${Object.entries(CATS).map(([k, l]) => `<option value="${k}" ${k === 'autre' ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <label class="switch"><span><strong>Publier directement</strong><br><span class="s">Seulement pour des documents que vous avez déjà vérifiés.</span></span><input id="imp_direct" type="checkbox"></label></div>
        <button class="btn primary" id="imp_go" type="button">Importer</button><p id="imp_msg" class="small" aria-live="polite"></p></div>
      <p class="muted small">Aura n’utilise que les fiches <strong>publiées</strong>, de confiance ≥ 3, non expirées. Chaque fiche doit citer sa source officielle et sa date de vérification.</p>
      <div class="row-gap" style="margin:8px 0"><label class="sr-only" for="kb_q">Rechercher</label><input id="kb_q" class="input" style="max-width:280px" placeholder="Rechercher un titre…" value="${esc(kbFilter.q)}">
        <label class="sr-only" for="kb_st">Statut</label><select id="kb_st" class="select" style="width:auto">${[['', 'Tous les statuts'], ['draft', `Brouillons (${list.filter((x) => x.status === 'draft').length})`], ['published', 'Publiées'], ['retired', 'Retirées']].map(([v, l]) => `<option value="${v}" ${kbFilter.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <span class="muted small">${list.length} fiches au total</span></div>
      ${table(['Titre', 'Catégorie', 'Confiance', 'Statut', 'Vérifiée le', 'Expire', ''], list.filter((x) => (!kbFilter.st || x.status === kbFilter.st) && (!kbFilter.q || `${x.title} ${x.publisher}`.toLowerCase().includes(kbFilter.q.toLowerCase()))).slice(0, 200).map((s) => `<tr><td>${esc(s.title)}<br><span class="muted small">${esc(s.publisher)}</span></td><td>${CATS[s.category]}</td><td>${s.trust_level}/5</td><td>${STATUS[s.status]}</td><td>${dt(s.reviewed_at)}</td><td>${s.valid_until ?? '—'}</td><td><button class="btn small" data-edit="${s.id}">Modifier</button></td></tr>`))}</section>`;
    $('#kb_q').oninput = (e) => { kbFilter.q = e.target.value; clearTimeout(kbFilter.t); kbFilter.t = setTimeout(() => { const pos = e.target.selectionStart; this.kb(el).then(() => { const i = $('#kb_q'); i.focus(); i.setSelectionRange(pos, pos); }); }, 250); };
    $('#kb_st').onchange = (e) => { kbFilter.st = e.target.value; this.kb(el); };
    $('#newSrc').onclick = () => sourceForm(el, null);
    $('#importDoc').onclick = () => { $('#importBox').hidden = !$('#importBox').hidden; };
    $('#imp_go').onclick = async () => {
      const files = [...$('#imp_files').files];
      if (!$('#imp_lic').value) { $('#imp_msg').textContent = 'Indiquez le droit d’utilisation du document avant d’importer.'; toast('Indiquez le droit d’utilisation.', true); return; }
      // « HTTPS:// » ou « https:// » : le protocole est remis en minuscules ; seule une adresse https valide est acceptée.
      const impUrl = $('#imp_url').value.trim().replace(/^https:\/\//i, 'https://');
      let urlOk = !impUrl;
      try { urlOk ||= new URL(impUrl).protocol === 'https:' && /\./.test(new URL(impUrl).hostname); } catch { urlOk = false; }
      if (!urlOk) { $('#imp_msg').textContent = 'L’adresse de la source doit être une adresse https complète, par exemple https://www.exemple.org'; toast('Adresse de la source invalide.', true); return; }
      if (!files.length) return toast('Choisissez au moins un fichier.', true);
      const msg = $('#imp_msg'); let done = 0, fiches = 0, chunks = 0; const errors = [];
      $('#imp_go').disabled = true;
      for (const f of files) {
        msg.textContent = `Import de « ${f.name} » (${done + 1}/${files.length})…`;
        const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
        if (f.size > (isPdf ? 200 : 8) * 1024 * 1024) { errors.push(`${f.name} : plus de ${isPdf ? 200 : 8} Mo`); done++; continue; }
        try {
          let bytes = new Uint8Array(await f.arrayBuffer());
          let name = f.name, mime = f.type;
          // PDF : le texte est extrait ici, dans le navigateur ; seul le texte (bien plus léger) est envoyé au serveur.
          if (isPdf) {
            msg.textContent = `Lecture de « ${f.name} »… (les gros livres peuvent prendre une minute)`;
            const pdf = await getDocumentProxy(bytes);
            const { text } = await extractText(pdf, { mergePages: false });
            const pages = text.map((t, i) => `[Page ${i + 1}]\n${String(t).replace(/[ \t]+\n/g, '\n').trim()}`).filter((t) => t.length > 12);
            const lisible = pages.join('').replace(/\[Page \d+\]|\s/g, '').length;
            if (lisible < 40) { errors.push(`${f.name} : ce PDF ne contient pas de texte lisible (${text.length} pages d’images, livre scanné). Passez-le d’abord dans un outil de reconnaissance de texte (OCR), puis importez le PDF obtenu.`); done++; continue; }
            bytes = new TextEncoder().encode(pages.join('\n\n'));
            name = f.name.replace(/\.pdf$/i, '') + '.txt'; mime = 'text/plain';
            if (bytes.length > 8 * 1024 * 1024) { errors.push(`${f.name} : texte trop long (plus de 8 Mo de texte)`); done++; continue; }
          }
          let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          const r = await api('doc_import', { name, mime, data: btoa(bin), publish: $('#imp_direct').checked, publisher: $('#imp_pub').value.trim(), category: $('#imp_cat').value, license: $('#imp_lic').value, source_url: impUrl });
          fiches += r.fiches; chunks += r.chunks;
        } catch (err) { errors.push(`${f.name} : ${err.message}`); }
        done++;
      }
      $('#imp_go').disabled = false;
      toast(`${fiches} fiche(s) créée(s), ${chunks} passage(s) indexé(s)${errors.length ? ` · ${errors.length} erreur(s)` : ''}.`, errors.length > 0);
      if (errors.length) msg.textContent = errors.join(' · '); else go('kb');
    };
    el.onclick = async (e) => { const b = e.target.closest('[data-edit]'); if (b) sourceForm(el, await api('source_get', { id: b.dataset.edit })); };
  },

  async modeles(el) {
    el.innerHTML = '<div id="ligne"></div><div id="serveur"></div>';
    await Promise.all([VIEWS.ligne($('#ligne')), VIEWS.serveur($('#serveur'))]);
  },
  /** Modèles du sélecteur du site : ordre, noms, activation, essai réel et ajout depuis les catalogues lus en direct. */
  async ligne(el) {
    let { modeles, enregistre_le: date, catalogue, services } = await api('modeles_ligne_lire');
    const CLES = { groq: 'GROQ_API_KEY', cerebras: 'CEREBRAS_API_KEY', sambanova: 'SAMBANOVA_API_KEY', nvidia: 'NVIDIA_API_KEY', openrouter: 'OPENROUTER_API_KEY', huggingface: 'HF_API_KEY', cloudflare: 'CLOUDFLARE_API_TOKEN', gemini: 'GEMINI_API_KEY' };
    const service = (id) => services.find((x) => x.id === id) ?? { nom: id };
    const pret = (m) => service(m.fournisseur).pret;
    const publie = (m) => catalogue.find((c) => c.fournisseur === m.fournisseur && c.modele === m.modele);
    const etat = (m) => {
      const c = publie(m), p = [];
      p.push(pret(m) ? (m.actif ? '<span class="pill ok">Visible sur le site</span>' : '<span class="pill">Masqué</span>') : `<span class="pill bad">Clé manquante : ${esc(CLES[m.fournisseur] ?? '')}</span>`);
      if (service(m.fournisseur).lu && !c) p.push('<span class="pill bad">Absent du catalogue</span>');
      p.push(`<span class="pill">${(c?.gratuit ?? !m.payant) ? 'Gratuit' : 'Payant'}</span>`);
      return p.join(' ');
    };
    const modifie = () => { $('#ligneEtat').textContent = 'Modifications non enregistrées.'; };
    const peindre = () => {
      const ouverts = new Set([...document.querySelectorAll('#ligneListe details[open]')].map((d) => d.dataset.id));
      $('#ligneListe').innerHTML = modeles.map((m, i) => `<div class="val" data-i="${i}"><strong>${esc(m.nom)}</strong>
        <p class="small">${etat(m)}</p><p class="small muted">${esc(service(m.fournisseur).nom)} · ${esc(m.modele)}</p>
        <p class="small" aria-live="polite">${m.essai ? `${m.essai.ok ? `<span class="pill ok">Répond</span> en ${(m.essai.ms / 1000).toFixed(1).replace('.', ',')} s` : '<span class="pill bad">Ne répond pas</span>'} · ${dt(m.essai.le)}<br><span class="muted">${esc(m.essai.detail ?? '')}</span>` : '<span class="muted">Pas encore testé.</span>'}</p>
        <div class="ligne-actions"><button type="button" class="btn small" data-a="actif" aria-label="${m.actif ? 'Désactiver' : 'Activer'} ${esc(m.nom)}">${m.actif ? 'Désactiver' : 'Activer'}</button><button type="button" class="btn small" data-a="essai" ${pret(m) ? '' : 'disabled'}>Tester</button><button type="button" class="btn small" data-a="retirer" aria-label="Retirer ${esc(m.nom)}">Retirer</button></div>
        <details data-id="${esc(m.id)}" ${ouverts.has(m.id) ? 'open' : ''}><summary>Nom, description et ordre</summary>
        <div class="grid2"><div class="field"><label for="ln${i}">Nom affiché</label><input id="ln${i}" class="input" data-f="nom" maxlength="60" value="${esc(m.nom)}"></div>
        <div class="field"><label for="ld${i}">Description courte</label><input id="ld${i}" class="input" data-f="description" maxlength="120" value="${esc(m.description)}"></div></div>
        <label class="val-lu small"><input type="checkbox" data-f="reflexion" ${m.reflexion ? 'checked' : ''}> Réflexion longue (plus lent, plus travaillé)</label>
        <div class="row-gap"><button type="button" class="btn small" data-a="monter" ${i ? '' : 'disabled'}>Monter</button><button type="button" class="btn small" data-a="descendre" ${i < modeles.length - 1 ? '' : 'disabled'}>Descendre</button></div></details></div>`).join('');
    };
    const chercher = () => {
      const q = $('#ligneQ').value.trim().toLowerCase(), libres = $('#ligneGratuits').checked;
      const l = catalogue.map((c, i) => ({ ...c, i })).filter((c) => !modeles.some((m) => m.fournisseur === c.fournisseur && m.modele === c.modele) && (!libres || c.gratuit !== false) && `${c.nom} ${c.modele}`.toLowerCase().includes(q));
      $('#ligneCat').innerHTML = `<p class="small muted">${l.length} modèle(s)${l.length > 30 ? ', les 30 premiers sont affichés' : ''}.</p>${l.slice(0, 30).map((c) => `<div class="val row-between"><span><strong>${esc(c.nom)}</strong><br><span class="small muted">${esc(service(c.fournisseur).nom)} · ${esc(c.modele)} · ${c.gratuit === null ? 'selon votre offre' : c.gratuit ? 'gratuit' : 'payant'}</span></span><button type="button" class="btn small" data-ajout="${c.i}">Ajouter</button></div>`).join('')}`;
    };
    el.innerHTML = `<section class="card"><div class="row-between"><h2>Modèles proposés sur le site</h2><button type="button" class="btn" id="ligneActu">Actualiser</button></div>
      <p class="muted small">Cette liste remplit le bouton « Modèle » du site, sous « Auto ». Seuls les modèles activés dont la clé est en place sont visibles. Terminez toujours par « Enregistrer la liste ». « Tester » pose une vraie question au modèle. « Actualiser » relit les catalogues des services.</p>
      <div id="ligneListe"></div>
      <div class="val-barre"><p id="ligneEtat" class="small" aria-live="polite">${date ? `Enregistré le ${dt(date)}.` : 'Liste de départ, jamais modifiée.'}</p><button type="button" class="btn primary" id="ligneOk">Enregistrer la liste</button></div></section>
      <section class="card"><h2>Ajouter un modèle</h2><div class="field"><label for="ligneQ">Chercher dans les catalogues</label><input id="ligneQ" class="input" type="search" placeholder="Nemotron, Gemma, GLM…"></div>
      <label class="small"><input type="checkbox" id="ligneGratuits" checked> Sans les modèles payants</label><div id="ligneCat"></div></section>`;
    peindre(); chercher();
    const enregistrer = async () => {
      const paye = modeles.filter((m) => m.actif && m.payant);
      if (paye.length && !confirm(`${paye.map((m) => m.nom).join(', ')} : modèle payant. Chaque question des utilisateurs sera facturée sur votre compte chez le fournisseur. Continuer ?`)) return;
      await api('modeles_ligne_enregistrer', { modeles, accepte_payant: paye.length > 0 });
      $('#ligneEtat').textContent = 'Enregistré. Visible sur le site dans la minute.'; toast('Liste enregistrée.');
    };
    $('#ligneOk').onclick = () => enregistrer().catch((err) => toast(err.message, true));
    $('#ligneActu').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        ({ catalogue, services } = await api('modeles_ligne_lire'));
        for (const m of modeles) { const c = publie(m); if (c && c.gratuit !== null && c.gratuit === m.payant) { m.payant = !c.gratuit; if (m.payant) m.actif = false; modifie(); } }
        peindre(); chercher(); toast('Catalogues relus.');
      } catch (err) { toast(err.message, true); }
      b.disabled = false;
    };
    $('#ligneQ').oninput = $('#ligneGratuits').onchange = chercher;
    $('#ligneListe').onchange = (e) => {
      const f = e.target.dataset.f; if (!f) return;
      const m = modeles[e.target.closest('[data-i]').dataset.i];
      m[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim(); modifie(); peindre();
    };
    $('#ligneListe').onclick = async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const i = Number(b.closest('[data-i]').dataset.i), m = modeles[i], a = b.dataset.a;
      if (a === 'essai') {
        b.disabled = true; b.textContent = 'Essai en cours…';
        try { m.essai = (await api('modele_ligne_essai', { fournisseur: m.fournisseur, modele: m.modele })).essai; } catch (err) { toast(err.message, true); }
      } else if (a === 'actif') m.actif = !m.actif;
      else if (a === 'retirer') modeles.splice(i, 1);
      else { modeles.splice(i, 1); modeles.splice(a === 'monter' ? i - 1 : i + 1, 0, m); }
      modifie(); peindre(); chercher();
    };
    $('#ligneCat').onclick = (e) => {
      const b = e.target.closest('[data-ajout]'); if (!b) return;
      if (modeles.length >= 20) return toast('Vingt modèles au maximum.', true);
      const c = catalogue[b.dataset.ajout], base = c.modele.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^[-.]+/, '').slice(0, 54);
      let id = base; for (let n = 2; modeles.some((m) => m.id === id); n++) id = `${base}-${n}`;
      modeles.push({ id, nom: c.nom.replace(/^.*?: /, '').replace(/ *\(free\)/, '').slice(0, 60), description: 'Usage général', fournisseur: c.fournisseur, modele: c.modele, note: c.fournisseur === 'openrouter' && c.gratuit ? 'N’écrivez rien de personnel : ce modèle gratuit peut enregistrer les questions.' : '', reflexion: false, payant: c.gratuit === false, actif: false });
      modifie(); peindre(); chercher(); toast('Ajouté en bas de la liste. Testez-le, puis appuyez sur « Activer ».');
    };
  },
  async serveur(el) {
    const [srv, { models, server, on_server: orphans }] = await Promise.all([api('llm_server_get'), api('models_list')]);
    const gb = (b) => (b ? `${(b / 1e9).toFixed(1).replace('.', ',')} Go` : '—');
    const SUGG = [['qwen2.5:7b', 'Aura Pro', '≈ 4,7 Go · très bon en français, recommandé'], ['mistral', 'Aura Mistral', '≈ 4,1 Go · conçu en France'], ['llama3.1:8b', 'Aura Llama', '≈ 4,9 Go · polyvalent'], ['gemma2:9b', 'Aura Gemma', '≈ 5,4 Go · rédaction soignée'], ['qwen2.5:3b', 'Aura Rapide', '≈ 1,9 Go · rapide, pour petit serveur']];
    const statut = (m) => (m.status === 'pret' ? '<span class="pill ok">Prêt</span>' : m.status === 'erreur' ? `<span class="pill bad" title="${esc(m.last_error ?? '')}">Erreur</span>` : `<span class="pill">Téléchargement ${Math.round(m.progress * 100)} %</span>`);
    el.innerHTML = `<section class="card"><h2>Serveur de modèles</h2>
      <p class="muted small">Vos modèles d’IA tournent sur <strong>votre</strong> serveur (logiciel libre Ollama), pas chez les utilisateurs. Vous seul téléchargez, activez ou supprimez les modèles ; les utilisateurs ne font que choisir parmi ceux que vous activez. Le mot de passe d’accès n’est jamais renvoyé ni montré.</p>
      <p>${srv.configured ? (srv.reachable ? `<span class="pill ok">Connecté</span> Ollama ${esc(srv.version ?? '')}` : '<span class="pill bad">Injoignable</span> Vérifiez que l’ordinateur serveur est allumé et le tunnel actif.') : '<span class="pill">Non configuré</span>'}</p>
      <form id="srvForm" class="grid2"><div class="field"><label for="srv_url">Adresse du serveur (https)</label><input id="srv_url" class="input" required placeholder="https://modeles.mondomaine.com" value="${esc(srv.url)}"></div>
      <div class="field"><label for="srv_tok">Mot de passe d’accès ${srv.has_token ? '(déjà enregistré : laissez vide pour le garder)' : '(facultatif)'}</label><input id="srv_tok" class="input" type="password" autocomplete="new-password"></div>
      <button class="btn primary" type="submit">Enregistrer et tester</button></form></section>

      <section class="card"><h2>Catalogue proposé aux utilisateurs</h2>
      <p class="muted small">Un modèle « Prêt » et « Proposé » apparaît dans l’application comme une option (sous le nom affiché). Les utilisateurs ne voient ni le nom technique, ni la taille, ni le serveur.</p>
      ${table(['Nom affiché', 'Description', 'Modèle', 'Taille', 'État', 'Proposé', 'Ordre', ''], models.map((m) => `<tr data-id="${m.id}"><td><input class="input small" data-f="label" maxlength="60" value="${esc(m.label)}"></td><td><input class="input small" data-f="description" maxlength="200" value="${esc(m.description)}"></td><td class="small">${esc(m.tag)}</td><td>${gb(m.size_bytes)}</td><td>${statut(m)}</td><td><input type="checkbox" data-f="enabled" ${m.enabled ? 'checked' : ''} ${m.status !== 'pret' ? 'disabled' : ''} aria-label="Proposer ce modèle"></td><td><input class="input small" type="number" min="0" max="99" data-f="sort_order" value="${m.sort_order}" style="width:64px"></td><td class="row-gap"><button class="btn small" data-save>Enregistrer</button>${m.status !== 'pret' ? '<button class="btn small" data-resume>Reprendre</button>' : ''}<button class="btn small danger" data-del>Supprimer</button></td></tr>`))}
      ${orphans.length ? `<p class="small muted">Déjà présents sur le serveur mais pas au catalogue : ${orphans.map((o) => `<button class="btn small" data-adopt="${esc(o.name)}">Ajouter ${esc(o.name)}</button>`).join(' ')}</p>` : ''}
      </section>

      <section class="card"><h2>Télécharger un modèle sur votre serveur</h2>
      <p class="muted small">Le téléchargement se fait sur votre serveur, une seule fois. Gardez cette page ouverte pendant le téléchargement (quelques minutes à une heure selon la taille et la connexion du serveur).</p>
      <div class="row-gap">${SUGG.map(([t, l, d]) => `<button type="button" class="btn small" data-sugg="${t}" data-label="${l}" title="${d}">${l} · ${t}</button>`).join('')}</div>
      <form id="pullForm" class="grid2" style="margin-top:12px"><div class="field"><label for="p_tag">Nom technique du modèle (catalogue Ollama)</label><input id="p_tag" class="input" required placeholder="qwen2.5:7b"></div>
      <div class="field"><label for="p_label">Nom affiché aux utilisateurs</label><input id="p_label" class="input" maxlength="60" placeholder="Aura Pro"></div>
      <div class="field"><label for="p_desc">Description courte</label><input id="p_desc" class="input" maxlength="200" placeholder="Réponses détaillées et raisonnées"></div>
      <button class="btn primary" type="submit" ${server.reachable ? '' : 'disabled'}>Télécharger sur le serveur</button></form>
      <progress id="pullBar" max="1" value="0" hidden style="width:100%"></progress><p id="pullMsg" class="small" aria-live="polite"></p></section>`;

    $('#srvForm').onsubmit = async (e) => {
      e.preventDefault();
      try { const r = await api('llm_server_save', { url: $('#srv_url').value.trim(), token: $('#srv_tok').value }); toast(r.reachable ? `Serveur connecté (Ollama ${r.version}).` : 'Adresse enregistrée, mais le serveur ne répond pas.', !r.reachable); go('modeles'); } catch (err) { toast(err.message, true); }
    };
    const pull = async (tag, label, description) => {
      const bar = $('#pullBar'), msg = $('#pullMsg'); bar.hidden = false;
      for (let i = 0; i < 200; i++) {
        msg.textContent = `Téléchargement de ${tag} sur le serveur…`;
        let r;
        try { r = await api('model_pull', { tag, label: label || undefined, description: description || undefined }); } catch (err) { msg.textContent = `Erreur : ${err.message}`; toast(err.message, true); return go('modeles'); }
        bar.value = r.progress; msg.textContent = `Téléchargement de ${tag} : ${Math.round(r.progress * 100)} %`;
        if (r.done) { toast(`${tag} est prêt. Cochez « Proposé » pour l’offrir aux utilisateurs.`); return go('modeles'); }
      }
    };
    el.querySelectorAll('[data-sugg]').forEach((b) => { b.onclick = () => { $('#p_tag').value = b.dataset.sugg; $('#p_label').value = b.dataset.label; $('#p_desc').value = b.title.split('·').slice(1).join('·').trim(); }; });
    $('#pullForm').onsubmit = (e) => { e.preventDefault(); pull($('#p_tag').value.trim().toLowerCase(), $('#p_label').value.trim(), $('#p_desc').value.trim()); };
    el.querySelectorAll('[data-adopt]').forEach((b) => { b.onclick = () => pull(b.dataset.adopt, b.dataset.adopt, ''); });
    el.querySelectorAll('tr[data-id]').forEach((tr) => {
      const m = models.find((x) => x.id === tr.dataset.id);
      const val = (f) => tr.querySelector(`[data-f="${f}"]`);
      tr.querySelector('[data-save]').onclick = async () => {
        try { await api('model_save', { model: { id: m.id, label: val('label').value.trim(), description: val('description').value.trim(), enabled: val('enabled').checked, sort_order: Number(val('sort_order').value) } }); toast('Modèle enregistré. Visible par les utilisateurs au prochain chargement de l’application.'); go('modeles'); } catch (err) { toast(err.message, true); }
      };
      tr.querySelector('[data-resume]')?.addEventListener('click', () => pull(m.tag));
      tr.querySelector('[data-del]').onclick = async () => {
        if (!confirm(`Supprimer « ${m.label} » du catalogue ET du serveur ? Les utilisateurs ne pourront plus le choisir.`)) return;
        try { await api('model_delete', { id: m.id, confirm: m.tag }); toast('Modèle supprimé.'); go('modeles'); } catch (err) { toast(err.message, true); }
      };
    });
  },

  async veille(el) {
    const { feeds, recent } = await api('feeds_list');
    const pub = new Map(feeds.map((f) => [f.id, f.publisher])), par = new Map();
    for (const f of feeds) { const g = f.theme || 'Actualité générale et par région'; par.set(g, [...(par.get(g) ?? []), f]); }
    const groupes = [...par].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'fr'));
    el.innerHTML = `<section class="card"><div class="row-between"><h2>Sources d’actualité</h2><button class="btn primary" id="runVeille">Lire maintenant</button></div>
      <p class="muted small">Aura relit chaque source environ toutes les demi-heures. Une nouvelle est « recoupée » quand au moins deux médias différents la donnent. N’ajoutez que des sources reconnues.</p>
      <p><b>${feeds.filter((f) => f.enabled).length}</b> sources suivies${feeds.some((f) => f.enabled && f.last_error) ? ` · <b>${feeds.filter((f) => f.enabled && f.last_error).length}</b> avec un souci` : ' · toutes lisibles'}</p>
      ${groupes.map(([g, l]) => { const souci = l.filter((f) => f.enabled && f.last_error).length; return `<details class="mode-emploi"><summary>${esc(g)} (${l.length})${souci ? ` · ${souci} avec un souci` : ''}</summary>${table(['Source', 'État', '', 'Pays', 'Fiabilité', 'Nouvelles gardées', 'Dernière lecture'], l.map((f) => `<tr><td><strong>${esc(f.label)}</strong>${f.official ? '<br><span class="muted small">Source officielle</span>' : ''}</td><td>${!f.enabled ? '<span class="tag">Arrêtée</span>' : f.last_error ? `<span class="tag warn">${esc(erreurFil(f.last_error))}</span>` : f.last_fetched_at ? '<span class="tag local">Tout va bien</span>' : '<span class="tag">En attente</span>'}</td><td><button class="btn small" data-feed="${f.id}">Modifier</button></td><td>${esc(nomPays(f.country))}</td><td>${f.trust} sur 5</td><td>${fmt(f.articles)}</td><td>${f.last_fetched_at ? dt(f.last_fetched_at) : 'Pas encore'}</td></tr>`))}</details>`; }).join('')}</section>
      <form id="feedForm" class="card"><h2 id="feedTitle">Ajouter une source</h2><input type="hidden" id="fd_id"><div class="grid2">
      <div class="field"><label for="fd_pub">Média ou organisme</label><input id="fd_pub" class="input" required maxlength="120" placeholder="Agence Ivoirienne de Presse"></div>
      <div class="field"><label for="fd_label">Nom du fil</label><input id="fd_label" class="input" required maxlength="120" placeholder="AIP — Économie"></div>
      <div class="field"><label for="fd_url">Adresse du fil d’actualité (elle commence par https)</label><input id="fd_url" class="input" type="url" required placeholder="https://…/feed/"></div>
      <div class="field"><label for="fd_country">Pays, en deux lettres (CI : Côte d’Ivoire, FR : France)</label><input id="fd_country" class="input" maxlength="3" value="CI"></div>
      <div class="field"><label for="fd_trust">Fiabilité</label><select id="fd_trust" class="select"><option value="5">5 — officielle ou agence de référence</option><option value="4" selected>4 — média reconnu</option><option value="3">3 — média sérieux</option><option value="2">2 — à surveiller</option><option value="1">1 — peu fiable</option></select></div>
      <label class="switch"><span>Source officielle</span><input id="fd_official" type="checkbox"></label>
      <label class="switch"><span>Activée</span><input id="fd_enabled" type="checkbox" checked></label></div>
      <div class="row-gap"><button class="btn primary" type="submit">Enregistrer</button><button class="btn danger" type="button" id="fd_delete" hidden>Supprimer</button></div></form>
      <section class="card"><h2>Dernières nouvelles lues</h2>${table(['Date', 'Titre', 'Source', 'Vérification'], recent.map((r) => `<tr><td>${dt(r.published_at)}</td><td><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a></td><td>${esc(pub.get(r.feed_id) ?? '')}</td><td>${r.corroboration >= 2 ? `<span class="tag local">Recoupée (${r.corroboration})</span>` : '<span class="tag">Source unique</span>'}</td></tr>`))}</section>`;
    $('#runVeille').onclick = async (e) => { e.target.disabled = true; try { const r = await api('veille_run'); toast(`Lecture terminée : ${r.feeds} sources lues, ${r.errors} avec un souci.`); go('veille'); } catch (err) { toast(err.message, true); e.target.disabled = false; } };
    el.onclick = (e) => {
      const b = e.target.closest('[data-feed]'); if (!b) return;
      const f = feeds.find((x) => x.id === b.dataset.feed);
      $('#feedTitle').textContent = 'Modifier la source'; $('#fd_id').value = f.id; $('#fd_pub').value = f.publisher; $('#fd_label').value = f.label; $('#fd_url').value = f.url;
      $('#fd_country').value = f.country; $('#fd_trust').value = String(f.trust); $('#fd_official').checked = f.official; $('#fd_enabled').checked = f.enabled; $('#fd_delete').hidden = false;
      $('#feedForm').scrollIntoView({ behavior: 'smooth' });
    };
    $('#fd_delete').onclick = async () => { if (!confirm('Supprimer cette source et ses articles ?')) return; await api('feed_delete', { id: $('#fd_id').value }); toast('Source supprimée.'); go('veille'); };
    $('#feedForm').onsubmit = async (e) => {
      e.preventDefault();
      const feed = { id: $('#fd_id').value || null, publisher: $('#fd_pub').value, label: $('#fd_label').value, url: $('#fd_url').value.trim(), country: $('#fd_country').value.trim() || 'CI', trust: Number($('#fd_trust').value), official: $('#fd_official').checked, enabled: $('#fd_enabled').checked };
      try { await api('feed_save', { feed }); toast('Source enregistrée. Elle sera relevée au prochain passage.'); go('veille'); } catch (err) { toast(err.message, true); }
    };
  },

  async plans(el) {
    const plans = await api('plans_list');
    el.innerHTML = `<section class="card"><h2>Offres et prix</h2><p class="muted small">Prix TTC en FCFA, multiples de 5. Les modifications s’appliquent immédiatement dans l’application.</p>
      <div class="plan-grid">${plans.map((p) => planCard(p)).join('')}${planCard({ code: '', name: '', kind: 'pack', price_xof: 1000, credits: 25, period_days: 60, active: false, sort_order: plans.length + 1 }, true)}</div></section>`;
    el.onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      const plan = { code: f.code.value.trim(), name: f.pname.value.trim(), kind: f.kind.value, price_xof: Number(f.price.value), credits: Number(f.credits.value), period_days: Number(f.days.value), active: f.active.checked, sort_order: Number(f.sort.value) };
      try { await api('plan_save', { plan }); toast('Offre enregistrée.'); go('plans'); } catch (err) { toast(err.message, true); }
    };
  },

  async settings(el) {
    const [{ values: v }, q] = await Promise.all([api('settings_get'), api('quotas_lire')]);
    const NIV = { ok: ['ok', 'Tout va bien'], attention: ['', 'Bientôt atteinte'], atteint: ['bad', 'Atteinte'] };
    el.innerHTML = `<form id="setForm" class="card"><h2>Réglages d’Aura</h2><p class="muted small">Appliqués dans la minute, sans rien réinstaller.</p>
      <div class="grid2">
      <div class="field"><label for="s_rate">Questions maximum par minute et par personne</label><input id="s_rate" class="input" type="number" min="3" max="60" value="${q.minute}"></div>
      <label class="switch"><span><strong>Recherche web</strong><br><span class="s">Laissez-la activée : éteinte, Aura ne cherche plus rien sur Internet (seulement ses fiches, Wikipédia et l'actualité).</span></span><input id="s_web" type="checkbox" ${v.web_search !== false ? 'checked' : ''}></label>
      </div>
      <h3>Comportement d’Aura</h3>
      <div class="grid2"><div class="field"><label for="s_crea">Créativité</label><select id="s_crea" class="select">${[['precise', 'Précise : faits et exactitude'], ['equilibree', 'Équilibrée (conseillé)'], ['creative', 'Créative : idées et récits']].map(([k, n]) => `<option value="${k}" ${(v.comportement?.creativite ?? 'equilibree') === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="help">Santé, démarches et code restent toujours précis.</span></div>
      <div class="field"><label for="s_long">Longueur des réponses</label><select id="s_long" class="select">${[['courte', 'Courte : économise les quotas'], ['normale', 'Normale (conseillé)'], ['detaillee', 'Détaillée : utilise plus de quotas']].map(([k, n]) => `<option value="${k}" ${(v.comportement?.longueur ?? 'normale') === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="help">Une réponse n’est jamais coupée au milieu.</span></div></div>
      <div class="field"><label for="s_cons">Consignes de fond</label><textarea id="s_cons" class="textarea" rows="4" maxlength="800" placeholder="Ex. : Termine par une question utile quand la demande est vague.">${esc(v.comportement?.consignes ?? '')}</textarea><span class="help">Aura les suit dans toutes les conversations. Elle garde ses règles de sécurité et répond dans la langue de chacun. Laissez vide pour son comportement habituel.</span></div>
      <h3>Quota de chaque personne</h3>
      <p class="muted small">Chacun a sa part : une seule personne ne peut pas tout utiliser. Elle est prévenue quand il lui reste 20 %, et son compteur repart à minuit (temps universel). ${q.email ? 'Vous recevez un e-mail quand un service atteint 80 % de la limite du site.' : 'E-mail non réglé : surveillez les alertes ici.'} Votre compte administrateur n’a pas de limite.</p>
      <div id="s_quotas">${q.consommation.map((c) => `<fieldset class="quota" data-type="${esc(c.type)}"><legend>${esc(c.nom)} <span class="pill ${NIV[c.niveau][0]}">${NIV[c.niveau][1]}</span></legend>
        <progress max="${c.limites.site}" value="${c.total}" aria-label="${esc(c.nom)} : ${c.total} sur ${c.limites.site}"></progress>
        <p class="small">Aujourd’hui : <b>${fmt(c.total)}</b> sur ${fmt(c.limites.site)} · ${fmt(c.personnes)} personne${c.personnes > 1 ? 's' : ''} · la plus active : ${fmt(c.record)}${c.proches ? ` · <b>${c.proches} proche${c.proches > 1 ? 's' : ''} de la limite</b>` : ''}${c.atteints ? ` · <b>${c.atteints} à la limite</b>` : ''}</p>
        <div class="quota-champs">${[['free', 'Gratuit', 10000], ['premium', 'Premium', 100000], ['site', 'Tout le site', 1000000]].map(([k, n, m]) => `<label class="small">${n}<input class="input" type="number" inputmode="numeric" required min="1" max="${m}" data-l="${k}" value="${c.limites[k]}"></label>`).join('')}</div></fieldset>`).join('')}</div>
      <h3>Plafond du mois</h3>
      ${q.mois?.pret ? `<fieldset class="quota" id="s_mois_bloc"><legend>Questions du mois, écrites et orales</legend>
        <label class="switch"><span><strong>Limiter aussi au mois</strong><br><span class="s">Au plafond, Aura prévient la personne et répond plus simplement. Le compteur repart le 1er du mois.</span></span><input id="s_mois" type="checkbox" ${q.mois.regle ? 'checked' : ''}></label>
        ${q.mois.regle ? `<progress max="${q.mois.regle.site}" value="${q.mois.total}" aria-label="Ce mois : ${q.mois.total} sur ${q.mois.regle.site}"></progress><p class="small">Ce mois-ci : <b>${fmt(q.mois.total)}</b> sur ${fmt(q.mois.regle.site)} · ${fmt(q.mois.personnes)} personne${q.mois.personnes > 1 ? 's' : ''} · la plus active : ${fmt(q.mois.record)}</p>` : '<p class="small" id="s_mois_etat">Éteint : rien n’est limité au mois.</p>'}
        <div class="quota-champs">${[['free', 'Gratuit', 600, 100000], ['premium', 'Premium', 1500, 1000000], ['site', 'Tout le site', 4500, 10000000]].map(([k, n, d, m]) => `<label class="small">${n}<input class="input" type="number" inputmode="numeric" required min="1" max="${m}" data-m="${k}" value="${q.mois.regle?.[k] ?? d}"></label>`).join('')}</div></fieldset>` : '<p class="muted small">Le compteur du mois reste à créer dans la base.</p>'}
      <div class="field"><label for="s_banner">Message affiché en haut de l’application</label><input id="s_banner" class="input" maxlength="200" value="${esc(v.banner ?? '')}" placeholder="Ex. : Nouveau : importez vos PDF !"></div>
      <label class="switch"><span><strong>Mode maintenance</strong><br><span class="s">Suspend les questions à l’IA. Les outils hors ligne restent disponibles.</span></span><input id="s_maint" type="checkbox" ${v.maintenance?.active ? 'checked' : ''}></label>
      <div class="field"><label for="s_maintmsg">Message de maintenance</label><input id="s_maintmsg" class="input" maxlength="300" value="${esc(v.maintenance?.message ?? '')}"></div>
      <h3>IA sur l’appareil des utilisateurs</h3>
      <p class="muted small">Modèle ouvert Qwen 2.5 (≈ 1 Go) exécuté dans <strong>votre</strong> navigateur, pour vos essais hors connexion. Réservé aux administrateurs.</p>
      <div class="field"><label for="s_localai">IA dans le navigateur de l’administrateur</label><select id="s_localai" class="select">
        <option value="off" ${v.local_ai === 'off' ? 'selected' : ''}>Désactivée</option>
        <option value="admins" ${v.local_ai !== 'off' ? 'selected' : ''}>Activée pour les administrateurs</option>
</select><span class="help">Les utilisateurs ne téléchargent rien : ils choisissent parmi vos modèles (rubrique « Modèles d’IA »).</span></div>
      <button class="btn primary" type="submit">Enregistrer les réglages</button></form>`;
    if ($('#s_mois_etat')) $('#s_mois').onchange = (e) => { $('#s_mois_etat').textContent = e.target.checked ? 'Le plafond s’appliquera après l’enregistrement.' : 'Éteint : rien n’est limité au mois.'; };
    $('#setForm').onsubmit = async (e) => {
      e.preventDefault();
      const limites = Object.fromEntries([...document.querySelectorAll('#s_quotas .quota')].map((x) => [x.dataset.type, Object.fromEntries([...x.querySelectorAll('[data-l]')].map((c) => [c.dataset.l, Number(c.value)]))]));
      const mois = $('#s_mois')?.checked ? Object.fromEntries([...document.querySelectorAll('#s_mois_bloc [data-m]')].map((c) => [c.dataset.m, Number(c.value)])) : null;
      const values = { comportement: { creativite: $('#s_crea').value, longueur: $('#s_long').value, consignes: $('#s_cons').value.trim() }, quotas: { minute: Number($('#s_rate').value), limites, mois }, web_search: $('#s_web').checked, banner: $('#s_banner').value.trim(), local_ai: $('#s_localai').value, maintenance: { active: $('#s_maint').checked, message: $('#s_maintmsg').value.trim() } };
      try { const r = await api('settings_save', { values }); toast(`Réglages enregistrés. ${r.note}`); } catch (err) { toast(err.message, true); }
    };
  },

  async users(el, query = '') {
    const list = await api('users_list', { query });
    const until = (u) => (u.premium_until ? `<span class="tag local">Premium</span><br><span class="small muted">jusqu’au ${dt(u.premium_until)}${u.premium_source === 'console' ? ' · offert' : u.premium_source === 'lemonsqueezy' ? ' · carte' : u.premium_source === 'cinetpay' ? ' · Mobile Money' : ''}</span>` : '<span class="muted">Gratuit</span>');
    el.innerHTML = `<section class="card"><h2>Utilisateurs</h2>
      <form id="uq" class="row-gap"><input id="q" class="input grow" placeholder="Rechercher un e-mail" value="${esc(query.startsWith(':') ? '' : query)}"><button class="btn" type="submit">Rechercher</button>
      <button class="btn small" type="button" data-filter=":premium">Abonnés Premium</button><button class="btn small" type="button" data-filter=":admin">Équipe</button><button class="btn small" type="button" data-filter="">Tous</button></form>
      ${table(['Compte', 'Rôle', 'Abonnement', 'Double sécurité', 'Réponses', 'Inscrit', 'Actions'], list.map((u) => `<tr>
        <td>${u.is_anonymous ? '<span class="muted">Invité</span>' : esc(u.email)}<br><span class="muted small">${u.id.slice(0, 8)}</span></td>
        <td>${u.is_anonymous ? '—' : `<select class="select small" data-role="${u.id}">${['user', 'editor', 'admin'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${{ user: 'Utilisateur', editor: 'Éditeur', admin: 'Administrateur' }[r]}</option>`).join('')}</select>`}</td>
        <td>${until(u)}</td>
        <td>${u.mfa ? `<span class="tag local">Activée</span>${u.id !== me.id ? ` <button class="link-btn small" type="button" data-mfa="${u.id}">Réinitialiser</button>` : ''}` : (u.role === 'admin' || u.role === 'editor' ? '<span class="tag warn">À activer</span>' : '<span class="muted">—</span>')}</td>
        <td>${fmt(u.questions)}</td><td>${dt(u.created_at)}</td>
        <td>${u.is_anonymous ? '' : `<button class="btn small" type="button" data-premium="${u.id}" data-days="30">+30 jours Premium</button>${u.premium_source === 'console' ? ` <button class="btn small" type="button" data-premium="${u.id}" data-days="0">Retirer</button>` : ''}`}</td></tr>`))}</section>`;
    $('#uq').onsubmit = (e) => { e.preventDefault(); VIEWS.users(el, $('#q').value.trim()); };
    el.onclick = async (e) => {
      const f = e.target.closest('[data-filter]'); if (f) return VIEWS.users(el, f.dataset.filter);
      const p = e.target.closest('[data-premium]');
      if (p) {
        const days = Number(p.dataset.days);
        if (!confirm(days ? 'Offrir 30 jours de Premium à ce compte ?' : 'Retirer le Premium offert à ce compte ? (les abonnements payés ne sont pas touchés)')) return;
        try { await api('premium_grant', { user_id: p.dataset.premium, days }); toast(days ? 'Premium offert pour 30 jours.' : 'Premium offert retiré.'); VIEWS.users(el, query); } catch (err) { toast(err.message, true); }
        return;
      }
      const m = e.target.closest('[data-mfa]');
      if (m) {
        if (!confirm('Réinitialiser la double authentification de ce compte ? La personne devra la reconfigurer à sa prochaine connexion à la console.')) return;
        try { await api('mfa_reset', { user_id: m.dataset.mfa }); toast('Double authentification réinitialisée.'); VIEWS.users(el, query); } catch (err) { toast(err.message, true); }
      }
    };
    el.onchange = async (e) => {
      const s = e.target.closest('[data-role]'); if (!s) return;
      if (!confirm(`Changer le rôle en « ${s.options[s.selectedIndex].text} » ?`)) return VIEWS.users(el, query);
      try { await api('set_role', { user_id: s.dataset.role, role: s.value }); toast('Rôle mis à jour.'); } catch (err) { toast(err.message, true); VIEWS.users(el, query); }
    };
  },

  async payments(el) {
    const list = await api('payments_list');
    const st = { initiated: 'Créé', pending: 'En attente', paid: 'Payé', failed: 'Échoué', refunded: 'Remboursé' };
    el.innerHTML = `<section class="card"><h2>Paiements Mobile Money</h2><p class="muted small">Les abonnements par carte sont visibles dans « Utilisateurs » (filtre Abonnés Premium) et dans votre espace Lemon Squeezy.</p>${table(['Date', 'Offre', 'Montant', 'Statut', 'Référence'], list.map((p) => `<tr><td>${dt(p.created_at)}</td><td>${esc(p.plan_code)}</td><td>${fmt(p.amount_xof)} F</td><td>${st[p.status] ?? p.status}</td><td class="small">${esc(p.provider_reference ?? '')}</td></tr>`))}</section>`;
  },
  feedback: (el) => suivi(el, { api, table, dt, toast, aider: () => { departAssistant = 'Corrigeons ensemble'; go('assistant'); } }),
  examen: (el) => examen(el, { api, dt, toast }),
  mesures: (el) => mesures(el, { api }),
  comprendre: (el) => comprendre(el, go),
  assistant: (el) => { const depart = departAssistant; departAssistant = ''; return assistant(el, { api, go, nom: (k) => GROUPES.flatMap(([, l]) => l).find(([c]) => c === k)?.[1] ?? k, transcrire, depart }); },
  async safety(el) {
    const list = await api('safety_list');
    el.innerHTML = `<section class="card"><h2>Événements de sécurité</h2>${table(['Date', 'Ce qui s’est passé', 'Ce que cela veut dire'], list.map((x) => { const [nom, sens] = surete(x.kind); return `<tr><td>${dt(x.created_at)}</td><td>${esc(nom)}</td><td class="small">${esc(sens || x.detail || '')}</td></tr>`; }))}</section>`;
  },
  async log(el) {
    const list = await api('log_list');
    el.innerHTML = `<section class="card"><h2>Journal des actions d’administration</h2>${table(['Date', 'Action', 'Détail'], list.map((l) => `<tr><td>${dt(l.created_at)}</td><td>${esc(nomAction(l.action))}</td><td class="small">${esc(detailClair(l.detail)).slice(0, 300)}</td></tr>`))}</section>`;
  },
};

function planCard(p, isNew = false) {
  return `<form class="plan-form"><h3>${isNew ? 'Nouvelle offre' : esc(p.name)}</h3>
    <div class="grid2"><div class="field"><label>Nom interne (minuscules, sans espace)</label><input name="code" class="input" value="${esc(p.code)}" ${isNew ? '' : 'readonly'} pattern="[a-z0-9_]{3,30}" required placeholder="pack_2000"></div>
    <div class="field"><label>Nom</label><input name="pname" class="input" value="${esc(p.name)}" required></div>
    <div class="field"><label>Type</label><select name="kind" class="select"><option value="pack" ${p.kind === 'pack' ? 'selected' : ''}>Pack de crédits</option><option value="subscription" ${p.kind === 'subscription' ? 'selected' : ''}>Abonnement</option></select></div>
    <div class="field"><label>Prix TTC (FCFA)</label><input name="price" class="input" type="number" min="100" step="5" value="${p.price_xof}" required></div>
    <div class="field"><label>Crédits</label><input name="credits" class="input" type="number" min="1" value="${p.credits}" required></div>
    <div class="field"><label>Validité (jours)</label><input name="days" class="input" type="number" min="1" value="${p.period_days ?? 30}" required></div>
    <div class="field"><label>Ordre</label><input name="sort" class="input" type="number" min="0" value="${p.sort_order}"></div>
    <label class="switch"><span>Visible dans l’application</span><input name="active" type="checkbox" ${p.active ? 'checked' : ''}></label></div>
    <p class="muted small">≈ ${(p.price_xof / 1.18 * 0.97 / p.credits).toFixed(1)} FCFA nets par crédit.</p>
    <button class="btn primary small" type="submit">Enregistrer</button></form>`;
}

function sourceForm(el, s) {
  const today = new Date().toISOString().slice(0, 10);
  const v = s ?? { title: '', publisher: '', canonical_url: '', category: 'demarche', trust_level: 5, reviewed_at: today, valid_until: '', license_note: 'Information publique reformulée, avec lien vers la source', body: '## Section\n\n', status: 'draft' };
  el.innerHTML = `<form id="srcForm" class="card"><div class="row-between"><h2>${s ? 'Modifier la fiche' : 'Nouvelle fiche'}</h2><button type="button" class="btn small" id="back">← Retour</button></div>
    <div class="grid2">
    <div class="field"><label for="f_title">Titre</label><input id="f_title" class="input" required minlength="3" maxlength="200" value="${esc(v.title)}"></div>
    <div class="field"><label for="f_pub">Éditeur de la source</label><input id="f_pub" class="input" required maxlength="160" value="${esc(v.publisher)}" placeholder="Service Public de Côte d’Ivoire"></div>
    <div class="field"><label for="f_url">Adresse officielle (https)</label><input id="f_url" class="input" type="url" value="${esc(v.canonical_url ?? '')}" placeholder="https://servicepublic.gouv.ci/…"></div>
    <div class="field"><label for="f_cat">Catégorie</label><select id="f_cat" class="select">${Object.entries(CATS).map(([k, l]) => `<option value="${k}" ${v.category === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label for="f_trust">Confiance</label><select id="f_trust" class="select">${[[5, '5 — texte ou site officiel'], [4, '4 — source institutionnelle'], [3, '3 — source sérieuse non officielle'], [2, '2 — non utilisée'], [1, '1 — non utilisée']].map(([n, l]) => `<option value="${n}" ${Number(v.trust_level) === n ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label for="f_rev">Vérifiée le</label><input id="f_rev" class="input" type="date" required value="${String(v.reviewed_at ?? today).slice(0, 10)}"></div>
    <div class="field"><label for="f_until">Valable jusqu’au</label><input id="f_until" class="input" type="date" value="${v.valid_until ?? ''}"><span class="help">Après cette date, Aura ignore la fiche jusqu’à une nouvelle vérification.</span></div>
    <div class="field"><label for="f_lic">Droit d’utilisation</label><input id="f_lic" class="input" maxlength="300" value="${esc(v.license_note ?? '')}"></div>
    </div>
    <div class="field"><label for="f_body">Contenu (commencez chaque partie par ## puis son titre)</label><textarea id="f_body" class="textarea" style="min-height:40vh" required>${esc(v.body ?? '')}</textarea><span class="help">Reformulez avec vos mots. Montants, délais et pièces exactement comme sur la source officielle.</span></div>
    <div class="row-gap"><select id="f_status" class="select" style="width:auto"><option value="draft" ${v.status === 'draft' ? 'selected' : ''}>Brouillon</option><option value="published" ${v.status === 'published' ? 'selected' : ''}>Publiée</option><option value="retired" ${v.status === 'retired' ? 'selected' : ''}>Retirée</option></select>
    <button class="btn primary" type="submit">Enregistrer</button>${s && me.role === 'admin' ? '<button class="btn danger" type="button" id="delSrc">Supprimer</button>' : ''}</div></form>`;
  $('#back').onclick = () => go('kb');
  $('#delSrc')?.addEventListener('click', async () => { if (!confirm('Supprimer définitivement cette fiche ?')) return; await api('source_delete', { id: s.id }); toast('Fiche supprimée.'); go('kb'); });
  $('#srcForm').onsubmit = async (e) => {
    e.preventDefault();
    const source = { id: s?.id ?? null, title: $('#f_title').value, publisher: $('#f_pub').value, canonical_url: $('#f_url').value.trim(), category: $('#f_cat').value, trust_level: Number($('#f_trust').value), reviewed_at: $('#f_rev').value, valid_until: $('#f_until').value, license_note: $('#f_lic').value, body: $('#f_body').value, status: $('#f_status').value };
    try { const r = await api('source_save', { source }); toast(`Fiche enregistrée : ${r.chunks} passage(s)${r.semantic ? '' : ' (sans la recherche par le sens)'}.`); go('kb'); } catch (err) { toast(err.message, true); }
  };
}

boot();
