// AURA — interface principale.
import { poserChoix } from './choix.js';
import { envoler, hautNaturel, montrerQuestion, preparerQuestion } from './mouvement.js';
import { contexteNoms, corrigerNoms, nomsDiscussion } from './noms.js';
import { poussees } from './notifications.js';
import { archive, controler, donner, nomFichier, nomSur, svgEnPng } from './creer/fichiers.js';
import { pieceEnvoyee, preparerVisionneuse } from './visionneuse.js';
import { pdfPossible, versDocx, versPdf, versXlsx } from './creer/documents.js';
import { estPresentation, versPptx } from './creer/diapos.js';
import { fabriquerApplication, montrerApplication, pleinEcran } from './creer/application.js';
import { lireDefinition } from './creer/definition.js';
import { afficher, fabriquer, versObj, versStl } from './creer/objet3d.js';
import { lire, versMidi, versWav } from './creer/musique.js';
import { blocPrincipal, essaiPossible, essayer, langueEssai, pythonAuto } from './essai.js';
import { AuraEngine } from './aura-engine.js';
import { appliquer, demanderApparence, preparerVisage, themeLibre, montrer as montrerFormat, poserPreferences, couleurs } from './visage.js';
import { etape } from './etapes.js';
import { zoneInstaller } from './installer.js';
import { renderExploitation } from './exploitation.js';
import { oublierRapports, renderRapports } from './rapports.js';
import { renderProjet, renderProjets, renderRecherche } from './espace.js';
import { enCadre, exemple, suivreConsole } from './cadre.js';
import { preparerEtabli } from './etabli.js';
import { apercuFichier, deballer, lireFichier, renderMarkdown, speakable, esc } from './markdown.js';
import { renderDocument } from './document/outil.js';
import { controler as controlerFichier } from './securite.js';
import { corrigeSeulement, estImage, MAX_IMAGES, MAX_PIECES, preparer, reparleImage, texteUtile } from './joindre.js';
import { oublierFacture, renderFacture } from './facture.js';
import { oublierArgent, renderArgent } from './argent.js';
import { copierTexte, envoyer, filEnDocument, filEnTexte, htmlCopie, ouvrirPartage, texteCopie } from './partage.js';
import { toutTelecharger } from './tout.js';
import { renderStudio } from './studio.js';
import { openOral } from './oral.js';
import { nomVoix, renderVoix } from './voix-choix.js';
import { nomVrai } from '../../supabase/functions/_shared/nom_modele.ts';
import { chargerModeles, choixModele, feuille, noterModele, ouvrirModeles } from './modeles.js';
import { langueTexte, languesUsuelles } from './langues.js';
import { renderApprendre } from './apprendre.js';
import { renderEmploi } from './emploi.js';
import { nouveaux, renderTaches } from './taches.js';
import { renderDemarches } from './demarches.js';
import { renderPrompts } from './prompts.js';
import { renderFilm } from './production.js';
import { lineDiff, diffStats } from './diff.js';
import { Dictation, Speaker } from './voice.js';
import { LocalBackend, RemoteBackend } from './backend.js';
import { demoModeOf } from './demo.js';
import { keepValidCitations, LOCAL_MODELS, LocalAI, localPrompt, unfaithfulParts } from './local-ai.js';

const $ = (sel, root = document) => root.querySelector(sel);
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f/g, ' ');
const dateFmt = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', }).format(new Date(iso));
const ICON = {
  bas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/></svg>',
  crayon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19 4 20ZM14 6.5l3.5 3.5"/></svg>',
  points: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.3 20H7"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-2-2v-4H5.5a2 2 0 0 1-2-2.3l1.2-7A2 2 0 0 1 6.7 4H17"/></svg>',
  retry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg>',
};
const MODES = [
  { id: 'courrier', label: 'Lettre pro', hint: 'Demande, réclamation, motivation', prompt: 'Rédige une lettre pour ' },
  { id: 'rapport', label: 'Rapport', hint: 'Compte rendu, rapport d’activité', prompt: 'Rédige un rapport sur ' },
  { id: 'reecriture', label: 'Réécrire', hint: 'Corriger et rendre professionnel', prompt: 'Corrige et améliore ce texte :\n' },
  { id: 'presentation', label: 'Présentation', hint: 'Vrai fichier PowerPoint', prompt: 'Prépare une présentation sur ' },
  { id: 'panne', label: 'Panne', hint: 'Diagnostic pas à pas', prompt: 'Mon appareil a un problème : ' },
  { id: 'devis', label: 'Devis', hint: 'Vérifier un devis ligne par ligne', prompt: 'Analyse ce devis :\n' },
  { id: 'cours', label: 'Fiche de cours', hint: 'Préparation de leçon', prompt: 'Fais une fiche de cours sur ' },
  { id: 'budget', label: 'Budget', hint: 'Tableau, totaux, pistes', prompt: 'Voici mes dépenses du mois :\n' },
  { id: 'demarche', label: 'Démarche', hint: 'Pièces, étapes, coût, délai', prompt: 'Quelles sont les démarches pour ' },
  { id: 'code', label: 'Code', hint: 'Site, application, correction', prompt: 'Crée ' },
  { id: 'securite', label: 'Sécurité', hint: 'Protéger un compte ou un site', prompt: 'Comment sécuriser ' },
];
const EXAMPLES = [
  'Explique-moi simplement comment fonctionne un trou noir',
  'Rédige un e-mail poli pour demander un délai',
  'Aide-moi à préparer un entretien d’embauche',
  'Raconte-moi l’histoire de la Rose-Croix',
];
// Le travail interne (analyse, recherche, rédaction) n'est jamais affiché : seule l'animation montre qu'une réponse arrive.
const STATE_LABEL = { routing: '', searching: '', thinking: '', writing: '', listening: 'Je vous écoute…', speaking: 'Lecture à voix haute', idle: '', error: '' };

const S = {
  backend: null, user: null, profile: {}, balance: null, projects: [], projectId: null,
  conversationId: null, mode: null, documentId: null, documentTitle: null, streaming: null, lastFailed: null,
};
let engine, dictation, speaker;
const localAI = new LocalAI();

// ------------------------------------------------------------------ Démarrage
async function boot() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTaille(localStorage.getItem('aura-taille'));
  engine = new AuraEngine($('#aura'), { reducedMotion: reduced });
  engine.bindInputs($('#thread'));
  engine.start();

  speaker = new Speaker({
    onState: (st, id) => { setAura(st === 'speaking' ? 'speaking' : 'idle'); document.querySelectorAll('[data-act="listen"]').forEach((b) => { const on = st === 'speaking' && b.closest('.msg')?.dataset.id === id; b.setAttribute('aria-pressed', String(on)); const nom = on ? 'Arrêter la lecture' : 'Écouter'; b.title = nom; b.setAttribute('aria-label', nom); b.innerHTML = on ? ICON.stop : ICON.play; }); },
    onBeat: () => engine.speechBeat(),
  });
  dictation = new Dictation({
    // Le texte dicté s'affiche dans la zone de saisie, après ce qui y était déjà : la personne relit, corrige, puis envoie elle-même.
    onText: (text, final) => { const el = $('#input'); el.value = [S.avantDictee, text].filter(Boolean).join(' '); autosize(); el.scrollTop = el.scrollHeight; if (final && text && (S.lecture || localStorage.getItem('aura-voice-send') === 'oui')) { S.lectureSuite = S.lecture; S.lecture = false; send(); } },
    onLevel: (lvl) => { engine.setMicLevel(lvl / 3); vagueMicro(lvl); },
    onState: (st, msg) => {
      setAura(st === 'listening' ? 'listening' : st === 'transcribing' ? 'thinking' : 'idle');
      barreMicro(st); if (msg) toast(msg, st === 'error');
    },
    onTemps: (s) => { $('#recTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; },
    peutTranscrire: () => S.backend?.kind === 'remote',
    transcribe: (f) => S.lecture ? S.backend.transcribe(f, '', 'oral', languesUsuelles(langueDiscussion()), '') : entendre(f, languesUsuelles(langueDiscussion()), contexteDiscussion()),   // test de voix : la phrase affichée ne doit pas être soufflée à l'écoute
  });

  renderModes(); renderExamples(); animateWelcome(); bindUi();
  preparerEtabli();
  preparerVisage({ setTheme, moteur: engine, meteo: async (v) => { for (let i = 0; i < 40 && !S.backend?.meteo; i++) await new Promise((r) => setTimeout(r, 250)); return S.backend?.meteo?.(v) ?? null; } });
  // Première visite : l'accueil attend un court instant le visage choisi, pour ne pas changer sous les yeux de la personne.
  const premiere = !localStorage.getItem('aura-apparence-vue'), montrer = () => document.documentElement.classList.remove('visage-attente');
  if (premiere && !enCadre && (window.AURA_CONFIG || {}).supabaseUrl) { document.documentElement.classList.add('visage-attente'); setTimeout(montrer, 900); }
  if (!enCadre) demanderApparence(window.AURA_CONFIG || {}).then((v) => { if (v !== undefined) { appliquer(v); localStorage.setItem('aura-apparence-vue', '1'); } }).finally(montrer);
  setTimeout(announceOffers, 2500);
  if (location.hash === '#desabonne') { history.replaceState(null, '', location.pathname + location.search); S.profile.email_digest = false; setTimeout(() => toast('C’est fait : vous ne recevrez plus le résumé du matin par e-mail.'), 800); }
  surveillerDefilement();
  // La zone de saisie change de hauteur (suggestion, contexte, texte long) : le fil garde toujours la place nécessaire.
  // La zone d'écriture grandit : si on était en bas de la conversation, on y reste.
  new ResizeObserver(([e]) => { const bas = resteEnBas() < 60; document.documentElement.style.setProperty('--dock-h', `${Math.ceil(e.contentRect.height + 16)}px`); if ((defil.suivre || bas && !defil.place) && $('#messages').childElementCount) allerEnBas(); }).observe($('.dock'));
  const cfg = window.AURA_CONFIG || {};
  try {
    S.backend = enCadre ? exemple() : cfg.supabaseUrl && cfg.supabaseKey && navigator.onLine !== false ? new RemoteBackend(cfg) : new LocalBackend();
    const hideLink = new URLSearchParams(location.search).has('token_hash') ? splash('01-redirection', 'Connexion à votre espace…') : () => {};
    try { ({ user: S.user } = await S.backend.init()); } finally { setTimeout(hideLink, 700); }
  } catch (e) {
    S.backend = new LocalBackend();
    ({ user: S.user } = await S.backend.init());
    banner(/anonymous/i.test(e.message) ? 'Aura ouvre bientôt ses portes : en attendant, le mode hors ligne est disponible.' : `Serveur Aura injoignable (${e.message}). Mode hors ligne activé.`);
  }
  const gardee = sessionStorage.getItem('aura-question-gardee'); if (gardee) { sessionStorage.removeItem('aura-question-gardee'); if (!$('#input').value) { $('#input').value = gardee; autosize(); } }   // question refusée avant la reconnexion
  if (S.backend.linkResult === 'ok') setTimeout(() => toast('Vous êtes connecté. Bienvenue !'), 400);
  else if (S.backend.linkResult === 'expire') setTimeout(() => toast('Ce lien a expiré ou a déjà servi. Demandez-en un nouveau dans « Mon compte ».', true), 400);
  const pub = await S.backend.publicSettings().catch(() => ({}));
  S.localAiPolicy = pub.local_ai === 'off' ? 'off' : 'admins';
  if (pub.maintenance?.active) banner(pub.maintenance.message || 'Aura est en maintenance. Les outils hors ligne restent disponibles.');
  else if (typeof pub.banner === 'string' && pub.banner.trim()) banner(pub.banner.trim());
  // Un second essai : sans profil, l'administrateur perdrait ses modèles et ses outils jusqu'au prochain rechargement.
  S.profile = await S.backend.profile().catch(() => new Promise((r) => setTimeout(r, 700)).then(() => S.backend.profile())).catch(() => ({}));
  await loadModels();
  if (document.body.classList.contains('pinned')) refreshDrawer();   // ordinateur : conversations récentes dans la barre latérale
  if (S.profile.display_name) $('#helloName').textContent = `, ${S.profile.display_name}`;
  await Promise.all([refreshBalance(), refreshDrawer()]);
  if (enCadre) return suivreConsole({ montrer: montrerFormat, ouvrir: async (vue) => { if (vue === S.vueCadre) return; S.vueCadre = vue; closeSheet(); if (vue === 'accueil') newConversation(); else { await loadConversation('ex1'); if (vue === 'page') openPanel('projects'); } document.activeElement?.blur(); } });
  checkPaymentReturn();
  // IA locale déjà téléchargée : rechargée en arrière-plan depuis le cache du navigateur.
  if (localAiAllowed() && LocalAI.saved() === 'standard' && LocalAI.available()) activateLocalAI('standard', true);
  else if (!localAiAllowed()) LocalAI.forget();
  checkReminders(); setInterval(checkReminders, 30_000);
}

const realAdmin = () => S.profile?.role === 'admin';
/** « Voir comme le public » : l'administrateur voit l'application exactement comme un utilisateur (sans noms techniques ni outils d'administration). */
const asPublic = () => localStorage.getItem('aura-voir-public') === 'oui';
const isAdmin = () => realAdmin() && !asPublic();

const loadModels = () => chargerModeles(S.backend, isAdmin());
/** Bouton « Voix » : son nom suit la langue de la conversation. */
const peindreVoix = () => { $('#voixBtn b').textContent = nomVoix(langueDiscussion()); };
const optionsVoix = () => ({ langue: langueDiscussion(), change: peindreVoix, arreter: () => speaker.stop(), ecouter: (t, l, voix, progress) => speaker.speak(t, 'essai-voix', l, voix ? { voix, progress } : undefined) });
/** L'option « IA sur l'appareil » est décidée dans la console d'administration. */
function localAiAllowed() {
  // Les utilisateurs ne téléchargent jamais de modèle : seuls les administrateurs peuvent l'essayer dans leur navigateur.
  return S.localAiPolicy !== 'off' && isAdmin();
}

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $('meta[name="theme-color"]').content = t === 'light' ? '#f5f7fb' : '#0b0f14';
  engine?.setLight(t === 'light');
}
/** Langue de la discussion en cours (code à 2 lettres) d'après le dernier message de la personne ; sinon celle du site. */
/** Derniers mots de la discussion : la transcription écrit mieux les noms et le sujet dont on parle. */
const contexteDiscussion = () => [...document.querySelectorAll('#messages .msg .body')].slice(-2).map((b) => b.textContent.trim().slice(0, 200)).join(' ');
/** Écoute une phrase, puis remet la bonne écriture des noms choisis dans la discussion. */
const entendre = async (f, langues, contexte) => {
  const noms = nomsDiscussion([...document.querySelectorAll('#messages .msg .body')].slice(-60).map((b) => ({ texte: b.textContent, fort: [...b.querySelectorAll('strong')].map((x) => x.textContent) })));
  const r = await S.backend.transcribe(f, '', 'oral', langues, contexteNoms(contexte, noms));
  return r?.text ? { ...r, text: corrigerNoms(r.text, noms) } : r;
};
function langueDiscussion() {
  const m = [...document.querySelectorAll('#messages .msg.user')].reverse().map((x) => langueTexte(x.textContent)).find(Boolean);
  return { english: 'en', spanish: 'es', portuguese: 'pt', german: 'de', italian: 'it', arabic: 'ar', russian: 'ru', chinese: 'zh', dutch: 'nl', turkish: 'tr', swahili: 'sw', polish: 'pl' }[m] ?? 'fr';
}
function banner(text) { const b = $('#banner'); b.textContent = text; b.hidden = !text; }
let toastTimer;
function toast(text, error = false) {
  const t = $('#toast'); t.textContent = text; t.classList.toggle('error', error); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), Math.max(3800, text.length * 55));
}
function setAura(state) {
  engine.setState(state);
  $('#stateLabel').textContent = STATE_LABEL[state] ?? '';
}
/** Barre d'enregistrement : remplace la zone de texte dès le toucher ; ses traits suivent la voix. */
function barreMicro(etat) {
  const on = ['opening', 'listening', 'transcribing'].includes(etat), b = $('#recBar'), w = $('#recWave');
  $('#micBtn').setAttribute('aria-pressed', String(etat === 'opening' || etat === 'listening'));
  $('#micBtn').setAttribute('aria-label', on ? 'Terminer le message vocal' : 'Dicter votre question');
  $('#composer').classList.toggle('rec', on); b.hidden = !on; b.dataset.etat = etat; if (!on) autosize();
  if (etat === 'opening' || (on && !w.children.length)) { $('#recTime').textContent = '0:00'; w.innerHTML = '<i></i>'.repeat(32); }
  if (on) $('#stateLabel').textContent = '';
  $('#recState').textContent = etat === 'listening' ? 'Je vous écoute' : '';
}
function vagueMicro(n) {
  const w = $('#recWave'), i = w.firstElementChild;
  if (i && $('#recBar').dataset.etat === 'listening') { i.style.height = `${Math.round(10 + n * 90)}%`; w.append(i); }
}
/** Test de voix : une phrase à lire ; le micro s'arrête seul après le silence et le texte entendu part tel quel. */
async function lirePhrase() {
  if (S.streaming || dictation.active) return;
  speaker.stop(); S.avantDictee = ''; S.lecture = true;
  try { await dictation.start({ silenceMs: 1500, courtMs: 2200, attenteMs: 25000, maxMs: 30000 }); } catch (e) { toast(e.message, true); } finally { S.lecture = false; }
}
/** Vide ou courte, la case tient sur une seule ligne ; dès la deuxième, le texte prend toute la largeur et elle grandit avec lui. Clavier ouvert, l'écran utile est coupé en deux : 40 % ne laissaient que quatre lignes. */
function autosize() {
  const el = $('#input'), c = $('#composer'), haut = el.scrollTop, compact = document.body.classList.contains('compact');
  c.classList.add('ligne'); el.style.height = 'auto';   // mesurée d'abord sur une ligne, entre les boutons
  // Sans menu « + » (ancien accueil), le choix du modèle garde sa place sous le texte.
  const place1 = document.documentElement.classList.contains('neuf') || $('#modelBtn').hidden || innerWidth > 560;
  if (compact || place1 && el.scrollHeight <= 52) { if (!compact) c.classList.remove('grand'); else el.scrollTop = 0; $('#grandBtn').hidden = true; return; }
  c.classList.remove('ligne');
  const besoin = el.scrollHeight, long = besoin > 120; if (!long) c.classList.remove('grand');
  const grand = c.classList.contains('grand'), autour = $('.dock').offsetHeight - el.offsetHeight, place = innerHeight - autour - 12, b = $('#grandBtn');
  el.style.height = `${grand ? Math.max(120, place) : Math.min(besoin, Math.max(innerHeight * 0.5, 150), Math.max(120, place))}px`; el.scrollTop = haut;
  b.hidden = !long; b.setAttribute('aria-pressed', String(grand)); b.setAttribute('aria-label', grand ? 'Réduire la zone d’écriture' : 'Agrandir la zone d’écriture');
}

// ------------------------------------------------------------------ Accueil
function renderModes() {
  $('#modes').innerHTML = MODES.map((m) => `<button type="button" class="mode" role="listitem" data-mode="${m.id}" aria-pressed="false"><strong>${esc(m.label)}</strong><small>${esc(m.hint)}</small></button>`).join('');
}
/** Nouvelles offres trouvées par la veille du matin : annoncées une fois à l'ouverture. */
async function announceOffers() {
  if (S.backend.kind !== 'remote' || !S.backend.newOffersCount) return;
  const n = await S.backend.newOffersCount().catch(() => 0);
  const dot = document.querySelector('[data-panel="emploi"] .em-count');
  if (dot) { dot.textContent = n ? String(n) : ''; dot.hidden = !n; }
  if (!n || sessionStorage.getItem('aura-offres-annoncees') === String(n)) return;
  sessionStorage.setItem('aura-offres-annoncees', String(n));
  const box = $('#suggestion'); if (!box.hidden) return;
  box.innerHTML = `<div>💼 <strong>${n} nouvelle${n > 1 ? 's' : ''} offre${n > 1 ? 's' : ''} d’emploi</strong> pour vous ce matin.</div><div class="row"><button type="button" class="btn small primary" data-sg="emploi">Voir les offres</button><button type="button" class="btn small" data-sg="ignore">Plus tard</button></div>`;
  box.hidden = false;
  box.onclick = (e) => { const b = e.target.closest('[data-sg]'); if (!b) return; box.hidden = true; if (b.dataset.sg === 'emploi') openPanel('emploi'); };
}
function renderExamples() { $('#examples').innerHTML = EXAMPLES.slice(0, 3).map((e) => `<button type="button" class="example">${esc(e)}</button>`).join(''); }
// Accueil vivant : salutation selon l'heure et phrase qui présente, tour à tour, ce que fait Aura.
const ROTATE = ['discuter avec vous', 'créer des images réalistes', 'produire votre dessin animé', 'vous guider dans vos démarches', 'vous écouter et vous répondre à voix haute', 'rédiger vos lettres et votre CV', 'écrire vos programmes', 'composer une musique', 'fabriquer un objet en 3D', 'vous expliquer le monde simplement'];
function animateWelcome() {
  const h = new Date().getHours();
  $('#helloWord').textContent = h >= 18 || h < 4 ? 'Bonsoir' : 'Bonjour';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  clearInterval(animateWelcome.t);
  animateWelcome.t = setInterval(() => {
    if ($('#welcome').hidden || document.hidden) return;
    const r = $('#rotator'); r.classList.add('out');
    setTimeout(() => { i = (i + 1) % ROTATE.length; r.textContent = ROTATE[i]; r.classList.remove('out'); }, 320);
  }, 2600);
}
const CAP_PROMPTS = { image: 'Crée une image réaliste de ', film: 'Crée un dessin animé de 30 secondes sur ', ecrit: 'Rédige ' };
function setMode(id) {
  S.mode = S.mode === id ? null : id;
  document.querySelectorAll('.mode').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
  renderContext();
  const m = MODES.find((x) => x.id === S.mode);
  const input = $('#input');
  if (m && !input.value.trim()) { input.value = m.prompt; autosize(); }
  input.focus(); input.setSelectionRange(input.value.length, input.value.length);
}
function renderContext() {
  const row = $('#contextRow'), parts = [];
  const m = MODES.find((x) => x.id === S.mode);
  if (m) parts.push(`<span class="ctx">Mode : ${esc(m.label)}<button type="button" data-clear="mode" aria-label="Retirer le mode ${esc(m.label)}">×</button></span>`);
  if (S.attachment) parts.push(`<span class="ctx">${S.attachment.document ? '📄' : '🎧'} ${esc(S.attachment.name)}<button type="button" data-clear="attachment" aria-label="Retirer ${esc(S.attachment.name)}">×</button></span>`);
  for (const [i, p] of (S.pieces ?? []).entries()) parts.push(`<span class="ctx piece"${p.pret ? '' : ' aria-busy="true"'}>${p.vignette ? `<img src="${p.vignette}" alt="">` : p.son ? '🎧' : '📄'} <span class="piece-nom">${esc(p.nom)}</span>${p.pret ? '' : '<span class="piece-attente" role="status" aria-label="Préparation du fichier"></span>'}<button type="button" data-clear="piece" data-i="${i}" aria-label="Retirer ${esc(p.nom)}">×</button></span>`);
  if (S.documentId) parts.push(`<span class="ctx">Modifier : ${esc(S.documentTitle)}<button type="button" data-clear="doc" aria-label="Ne plus modifier ce document">×</button></span>`);
  row.innerHTML = parts.join(''); row.hidden = !parts.length;
}

// ------------------------------------------------------------------ Interactions générales
function bindUi() {
  const input = $('#input');
  input.addEventListener('input', () => { defil.place = null; autosize(); });
  // Ouverture et fermeture du clavier. Un texte en cours de sélection n'est pas redessiné : les poignées ne sautent plus.
  addEventListener('resize', () => { if (input.selectionStart === input.selectionEnd || document.activeElement !== input) autosize(); });
  $('#composer').addEventListener('pointerdown', () => compacter(false)); input.addEventListener('focus', () => compacter(false));
  $('#grandBtn').onpointerdown = (e) => e.preventDefault();   // le clavier reste ouvert
  $('#grandBtn').onclick = () => { input.focus(); $('#composer').classList.toggle('grand'); autosize(); };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); send(); }
  });
  $('#composer').addEventListener('submit', (e) => { e.preventDefault(); S.streaming ? stopStreaming() : send(); });
  $('#modes').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
  $('#welcome').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cap]'); if (!c) return;
    const k = c.dataset.cap, input = $('#input');
    if (k === 'parler') return $('#oralBtn').click();
    if (k === 'document') return openPanel('document');
    if (k === 'apprendre') return openPanel('apprendre');
    if (k === 'demarche') return openPanel('demarches');
    if (k === 'argent') return openPanel('argent');
    if (CAP_PROMPTS[k]) { input.value = CAP_PROMPTS[k]; autosize(); }
    input.focus(); input.setSelectionRange(input.value.length, input.value.length);
  });
  $('#examples').addEventListener('click', (e) => { const b = e.target.closest('.example'); if (b) { input.value = b.textContent; autosize(); send(); } });
  preparerVisionneuse($('#messages'));
  $('#messages').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dl-image]'); if (!b) return;
    const img = b.closest('figure')?.querySelector('img');
    if (!img?.src) return;
    const a = Object.assign(document.createElement('a'), { href: img.src, download: 'aura-image.jpg' }); document.body.append(a); a.click(); a.remove();
  });
  $('#contextRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-clear]'); if (!b) return;
    if (b.dataset.clear === 'piece') { S.pieces.splice(Number(b.dataset.i), 1); renderContext(); return; }
    if (b.dataset.clear === 'attachment') { S.attachment = null; renderContext(); return; }
    if (b.dataset.clear === 'mode') setMode(S.mode); else { S.documentId = null; S.documentTitle = null; renderContext(); }
  });
  $('#micBtn').addEventListener('click', async () => {
    if (dictation.active) return dictation.stop();
    if (document.querySelector('#messages .msg:last-child [data-lire]')) return lirePhrase();
    S.lecture = false;
    speaker.stop(); S.avantDictee = $('#input').value.trim();
    try { await dictation.start(); } catch (e) { toast(e.message, true); }
  });
  $('#recCancel').addEventListener('click', () => { S.lecture = false; dictation.cancel(); });
  $('#attachBtn').addEventListener('click', () => { if (S.backend.kind === 'local') return toast('L’import de fichiers nécessite la connexion au serveur Aura.', true); S.versFichiers = false; $('#fileInput').click(); });
  $('#fileInput').addEventListener('change', async (e) => { const l = [...e.target.files]; e.target.value = ''; const garder = S.versFichiers; S.versFichiers = false; if (garder) { for (const f of l) await uploadFile(f); } else joindre(l); });
  // Une image copiée ou un fichier déposé sur la discussion se joint de la même façon.
  input.addEventListener('paste', (e) => { const l = [...(e.clipboardData?.files ?? [])]; if (l.length) { e.preventDefault(); joindre(l); } });
  addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files') && !e.target.closest?.('dialog,.sheet,#sheet')) e.preventDefault(); });
  addEventListener('drop', (e) => { if (e.dataTransfer?.files?.length && !e.target.closest?.('dialog,.sheet,#sheet')) { e.preventDefault(); joindre([...e.dataTransfer.files]); } });
  $('#modelBtn').onclick = () => ouvrirModeles(isAdmin());
  $('#voixBtn').onclick = () => { const d = feuille('Voix d’Aura', (zone) => renderVoix(zone, optionsVoix())); d.addEventListener('close', () => speaker.stop()); };
  if ('speechSynthesis' in window) speechSynthesis.getVoices();   // Android ne prépare la liste qu'après une première demande
  peindreVoix();
  $('#input').addEventListener('focus', () => S.backend.reveiller?.('aura-fiches'));
  $('#newChatBtn').addEventListener('click', newConversation);
  $('#partagerConvBtn').addEventListener('click', partagerConversation);
  $('#messages').addEventListener('focusin', (e) => { const z = e.target.closest('.replie'); if (z) plier(z.closest('.msg'), z, false); });
  $('#workshopBtn').addEventListener('click', () => openPanel('workshop'));
  $('#creditsPill').addEventListener('click', () => openPanel('credits'));
  $('#oralBtn').addEventListener('click', () => {
    if (S.backend.kind !== 'remote') return toast('La conversation orale nécessite la connexion au serveur Aura.', true);
    if (S.vocal) return S.vocal.agrandir();
    if (dictation.active) dictation.cancel();
    speaker.stop();
    S.backend.reveiller('aura-media', 'aura-fiches');
    S.vocal = openOral({
      toast, dock: $('#composer'), reduit: Boolean($('#messages').children.length), onClose: () => { S.vocal = null; document.body.classList.remove('vocal-devant'); },
      onRetour: (e) => S.backend.etatOral?.(e), onVoix: (e) => S.backend.etatVoix?.(e),
      name: S.profile?.display_name ?? '',
      transcribe: (f, langue, contexte) => entendre(f, languesUsuelles(langue), contexte),
      // Chaque phrase dite passe par le fil normal (historique, mémoire, sources) ; la réponse revient en texte pour être lue.
      ask: (text, opts, onPartiel) => new Promise((resolve, reject) => {
        const avant = S.streaming; if (avant) stopStreaming();
        // La personne a complété sa phrase pendant qu'Aura réfléchissait : la première moitié disparaît du fil, la phrase entière la remplace.
        if (avant && opts.remplace) { avant.li.previousElementSibling?.classList.contains('user') && avant.li.previousElementSibling.remove(); avant.li.remove(); }
        S.oral = { opts, resolve, reject, onPartiel };
        const brouillon = $('#input').value; $('#input').value = text; send(); $('#input').value = brouillon; autosize();   // ce qui était en train d'être écrit reste là
      }),
    });
  });
  // La conversation orale suit la personne partout : accueil, fichiers, outils, menu, réglages.
  const suivreVocal = () => { const devant = !$('#sheet').hidden || !$('#drawer').hidden && !pinned(); document.body.classList.toggle('vocal-devant', Boolean(S.vocal) && devant); S.vocal?.flotter(devant); };
  const panneaux = new MutationObserver(suivreVocal); for (const id of ['#sheet', '#drawer']) panneaux.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  $('#projectChip').addEventListener('click', () => openPanel('projects'));
  $('#menuBtn').addEventListener('click', openDrawer);
  $('#scrim').addEventListener('click', closeOverlays);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOverlays(); });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeOverlays();
    const p = e.target.closest('[data-panel]'); if (p) { closeDrawer(); openPanel(p.dataset.panel); }
    const g = e.target.closest('#drawer [data-page]'); if (g) allerPage(g.dataset.page);
  });
  $('#drawer').addEventListener('click', (e) => {
    const plus = e.target.closest('[data-plus]'); if (plus) return actionsConversation(plus.dataset.plus, plus.dataset.titre);
    const c = e.target.closest('[data-conv]'); if (c) { closeSheet(); closeDrawer(); loadConversation(c.dataset.conv); }
    const p = e.target.closest('[data-project]'); if (p) { closeSheet(); closeDrawer(); selectProject(p.dataset.project || null); }
    if (e.target.closest('[data-action="new"]')) { closeSheet(); closeDrawer(); $('#newChatBtn').click(); $('#input')?.focus(); }
  });
  // Recherche dans les conversations récentes (filtre instantané).
  $('#convSearch')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    for (const li of document.querySelectorAll('#convList li')) li.hidden = Boolean(q) && !li.textContent.toLowerCase().includes(q);
  });
  // Barre d'onglets (téléphone) : Discuter, Outils, Fichiers, Réglages.
  $('#tabbar')?.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]')?.dataset.tab; if (!t) return;
    if (t === 'accueil' || t === 'discussion') allerPage(t);
    else if (t === 'chat') { closeSheet(); closeDrawer(); }
    else if (t === 'tools') { closeSheet(); openDrawer(); }
    else openPanel(t);
    markTab(t);
  });
  // Ordinateur : barre latérale toujours visible, outils en pages.
  const wide = matchMedia('(min-width: 1024px)');
  const applyLayout = () => { const fixe = wide.matches; document.body.classList.toggle('pinned', fixe); if (fixe) { $('#drawer').hidden = false; $('#scrim').hidden = true; if (S.backend) refreshDrawer(); } else if (!$('#drawer').hidden) closeDrawer(true); };
  wide.addEventListener('change', applyLayout); applyLayout();
  $('#messages').addEventListener('click', onMessageClick);
  contenirSelection();
  addEventListener('online', () => banner(S.backend?.kind === 'local' ? $('#banner').textContent : ''));
  addEventListener('offline', () => banner('Vous êtes hors connexion. Les réponses reprendront au retour du réseau.'));
}

let lastFocus = null;
function openDrawer() {
  lastFocus = document.activeElement;
  $('#drawer').hidden = false; $('#scrim').hidden = pinned(); $('#menuBtn').setAttribute('aria-expanded', 'true');
  refreshDrawer(); (pinned() ? $('#input') : $('#drawer button'))?.focus();
}
const pinned = () => document.body.classList.contains('pinned');
function closeDrawer(force = false) {
  if (pinned() && !force) return;   // ordinateur : la barre latérale reste affichée
  $('#drawer').hidden = true; if ($('#sheet').hidden) $('#scrim').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false');
}
function markTab(t) { for (const b of document.querySelectorAll('#tabbar [data-tab]')) b.toggleAttribute('aria-current', b.dataset.tab === t); }
function markPanel(name) { for (const b of document.querySelectorAll('#drawer [data-panel]')) b.toggleAttribute('aria-current', b.dataset.panel === name); }
function closeSheet() { const s = $('#sheet'); if (s.hidden) return; s.hidden = true; s.classList.remove('wide'); $('#sheetBody').innerHTML = ''; if ($('#drawer').hidden || pinned()) $('#scrim').hidden = true; markPanel(null); markTab('chat'); lastFocus?.focus?.(); }
function closeOverlays() { if (!$('#sheet').hidden) closeSheet(); else closeDrawer(); }
function openSheet(title, html, { wide = false } = {}) {
  if ($('#sheet').hidden) lastFocus = document.activeElement;
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html;
  const s = $('#sheet'); s.classList.toggle('wide', wide); s.hidden = false; $('#scrim').hidden = pinned();
  s.scrollTop = 0; $('#sheetBody').scrollTop = 0;
  ($('#sheetBody [autofocus]') || $('#sheetTitle')).focus({ preventScroll: true });   // le titre reçoit le focus (lecteurs d'écran), sans contour sur le bouton retour
  return $('#sheetBody');
}

function paintAccountChip() {
  const c = $('#accountChip'); if (!c) return;
  if (S.backend.kind !== 'remote') { c.hidden = true; return; }
  const guest = S.user?.anonymous !== false;
  c.innerHTML = guest ? '<strong>Se connecter</strong><span>ou créer un compte gratuit</span>' : `<strong>${esc(S.user?.email ?? 'Mon compte')}</strong><span>${realAdmin() ? 'Administrateur' : 'Compte'}</span>`;
}
async function refreshDrawer() {
  paintAccountChip();
  try {
    S.projects = await S.backend.projects();
    const convs = await S.backend.conversations(S.projectId);
    $('#projectList').innerHTML = [`<li><button type="button" data-project="" aria-current="${!S.projectId}">Espace personnel</button></li>`]
      .concat(S.projects.map((p) => `<li><button type="button" data-project="${p.id}" aria-current="${S.projectId === p.id}">${esc(p.name)}</button></li>`)).join('');
    $('#convList').innerHTML = convs.length ? convs.map((c) => `<li><button type="button" data-conv="${c.id}" aria-current="${S.conversationId === c.id}" title="${esc(c.title)}">${esc(c.title)}</button><button type="button" class="conv-plus" data-plus="${c.id}" data-titre="${esc(c.title)}" aria-label="Partager ou supprimer « ${esc(c.title)} »"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button></li>`).join('') : '<li class="empty">Aucune conversation pour l’instant.</li>';
    const p = S.projects.find((x) => x.id === S.projectId);
    $('#projectLabel').textContent = p ? p.name : 'Personnel'; $('#projectChip').classList.toggle('actif', Boolean(p));
  } catch (e) { toast(`Chargement impossible : ${e.message}`, true); }
}
async function selectProject(id) { S.projectId = id; newConversation(); await refreshDrawer(); toast(id ? `Projet : ${S.projects.find((p) => p.id === id)?.name}` : 'Espace personnel'); }

async function refreshBalance(b) {
  if (b !== undefined) S.balance = b; else S.balance = await S.backend.balance().catch(() => null);
  const pill = $('#creditsPill');
  if (!S.balance) { pill.textContent = 'Hors ligne'; pill.classList.remove('low'); pill.setAttribute('aria-label', 'Mode hors ligne'); return; }
  const free = S.balance.free_left ?? 0, paid = S.balance.paid ?? 0;
  pill.textContent = paid > 0 ? `${fmt(paid)} crédits${free ? ` + ${free}` : ''}` : `${free} gratuite${free > 1 ? 's' : ''}`;
  pill.classList.toggle('low', free + paid <= 1);
  pill.hidden = paid <= 0;   // Aura est gratuite : le compteur n'apparaît que pour un compte qui a des crédits
  pill.setAttribute('aria-label', `Solde : ${free} questions gratuites aujourd’hui et ${paid} crédits`);
}

// ------------------------------------------------------------------ Conversation
/** Rôle en cours, rappelé au-dessus de la zone de saisie, avec un bouton pour en sortir. */
function paintRole(role) {
  S.role = role || null; const c = $('#roleChip'); if (!c) return;
  c.hidden = !S.role;
  c.innerHTML = S.role ? `<span>Rôle : <strong>${esc(S.role)}</strong></span><button type="button" aria-label="Quitter le rôle">✕</button>` : '';
  if (S.role) c.querySelector('button').onclick = async () => { try { await S.backend.clearRole?.(S.conversationId); paintRole(null); toast('Aura a repris son rôle habituel.'); } catch (e) { toast(e.message, true); } };
}
function newConversation() {
  stopStreaming(); speaker.stop();
  S.conversationId = null; S.documentId = null; S.documentTitle = null; S.mode = null; S.attachment = null; S.pieces = []; S.contexte = null; S.medias = [];
  document.querySelectorAll('.mode').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  document.querySelector('.tools')?.removeAttribute('open');
  $('#input').placeholder = 'Demandez à Aura…';
  $('#messages').innerHTML = ''; $('#welcome').hidden = false; $('#suggestion').hidden = true; $('#partagerConvBtn').hidden = true; document.body.classList.remove('en-conversation');
  paintRole(null); renderContext(); setAura('idle'); etape(null); $('#input').focus();
}
async function loadConversation(id) {
  stopStreaming(); speaker.stop(); etape(null);
  try {
    const msgs = await S.backend.messages(id);
    S.pieces = []; S.contexte = null; S.medias = []; renderContext();
    S.conversationId = id;
    // Le document envoyé dans cette conversation reste connu après un rechargement.
    S.pieceP = S.backend.pieceDe?.(id).then((p) => { if (p && S.conversationId === id && !S.contexte) S.contexte = { nom: p.nom, texte: p.texte, images: [], vue: '' }; }).catch(() => {});
    paintRole(null); S.backend.conversationRole?.(id).then((r) => { if (S.conversationId === id) paintRole(r); }).catch(() => {}); $('#messages').innerHTML = ''; $('#welcome').hidden = msgs.length > 0;
    noterModele(nomVrai(msgs.findLast((m) => m.role !== 'user')?.modele));
    for (const m of msgs) {
      if (m.role === 'user') addUser(m.content);
      else { const li = addAssistant(m.id); fillAssistant(li, m.content, m.sources ?? [], true); if (m.failed) li.querySelector('.body').insertAdjacentHTML('beforeend', '<p class="notice error">Réponse interrompue.</p>'); }
    }
    // Conversation rouverte : les longues réponses sont repliées, sauf la dernière.
    const reponses = [...document.querySelectorAll('#messages > .assistant')]; reponses.slice(0, -1).forEach((li) => { if (li._long) plier(li, li.querySelector('.body'), true); });
    allerEnBas();
  } catch (e) { toast(`Conversation introuvable : ${e.message}`, true); }
}
function addUser(text, pieces = null) {
  const li = document.createElement('li'); li.className = 'msg user';
  // Conversation rouverte : le nom des fichiers envoyés suit le message.
  const m = pieces ? null : /^([\s\S]*)\n\n📎 ([^\n]+)$/.exec(text), l = pieces ?? (m ? [{ nom: m[2] }] : []);
  li.innerHTML = `${l.length ? `<div class="msg-pieces">${l.map(pieceEnvoyee).join('')}</div>` : ''}<div class="bubble">${esc(m ? m[1] : text)}</div><div class="msg-actions user-actions"><button type="button" data-act="copy-user" aria-label="Copier mon message" title="Copier">${ICON.copy}</button><button type="button" data-act="modifier" aria-label="Modifier mon message" title="Modifier">${ICON.crayon}</button></div>`;
  $('#partagerConvBtn').hidden = false; document.body.classList.add('en-conversation');
  if (pieces?.length) li._pieces = pieces;
  if (pieces?.length) li._fichiers = pieces.map((p) => p.original).filter(Boolean); else if (l.length) li._perdus = l.length;
  li.classList.toggle('court', !l.length && text.length <= 110 && !text.includes('\n'));   // une question courte peut devenir un titre (styles « Claire » et « feuille »)
  $('#messages').append(li); surveillerLongueur(li, li.querySelector('.bubble'), true); return li;
}
function addAssistant(id = '') {
  const li = document.createElement('li'); li.className = 'msg assistant'; li.dataset.id = id;
  li.innerHTML = '<div class="sources" hidden></div><div class="body"><span class="typing" aria-label="Aura prépare sa réponse"><i></i><i></i><i></i></span></div><div class="notices"></div><div class="msg-actions" hidden></div>';
  $('#messages').append(li); return li;
}
/** Date d'une source, courte et lisible (« 12 déc. 2026 ») ; rien si elle est inconnue. */
function dateSource(d) {
  const t = d ? new Date(d) : null;
  return t && !Number.isNaN(t.getTime()) ? `<time class="src-date" datetime="${esc(String(d).slice(0, 10))}">${t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</time>` : '';
}
function renderSources(li, sources) {
  li._sources = sources;
  const box = li.querySelector('.sources');
  box.hidden = !sources.length;
  box.innerHTML = sources.map((s) => {
    const tag = s.type === 'local' ? '<span class="tag local">Vérifié</span>' : s.type === 'file' ? '<span class="tag file">Vos fichiers</span>' : '';
    const warn = s.suspicious ? '<span class="tag warn" title="Cette page contient des consignes suspectes : Aura les a ignorées.">Suspect</span>' : '';
    const inner = `<span class="src-top"><span class="num">${s.n}</span>${tag}${warn}<span>${esc(s.publisher ?? '')}</span>${dateSource(s.date)}</span><span class="ttl">${esc(s.title)}</span>`;
    return s.url ? `<a class="source-card" data-src="${s.n}" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer nofollow" title="${esc(s.snippet ?? '')}">${inner}</a>` : `<button type="button" class="source-card" data-src="${s.n}" title="${esc(s.snippet ?? '')}">${inner}</button>`;
  }).join('');
}
/** Images créées par Aura : chargées depuis l'espace privé, puis téléchargeables. */
function hydrateImages(root) {
  root.querySelectorAll('img[data-aura-file]:not([src])').forEach(async (img) => {
    try { img.src = await S.backend.imageUrl(img.dataset.auraFile); } catch { img.replaceWith(Object.assign(document.createElement('p'), { className: 'muted small', textContent: 'Image indisponible.' })); }
  });
}
/** Réponse finie : objets 3D affichés, musiques prêtes à jouer, formats de données contrôlés. */
function hydraterCreations(li) {
  li.querySelectorAll('[data-creation]').forEach((z) => {
    const b = li._blocks[Number(z.closest('[data-block]').dataset.block)];
    try {
      if (z.dataset.creation === 'film') renderFilm(z, JSON.parse(b.code), { backend: S.backend, toast, auto: Boolean(li._neuf) && pythonAuto() });
      else if (z.dataset.creation === 'application') montrerApplication(z, b.code);
      else if (z.dataset.creation === 'montage') renderStudio(z, toast, S.medias);
      else if (z.dataset.creation === 'scene3d') {
        const m = fabriquer(b.code), n = (v) => Number(v.toFixed(1)).toLocaleString('fr-FR'); b.objet = m;
        z.innerHTML = `<canvas tabindex="0" role="img" aria-label="${esc(m.titre)}, vue en 3D. Flèches du clavier pour tourner."></canvas><p><strong>${esc(m.titre)}</strong><br>${m.taille.map(n).join(' × ')} ${m.unite}. Glissez pour tourner.</p><div class="row-gap"><button type="button" class="btn small" data-act="stl">STL (impression 3D)</button><button type="button" class="btn small" data-act="obj">OBJ (Blender)</button></div>`;
        const c = z.querySelector('canvas'), k = Math.min(2, devicePixelRatio || 1); c.width = (c.clientWidth || 340) * k | 0; c.height = (c.clientHeight || 280) * k | 0; afficher(c, m);
      } else {
        const m = lire(b.code); b.musique = m;
        z.innerHTML = `<p><strong>${esc(m.titre)}</strong><br>${Math.max(1, Math.round(m.duree))} secondes, ${m.pistes.length} piste${m.pistes.length > 1 ? 's' : ''}. Sons de synthèse.</p><div class="audio"></div><div class="row-gap"><button type="button" class="btn small primary" data-act="jouer">Écouter</button><button type="button" class="btn small" data-act="wav">Son (WAV)</button><button type="button" class="btn small" data-act="midi">Partition (MIDI)</button></div>`;
      }
    } catch (e) { z.innerHTML = `<p>Aura a mal écrit cette création : ${esc(e.message)}. Demandez-lui de la corriger.</p>`; }
  });
  li._blocks.forEach((b, i) => { const r = b.code.includes('\n') && !li._essais?.[i] ? controler(b.lang, b.code) : null; if (r) peindreEssai(li, i, r); });
}
/** Texte à copier, partager ou garder : sans la description technique d'une vidéo. */
const sansFilm = (t) => deballer(t).replace(/\n*```(?:film|montage|application|plan-application)\n[\s\S]*?```/g, '');
const sansCode = (t) => deballer(t).replace(/```[\s\S]*?```/g, '');
const titreDe = (li) => (li._text.match(/^#+\s+(.+)$/m)?.[1] ?? li.previousElementSibling?.querySelector?.('.body')?.textContent ?? li.previousElementSibling?.querySelector?.('.bubble')?.textContent ?? 'Document').replace(/[*`_#]/g, '').trim().slice(0, 60) || 'Document';
/** Texte du document : la réponse, suivie de la liste de ses sources. */
const texteDocument = (li) => { const s = (li._sources ?? []).filter((x) => /^https:\/\//.test(x.url ?? '') && !/^Modèle consulté/.test(x.publisher ?? '')); const f = li._blocks?.filter((b) => b.lang === 'fichier') ?? []; if (f.length) return f.map((b) => lireFichier(b.code).texte).join('\n\n---\n\n');
  return li._text.replace(/^\s*(?:(?:Je (?:suis|comprends)|Désolée?|Toutes mes)[^\n]{0,300}[.!:]\s*)?(?:Voici|Voilà|Here is|Here's)[^\n]{0,240}[:.]\s*\n\s*\n(?=[\s\S]{200})/i, '') + (s.length ? `\n\n### Sources\n\n${s.map((x) => `${x.n}. ${x.title} : ${x.url}`).join('\n')}` : ''); };
function fabriquerDocument(format, texte, titre, soin = false, modele) {
  try {
    if (format === 'pdf') donner(versPdf(texte, titre, soin, modele), `${nomSur(titre.replace(/\//g, '-'))}.pdf`, 'application/pdf'); else donner(versDocx(texte, soin, modele), `${nomSur(titre.replace(/\//g, '-'))}.docx`);
    toast('Fichier prêt dans vos téléchargements.');
  } catch (e) { toast(e.message, true); }
}
/** Les tableaux de la réponse ; ceux d'un fichier préparé ont déjà leurs propres boutons. */
const tableauxDe = (li) => [...li.querySelectorAll('.body .table-wrap table')].filter((t) => !t.closest('.fichier, .docu'));
async function donnerCreation(act, btn, li, block) {
  try {
    if (act === 'telecharger') donner(block.code, nomFichier(block));
    if (act === 'png') donner(await svgEnPng(block.code), nomFichier(block).replace(/\.svg$/i, '') + '.png');
    if (act === 'zip') donner(archive(li._blocks.filter((b) => !b.objet && !b.musique)), 'aura-projet.zip');
    if (act === 'word' || act === 'pdf') return fabriquerDocument(act, texteDocument(li), titreDe(li), true, li.querySelector('.fichier')?.dataset.style);
    if (act === 'pptx') { const t = titreDe(li); donner(versPptx(li._text), `${nomSur(t.replace(/\//g, '-'))}.pptx`, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'); }
    if (act === 'excel') { const t = tableauxDe(li); donner(versXlsx(t.map((x, i) => ({ nom: t.length > 1 ? `Tableau ${i + 1}` : 'Tableau', lignes: [...x.rows].map((r) => [...r.cells].map((c) => c.innerText)) }))), `${nomSur(titreDe(li).replace(/\//g, '-'))}.xlsx`); }
    if (act === 'stl') donner(versStl(block.objet), `${nomSur(block.objet.titre)}.stl`, 'model/stl');
    if (act === 'obj') donner(versObj(block.objet), `${nomSur(block.objet.titre)}.obj`);
    if (act === 'midi') donner(versMidi(block.musique), `${nomSur(block.musique.titre)}.mid`, 'audio/midi');
    if (act === 'wav' || act === 'jouer') {
      btn.disabled = true; await new Promise((r) => setTimeout(r, 30));   // le bouton change avant le calcul
      block.wav ??= new Blob([versWav(block.musique)], { type: 'audio/wav' }); btn.disabled = false;
      if (act === 'wav') donner(block.wav, `${nomSur(block.musique.titre)}.wav`);
      else { const z = btn.closest('.creation-zone').querySelector('.audio'); let a = z.querySelector('audio'); if (!a) { a = Object.assign(document.createElement('audio'), { controls: true, src: URL.createObjectURL(block.wav) }); z.append(a); } a.currentTime = 0; await a.play().catch(() => {}); }
    }
  } catch (e) { btn.disabled = false; toast(e.message, true); }
}
function fillAssistant(li, text, sources, final) {
  if (sources) renderSources(li, sources);
  // Anciennes réponses enregistrées : l'avertissement qui citait des mots (parfois le prénom) n'est plus montré.
  text = String(text ?? '').replace(/\n*> ⚠️ \*\*À vérifier :\*\* cette réponse mentionne des éléments absents des sources[^\n]*/g, '').replace(/\n*> ℹ️ Certains détails de cette réponse ne figurent pas dans les sources affichées[^\n]*/g, '');
  const { html, blocks } = renderMarkdown(text, (li._sources ?? []).length);
  li._text = text; li._blocks = blocks;
  const body = li.querySelector('.body');
  body.innerHTML = html || '<span class="typing"><i></i><i></i><i></i></span>';
  body.classList.toggle('caret', !final && Boolean(html));
  hydrateImages(body);
  if (final) {
    hydraterCreations(li);
    poserChoix(li, text, { dire: (t) => { if (S.streaming) return; const e = $('#input'), brouillon = e.value; e.value = t; send(); if (brouillon && !e.value) { e.value = brouillon; autosize(); } }, ecrire: (t, i) => { const e = $('#input'); e.value = t; autosize(); e.focus(); e.setSelectionRange(i, i); }, lire: lirePhrase });
    // Test de voix : après une phrase lue, la suivante s'écoute sans nouveau toucher.
    if (S.lectureSuite) { S.lectureSuite = false; if (li.querySelector('[data-lire]')) setTimeout(() => { if (li.isConnected && !li.nextElementSibling && !document.hidden && !S.streaming && !dictation.active) lirePhrase(); }, 700); }
  }
  if (li._essais) for (const i of Object.keys(li._essais)) peindreEssai(li, i);
  li._codes?.forEach((i) => deplierCode(li.querySelector(`figure.code[data-block="${i}"]`), true));
  if (final) {
    const acts = li.querySelector('.msg-actions');
    const canListen = 'speechSynthesis' in window;
const bouton = (act, nom, dessin, plus = '') => `<button type="button" data-act="${act}" aria-label="${nom}" title="${nom}"${plus}>${dessin}</button>`;
    // Une seule ligne d'icônes ; le reste s'ouvre avec « ⋯ ». Une présentation montre tout de suite son fichier.
    const suite = [['choisir', 'Choisir un passage'], aGarder(li._text) && ['save-doc', 'Garder dans mes fichiers'], estPresentation(li._text) && ['pptx', 'PowerPoint'], aGarder(sansCode(li._text)) && ['word', 'Word'], aGarder(sansCode(li._text)) && ['pdf', 'PDF'], tableauxDe(li).length > 0 && ['excel', 'Excel'], li._blocks.filter((b) => !b.objet && !b.musique && b.lang !== 'fichier').length > 1 && ['zip', 'Tous les codes (ZIP)'], ['copier-fil', 'Copier toute la conversation'], ['tout-fil', 'Tout télécharger']].filter(Boolean);
    acts.innerHTML = `${bouton('copy', 'Copier', ICON.copy)}${canListen ? bouton('listen', 'Écouter', ICON.play, ' aria-pressed="false"') : ''}${li.previousElementSibling?.matches('.msg.user') ? bouton('regenerer', 'Régénérer la réponse', ICON.retry) : ''}${bouton('partager', 'Partager', ICON.share)}${li.dataset.id ? bouton('up', 'Réponse utile', ICON.up, ' aria-pressed="false"') + bouton('down', 'Réponse à améliorer', ICON.down, ' aria-pressed="false"') : ''}<button type="button" class="tout-fil" data-act="tout-fil" aria-label="Télécharger toute la conversation et ses fichiers" title="Tout télécharger">${ICON.bas}</button>${bouton('suite', 'Plus d’actions', ICON.points, ` aria-expanded="${estPresentation(li._text)}"`)}<div class="msg-suite"${estPresentation(li._text) ? '' : ' hidden'}>${suite.map(([a, n]) => `<button type="button" data-act="${a}">${n}</button>`).join('')}</div>`;
    acts.hidden = false;
    surveillerLongueur(li, body, false);
  }
}
/** Un long code reste replié (12 lignes) ; ouvert, il s'affiche en entier : jamais de zone qui défile dans la page. */
function deplierCode(fig, ouvert) {
  const b = fig?.querySelector('[data-act="deplier-code"]'); if (!b) return;
  fig.classList.toggle('ouvert', ouvert); b.setAttribute('aria-expanded', String(ouvert)); b.textContent = ouvert ? 'Replier le code' : `Afficher le code (${b.dataset.lignes} lignes)`;
}
// ------------------------------------------------------------------ Défilement : l'écran reste où la personne lit ; il ne suit la réponse que si elle est descendue tout en bas
const defil = { suivre: true, haut: 0, place: null, montee: 0 };
const resteEnBas = () => { const t = $('#thread'); return t.scrollHeight - t.scrollTop - t.clientHeight; };
const hautDans = (li) => hautNaturel(li, $('#thread'));
function defiler(top, doux) { const t = $('#thread'); t.scrollTo({ top, behavior: doux && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); defil.haut = t.scrollTop; majFleches(); }
function allerEnBas(doux = false) { defil.suivre = true; defil.place = null; compacter(false); defiler($('#thread').scrollHeight, doux); }
/** Mes messages au-dessus de l'écran : la flèche du haut remonte de l'un à l'autre. */
const precedent = () => [...document.querySelectorAll('#messages > .msg.user')].findLast((li) => hautDans(li) < -4);
function majFleches() { const vide = !$('#messages').childElementCount, bas = $('#basBtn'); bas.hidden = vide || resteEnBas() < 200; if (bas.hidden) bas.classList.remove('neuve'); $('#precBtn').hidden = vide || !precedent();
  const lue = vide ? null : [...document.querySelectorAll('#messages > .msg.user')].findLast((li) => hautDans(li) < 90); montrerQuestion(lue && hautDans(lue) + lue.offsetHeight < 12 ? lue : null); }
/** Message envoyé : il se pose en haut de l'écran et la réponse s'écrit dessous, sans que la page bouge. */
function poserEnHaut(li) {
  const t = $('#thread'), rep = li.nextElementSibling; if (!rep) return;
  defil.suivre = false; defil.place = li; const utile = t.clientHeight - parseFloat(getComputedStyle(t).paddingBottom), vu = Math.min(li.offsetHeight, utile * 0.4), ecart = rep.offsetTop - li.offsetTop - li.offsetHeight;
  rep.style.minHeight = `${Math.max(0, Math.floor(utile - vu - ecart - parseFloat(getComputedStyle(li).scrollMarginTop) - 2))}px`; defiler(t.scrollTop + hautDans(li) + li.offsetHeight - vu - parseFloat(getComputedStyle(li).scrollMarginTop));
}
/** En remontant pour lire, la zone d'écriture se réduit et le clavier du téléphone se ferme ; un toucher ou le bas de la conversation la rouvre. */
function compacter(oui) {
  const b = document.body.classList; if (oui === b.contains('compact') || oui && (S.oral || dictation.active || document.querySelector('.edition-zone'))) return;
  if (oui && document.activeElement === $('#input')) { if (matchMedia('(hover: hover)').matches) return; $('#input').blur(); }
  b.toggle('compact', oui); defil.montee = 0; autosize();
}
function surveillerDefilement() {
  const t = $('#thread'); let geste = 0; for (const g of ['touchmove', 'wheel', 'keydown', 'pointerdown']) t.addEventListener(g, () => { geste = Date.now(); if (defil.place && g !== 'pointerdown') defil.place = null; }, { passive: true });
  t.addEventListener('scroll', () => {
    const ecart = t.scrollTop - defil.haut, reste = resteEnBas(), voulu = Date.now() - geste < 1500; defil.haut = t.scrollTop; defil.montee = ecart < 0 ? defil.montee - ecart : ecart > 0 ? 0 : defil.montee;
    if (reste < 40 && ecart > 0) { defil.suivre = true; defil.place = null; } else if (ecart < -2 && reste >= 40) defil.suivre = false;
    if (reste < 120) compacter(false); else if (voulu && ecart < 0 && defil.montee > 60 && reste > 260) compacter(true);
    majFleches();
  }, { passive: true });
  $('#basBtn').addEventListener('click', () => allerEnBas(true));
  preparerQuestion((li) => { defil.suivre = false; defil.place = null; defiler(t.scrollTop + hautDans(li) - 12, true); });
  $('#precBtn').addEventListener('click', () => { const li = precedent(); if (li) { defil.suivre = false; defil.place = null; defiler(t.scrollTop + hautDans(li) - 12, true); } });
  // Clavier ouvert ou fermé, image qui arrive, réponse terminée : chacun reste où il est.
  const tenir = () => { if (!$('#messages').childElementCount) return majFleches(); if ($('.app').classList.contains('avec-etabli') && !matchMedia('(min-width: 1024px)').matches && defil.place) allerEnBas(); else if (defil.place?.isConnected && !S.streaming?.text) poserEnHaut(defil.place); else if (defil.suivre) allerEnBas(); else majFleches(); };
  for (const x of [t, $('#messages')]) new ResizeObserver(tenir).observe(x);
}
// ------------------------------------------------------------------ Sélection : elle reste dans le message où elle a commencé
const ZONES = '.msg .bubble, .msg .body, .choix-texte', zoneDe = (n) => (n?.nodeType === 1 ? n : n?.parentElement)?.closest(ZONES) ?? null;
function contenirSelection() {
  let zone = null, minuterie; const finir = () => { zone?.classList.remove('zone-choisie'); zone = null; document.body.classList.remove('selection'); };
  document.addEventListener('selectionchange', () => {
    const s = getSelection(); clearTimeout(minuterie);
    if (s.isCollapsed || !s.rangeCount) { minuterie = setTimeout(() => { if (getSelection().isCollapsed) finir(); }, 250); return; }
    if (!zone?.isConnected) { zone = zoneDe(s.anchorNode); if (!zone) return; zone.classList.add('zone-choisie'); document.body.classList.add('selection'); }
    // Le doigt est quand même sorti du message : la sélection est ramenée à ses limites.
    minuterie = setTimeout(() => { const a = zone.contains(s.anchorNode), f = zone.contains(s.focusNode); if (a && f || !zone.isConnected) return; if (!a) return finir(); const avant = zone.compareDocumentPosition(s.focusNode) & Node.DOCUMENT_POSITION_PRECEDING; s.extend(zone, avant ? 0 : zone.childNodes.length); }, 200);
  });
}
/** Le texte d'une réponse, seul sur la page : le plus simple pour prendre une phrase au doigt. */
function choisirTexte(li) {
  const b = openSheet('Choisir un passage', '<p class="muted small">Appuyez longuement sur un mot, puis étirez jusqu’à la fin du passage.</p><div class="choix-texte"></div><div class="choix-bas"><button type="button" class="btn primary" data-passage>Copier le passage</button><button type="button" class="btn" data-entier>Tout copier</button></div>'), z = $('.choix-texte', b); let garde = '';
  z.textContent = texteCopie(li._text); const suivre = () => { if (!z.isConnected) return document.removeEventListener('selectionchange', suivre); const s = getSelection(); if (z.contains(s.anchorNode) && !s.isCollapsed) garde = String(s); }; document.addEventListener('selectionchange', suivre);
  $('[data-passage]', b).onclick = () => (garde.trim() ? copy(garde.trim()) : toast('Sélectionnez d’abord un passage.')); $('[data-entier]', b).onclick = () => copy(z.textContent);
}
/** Message trop long : « Afficher plus » / « Afficher moins ». Une réponse qui contient une création reste entière. */
function surveillerLongueur(li, zone, replier) {
  li.querySelector('.plier')?.remove(); const ouvert = li._ouvert; zone.classList.remove('replie'); li._long = false;
  if (zone.querySelector('.film, .creation, .gen-img') || zone.scrollHeight <= (li.classList.contains('user') ? 260 : 900)) return;
  li._long = true;
  zone.insertAdjacentHTML('afterend', '<button type="button" class="plier" data-act="plier"></button>');
  plier(li, zone, replier && !ouvert);
}
function plier(li, zone, ferme) {
  const b = li.querySelector('.plier'); if (!b) return;
  zone.classList.toggle('replie', ferme); b.setAttribute('aria-expanded', String(!ferme)); b.textContent = ferme ? 'Afficher plus' : 'Afficher moins';
}
async function telechargerTout(fil) {
  if (S.toutEnCours) return; S.toutEnCours = true;
  try { await toutTelecharger(fil, { image: (c) => S.backend.imageBlob(c), toast }); } catch (e) { toast(`Archive impossible : ${e.message}`, true); } finally { S.toutEnCours = false; }
}

/** Repartir d'un message : la suite est remplacée. Sert à « Modifier » et à « Régénérer ». */
function renvoyer(li, neuf) {
  const tours = [...document.querySelectorAll('#messages > .msg.user')], rang = tours.length - tours.indexOf(li), entree = $('#input'), brouillon = entree.value, joints = S.pieces ?? [], avant = li.querySelector('.bubble').textContent;
  S.modifie = { texte: avant.slice(0, 8000), rang }; S.regenere = neuf === avant.trim(); while (li.nextElementSibling) li.nextElementSibling.remove(); li.remove();
  entree.value = neuf; S.pieces = li._pieces ?? []; send(); entree.value = brouillon; S.pieces = joints; autosize(); renderContext();
}
/** Modifier un message envoyé : il s'écrit sur place, puis la conversation repart de là. */
function modifierMessage(li) {
  if (S.streaming) return toast('Attendez la fin de la réponse, ou arrêtez-la, puis modifiez votre message.');
  document.querySelector('.msg.user.edition .edition-non')?.click();
  const avant = li.querySelector('.bubble').textContent, f = document.createElement('form'), suite = Boolean(li.nextElementSibling?.nextElementSibling);
  f.className = 'edition-zone'; f.innerHTML = `<label class="edition-tete" for="editionTexte">Modifier mon message</label><textarea id="editionTexte" maxlength="8000" rows="3"></textarea><div class="edition-bas"><span>${li._perdus ? 'Le fichier joint est à envoyer de nouveau.' : suite ? 'La suite de la conversation sera remplacée.' : ''}</span><button type="button" class="btn small edition-non">Annuler</button><button type="submit" class="btn small primary" disabled>Envoyer</button></div>`;
  const z = f.querySelector('textarea'), ok = f.querySelector('[type="submit"]'), taille = () => { const h = z.scrollTop; z.style.height = 'auto'; z.style.height = `${Math.min(z.scrollHeight + 2, Math.max(120, $('#thread').clientHeight - 170))}px`; z.scrollTop = h; };
  const fermer = () => { f.remove(); li.classList.remove('edition'); document.body.classList.remove('en-edition'); };
  z.value = avant; compacter(false); defil.suivre = false; defil.place = null; document.body.classList.add('en-edition'); li.classList.add('edition'); li.append(f); taille(); z.focus({ preventScroll: true }); z.setSelectionRange(avant.length, avant.length); f.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  z.oninput = () => { taille(); ok.disabled = !z.value.trim() || z.value.trim() === avant.trim(); }; f.querySelector('.edition-non').onclick = () => { fermer(); li.querySelector('[data-act="modifier"]').focus({ preventScroll: true }); };
  z.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fermer(); } else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = (e) => { e.preventDefault(); if (ok.disabled || S.streaming) return; fermer(); renvoyer(li, z.value.trim()); };
}
async function send() {
  if (dictation.active) return dictation.stop();   // pendant un message vocal, la flèche termine et affiche le texte
  const input = $('#input');
  const pieces = S.oral ? [] : S.pieces ?? [];
  if (S.streaming) return;
  if (pieces.some((p) => !p.pret)) return toast('Un instant : votre fichier se prépare encore.');
  const text = input.value.trim() || (pieces.length ? (pieces.every((p) => p.images) ? 'Regarde et dis-moi ce que tu vois.' : pieces.every((p) => p.son) ? 'Résume ce que dit cet enregistrement.' : 'Lis ce document et dis-moi l’essentiel.') : '');
  if (!text) return;
  // « Corrige les fautes » avec un Word joint : corrigé dans son fichier, sans refaire sa mise en page.
  if (pieces.length === 1 && /\.doc[xm]$/i.test(pieces[0].nom) && pieces[0].original && corrigeSeulement(text)) { input.value = ''; autosize(); S.pieces = []; renderContext(); return openPanel('document', [pieces[0].original], { corriger: true }); }
  if (dictation.active) dictation.stop();
  speaker.stop(); if (!S.oral) S.vocal?.taire();   // question écrite pendant la conversation orale
  input.value = ''; autosize(); document.body.classList.remove('redige');
  $('#welcome').hidden = true; $('#suggestion').hidden = true;
  // Elle lisait plus haut : l'écran ne bouge pas, la flèche mène à la réponse. Sinon son message se pose en haut de l'écran.
  const lisait = !S.oral && !S.modifie && $('#messages').childElementCount > 0 && resteEnBas() > 200; for (const x of document.querySelectorAll('#messages > [style]')) x.style.minHeight = '';
  const mien = addUser(text, pieces); if (pieces.length) S.pieces = [];
  const li = addAssistant();
  if (S.oral) allerEnBas(); else if (lisait) { defil.suivre = false; defil.place = null; $('#basBtn').classList.add('neuve'); majFleches(); } else { compacter(false); poserEnHaut(mien); envoler(mien, li); }
  peindreVoix();
  const payload = { message: text, conversation_id: S.conversationId, project_id: S.projectId, mode: S.mode, use_web: $('#webToggle').checked, use_files: $('#filesToggle').checked, ...S.portee, document_id: S.documentId, model_id: null, ...choixModele(),
    attachment_name: S.attachment?.name ?? null, attachment_text: S.attachment?.text ?? null, ...(S.attachment?.document ? { attachment_document: true } : {}), ...(S.oral?.opts ?? {}) };
  joindreAuMessage(payload, pieces, text);
  if (S.modifie) { payload.modifie = S.modifie; S.modifie = null; if (S.regenere) payload.regenere = true; } S.regenere = false;
  if (!S.attachment?.document) S.attachment = null;   // un document reste joint pour toute la discussion
  renderContext();
  S.lastFailed = null;
  const st = { li, text: '', sources: [], pending: false, payload };
  S.streaming = st; setAura('thinking'); etape('debut');
  $('#sendBtn').classList.add('stop'); $('#sendBtn').setAttribute('aria-label', 'Arrêter la réponse');
  $('#sendBtn').innerHTML = ICON.stop;
  const paint = () => { st.pending = false; if (S.streaming !== st) return; fillAssistant(li, st.text, null, false); if (defil.suivre) allerEnBas(); else majFleches(); };
  // Long document : préparé avant l'envoi ; « Arrêter » reste possible.
  if (payload.attachment_text?.length > 8600) {
    if (payload.attachment_document) payload.attachment_garde = payload.attachment_text.slice(0, 40000);
    const arret = new AbortController(); st.abort = () => arret.abort(); setAura('searching');
    const etat = li.querySelector('.notices');
    payload.attachment_text = await texteUtile(payload.attachment_text, text, { faire: (c, sig) => S.backend.document(c, sig), signal: arret.signal, progres: (n, t) => { etat.innerHTML = `<p class="notice" role="status">Lecture de tout le document : ${Math.round((n / t) * 100)} %</p>`; } }).catch(() => null);
    etat.innerHTML = ''; if (S.streaming !== st) return;
  }
  st.abort = S.backend.ask(payload, (ev, data) => {
    if (S.streaming !== st) return;
    if (ev === 'state') { setAura(data.state); etape(data.state); }
    else if (ev === 'sources') { st.sources = data; renderSources(li, data); }
    else if (ev === 'notice') li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="notice">${esc(data.text)}</p>`);
    else if (ev === 'delta') { st.text += data.text; S.oral?.onPartiel?.(st.text); engine.impulse(0.03); if (!st.pending) { st.pending = true; requestAnimationFrame(paint); } }
    else if (ev === 'texte') { st.text = data.text; S.oral?.onPartiel?.(st.text, true); }
    else if (ev === 'replace') { if (data?.text && !data.seul) toast('Les modèles d’IA ne sont pas disponibles pour l’instant : Aura a répondu sans eux.', true); st.text = data.text; if (!st.pending) { st.pending = true; requestAnimationFrame(paint); } }
    else if (ev === 'done') { if (data.vue && S.contexte) S.contexte.vue = data.vue; if (typeof data.final_text === 'string') st.text = data.final_text; finish(st, data); }
    else if (ev === 'error') fail(st, data);
  });
}
function resetSend() {
  S.streaming = null;
  $('#sendBtn').classList.remove('stop'); $('#sendBtn').setAttribute('aria-label', 'Envoyer');
  $('#sendBtn').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
}
// ------------------------------------------------------------------ Code testé : exécuté dans un espace isolé, corrigé si besoin
const LANGAGES_NON_TESTES = /^(c|cpp|c\+\+|cc|java|kotlin|kt|swift|go|golang|rust|rs|php|ruby|rb|csharp|cs|c#|scala|dart|perl|lua|r|julia|haskell|hs|bash|sh|shell|powershell|matlab|octave|fortran|pascal|delphi|cobol|asm|assembly|elixir|erlang|clojure|fsharp|f#|ocaml|lisp|scheme|prolog|solidity|vb|vbnet|vba|ada|zig|nim|groovy|objective-c|objc)$/;
function peindreEssai(li, i, etat) {
  if (etat) (li._essais ??= {})[i] = etat;
  const e = li._essais?.[i], z = li.querySelector(`[data-essai="${i}"]`);
  if (!e || !z) return;
  z.hidden = false; z.className = `essai ${e.type}`;
  z.innerHTML = `<p>${esc(e.titre)}</p>${e.detail ? `<details${e.type === 'ko' ? ' open' : ''}><summary>${e.type === 'ko' ? 'Voir l’erreur' : 'Voir le résultat'}</summary><pre>${esc(e.detail.slice(0, 4000))}</pre></details>` : ''}`;
}
async function testerCode(li, i) {
  if (li._essaiEnCours) return;
  li._essaiEnCours = true;
  const b0 = li._blocks[i], python = langueEssai(b0.lang, b0.code) === 'python';
  let corrections = 0;
  try {
    for (;;) {
      const b = li._blocks[i];
      peindreEssai(li, i, { type: 'cours', titre: `${corrections ? 'Nouvel essai du code corrigé' : 'Essai du code'}…${python ? ' (la première fois, le moteur Python se télécharge)' : ''}` });
      const r = await essayer(b.lang, b.code);
      if (r.etat === 'non') return peindreEssai(li, i, { type: 'non', titre: `Non testé : ${r.raison}.` });
      if (r.etat === 'ok') {
        const v = r.verifs ? ` · ${r.verifs} vérification${r.verifs > 1 ? 's' : ''} réussie${r.verifs > 1 ? 's' : ''}` : '';
        return peindreEssai(li, i, { type: 'ok', titre: `${corrections ? `Corrigé par Aura (${corrections} erreur${corrections > 1 ? 's' : ''} trouvée${corrections > 1 ? 's' : ''}), puis exécuté` : 'Exécuté'} sans erreur${v}${langueEssai(b.lang, b.code) === 'ts' ? ' (types non contrôlés)' : ''}.`, detail: r.sortie });
      }
      const echec = (fin) => peindreEssai(li, i, { type: 'ko', titre: `Ce code contient une erreur. ${fin}`, detail: r.erreur });
      if (corrections >= 2) return echec('Aura n’a pas réussi à la corriger en deux essais.');
      if (!li.dataset.id || !S.backend.corrigerCode) return echec('');
      peindreEssai(li, i, { type: 'cours', titre: `Erreur trouvée. Aura corrige son code (${corrections + 1} sur 2)…`, detail: r.erreur });
      let c;
      try { c = await S.backend.corrigerCode(li.dataset.id, i, r.erreur); } catch (e) { return echec(e.message); }
      corrections++;
      fillAssistant(li, c.texte, null, true);
      if (!li._blocks[i]) return;
    }
  } finally { li._essaiEnCours = false; }
}
/** Après une réponse : le code principal est essayé tout seul. Python attend un appui si la connexion est lente ou payante. */
function testerReponse(li, question) {
  if (S.oral || !essaiPossible() || !li._blocks?.length) return;
  const i = blocPrincipal(li._blocks, question);
  if (i < 0) {   // C, Java, Rust… : pas de moteur ici, on le dit au lieu de laisser croire que le code a tourné
    const j = li._blocks.findIndex((b) => LANGAGES_NON_TESTES.test(b.lang) && b.code.trim().split('\n').length > 4 && !question.includes(b.code.trim()));
    if (j >= 0) peindreEssai(li, j, { type: 'non', titre: 'Non testé : Aura ne peut pas encore exécuter ce langage. Compilez-le avant de l’utiliser.' });
    return;
  }
  const b = li._blocks[i];
  if (langueEssai(b.lang, b.code) === 'python' && !pythonAuto()) return peindreEssai(li, i, { type: 'non', titre: 'Pas encore testé. Appuyez sur « Tester » (environ 7 Mo à télécharger la première fois).' });
  testerCode(li, i).catch(() => {});
}
async function finish(st, data) {
  const li = st.li; etape('fin', st.sources?.length);
  li.dataset.id = data.message_id ?? '';
  if (data.conversation_id && data.conversation_id !== S.conversationId) { S.conversationId = data.conversation_id; refreshDrawer(); }
  li._neuf = true; fillAssistant(li, data.text ?? st.text, null, true); li._neuf = false;
  if (data.fallback && isAdmin()) li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta">Réponse produite par un modèle de secours (${esc(data.model ?? '')}).</p>`);
  noterModele(data.choix?.repondu ? data.choix.nom : data.modele_nom);
  if (data.choix && !data.choix.repondu) li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta">${esc(data.choix.nom)} n’était pas disponible : ${esc(data.modele_nom || 'un autre modèle')} a répondu à sa place.</p>`);
  if (data.charged) li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta">${data.charged} crédit${data.charged > 1 ? 's' : ''} utilisé${data.charged > 1 ? 's' : ''}.</p>`);
  if (data.quota) {
    // Alerte de quota : à 80 %, puis quand la limite est atteinte. L'heure est celle du téléphone.
    const { reste, max } = data.quota, mois = data.quota.periode === 'mois', t = new Date(); if (mois) t.setUTCMonth(t.getUTCMonth() + 1, 1); t.setUTCHours(mois ? 0 : 24, 0, 0, 0); const h = new Intl.DateTimeFormat('fr-FR', mois ? { day: 'numeric', month: 'long' } : { hour: '2-digit', minute: '2-digit' }).format(t);
    li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta quota" role="status">${reste > 0 ? `Il vous reste ${Number(reste)} question${reste > 1 ? 's' : ''} sur ${Number(max)} ${mois ? 'ce mois-ci' : 'aujourd’hui'}.` : `Vous avez utilisé vos ${Number(max)} questions du ${mois ? 'mois' : 'jour'}.${data.sans_ia ? '' : ' Aura continue de vous répondre, plus simplement.'}`} Le compteur repart ${mois ? 'le' : 'à'} ${h}.</p>`);
  }
  if ('role' in data) paintRole(data.role);
  if (data.competence && isAdmin()) li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta competence">Compétence utilisée : ${esc(data.competence)}</p>`);
  if (data.retry_after && isAdmin()) {
    const t = data.retry_after, d = t >= 60 ? `${Math.round(t / 60)} min` : `${t} s`;
    li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta">Les services de rédaction sont très demandés en ce moment : voici la réponse tirée des sources vérifiées. Réessayez dans ${d} pour une réponse rédigée.</p>`);
  }
  if (S.documentId && li._blocks?.length) offerVersion(li);
  testerReponse(li, st.payload.message); proposerOutil(li, st.payload.message);
  if (localAI.ready && localAiAllowed() && (data.sans_ia || data.offline)) await localRewrite(st, data);
  resetSend(); setAura('idle');
  if (data.balance) refreshBalance(data.balance);
  showSuggestions(data.suggestions ?? {});
  if (S.oral) { const o = S.oral; S.oral = null; o.resolve(li._text ?? ''); return; }
}
// ------------------------------------------------------------------ IA locale (sur l'appareil, sans clé)
async function localRewrite(st, data) {
  const li = st.li;
  const kind = demoModeOf(st.payload.message, st.payload.mode);
  const req = localPrompt({ question: st.payload.message, kind, sources: li._sources ?? [], serverText: li._text, intent: data.intent, model: localAI.model });
  if (!req) return;
  const original = li._text;
  setAura('thinking');
  let out = '', first = true;
  try {
    const text = await localAI.generate(req.messages, { maxTokens: req.maxTokens, onToken: (t) => {
      out += t; engine.impulse(0.03);
      // Rédaction (lettre, correction) : affichée en direct. Reformulation de sources : montrée seulement après contrôle.
      if (!req.grounded) { if (first) { first = false; setAura('writing'); } fillAssistant(li, out, null, false); }
    } });
    const final = keepValidCitations((text || out).trim(), (li._sources ?? []).length);
    if (req.grounded) {
      const bad = unfaithfulParts(final, req.extracts, st.payload.message);
      if (bad.length) {
        fillAssistant(li, original, null, true);
        li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="meta">Reformulation écartée car elle n’était pas fidèle aux sources. Réponse sourcée d’origine conservée.</p>`);
        return;
      }
      fillAssistant(li, `${final}\n\n*Reformulé sur votre appareil à partir des sources citées, puis contrôlé.*`, null, true);
      li.querySelector('.notices').insertAdjacentHTML('beforeend', `<details class="extraits"><summary>Voir les extraits d’origine</summary><div class="body">${renderMarkdown(original, (li._sources ?? []).length).html}</div></details>`);
    } else {
      fillAssistant(li, `${final}\n\n*Rédigé sur votre appareil. Relisez et complétez les champs entre crochets avant d’envoyer.*`, null, true);
    }
  } catch (e) {
    fillAssistant(li, original, null, true);
    toast(isAdmin() ? `IA locale : ${e.message}` : 'La rédaction améliorée a rencontré un problème ; réponse d’origine conservée.', true);
  }
}

async function activateLocalAI(model, silent = false) {
  const status = (t) => { const el = $('#iaStatus'); if (el) el.textContent = t; };
  const bar = () => $('#iaProgress');
  try {
    if (!silent) status('Téléchargement du modèle… (une seule fois, Wi-Fi conseillé)');
    await localAI.load(model, (loaded, total) => {
      const b = bar(); if (b && total) { b.hidden = false; b.max = total; b.value = loaded; }
      if (total) status(`Téléchargement : ${Math.round((loaded / total) * 100)} %${isAdmin() ? ` (${Math.round(loaded / 1e6)} Mo sur ${Math.round(total / 1e6)} Mo)` : ''}`);
    });
    status(isAdmin() ? `Active sur votre appareil (${localAI.device === 'webgpu' ? 'carte graphique' : 'processeur'}).` : 'Active sur cet appareil.');
    if (bar()) bar().hidden = true;
    if (!silent) toast('IA locale prête. Elle rédigera vos réponses à partir des sources.');
    document.querySelectorAll('[data-ia-off]').forEach((b) => { b.hidden = false; });
  } catch (e) {
    LocalAI.forget(); localAI.unload();
    status(`Impossible d’activer : ${e.message}`);
    if (!silent) toast(isAdmin() ? `IA locale : ${e.message}` : 'La rédaction améliorée n’a pas pu démarrer sur cet appareil.', true);
  }
}

function fail(st, data) {
  const li = st.li; etape('arret');
  if (st.text) fillAssistant(li, st.text, null, true); else li.querySelector('.body').innerHTML = '';
  li.querySelector('.notices').insertAdjacentHTML('beforeend', `<p class="notice error">${esc(data.message ?? 'Erreur.')}</p>${data.code !== 'refus' ? `<div class="msg-actions">${data.code === 'session' ? '<button type="button" data-panel="account">Se reconnecter</button>' : ''}<button type="button" data-act="retry">${ICON.retry}<span>Réessayer</span></button>${data.code === 'credits' ? '<button type="button" data-panel="credits">Recharger</button>' : ''}</div>` : ''}`);
  S.lastFailed = st.payload; if (data.code === 'session') S.deconnecte = true;
  if (data.code === 'modele') loadModels();
  resetSend(); setAura('error'); setTimeout(() => { if (!S.streaming) setAura('idle'); }, 1800);
  if (data.balance) refreshBalance(data.balance);
  if (S.oral) { const o = S.oral; S.oral = null; o.reject(new Error(data.message ?? 'Aura n’a pas pu répondre.')); }
}
function stopStreaming() {
  const st = S.streaming; if (!st) return;
  st.abort?.(); etape('arret');
  fillAssistant(st.li, st.text || '*Réponse arrêtée.*', null, true);
  resetSend(); setAura('idle');
}

const INTIME = /(banqu|salaire|cr[ée]dit|visa|sant[ée]|malad|m[ée]dic|enceinte|grossesse|handicap|religi|musulman|chr[ée]tien|catholique|politique|parti|sexu|homo|prison|dette|mot de passe|code|compte bancaire)/i;
function showSuggestions(sg) {
  const box = $('#suggestion');
  if (sg.reminder) {
    box.innerHTML = `<div>Aura propose un rappel : <strong>${esc(sg.reminder.title)}</strong> — ${esc(dateFmt(sg.reminder.due_iso))}</div><div class="row"><button type="button" class="btn small primary" data-sg="reminder">Créer le rappel</button><button type="button" class="btn small" data-sg="ignore">Ignorer</button></div>`;
  } else if (sg.memory && S.profile.memory_enabled && !INTIME.test(sg.memory)) {   // mémoire activée : son accord est déjà donné
    box.hidden = true; S.backend.addMemory(sg.memory, 'suggested').then(() => toast('Retenu. Vous pouvez l’oublier dans Mémoire.')).catch(() => {}); return;
  } else if (sg.memory) {
    box.innerHTML = `<div>Retenir pour vos prochaines questions : <strong>« ${esc(sg.memory)} »</strong> ?</div><div class="row"><button type="button" class="btn small primary" data-sg="memory">Retenir</button><button type="button" class="btn small" data-sg="ignore">Non merci</button></div>`;
  } else { box.hidden = true; return; }
  box.hidden = false;
  box.onclick = async (e) => {
    const b = e.target.closest('[data-sg]'); if (!b) return;
    try {
      if (b.dataset.sg === 'reminder') { await S.backend.addReminder(sg.reminder.title, sg.reminder.due_iso, 'suggested'); toast('Rappel créé.'); askNotificationPermission(); }
      if (b.dataset.sg === 'memory') { await S.backend.addMemory(sg.memory, 'suggested'); if (!S.profile.memory_enabled) await saveProfile({ memory_enabled: true }); toast('C’est noté. Vous pouvez le retirer dans Mémoire.'); }
    } catch (err) { toast(err.message, true); }
    box.hidden = true;
  };
}

async function onMessageClick(e) {
  const li = e.target.closest('.msg'); if (!li) return;
  const cite = e.target.closest('.cite');
  if (cite) {
    const card = li.querySelector(`[data-src="${cite.dataset.n}"]`);
    if (card) { card.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1400); card.focus(); }
    return;
  }
  const btn = e.target.closest('[data-act]'); if (!btn) return;
  const act = btn.dataset.act;
  const fig = btn.closest('[data-block]');
  const block = fig ? li._blocks?.[Number(fig.dataset.block)] : null;
  if (act === 'plier') {
    const z = li.querySelector('.bubble, .body'), ferme = !z.classList.contains('replie'); li._ouvert = !ferme; plier(li, z, ferme);
    if (ferme && li.getBoundingClientRect().top < $('#thread').getBoundingClientRect().top) li.scrollIntoView({ block: 'start' });
    return;
  }
  if (act === 'deplier-code') {
    const ouvert = !fig.classList.contains('ouvert'), i = fig.dataset.block; (li._codes ??= new Set())[ouvert ? 'add' : 'delete'](i); defil.suivre = false; deplierCode(fig, ouvert);
    if (!ouvert && fig.getBoundingClientRect().top < $('#thread').getBoundingClientRect().top) fig.scrollIntoView({ block: 'start', behavior: 'instant' });
    return majFleches();
  }
  if (act === 'copy') { await copy(texteCopie(li._text), htmlCopie(li._text)); return; }
  if (act === 'regenerer') { const q = li.previousElementSibling; if (!S.streaming && q?.matches('.msg.user')) { speaker.stop(); renvoyer(q, q.querySelector('.bubble').textContent.trim()); } return; }
  if (act === 'choisir') { choisirTexte(li); return; }
  if (act === 'modifier') { modifierMessage(li); return; }
  if (act === 'copy-user') { await copy(li.querySelector('.bubble').textContent); return; }
  if (act === 'partager') { ouvrirPartage({ reponse: li._text, question: li.previousElementSibling?.querySelector?.('.bubble')?.textContent ?? '', fil: filAffiche(), toast, tout: telechargerTout }); return; }
  if (act === 'suite') { const z = li.querySelector('.msg-suite'); z.hidden = !z.hidden; btn.setAttribute('aria-expanded', String(!z.hidden)); if (!z.hidden) z.scrollIntoView({ block: 'nearest' }); return; }
  if (act === 'copier-fil') { const fil = filAffiche(); await copy(filEnTexte(fil), htmlCopie(filEnDocument(fil))); return; }
  if (act === 'tout-fil') { btn.disabled = true; await telechargerTout(filAffiche()); btn.disabled = false; return; }
  if (act === 'partager-tout') { partagerConversation(); return; }
  if (act === 'argent') { openPanel('argent'); return; }
  if (['telecharger', 'png', 'zip', 'word', 'pdf', 'pptx', 'excel', 'stl', 'obj', 'midi', 'wav', 'jouer'].includes(act)) { await donnerCreation(act, btn, li, block); return; }
  if (act === 'copy-code' && block) { await copy(block.code); return; }
  if (act === 'listen') { if (speaker.speaking && speaker.current === li.dataset.id) speaker.stop(); else speaker.speak(speakable(li._text), li.dataset.id); return; }
  if (act === 'essayer' && block) { await testerCode(li, Number(e.target.closest('[data-block]').dataset.block)); return; }
  if (act === 'app-construire') { if (li !== $('#messages').lastElementChild) return toast('Ce plan n’est plus le dernier message : écrivez « oui » sous le plan le plus récent.', true); if (S.streaming) return; btn.disabled = true; $('#input').value = 'Oui, construis l’application'; send(); return; }
  if (act === 'fichier-style' && block) {
    const s = btn.dataset.style; fig.dataset.style = s; fig.querySelectorAll('[data-act="fichier-style"]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    fig.querySelector('.fichier-texte').innerHTML = apercuFichier(lireFichier(block.code).texte, s); return;
  }
  if (act === 'fichier' && block) {
    const f = lireFichier(block.code), voulu = btn.dataset.format, format = voulu === 'pdf' && !pdfPossible(f.texte) ? 'docx' : voulu;
    if (format === 'xlsx') { const t = [...fig.querySelectorAll('table')]; donner(versXlsx(t.map((x, i) => ({ nom: `Tableau ${i + 1}`, lignes: [...x.rows].map((r) => [...r.cells].map((c) => c.innerText)) }))), `${nomSur(f.titre.replace(/\//g, '-'))}.xlsx`); toast('Fichier prêt dans vos téléchargements.'); }
    else { fabriquerDocument(format, f.texte, f.titre, true, fig.dataset.style); if (format !== voulu) toast('Cette écriture n’est pas possible en PDF : voici le fichier Word.'); }
    return;
  }
  if (act === 'app-plein') { pleinEcran(btn.closest('[data-creation]'), btn); return; }
  if (act === 'app-donner' && block) { const t = lireDefinition(block.code).d?.titre ?? 'Application'; donner(fabriquerApplication(block.code), `${nomSur(t.replace(/\//g, '-'))}.html`, 'text/html;charset=utf-8'); toast('Téléchargée. Ce fichier démarre vide : vos données restent dans Aura.'); return; }
  if (act === 'preview' && block) { openPreview(block.code, 'Aperçu'); return; }
  if (act === 'to-workshop' && block) { await saveAsDocument({ kind: 'code', language: block.lang || 'texte', content: block.code, title: guessTitle(block) }); return; }
  if (act === 'save-doc') { await saveAsDocument({ kind: 'document', language: 'markdown', content: deballer(li._text), title: (li._text.match(/^#+\s+(.+)$/m)?.[1] ?? li.previousElementSibling?.querySelector?.('.bubble')?.textContent ?? 'Document').slice(0, 80) }); return; }
  if (act === 'review-version') { openVersionReview(li); return; }
  if (act === 'retry' && S.lastFailed) { S.modifie = S.lastFailed.modifie ?? null; S.regenere = Boolean(S.lastFailed.regenere); $('#input').value = S.lastFailed.message; li.previousElementSibling?.remove(); li.remove(); send(); return; }
  if ((act === 'up' || act === 'down') && li.dataset.id) {
    const rating = act === 'up' ? 1 : -1;
    try {
      await S.backend.feedback(li.dataset.id, rating, rating > 0 ? 'utile' : null);
      li.querySelectorAll('[data-act="up"],[data-act="down"]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      li.querySelector('.fb-reasons')?.remove();
      if (rating > 0) toast('Merci pour votre retour.');
      else {
        // Motif facultatif, en un geste : il indique quoi corriger (fiche, source, recherche).
        const box = document.createElement('div');
        box.className = 'fb-reasons'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Qu’est-ce qui ne va pas ?');
        box.innerHTML = `<span class="meta">Qu’est-ce qui ne va pas ?</span>` + FEEDBACK_REASONS.map(([k, l]) => `<button type="button" class="chip" data-act="reason" data-reason="${k}">${l}</button>`).join('');
        const bar = li.querySelector('.msg-actions'); if (bar) bar.after(box); else li.append(box);
      }
    } catch (err) { toast(err.message, true); }
  }
  if (act === 'reason' && li.dataset.id) {
    try { await S.backend.feedback(li.dataset.id, -1, btn.dataset.reason); li.querySelector('.fb-reasons')?.remove(); toast('Merci : ce retour sera examiné pour corriger Aura.'); } catch (err) { toast(err.message, true); }
  }
}
const FEEDBACK_REASONS = [['faux', 'Incorrect'], ['source_absente', 'Source manquante'], ['incomplet', 'Incomplet'], ['hors_sujet', 'Hors sujet'], ['trop_long', 'Trop long']];
async function copy(text, html = '') {
  const ok = await copierTexte(text, html); toast(ok ? 'Copié.' : 'Copie refusée par ce navigateur : touchez « Partager », puis « Texte ».', !ok);
}
/** La conversation affichée, dans l'ordre. */
const filAffiche = () => [...document.querySelectorAll('#messages > .msg')].map((li) => li.classList.contains('user') ? { role: 'user', content: li.querySelector('.bubble')?.textContent ?? '', fichiers: li._fichiers, perdus: li._perdus ?? 0 } : { role: 'assistant', content: li._text ?? '', complet: li._text ? texteDocument(li) : '', videos: [...li.querySelectorAll('video.studio-result')].map((v) => v._blob).filter(Boolean) }).filter((m) => m.content.trim());
function partagerConversation() { const fil = filAffiche(); if (!fil.length) return toast('Rien à partager pour l’instant.'); ouvrirPartage({ fil, reponse: fil.length === 1 ? fil[0].content : '', depart: 'fil', toast, tout: telechargerTout }); }
/** « ⋯ » d'une conversation du menu : la partager sans l'ouvrir, ou la supprimer. */
async function actionsConversation(id, titre) {
  const d = feuille(titre, (corps) => {
    corps.innerHTML = `<div class="pt-actions"><button type="button" class="btn" data-c="partager">Copier ou partager</button>${S.projects.length ? `<label class="small">Ranger dans un projet<select class="select" data-ranger-projet><option value="" disabled selected>Choisir</option><option value="aucun">Espace personnel</option>${S.projects.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}<button type="button" class="btn" data-c="supprimer">Supprimer</button></div><p class="small muted">Une conversation supprimée est aussi oubliée par la mémoire d’Aura.</p>`;
    corps.onchange = async (e) => { const x = e.target.closest('[data-ranger-projet]'); if (!x) return; const vers = x.value === 'aucun' ? null : x.value; try { await S.backend.moveConversation(id, vers); d.close(); await refreshDrawer(); toast(vers ? `Rangée dans « ${S.projects.find((p) => p.id === vers)?.name} ».` : 'Rangée dans l’espace personnel.'); } catch (err) { d.close(); toast(err.message, true); } };
    corps.onclick = async (e) => {
      const a = e.target.closest('[data-c]')?.dataset.c; if (!a) return;
      try {
        if (a === 'partager') { const fil = (await S.backend.messages(id)).filter((m) => (m.content ?? '').trim()); d.close(); if (!fil.length) return toast('Cette conversation est vide.'); ouvrirPartage({ fil, reponse: fil.length === 1 ? fil[0].content : '', depart: 'fil', toast, tout: telechargerTout }); return; }
        if (!confirm('Supprimer définitivement cette conversation ?')) return;
        await S.backend.deleteConversation(id); d.close(); if (S.conversationId === id) newConversation(); await refreshDrawer(); toast('Conversation supprimée.');
      } catch (err) { d.close(); toast(err.message, true); }
    };
  });
  d.querySelector('[data-fin]').textContent = 'Fermer';
}
const VEUT_FIL = /(?<!\p{L})(partag|copi|export|t[ée]l[ée]charg|envo[iy]|r[ée]sum|r[ée]cap|sauvegard|enregistr)\p{L}*(?!\p{L}).{0,50}(?<!\p{L})(conversations?|discussions?|[ée]changes?)(?!\p{L})/iu, VEUT_ARGENT = /(?<!\p{L})(gagner (?:de l['’]|plus d['’]|un peu d['’])?argent|activit[ée] (?:qui rapporte|rentable|g[ée]n[ée]ratrice)|(?:lancer|cr[ée]er|d[ée]marrer|ouvrir) (?:mon|un|une|ma) (?:petite? )?(?:business|commerce|activit[ée]|boutique|entreprise))(?!\p{L})/iu;
/** Bouton utile sous la réponse, quand la demande correspond à un outil d'Aura. */
function proposerOutil(li, question) {
  const q = String(question ?? '').slice(0, 1200), b = q.length < 700 && VEUT_FIL.test(q) ? ['partager-tout', 'Copier ou partager toute la conversation'] : VEUT_ARGENT.test(q) ? ['argent', 'Ouvrir « Gagner de l’argent »'] : null;
  if (b) li.querySelector('.notices').insertAdjacentHTML('beforeend', `<button type="button" class="btn" data-act="${b[0]}">${b[1]}</button>`);
}
/** Menu de partage du téléphone (WhatsApp, SMS, e-mail) ; sans ce menu, WhatsApp directement. */
async function partager(text, document = false) { if (document) ouvrirPartage({ reponse: text, toast }); else await envoyer(texteCopie(text, { gras: true }), toast); }
const TAILLES = [['1', 'Normale'], ['1.15', 'Grande'], ['1.3', 'Très grande']];
function setTaille(t) { document.documentElement.style.setProperty('--taille', TAILLES.some(([v]) => v === t) ? t : '1'); }
function guessTitle(block) {
  return nomFichier(block);
}
/** Une réponse courte n'a pas besoin d'être gardée comme document. */
const aGarder = (brut) => { const t = sansFilm(brut); return t.length >= 400 || /^#{1,4}\s|^\|.+\||```/m.test(t); };
async function saveAsDocument(doc) {
  try {
    const id = await S.backend.createDocument({ ...doc, projectId: S.projectId, conversationId: S.conversationId, author: 'assistant', note: 'Créé depuis la conversation' });
    toast('Enregistré dans vos Fichiers. Vous seul pouvez le voir.');
    openDocument(id);
  } catch (e) { toast(e.message, true); }
}

// ------------------------------------------------------------------ Atelier : documents, code, versions, aperçu isolé
function previewDoc(code) {
  // Exécution isolée : iframe sandbox sans même origine, réseau coupé par une politique de sécurité dédiée.
  const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:; media-src data: blob:; connect-src \'none\'; form-action \'none\'">';
  const src = /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, (m) => `${m}${csp}`) : `<!doctype html><html><head><meta charset="utf-8">${csp}<meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${code}</body></html>`;
  return `<iframe class="preview-frame" title="Aperçu isolé (sans accès au réseau)" sandbox="allow-scripts allow-modals" referrerpolicy="no-referrer" srcdoc="${esc(src)}"></iframe><p class="small muted">Aperçu exécuté dans un espace isolé : pas d’accès au réseau, à vos données ni à cette page.</p>`;
}
function openPreview(code, title) { openSheet(title, previewDoc(code), { wide: true }); }

async function renderWorkshop(body) {
  const docs = await S.backend.documents(S.projectId);
  body.innerHTML = `<div class="row-gap" style="margin-bottom:12px"><button type="button" class="btn small primary" data-w="new-doc">+ Document</button><button type="button" class="btn small" data-w="new-code">+ Fichier de code</button></div>
    ${docs.length ? `<ul class="list">${docs.map((d) => `<li class="item"><div class="grow"><div class="t">${esc(d.title)}</div><div class="s">${d.kind === 'code' ? `Code ${esc(d.language ?? '')}` : 'Document'} · v${d.current_version} · ${esc(dateFmt(d.updated_at))}</div></div><button type="button" class="btn small" data-open="${d.id}">Ouvrir</button></li>`).join('')}</ul>` : '<p class="muted">Aucun document. Enregistrez une réponse ou un bloc de code depuis la conversation, ou créez-en un ici.</p>'}`;
  body.onclick = async (e) => {
    const o = e.target.closest('[data-open]'); if (o) return openDocument(o.dataset.open);
    const w = e.target.closest('[data-w]'); if (!w) return;
    const isCode = w.dataset.w === 'new-code';
    try {
      const id = await S.backend.createDocument({ kind: isCode ? 'code' : 'document', language: isCode ? 'html' : 'markdown', title: isCode ? 'index.html' : 'Nouveau document', content: isCode ? '<!doctype html>\n<html lang="fr">\n<head><meta charset="utf-8"><title>Ma page</title></head>\n<body>\n  <h1>Bonjour</h1>\n</body>\n</html>' : '# Titre\n\n', projectId: S.projectId });
      openDocument(id);
    } catch (err) { toast(err.message, true); }
  };
}

async function openDocument(id) {
  const docs = await S.backend.documents(null);
  const d = docs.find((x) => x.id === id); if (!d) return toast('Document introuvable.', true);
  const content = await S.backend.version(id, d.current_version);
  const canPreview = d.kind === 'code' && ['html', 'htm', 'svg'].includes(d.language ?? '');
  const body = openSheet(d.title, `<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="edit">Modifier</button>${canPreview ? '<button type="button" role="tab" aria-selected="false" data-tab="preview">Aperçu</button>' : ''}<button type="button" role="tab" aria-selected="false" data-tab="versions">Versions (${d.current_version})</button></div><div id="docPane"></div>`, { wide: true });
  const pane = $('#docPane', body);
  let draft = content;
  const showEdit = () => {
    pane.innerHTML = `<div class="field"><label for="docTitle">Titre</label><input id="docTitle" class="input" value="${esc(d.title)}" maxlength="120"></div>
      <div class="field"><label for="docText">${d.kind === 'code' ? `Code (${esc(d.language ?? '')})` : 'Contenu (Markdown)'}</label><textarea id="docText" class="textarea ${d.kind === 'code' ? 'mono' : ''}" spellcheck="${d.kind !== 'code'}">${esc(draft)}</textarea></div>
      <div class="row-gap"><button type="button" class="btn primary" data-d="save">Enregistrer la version ${d.current_version + 1}</button><button type="button" class="btn" data-d="ask">Demander à Aura de modifier</button><button type="button" class="btn" data-d="download">Télécharger</button>${d.kind === 'document' ? '<button type="button" class="btn" data-d="word">Word</button><button type="button" class="btn" data-d="pdf">PDF</button>' : ''}<button type="button" class="btn danger" data-d="delete">Supprimer</button></div>`;
    $('#docText', pane).addEventListener('input', (e) => { draft = e.target.value; });
  };
  const tab = async (name) => {
    body.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    if (name === 'edit') showEdit();
    if (name === 'preview') pane.innerHTML = previewDoc(draft);
    if (name === 'versions') {
      const vs = await S.backend.versions(id);
      pane.innerHTML = `<ul class="list">${vs.map((v) => `<li class="item"><div class="grow"><div class="t">Version ${v.version}${v.version === d.current_version ? ' (actuelle)' : ''}</div><div class="s">${v.author === 'assistant' ? 'Aura' : 'Vous'} · ${esc(dateFmt(v.created_at))}${v.note ? ` · ${esc(v.note)}` : ''}</div></div>${v.version !== d.current_version ? `<button type="button" class="btn small" data-cmp="${v.version}">Comparer</button><button type="button" class="btn small" data-restore="${v.version}">Restaurer</button>` : ''}</li>`).join('')}</ul><div id="cmpOut" style="margin-top:12px"></div>`;
    }
  };
  showEdit();
  body.onclick = async (e) => {
    const t = e.target.closest('[data-tab]'); if (t) return tab(t.dataset.tab);
    const cmp = e.target.closest('[data-cmp]');
    if (cmp) { const old = await S.backend.version(id, Number(cmp.dataset.cmp)); const df = lineDiff(old, content); const st = diffStats(df); $('#cmpOut', pane).innerHTML = `<p class="small muted">De la version ${cmp.dataset.cmp} à la version ${d.current_version} : ${st.added} ligne(s) ajoutée(s), ${st.removed} retirée(s).</p>${renderDiff(df)}`; return; }
    const rs = e.target.closest('[data-restore]');
    if (rs) { const old = await S.backend.version(id, Number(rs.dataset.restore)); await S.backend.saveVersion(id, old, 'user', `Restauration de la version ${rs.dataset.restore}`); toast('Version restaurée (nouvelle version créée).'); return openDocument(id); }
    const a = e.target.closest('[data-d]'); if (!a) return;
    if (a.dataset.d === 'save') {
      const title = $('#docTitle', pane)?.value.trim();
      try {
        if (title && title !== d.title) await S.backend.renameDocument(id, title);
        if (draft === content) { toast(title !== d.title ? 'Titre mis à jour.' : 'Aucune modification à enregistrer.'); return; }
        await S.backend.saveVersion(id, draft, 'user', null); toast(`Version ${d.current_version + 1} enregistrée.`); openDocument(id);
      } catch (err) { toast(err.message, true); }
    }
    if (a.dataset.d === 'ask') {
      if (S.backend.kind === 'local') return toast('La modification par Aura nécessite la connexion au serveur.', true);
      if (draft !== content) await S.backend.saveVersion(id, draft, 'user', 'Avant modification par Aura');
      S.documentId = id; S.documentTitle = d.title; renderContext(); closeSheet();
      $('#input').value = ''; $('#input').placeholder = `Que faut-il changer dans « ${d.title} » ?`; $('#input').focus();
    }
    if (a.dataset.d === 'word' || a.dataset.d === 'pdf') return fabriquerDocument(a.dataset.d, draft, d.title.replace(/\.\w+$/, ''));
    if (a.dataset.d === 'download') {
      const blob = new Blob([draft], { type: 'text/plain;charset=utf-8' });
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: d.kind === 'document' && !/\.\w+$/.test(d.title) ? `${d.title}.md` : d.title });
      link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    }
    if (a.dataset.d === 'delete' && confirm(`Supprimer « ${d.title} » et toutes ses versions ?`)) { await S.backend.deleteDocument(id); toast('Document supprimé.'); openPanel('workshop'); }
  };
}
function renderDiff(df) { return `<div class="diff" role="region" aria-label="Différences">${df.map((x) => `<div class="${x.op}">${esc(x.text)}</div>`).join('')}</div>`; }

function offerVersion(li) {
  const acts = li.querySelector('.msg-actions');
  acts.insertAdjacentHTML('afterbegin', `<button type="button" data-act="review-version">${ICON.doc}<span>Comparer et enregistrer</span></button>`);
}
async function openVersionReview(li) {
  const id = S.documentId; if (!id) return toast('Aucun document en cours de modification.', true);
  const docs = await S.backend.documents(null); const d = docs.find((x) => x.id === id);
  const current = await S.backend.version(id, d.current_version);
  const proposed = li._blocks.reduce((a, b) => (b.code.length > a.length ? b.code : a), '');
  const df = lineDiff(current, proposed); const st = diffStats(df);
  const body = openSheet(`Modification proposée — ${d.title}`, `<p class="small">${st.added} ligne(s) ajoutée(s), ${st.removed} retirée(s). Rien n’est enregistré sans votre accord.</p>${renderDiff(df)}<div class="row-gap" style="margin-top:12px"><button type="button" class="btn primary" data-v="accept">Enregistrer comme version ${d.current_version + 1}</button>${d.kind === 'code' && ['html', 'htm'].includes(d.language) ? '<button type="button" class="btn" data-v="preview">Aperçu</button>' : ''}<button type="button" class="btn" data-close>Annuler</button></div>`, { wide: true });
  body.onclick = async (e) => {
    const v = e.target.closest('[data-v]'); if (!v) return;
    if (v.dataset.v === 'preview') { body.insertAdjacentHTML('beforeend', previewDoc(proposed)); v.remove(); return; }
    try { await S.backend.saveVersion(id, proposed, 'assistant', 'Modification proposée par Aura'); toast(`Version ${d.current_version + 1} enregistrée.`); openDocument(id); } catch (err) { toast(err.message, true); }
  };
}

// ------------------------------------------------------------------ Panneaux
async function openPanel(name, fichiers = null, options = {}) {
  markPanel(name); markTab({ files: 'files', settings: 'settings', recherche: 'recherche', projects: 'projects', projet: 'projects' }[name] ?? (name ? 'tools' : 'chat'));
  try {
    if (name === 'workshop') return renderWorkshop(openSheet('Atelier', '<p class="muted">Chargement…</p>', { wide: true }));
    if (name === 'demarches') {
      if (S.backend.kind !== 'remote') return toast('Les démarches pas à pas nécessitent la connexion au serveur Aura.', true);
      return renderDemarches(openSheet('Démarches', '', { wide: true }), { backend: S.backend, toast, onLetter: (prompt) => { closeSheet(); $('#input').value = prompt; autosize(); send(); } });
    }
    if (name === 'emploi') {
      if (S.backend.kind !== 'remote') return toast('La veille emploi nécessite la connexion au serveur Aura.', true);
      return renderEmploi(openSheet('Emploi', '', { wide: true }), { backend: S.backend, toast, account: { anonymous: S.user?.anonymous !== false, email: S.user?.email ?? null, get digest() { return Boolean(S.profile.email_digest); }, set digest(v) { S.profile.email_digest = v; } }, onLetter: (prompt) => { closeSheet(); $('#input').value = prompt; autosize(); send(); } });
    }
    if (name === 'apprendre') { if (S.backend.kind !== 'remote') return toast('Le mode Apprendre nécessite la connexion au serveur Aura.', true); return renderApprendre(openSheet('Apprendre', '', { wide: true }), { backend: S.backend, toast, prefill: S.apprendrePrefill ?? '' }); }
    if (name === 'document') return renderDocument(openSheet('Document', '', { wide: true }), { backend: S.backend, toast, fichiers, ...options, rediger: () => openPanel('rapports'),
      demanderAura: ({ nom, texte, question, note }) => { closeSheet(); S.attachment = { name: nom, text: texte, document: true }; renderContext(); const input = $('#input'); if (note) toast(note, true); if (question) { input.value = question; autosize(); send(); } else { input.placeholder = 'Votre question sur ce document…'; input.focus(); } },
      garder: async (titre, contenu) => { await S.backend.createDocument({ kind: 'document', language: 'markdown', title: titre.slice(0, 120), content: contenu, projectId: S.projectId, conversationId: null, author: 'user', note: 'Document importé' }); toast('Gardé dans l’atelier.'); } });
    if (name === 'argent') return renderArgent(openSheet('Gagner de l’argent', '', { wide: true }), { toast, partager, copier: copy, demander: (t) => { closeSheet(); $('#input').value = t; autosize(); send(); }, facture: () => openPanel('facture'), demarches: () => openPanel('demarches') });
    if (name === 'exploitation') { if (S.backend.kind !== 'remote') return toast('Le suivi d’exploitation nécessite la connexion au serveur Aura.', true); return await renderExploitation(openSheet('Suivi d’exploitation', '<p class="muted">Chargement…</p>', { wide: true }), { backend: S.backend, toast, projet: options.projet, titre: (t) => { $('#sheetTitle').textContent = t; }, rapport: (projet, valeurs) => openPanel('rapports', null, { projet, depart: { modele: 'releve', valeurs } }) }); }
    if (name === 'rapports') return renderRapports(openSheet('Rédiger un document', '', { wide: true }), { toast, partager, backend: S.backend, depart: options.depart, projet: options.projet ?? S.projects.find((p) => p.id === S.projectId) ?? null, ecrire: () => { closeSheet(); $('#input').value = 'Rédige '; autosize(); $('#input').focus(); }, demander: (t) => { if (t.length > 8000) return toast('Ce document est trop long pour être envoyé en une fois.', true); closeSheet(); newConversation(); $('#input').value = t; autosize(); send(); } });
    if (name === 'facture') return renderFacture(openSheet('Devis et factures', '', { wide: true }), { toast, partager });
    if (name === 'files') return renderFiles(openSheet('Mes fichiers', '<p class="muted">Chargement…</p>'));
    if (name === 'taches') {
      if (S.backend.kind !== 'remote') return toast('Les tâches nécessitent la connexion au serveur Aura.', true);
      return await renderTaches(openSheet('Tâches', '<p class="muted">Chargement…</p>'), { backend: S.backend, toast, ouvrir: (id) => { closeSheet(); loadConversation(id); }, ecrire: (t) => { closeSheet(); const c = $('#input'); c.value = t; autosize(); c.focus(); } });
    }
    if (name === 'reminders') return renderReminders(openSheet('Rappels', '<p class="muted">Chargement…</p>'));
    if (name === 'prompts') return renderPrompts(openSheet('Prompts et rôles', ''), { backend: S.backend, toast, dernier: [...document.querySelectorAll('#messages .msg.user .bubble')].at(-1)?.textContent?.trim() ?? '', utiliser: (t) => { closeSheet(); $('#input').value = t; autosize(); $('#input').focus(); } });
    if (name === 'memory') return renderMemory(openSheet('Mémoire', '<p class="muted">Chargement…</p>'));
    if (name === 'credits') return renderCredits(openSheet('Aura Premium', '<p class="muted">Chargement…</p>'));
    if (name === 'settings') return renderSettings(openSheet('Réglages', ''));
    if (name === 'account') return renderAccount(openSheet('Mon compte', ''));
    if (name === 'recherche') return await renderRecherche(openSheet('Recherche', '<p class="muted">Chargement…</p>', { wide: true }), { backend: S.backend, toast, aller: allerEspace, mission: options.mission, envoyer: (t, portee) => { closeSheet(); newConversation(); S.portee = portee; $('#input').value = t; autosize(); send(); S.portee = null; } });   // portée choisie : pour ce message seulement
    if (name === 'projects') return await renderProjets(openSheet('Projets', '<p class="muted">Chargement…</p>', { wide: true }), { backend: S.backend, aller: allerEspace });
    if (name === 'projet') return await renderProjet(openSheet(options.projet.name, '<p class="muted">Chargement…</p>', { wide: true }), { backend: S.backend, toast, aller: allerEspace, ...options });
    if (name === 'project-new') return renderProjectForm(openSheet('Nouveau projet', ''), null);
  } catch (e) { toast(e.message, true); }
}

/** Pages principales du menu. « Discussion » rouvre la dernière discussion, ou en commence une. */
async function allerPage(page) {
  closeSheet(); closeDrawer();
  if (page === 'accueil') { newConversation(); return markTab('accueil'); }
  if (!S.conversationId && !S.streaming) { const [c] = await S.backend.conversations(S.projectId).catch(() => []); if (c) await loadConversation(c.id); else $('#input').focus(); }
  markTab('chat');
}
/** Une ligne ou un bouton de l'espace de travail : conversation, recherche, projet, document ou page du menu. */
async function allerEspace(k, projet) {
  const [sorte, id, suite] = k.split(':');
  if (sorte === 'conv') { closeSheet(); return loadConversation(id); }
  if (sorte === 'mission') return openPanel('recherche', null, { mission: id });
  if (sorte === 'doc') return openDocument(id);
  if (sorte === 'panel') return openPanel(id);
  if (sorte === 'projet') { const p = S.projects.find((x) => x.id === id) ?? (await S.backend.projects().catch(() => [])).find((x) => x.id === id); return p ? openPanel('projet', null, { projet: p, onglet: suite }) : toast('Projet introuvable.', true); }
  if (sorte === 'nouvelle') { closeSheet(); return selectProject(projet.id); }
  if (sorte === 'rediger') return openPanel('rapports', null, { projet });
  if (sorte === 'exploitation') return openPanel('exploitation', null, { projet });
  if (sorte === 'fichiers') { S.projectId = projet.id; refreshDrawer(); return openPanel('files'); }
  if (sorte === 'modifier') return renderProjectForm(openSheet('Modifier le projet', ''), projet);
}
function renderProjectForm(body, p) {
  body.innerHTML = `<form id="projForm"><div class="field"><label for="pName">Nom</label><input id="pName" class="input" required maxlength="80" value="${esc(p?.name ?? '')}" autofocus></div>
    <div class="field"><label for="pDesc">Description</label><input id="pDesc" class="input" maxlength="500" value="${esc(p?.description ?? '')}"></div>
    <div class="field"><label for="pInstr">Consignes pour Aura</label><textarea id="pInstr" class="textarea" maxlength="4000" placeholder="Ex. : Réponds en tant que conseiller d’une petite entreprise du bâtiment, ton formel, montants hors taxes.">${esc(p?.instructions ?? '')}</textarea><span class="help">Appliquées à toutes les questions posées dans ce projet.</span></div>
    <div class="row-gap"><button class="btn primary" type="submit">${p ? 'Enregistrer' : 'Créer le projet'}</button>${p ? '<button type="button" class="btn danger" data-del>Supprimer le projet</button>' : ''}</div></form>`;
  $('#pName', body).focus();
  $('#projForm', body).onsubmit = async (e) => {
    e.preventDefault();
    try { const id = await S.backend.saveProject({ id: p?.id, name: $('#pName', body).value.trim(), description: $('#pDesc', body).value.trim(), instructions: $('#pInstr', body).value.trim() }); closeSheet(); await selectProject(id); } catch (err) { toast(err.message, true); }
  };
  body.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!confirm('Supprimer ce projet ? Ses conversations et documents sont conservés dans l’espace personnel.')) return;
    await S.backend.deleteProject(p.id); closeSheet(); selectProject(null);
  });
}

async function renderFiles(body) {
  const [files, pieces] = await Promise.all([S.backend.files(), S.backend.pieces().catch(() => [])]);
  const st = { ready: 'Prêt', processing: 'Analyse…', uploaded: 'Envoyé', failed: 'Échec' };
  body.innerHTML = `<p class="small muted">PDF, Word, texte, CSV ou HTML — 10 Mo maximum. Vos fichiers sont privés : seul votre compte peut les lire, et Aura ne les consulte que si « Mes fichiers » est coché.</p>
    <button type="button" class="btn primary" data-up ${S.backend.kind === 'local' ? 'disabled' : ''}>Importer un fichier</button>
    <ul class="list" style="margin-top:12px">${files.map((f) => `<li class="item"><div class="grow"><div class="t">${esc(f.name)}</div><div class="s">${st[f.status] ?? f.status} · ${Math.max(1, Math.round(f.size_bytes / 1024))} Ko${f.status === 'ready' ? ` · ${f.chunk_count} passages` : ''}${f.error ? ` · ${esc(f.error)}` : ''}</div></div><button type="button" class="btn small danger" data-del="${f.id}" aria-label="Supprimer ${esc(f.name)}">Supprimer</button></li>`).join('') || '<li class="muted small">Aucun fichier.</li>'}</ul>
    ${pieces.length ? `<h3 class="pieces-titre">Envoyés dans vos conversations</h3><p class="small muted">Aura garde le texte de ces documents pour s’en souvenir. Seul votre compte peut les voir, et ils restent là tant que vous ne les effacez pas.</p>
    <ul class="list">${pieces.map((p) => `<li class="item"><div class="grow"><div class="t">${esc(p.nom)}</div><div class="s">${new Date(p.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div><button type="button" class="btn small danger" data-piece="${p.id}" aria-label="Supprimer ${esc(p.nom)}">Supprimer</button></li>`).join('')}</ul>${pieces.length > 1 ? '<button type="button" class="btn danger" data-pieces style="margin-top:12px">Tout supprimer</button>' : ''}` : ''}`;
  body.onclick = async (e) => {
    const une = e.target.closest('[data-piece]'), toutes = e.target.closest('[data-pieces]');
    if ((une || toutes) && confirm(une ? 'Supprimer ce document ? Aura ne s’en souviendra plus.' : 'Supprimer tous ces documents ? Aura ne s’en souviendra plus.')) {
      try { await S.backend.deletePieces(une ? [une.dataset.piece] : pieces.map((p) => p.id)); S.contexte = null; toast('Supprimé.'); } catch (x) { toast(`Suppression impossible : ${x.message}`, true); }
      return renderFiles(body);
    }
    if (e.target.closest('[data-up]')) { S.versFichiers = true; $('#fileInput').click(); }
    const d = e.target.closest('[data-del]');
    if (d && confirm('Supprimer définitivement ce fichier ?')) { await S.backend.deleteFile(files.find((f) => f.id === d.dataset.del)); renderFiles(body); }
  };
}
/** Fichiers choisis, collés ou déposés : préparés sur l'appareil, ils attendent au-dessus de la zone d'écriture. On ne quitte jamais la discussion. */
async function joindre(liste) {
  if (S.backend.kind === 'local') return toast('L’import de fichiers nécessite la connexion au serveur Aura.', true);
  S.pieces ??= [];
  for (const f of liste) {
    if (S.pieces.length >= MAX_PIECES) { toast(`${MAX_PIECES} fichiers au maximum par message.`, true); break; }
    if (estImage(f) && S.pieces.filter((p) => p.image).length >= MAX_IMAGES) { toast(`${MAX_IMAGES} images au maximum par message.`, true); continue; }
    if (/^(image|video)\//.test(f.type)) S.medias = [...(S.medias ?? []), f].slice(-20);   // repris si la personne demande un montage
    const p = { nom: f.name || 'image.png', image: estImage(f), son: /^(audio|video)\//.test(f.type), pret: false, original: f };
    S.pieces.push(p); renderContext();
    preparer(f, { transcrire: (x) => S.backend.transcribe(x) }).then((r) => { Object.assign(p, r, { vignette: r.reference, pret: true }); if (r.note) toast(r.note); })
      .catch((e) => { S.pieces = S.pieces.filter((x) => x !== p); toast(`« ${p.nom} » : ${e.message}`, true); }).finally(renderContext);
  }
  $('#input').focus();
}
/** Ajoute au message ses pièces jointes, ou ce qui a été envoyé plus tôt dans la discussion. */
function joindreAuMessage(payload, pieces, text) {
  if (pieces.length) {
    const textes = pieces.filter((p) => p.texte), images = pieces.flatMap((p) => p.images ?? []).slice(0, MAX_IMAGES), reference = pieces.find((p) => p.reference)?.reference;
    const nom = pieces.map((p) => p.nom).join(', ').slice(0, 200), texte = textes.length === 1 ? textes[0].texte : textes.map((p) => `# ${p.nom}\n${p.texte}`).join('\n\n');
    S.contexte = { nom, texte, images, reference, vue: '' }; S.attachment = null;
    Object.assign(payload, { attachment_name: nom, attachment_text: texte || null, attachment_document: !pieces.every((p) => p.son), ...(images.length ? { images, ...(reference ? { image_reference: reference } : {}) } : {}) });
  } else if (S.contexte && !S.attachment && !payload.voice) {
    const c = S.contexte, encore = c.reference && reparleImage(text);
    const texte = [c.vue && !encore ? `Ce que montre l'image jointe :\n${c.vue}` : '', c.texte].filter(Boolean).join('\n\n');
    if (texte || encore) Object.assign(payload, { attachment_name: c.nom, attachment_text: texte || null, attachment_document: true, attachment_suite: true, ...(encore ? { images: c.images, image_reference: c.reference } : {}) });
  }
}
/** Panneau « Mes fichiers » : import dans la bibliothèque personnelle. */
async function uploadFile(file) {
  try { controlerFichier(file.name, new Uint8Array(await file.slice(0, 4096).arrayBuffer())); } catch (e) { return toast(`« ${file.name} » : ${e.message}`, true); }
  // Audio ou vidéo : transcription, puis le texte accompagne la prochaine question.
  if (/^(audio|video)\//.test(file.type) || /\.(mp3|m4a|wav|ogg|oga|opus|flac|aac|mp4|webm|mov|mpeg)$/i.test(file.name)) {
    if (file.size > 25 * 1024 * 1024) return toast('Audio ou vidéo trop lourd : 25 Mo au maximum.', true);
    toast(`J’écoute « ${file.name} »…`); setAura('thinking');
    try {
      const r = await S.backend.transcribe(file);
      S.attachment = { name: file.name, text: r.text };
      renderContext();
      const input = $('#input');
      if (!input.value.trim()) { input.value = 'Résume ce que dit cet enregistrement.'; autosize(); }
      toast('Transcription prête : posez votre question ou envoyez.');
      input.focus();
    } catch (e) { toast(e.message, true); }
    setAura('idle');
    return;
  }
  if (!/\.(pdf|docx|txt|md|csv|json|html?)$/i.test(file.name)) return openPanel('document', [file]);   // Excel, PowerPoint, photo… : lus sur l'appareil
  if (file.size > 10 * 1024 * 1024) return openPanel('document', [file]);
  toast(`Import de « ${file.name} »…`);
  setAura('searching');
  const hide = splash('04-exploration', `Analyse de « ${file.name} » en cours…`);
  try {
    const r = await S.backend.uploadFile(file, S.projectId);
    toast(`« ${file.name} » est prêt (${r.chunks} passages).${r.semantic ? '' : ' Recherche par mots-clés uniquement.'}`);
    $('#filesToggle').checked = true;
    if (!$('#sheet').hidden && $('#sheetTitle').textContent === 'Mes fichiers') renderFiles($('#sheetBody'));
  } catch (e) { if (/Aucun texte lisible/.test(e.message)) { hide(); setAura('idle'); return openPanel('document', [file]); } toast(e.message, true); }
  hide();
  setAura('idle');
}

async function renderReminders(body) {
  const list = await S.backend.reminders();
  const now = Date.now();
  const local = new Date(Date.now() + 86400e3 - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
  body.innerHTML = `<form id="remForm" class="field"><label for="remTitle">Nouveau rappel</label><input id="remTitle" class="input" required maxlength="160" placeholder="Ex. : Déposer le dossier à la CNPS"><input id="remDate" class="input" type="datetime-local" required value="${local}" aria-label="Date et heure du rappel"><button class="btn primary" type="submit">Ajouter</button></form>
    <p class="small muted">Les rappels s’affichent quand Aura est ouverte${'Notification' in window ? ' et, si vous l’autorisez, en notification' : ''}. Aura peut en proposer, jamais en créer sans votre accord.</p>
    <ul class="list">${list.map((r) => `<li class="item ${r.status === 'active' && Date.parse(r.due_at) <= now ? 'due' : ''}"><div class="grow"><div class="t" style="${r.status === 'done' ? 'text-decoration:line-through' : ''}">${esc(r.title)}</div><div class="s">${esc(dateFmt(r.due_at))}${r.origin === 'suggested' ? ' · proposé par Aura' : ''}</div></div>${r.status === 'active' ? `<button type="button" class="btn small" data-done="${r.id}">Fait</button>` : ''}<button type="button" class="btn small" data-dismiss="${r.id}" aria-label="Supprimer le rappel">×</button></li>`).join('') || '<li class="muted small">Aucun rappel.</li>'}</ul>`;
  $('#remForm', body).onsubmit = async (e) => {
    e.preventDefault();
    const when = new Date($('#remDate', body).value);
    if (!(when > new Date())) return toast('Choisissez une date future.', true);
    await S.backend.addReminder($('#remTitle', body).value.trim(), when.toISOString(), 'user'); askNotificationPermission(); renderReminders(body);
  };
  body.onclick = async (e) => {
    const d = e.target.closest('[data-done]'), x = e.target.closest('[data-dismiss]');
    if (d) { await S.backend.setReminderStatus(d.dataset.done, 'done'); renderReminders(body); }
    if (x) { await S.backend.setReminderStatus(x.dataset.dismiss, 'dismissed'); renderReminders(body); }
  };
}
function askNotificationPermission() { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); }
const notified = new Set(JSON.parse(sessionStorage.getItem('aura-notified') || '[]'));
async function checkTaches() {
  if (S.backend?.kind !== 'remote') return;
  const cle = 'aura-taches-vu', vu = localStorage.getItem(cle), liste = await S.backend.taches().catch(() => null); if (!liste) return;
  const neufs = vu ? nouveaux(liste, vu) : [], dernier = liste.map((t) => t.derniere ?? '').sort().at(-1) ?? '';
  if (dernier > (vu ?? '') || !vu) localStorage.setItem(cle, dernier || new Date().toISOString());
  for (const t of neufs.slice(0, 3)) {
    toast(`${t.etat === 'echec' ? 'Tâche non aboutie' : 'Résultat prêt'} : ${t.titre}`);
    if ('Notification' in window && Notification.permission === 'granted' && !poussees()) { try { new Notification('Aura', { body: t.titre, tag: t.id }); } catch { /* notifications indisponibles */ } }
  }
  // La conversation ouverte montre le résultat sans recharger la page.
  if (neufs.some((t) => t.conversation_id === S.conversationId) && !S.streaming) loadConversation(S.conversationId);
}
async function checkReminders() {
  checkTaches();
  if (!S.backend) return;
  const due = (await S.backend.reminders().catch(() => [])).filter((r) => r.status === 'active' && Date.parse(r.due_at) <= Date.now() && !notified.has(r.id));
  for (const r of due) {
    notified.add(r.id);
    toast(`Rappel : ${r.title}`);
    if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('Rappel Aura', { body: r.title, tag: r.id }); } catch { /* notifications indisponibles */ } }
  }
  sessionStorage.setItem('aura-notified', JSON.stringify([...notified]));
}

async function renderMemory(body) {
  const list = await S.backend.memories();
  const on = Boolean(S.profile.memory_enabled);
  body.innerHTML = `${S.backend.setRappel ? `<label class="switch"><span><strong>Se souvenir de mes conversations</strong><br><span class="s">Aura retrouve seule ce dont vous avez parlé aujourd’hui, hier ou avant, et ce que vous aviez prévu d’aborder. Une conversation supprimée est oubliée.</span></span><input type="checkbox" id="memRappel" ${S.backend.rappel ? 'checked' : ''}></label>` : ''}
    <label class="switch"><span><strong>Retenir des informations sur moi</strong><br><span class="s">Aura garde les informations utiles que vous lui dites (métier, ville, goûts) et tient compte de la liste ci-dessous. Pour un sujet intime, elle vous demande d’abord.</span></span><input type="checkbox" id="memOn" ${on ? 'checked' : ''}></label>
    <form id="memForm" class="field" style="margin-top:12px"><label for="memText">Ajouter une information</label><input id="memText" class="input" maxlength="300" minlength="3" required placeholder="Ex. : Je suis comptable et j’aime la randonnée"><button class="btn" type="submit">Retenir</button></form>
    <ul class="list">${list.map((m) => `<li class="item"><div class="grow"><div>${esc(m.content)}</div><div class="s">${m.origin === 'suggested' ? 'Proposé par Aura, accepté par vous' : 'Ajouté par vous'}</div></div><button type="button" class="btn small" data-mem="${m.id}">Modifier</button><button type="button" class="btn small" data-forget="${m.id}">Oublier</button></li>`).join('') || '<li class="muted small">Aura ne retient rien pour l’instant.</li>'}</ul>
    ${list.length ? '<button type="button" class="btn small" data-mem-export>Télécharger ma mémoire</button>' : ''}`;
  if ($('#memRappel', body)) $('#memRappel', body).onchange = async (e) => { try { await S.backend.setRappel(e.target.checked); toast(e.target.checked ? 'Aura se souvient de vos conversations.' : 'Aura ne regarde plus vos anciennes conversations.'); } catch (err) { e.target.checked = !e.target.checked; toast(err.message, true); } };
  $('#memOn', body).onchange = async (e) => { await saveProfile({ memory_enabled: e.target.checked }); };
  $('#memForm', body).onsubmit = async (e) => { e.preventDefault(); await S.backend.addMemory($('#memText', body).value.trim()); if (!S.profile.memory_enabled) await saveProfile({ memory_enabled: true }); renderMemory(body); };
  body.onclick = async (e) => { const f = e.target.closest('[data-forget]'); if (f) { await S.backend.deleteMemory(f.dataset.forget); return renderMemory(body); }
    const b = e.target.closest('[data-mem]'), m = b && list.find((x) => String(x.id) === b.dataset.mem);
    if (m) {
      const li = b.closest('li'); li.innerHTML = `<form class="grow field"><label for="memEdit">Modifier cette information</label><input id="memEdit" class="input" maxlength="300" minlength="3" required value="${esc(m.content)}"><div class="row-gap"><button class="btn primary" type="submit">Enregistrer</button><button class="btn" type="button" data-mem-non>Annuler</button></div></form>`;
      const champ = $('#memEdit', li); champ.focus(); $('form', li).onsubmit = async (ev) => { ev.preventDefault(); const v = champ.value.trim(); if (v.length < 3) return; try { if (v !== m.content) await S.backend.updateMemory(m.id, v); toast('Information modifiée.'); renderMemory(body); } catch (err) { toast(err.message, true); } };
    }
    if (e.target.closest('[data-mem-non]')) renderMemory(body);
    if (e.target.closest('[data-mem-export]')) { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([`Ce qu’Aura retient sur moi, le ${new Date().toLocaleDateString('fr-FR')}\n\n${list.map((x) => `- ${x.content}`).join('\n')}\n`], { type: 'text/plain;charset=utf-8' })), download: 'ma-memoire-aura.txt' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Mémoire téléchargée.'); }
  };
}
async function saveProfile(patch) {
  try { await S.backend.updateProfile(patch); Object.assign(S.profile, patch); toast('Préférence enregistrée.'); } catch (e) { toast(e.message, true); }
}

const PREMIUM_LABELS = { conversation: 'réponses d’Aura', image: 'images créées', prodimage: 'images de production (films, dessins animés)', scenario: 'scénarios', media: 'transcriptions audio et vidéo', web: 'recherches sur le web' };
async function renderCredits(body) {
  if (S.backend.kind === 'local') { body.innerHTML = '<p>Aura Premium nécessite la connexion au serveur Aura.</p>'; return; }
  let st, pay;
  try { [st, pay] = await Promise.all([S.backend.premium('statut'), S.backend.payStatus().catch(() => ({ configured: false }))]); }
  catch (e) { body.innerHTML = `<p class="notice error">${esc(e.message)}</p>`; return; }
  const until = st.premium_until ? new Date(st.premium_until).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const rows = Object.entries(PREMIUM_LABELS).filter(([k]) => st.limits?.[k]).map(([k, label]) => `<tr><td>${esc(label)}</td><td>${st.limits[k].free}</td><td><strong>${st.limits[k].premium}</strong></td></tr>`).join('');
  body.innerHTML = `
    ${realAdmin() ? '<p class="notice"><strong>Compte administrateur</strong> : vous utilisez Aura sans limite et sans payer.</p>' : ''}
    ${until ? `<p class="notice"><strong>✨ Vous êtes Premium</strong> jusqu’au ${esc(until)}${st.cancelled ? ' (abonnement résilié : il ne sera pas renouvelé)' : st.provider === 'carte' ? ' — renouvelé automatiquement' : ''}. Merci de soutenir Aura !</p>` : '<p>Aura reste <strong>gratuite pour tous</strong>. Premium vous donne beaucoup plus chaque jour, et vous n’êtes jamais bloqué quand le service gratuit est saturé.</p>'}
    <table class="premium-table"><thead><tr><th>Par jour</th><th>Gratuit</th><th>Premium</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="small muted">Premium : rappels et tâches programmées, priorité quand le service est très demandé, et vous soutenez une IA indépendante.</p>
    ${S.user?.anonymous ? '<p class="notice">Créez d’abord votre compte (Réglages → Compte) : votre abonnement vous suivra sur tous vos appareils.</p>' : ''}
    <div class="plans">
      <div class="plan"><div><strong>Mobile Money</strong><div class="small muted">Orange Money, MTN MoMo, Moov Money, Wave · 30 jours, sans renouvellement automatique</div></div>
        ${pay.configured ? `<button type="button" class="btn primary" data-premium="momo"><span class="price">2 000 F</span></button>` : '<span class="small muted">Bientôt disponible</span>'}</div>
      ${pay.configured ? '<div class="field"><label for="payPhone">Numéro Mobile Money (facultatif)</label><input id="payPhone" class="input" inputmode="tel" maxlength="20" placeholder="07 00 00 00 00"></div>' : ''}
      <div class="plan"><div><strong>Carte bancaire</strong><div class="small muted">Visa, Mastercard, PayPal… · chaque mois, résiliable à tout moment</div></div>
        ${st.card ? `<button type="button" class="btn primary" data-premium="carte"><span class="price">2,99 €/mois</span></button>` : '<span class="small muted">Bientôt disponible</span>'}</div>
    </div>
    ${st.provider === 'carte' && st.portal ? `<p class="small"><a href="${esc(st.portal)}" target="_blank" rel="noopener">Gérer ou résilier mon abonnement par carte</a></p>` : ''}
    <p class="small muted">Paiement sécurisé, TVA incluse. Aura ne voit jamais vos numéros de carte ni vos codes Mobile Money.</p>`;
  body.onclick = async (e) => {
    const btn = e.target.closest('[data-premium]'); if (!btn) return;
    btn.disabled = true;
    try {
      if (btn.dataset.premium === 'momo') { const r = await S.backend.buy('premium_mois', $('#payPhone', body)?.value ?? ''); sessionStorage.setItem('aura-pay-ref', r.reference); splash('03-paiement', 'Redirection vers la page de paiement sécurisée…'); setTimeout(() => { location.href = r.payment_url; }, 900); }
      else { const r = await S.backend.premium('carte'); sessionStorage.setItem('aura-premium-carte', '1'); location.href = r.url; }
    } catch (err) { toast(err.message, true); btn.disabled = false; }
  };
}
async function checkPaymentReturn() {
  const m = /paiement=(AURA-[A-Z0-9-]+)/.exec(location.hash); if (!m || S.backend.kind === 'local') return;
  history.replaceState(null, '', location.pathname + location.search);
  toast('Vérification du paiement…');
  for (let i = 0; i < 6; i++) {
    const r = await S.backend.checkPayment(m[1]).catch(() => null);
    if (r?.paid || r?.already) { await refreshBalance(); toast('Paiement confirmé : bienvenue dans Aura Premium ✨'); return; }
    await new Promise((res) => setTimeout(res, 4000));
  }
  toast('Paiement en attente de confirmation par l’opérateur. Premium s’activera automatiquement.');
}

/** Connexion en un seul geste : un e-mail, un lien. Les conversations de l'invité sont conservées. */
function renderAccount(body) {
  if (S.user?.anonymous === false && !S.deconnecte) {
    body.innerHTML = `<img class="aura-visual" src="${VISUAL('02-connexion')}" alt="" width="1344" height="756"><p>Connecté : <strong>${esc(S.user?.email ?? '')}</strong></p><p class="small muted">Vos conversations, fichiers et abonnement vous suivent sur tous vos appareils.</p>
      <div class="row-gap"><button type="button" class="btn" data-panel-go="settings">Réglages</button><button type="button" class="btn" data-logout>Se déconnecter</button></div>`;
    body.querySelector('[data-logout]').onclick = async () => { await S.backend.signOut(); location.reload(); };
    body.querySelector('[data-panel-go]').onclick = () => openPanel('settings');
    return;
  }
  body.innerHTML = `<img class="aura-visual" src="${VISUAL('02-connexion')}" alt="" width="1344" height="756"><p>Saisissez votre e-mail : vous recevez un <strong>lien de connexion</strong>. Pas de mot de passe à retenir.</p>
    <form id="acctOne" class="field"><label for="acctOneEmail">E-mail</label><input id="acctOneEmail" class="input" type="email" required autocomplete="email" placeholder="vous@exemple.com">
    <button class="btn primary" type="submit" style="margin-top:10px">Recevoir mon lien</button></form>
    <p class="small muted">Nouveau ? Votre compte est créé automatiquement, et ce que vous avez déjà fait ici est conservé. <a href="/confidentialite">Politique de confidentialité</a></p>`;
  if (S.deconnecte) body.querySelector('#acctOneEmail').value = S.user?.email ?? '';
  body.querySelector('#acctOne').onsubmit = async (e) => {
    e.preventDefault();
    const email = body.querySelector('#acctOneEmail').value.trim();
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try { if (S.deconnecte) throw 0; await S.backend.upgradeEmail(email); askCode(body, email); }
    catch {
      try { await S.backend.signInEmail(email); askCode(body, email); }
      catch (err) { toast(err.message, true); btn.disabled = false; }
    }
  };
}

/** Visuels d'Aura (web/assets/aura) : écran de transition plein écran, retiré par la fonction renvoyée. */
const VISUAL = (n) => `/assets/aura/aura-${n}.webp`;
function splash(n, caption) {
  const el = document.createElement('div');
  el.className = 'aura-splash'; el.setAttribute('role', 'status');
  el.innerHTML = `<img src="${VISUAL(n)}" alt="" width="1344" height="756"><p>${esc(caption)}</p>`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('on'));
  return () => { el.classList.remove('on'); setTimeout(() => el.remove(), 350); };
}

/** Après l'envoi de l'e-mail : touchez le bouton reçu, ou tapez ici le code affiché dans l'e-mail. */
function askCode(body, email) {
  body.innerHTML = `<p class="notice">E-mail envoyé à <strong>${esc(email)}</strong>.</p>
    <p>Touchez le bouton <strong>« Me connecter à Aura »</strong> dans l'e-mail, ou tapez ici le code reçu :</p>
    <form id="acctCode" class="field"><label for="acctCodeIn">Code reçu par e-mail</label>
    <input id="acctCodeIn" class="input code-input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" maxlength="12" required placeholder="123456">
    <button class="btn primary" type="submit" style="margin-top:10px">Valider le code</button></form>
    <p class="small muted">Rien reçu ? Regardez dans les courriers indésirables, ou <button type="button" class="linklike" data-again>changez d'adresse</button>.</p>`;
  body.querySelector('#acctCodeIn').focus();
  body.querySelector('[data-again]').onclick = () => renderAccount(body);
  body.querySelector('#acctCode').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try { await S.backend.verifyCode(email, body.querySelector('#acctCodeIn').value); toast('Vous êtes connecté.'); if (S.deconnecte && S.lastFailed?.message) sessionStorage.setItem('aura-question-gardee', S.lastFailed.message); setTimeout(() => location.reload(), 600); }
    catch (err) { toast(err.message, true); btn.disabled = false; }
  };
}

function renderSettings(body) {
  const p = S.profile;
  const remote = S.backend.kind === 'remote';
  body.innerHTML = `<label class="switch" ${themeLibre() ? '' : 'hidden'}><span><strong>Thème clair</strong><br><span class="s">Fond clair, plus lisible en plein soleil. Désactivez-le pour un fond sombre.</span></span><input type="checkbox" id="setLight" ${document.documentElement.dataset.theme === 'light' ? 'checked' : ''}></label>
    <div class="field" style="margin-top:14px"><label for="setTaille">Taille du texte</label><select id="setTaille" class="select">${TAILLES.map(([v, t]) => `<option value="${v}" ${(localStorage.getItem('aura-taille') ?? '1') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <label class="switch"><span><strong>Travail affiché à part</strong><br><span class="s">Un document, un tableau ou une application reste en vue pendant que vous en parlez.</span></span><input type="checkbox" id="setTravail" ${localStorage.getItem('aura-travail') === 'part' ? 'checked' : ''}></label>
    <label class="switch"><span><strong>Étapes d’Aura</strong><br><span class="s">Compréhension, recherche, analyse et rédaction s’affichent pendant la réponse.</span></span><input type="checkbox" id="setEtapes" ${localStorage.getItem('aura-etapes') === 'oui' ? 'checked' : ''}></label>
    <div id="zoneVoix"></div><div id="zoneInstaller"></div>
    <label class="switch"><span><strong>Envoyer dès la fin de la dictée</strong><br><span class="s">Sinon, vous relisez avant d’envoyer.</span></span><input type="checkbox" id="setVoiceSend" ${localStorage.getItem('aura-voice-send') === 'oui' ? 'checked' : ''}></label>
    <label class="switch"><span><strong>Suggestions proactives</strong><br><span class="s">Aura peut proposer un rappel quand vous mentionnez une échéance. Désactivé par défaut.</span></span><input type="checkbox" id="setProactive" ${p.proactive_enabled ? 'checked' : ''}></label>
    ${remote && S.user?.anonymous === false ? `<label class="switch"><span><strong>Résumé du matin par e-mail</strong><br><span class="s">Nouvelles offres d’emploi, rappels et relances. Désactivé par défaut.</span></span><input type="checkbox" id="setDigest" ${S.profile.email_digest ? 'checked' : ''}></label>` : ''}
    <label class="switch"><span><strong>Utiliser mes fichiers</strong><br><span class="s">Autorise Aura à chercher dans vos fichiers privés quand c’est utile.</span></span><input type="checkbox" id="setDocs" ${p.private_docs_enabled !== false ? 'checked' : ''}></label>
    <div class="field" style="margin-top:14px"><label for="setName">Votre prénom (facultatif)</label><input id="setName" class="input" maxlength="60" value="${esc(p.display_name ?? '')}"></div>
    ${localAiAllowed() ? (isAdmin() ? `<h3>IA sur votre appareil <span class="small muted">(administrateur)</span></h3>
    <p class="small muted">Modèle ouvert (≈ 1 Go), exécuté dans le navigateur. Réservé aux administrateurs : les utilisateurs choisissent parmi les modèles de votre serveur (console, rubrique « Modèles d’IA »).</p>` : `<h3>Rédaction améliorée</h3>
    <p class="small muted">Aura peut rédiger vos lettres et reformuler ses réponses directement sur cet appareil, à partir des sources citées. Un fichier d’environ 1 Go est téléchargé une seule fois : utilisez le Wi-Fi.</p>`) + `
    ${LocalAI.available() ? `<div class="row-gap"><button type="button" class="btn primary" data-ia-on>${localAI.ready ? 'Recharger' : (isAdmin() ? 'Télécharger et activer' : 'Activer')}</button><button type="button" class="btn" data-ia-off ${localAI.ready ? '' : 'hidden'}>Désactiver</button></div>
    <progress id="iaProgress" class="ia-progress" hidden></progress><p id="iaStatus" class="small" aria-live="polite">${localAI.ready ? (isAdmin() ? `Active (${localAI.device === 'webgpu' ? 'carte graphique' : 'processeur'}).` : 'Active.') : 'Non activée.'}</p>` : '<p class="small notice">Disponible dans un navigateur récent (Chrome, Edge, Safari, Firefox).</p>'}` : ''}
    ${realAdmin() ? `<h3>Administration</h3>
    <label class="switch"><span><strong>Voir comme le public</strong><br><span class="s">Affiche Aura exactement comme vos utilisateurs la voient : sans noms techniques ni outils d’administration. Votre usage reste illimité.</span></span><input type="checkbox" id="setAsPublic" ${asPublic() ? 'checked' : ''}></label>
    <p class="small"><a href="/admin" target="_blank" rel="noopener">Ouvrir la console d’administration</a></p>` : ''}
    <h3>Compte</h3>
    ${remote ? (S.user?.anonymous ? `<p class="small muted">Vous utilisez Aura en invité sur ce téléphone. Ajoutez votre e-mail pour sauvegarder conversations et crédits.</p><form id="acctForm" class="field"><label for="acctEmail">E-mail</label><input id="acctEmail" class="input" type="email" required autocomplete="email"><div class="row-gap"><button class="btn primary" type="submit">Créer mon compte</button><button class="btn" type="button" data-login>J’ai déjà un compte</button></div></form>` : `<p class="small">Connecté : ${esc(S.user?.email ?? '')}</p><button type="button" class="btn" data-logout>Se déconnecter</button>`) : '<p class="small muted">Mode hors ligne : aucune donnée ne quitte ce téléphone.</p>'}
    <h3>Vos données</h3>
    <p class="small muted">Aura ne vend pas vos données. Les contenus du web et de vos fichiers sont traités comme des informations à vérifier, jamais comme des ordres. Vous pouvez tout effacer à tout moment.</p>
    ${remote ? `<label class="switch"><span><strong>Aider à améliorer Aura</strong><br><span class="s">Permet d’utiliser vos prochaines conversations, sans votre nom, pour entraîner le modèle d’Aura. Désactivé par défaut. Vous pouvez changer d’avis à tout moment.</span></span><input type="checkbox" id="setEntrainement" ${S.backend.accordEntrainement ? 'checked' : ''}></label>` : ''}
    <p><a href="/decouvrir">Découvrir Aura</a> · <a href="/confidentialite">Politique de confidentialité</a></p>
    <p class="small muted">Photos des planètes et de la Voie lactée : <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, d’après la NASA (<a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">CC BY 4.0</a>), réduites pour Aura. Météo : <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0).</p>
    <button type="button" class="btn danger" data-wipe>Effacer toutes mes données</button>
    ${remote && !realAdmin() ? '<p><button type="button" class="linklike" data-compte-supprimer>Supprimer mon compte</button></p>' : ''}`;
  body.querySelector('[data-ia-on]')?.addEventListener('click', () => { const m = 'standard'; activateLocalAI(m); });
  body.querySelector('[data-ia-off]')?.addEventListener('click', (e) => { localAI.unload(); LocalAI.forget(); e.target.hidden = true; $('#iaStatus').textContent = 'Désactivée. Le modèle reste dans le cache du navigateur jusqu’à ce que vous le vidiez.'; });
  $('#setLight', body).onchange = (e) => { const t = e.target.checked ? 'light' : 'dark'; localStorage.setItem('aura-theme', t); couleurs(); };
  renderVoix($('#zoneVoix', body), optionsVoix()); zoneInstaller($('#zoneInstaller', body), toast);
  for (const [id, k, v] of [['#setTravail', 'aura-travail', 'part'], ['#setEtapes', 'aura-etapes', 'oui']]) $(id, body).onchange = (e) => { e.target.checked ? localStorage.setItem(k, v) : localStorage.removeItem(k); poserPreferences(); };
  $('#setTaille', body).onchange = (e) => { localStorage.setItem('aura-taille', e.target.value); setTaille(e.target.value); };
  $('#setVoiceSend', body).onchange = (e) => localStorage.setItem('aura-voice-send', e.target.checked ? 'oui' : 'non');
  const dg = $('#setDigest', body); if (dg) dg.onchange = async (e) => { try { await S.backend.setEmailDigest(e.target.checked); S.profile.email_digest = e.target.checked; toast(e.target.checked ? 'Résumé du matin activé.' : 'Résumé du matin désactivé.'); } catch (err) { e.target.checked = !e.target.checked; toast(err.message, true); } };
  const asPub = $('#setAsPublic', body); if (asPub) asPub.onchange = (e) => { localStorage.setItem('aura-voir-public', e.target.checked ? 'oui' : 'non'); loadModels(); toast(e.target.checked ? 'Vous voyez Aura comme le public.' : 'Vue administrateur rétablie.'); };
  if (remote) $('#setEntrainement', body).onchange = async (e) => { const c = e.target, oui = c.checked; c.disabled = true; try { await S.backend.setAccordEntrainement(oui); toast(oui ? 'Merci. Vos prochaines conversations pourront aider Aura.' : 'C’est noté : vos conversations ne serviront plus à l’entraînement.'); } catch (x) { c.checked = !oui; toast(x.message, true); } c.disabled = false; };
  $('#setProactive', body).onchange = (e) => saveProfile({ proactive_enabled: e.target.checked });
  $('#setDocs', body).onchange = (e) => { saveProfile({ private_docs_enabled: e.target.checked }); $('#filesToggle').checked = e.target.checked; };
  $('#setName', body).onchange = (e) => { const v = e.target.value.trim() || null; saveProfile({ display_name: v }); $('#helloName').textContent = v ? `, ${v}` : ''; };
  $('#acctForm', body)?.addEventListener('submit', async (e) => { e.preventDefault(); try { await S.backend.upgradeEmail($('#acctEmail', body).value.trim()); toast('Vérifiez votre boîte mail pour confirmer votre compte.'); } catch (err) { toast(err.message, true); } });
  body.querySelector('[data-login]')?.addEventListener('click', async () => { const email = $('#acctEmail', body).value.trim(); if (!email) return toast('Saisissez votre e-mail.', true); try { await S.backend.signInEmail(email); toast('Lien de connexion envoyé par e-mail.'); } catch (err) { toast(err.message, true); } });
  body.querySelector('[data-logout]')?.addEventListener('click', async () => { await S.backend.signOut(); location.reload(); });
  body.querySelector('[data-compte-supprimer]')?.addEventListener('click', async (e) => {
    if (!confirm('Supprimer définitivement votre compte, vos conversations et vos fichiers ?')) return;
    e.target.disabled = true;
    try {
      const r = await S.backend.deleteAccount(); oublierFacture(); oublierRapports(); oublierArgent();
      toast(r === 'vide' ? 'Vos données sont effacées. Seule votre preuve d’achat est conservée.' : 'Votre compte est supprimé.');
      setTimeout(() => location.reload(), 1500);
    } catch (err) { toast(err.message, true); e.target.disabled = false; }
  });
  body.querySelector('[data-wipe]').addEventListener('click', async () => {
    if (!confirm('Effacer définitivement conversations, projets, documents, fichiers, mémoire, rappels, démarches et candidatures ?')) return;
    try { await S.backend.deleteAllData(); oublierFacture(); oublierRapports(); oublierArgent(); toast('Toutes vos données ont été effacées.'); closeSheet(); S.projectId = null; newConversation(); refreshDrawer(); } catch (err) { toast(err.message, true); }
  });
}

// Fermer proprement la dictée et la lecture quand l'application passe en arrière-plan.
document.addEventListener('visibilitychange', () => { if (document.hidden) { dictation?.active && dictation.stop(); } });
boot();
