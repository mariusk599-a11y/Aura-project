// Console — langage clair : chaque nom interne reçoit un nom normal. Rien n'est caché : un nom encore inconnu est rendu lisible, pas supprimé.
import { esc } from '../src/markdown.js';

const ACTIONS = { apparence: 'Style du site changé', audit_compte: 'Compte consulté dans l’audit', assistant_compte: 'Compte ouvert par l’assistant', audit_export: 'Audit téléchargé', competence_enregistrer: 'Compétence modifiée', competence_retablir: 'Compétence rétablie', correction: 'Correction ajoutée', correction_actif: 'Correction activée ou arrêtée', correction_supprimee: 'Correction supprimée', credits: 'Crédits offerts', document_importe: 'Document ajouté au savoir', examen_lancer: 'Examen lancé', fiche_statut: 'Statut d’une fiche changé', fiche_modifiee: 'Fiche modifiée', fiche_supprimee: 'Fiche supprimée', mfa_reset: 'Double sécurité réinitialisée', modele_active: 'Modèle Aura mis en service', modele_coeur: 'Examen du modèle avec Aura Core', modele_en_essai: 'Modèle Aura envoyé en essai', modele_modifie: 'Modèle d’IA modifié', modele_retabli: 'Ancien modèle Aura rétabli', modele_supprime: 'Modèle supprimé', modeles_ligne: 'Choix des modèles d’IA modifié', offre_enregistree: 'Offre enregistrée', premier_admin: 'Premier administrateur créé', premium: 'Premium offert ou retiré', reglages: 'Réglages enregistrés', reserve_ecarter: 'Texte d’apprentissage écarté ou repris', reserve_source: 'Source d’apprentissage modifiée', revue_pro_enregistrer: 'Avis d’un professionnel ajouté', revue_pro_retirer: 'Avis d’un professionnel retiré', role: 'Rôle d’un compte changé', sauvegarde_lancer: 'Sauvegarde lancée', sauvegarde_liens: 'Sauvegarde téléchargée', serveur_modeles: 'Serveur de modèles modifié', sauvegarde_telechargee: 'Sauvegarde marquée comme téléchargée', suivi_echange: 'Échange consulté', suivi_statut: 'Échange classé', validation_avis: 'Avis donné sur une compétence', validation_groupe: 'Compétences validées en groupe', validation_reprendre: 'Validation reprise', veille_manuelle: 'Actualités relevées à la main', veille_source: 'Source d’actualité enregistrée', veille_source_supprimee: 'Source d’actualité supprimée' };
const CHAMPS = { title: 'titre', titre: 'titre', name: 'nom', nom: 'nom', label: 'nom', publisher: 'média', url: 'adresse', avis: 'avis', status: 'statut', statut: 'statut', apres: 'nouveau style', avant: 'ancien style', total: 'nombre', jours: 'jours', days: 'jours', filtre: 'filtre', credits: 'crédits', price_xof: 'prix en FCFA', active: 'visible', actif: 'en service', enabled: 'activée', official: 'officielle', trust: 'fiabilité sur 5', added: 'nouvelles ajoutées', feeds: 'sources lues', errors: 'sources en erreur', recoupes: 'nouvelles recoupées', role: 'rôle', email: 'e-mail', question: 'question', web_search: 'recherche sur Internet', banner: 'message en haut du site', modele: 'modèle', chunks: 'passages' };
const VALEURS = { published: 'publiée', draft: 'brouillon', retired: 'retirée', user: 'utilisateur', editor: 'éditeur', admin: 'administrateur', true: 'oui', false: 'non', favorable: 'favorable', tous: 'tous' };
const lisible = (k) => { const t = String(k).replace(/[_-]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const sais = (table, k) => (Object.hasOwn(table, String(k)) ? table[k] : null);
export const nomAction = (a) => sais(ACTIONS, a) ?? lisible(a);
/** « {"title":"Passeport","status":"published"} » → « titre : Passeport · statut : publiée ». Les longs identifiants ne disent rien à personne : ils sont laissés de côté. */
export function detailClair(d) {
  if (Array.isArray(d)) return d.map(detailClair).filter(Boolean).join(' ; ') || 'Pas d’autre détail';
  const l = Object.entries(d ?? {}).filter(([k, v]) => sais(CHAMPS, k) && v !== null && v !== '' && typeof v !== 'object').map(([k, v]) => `${CHAMPS[k]} : ${k === 'modele' ? nomModele(v).nom : sais(VALEURS, v) ?? v}`);
  return l.join(' · ') || 'Pas d’autre détail';
}
const SURETE = { injection_suspectee: ['Tentative de tromper Aura', 'Un message ressemblait à un piège. Aura a gardé ses règles.'], refus_modele: ['Demande refusée', 'Le modèle a refusé de répondre pour des raisons de sécurité.'], limite_debit: ['Trop de questions d’un coup', 'La personne a dû attendre une minute.'], contenu_bloque: ['Contenu bloqué', 'Le contenu demandé n’est pas autorisé.'], erreur_fournisseur: ['Un service d’IA n’a pas répondu', 'Trop lent ou en panne. Aura passe alors au service suivant.'], quota_heberge: ['Limite atteinte', 'Les services d’IA essayés ont refusé la demande : leur limite d’utilisation était atteinte.'] };
export const surete = (k) => sais(SURETE, k) ?? [lisible(k), ''];

const MODELES = [[/gpt-oss-120b/, 'GPT-OSS grand', 'le plus fort des gratuits, pour les réponses difficiles'], [/gpt-oss-20b/, 'GPT-OSS rapide', 'plus petit, pour répondre vite'], [/qwen/, 'Qwen', 'bon en langues et en code'], [/gemini/, 'Gemini de Google', 'lit aussi les images'], [/llama/, 'Llama de Meta', 'modèle général'], [/lora|aura-v|mistral-7b/, 'Modèle Aura', 'votre modèle, en secours'], [/mistral/, 'Mistral', 'modèle général'], [/glm/, 'GLM', 'modèle général'], [/deepseek/, 'DeepSeek', 'bon en raisonnement'], [/gemma/, 'Gemma de Google', 'petit modèle']];
export function nomModele(m) { const t = String(m ?? '').toLowerCase(), x = MODELES.find(([r]) => r.test(t)); return x ? { nom: x[1], role: x[2] } : { nom: lisible(t.split('/').at(-1).replace(/:free$/, '')) || 'Sans modèle', role: '' }; }
const MANQUE = [[/BUDGET_MOIS/, 'le budget du mois'], [/BUDGET/, 'le budget du jour'], [/_KEY$/, 'la clé du service'], [/_MODELS?$/, 'le nom du modèle'], [/_PRIX$/, 'le prix du modèle']];
export const manque = (k) => MANQUE.find(([r]) => r.test(k))?.[1] ?? lisible(k).toLowerCase();
export function erreurFil(e) {
  const t = String(e ?? '');
  return /40[13]/.test(t) ? 'Le site refuse la lecture automatique' : /404|410/.test(t) ? 'L’adresse n’existe plus' : /429/.test(t) ? 'Le site demande d’attendre' : /5\d\d/.test(t) ? 'Le site est en panne' : /vide|illisible/.test(t) ? 'Rien à lire pour l’instant' : /timed? ?out|abort/i.test(t) ? 'Le site est trop lent' : 'Lecture impossible pour l’instant';
}
export const nomPays = (c) => { try { return new Intl.DisplayNames('fr', { type: 'region' }).of(String(c).toUpperCase()) ?? c; } catch { return c; } };

/** Chaque système d'Aura, en mots simples, avec l'écran où le voir. */
const SYSTEMES = [
  ['Ce qui se passe quand quelqu’un écrit', [
    ['Aura Core', 'Le chef d’orchestre. Il comprend la demande, choisit comme y répondre, fait vérifier, puis donne la réponse.', 'dash'],
    ['Les modèles d’IA', 'Les moteurs qui écrivent les réponses. Si l’un est plein ou en panne, le suivant prend sa place.', 'mesures'],
    ['Aura Verifier', 'Le contrôleur. Il relit la réponse et cherche les erreurs avant l’envoi.', null],
    ['Aura Rewriter', 'Le correcteur. Il refait ce que le contrôleur a refusé, puis le contrôleur relit.', null],
    ['Aura Recovery', 'La réparation. Si une étape échoue, elle essaie un autre chemin.', null]]],
  ['Ce qu’Aura sait', [
    ['Base de connaissances', 'Les fiches vérifiées qu’Aura cite dans ses réponses.', 'kb'],
    ['Compétences', 'Les méthodes de travail d’Aura : comment écrire une lettre, réparer un vélo…', 'competences'],
    ['Actualités', 'Aura lit régulièrement les nouvelles de médias reconnus, par région et par sujet.', 'veille']]],
  ['Ce qui travaille tout seul', [
    ['Tâches programmées', 'Une personne demande un travail à une heure précise. Le serveur le fait, même si son téléphone est éteint.', null],
    ['Missions longues', 'Une grande recherche est découpée en parties, faites l’une après l’autre.', null],
    ['Examen de nuit', 'Aura passe une série de questions pour voir si elle progresse ou recule.', 'examen'],
    ['Sauvegarde', 'Une copie de toutes les données, pour ne rien perdre.', 'dash']]],
  ['Votre modèle et vos chiffres', [
    ['Modèle Aura', 'Votre propre modèle. Il répond seulement quand tous les autres sont indisponibles.', 'dash'],
    ['Mesures des modèles', 'Qui répond bien, vite, et combien cela coûte.', 'mesures'],
    ['Quotas', 'La part gratuite de chaque personne par jour, pour que tout le monde soit servi.', 'settings'],
    ['À améliorer', 'Les réponses que des personnes n’ont pas aimées, à corriger.', 'feedback']]]];
const MOTS = [['Modèle', 'Le programme d’IA qui écrit la réponse.'], ['Quota', 'La quantité gratuite autorisée chaque jour.'], ['Clé', 'Un mot de passe entre Aura et un service. Ne la montrez à personne.'], ['Fil d’actualité', 'L’adresse où un média publie ses nouvelles pour les programmes.'], ['Recoupée', 'Une nouvelle donnée par au moins deux médias différents.'], ['En essai', 'Installé, mais pas encore utilisé par le public.'], ['Brouillon', 'Écrit, mais invisible pour le public.']];
export function comprendre(el, go) {
  el.innerHTML = `<section class="card"><h1>Comprendre Aura</h1><p class="muted">Chaque partie d’Aura, en mots simples. Le bouton ouvre l’écran où la voir.</p></section>
    ${SYSTEMES.map(([g, l]) => `<section class="card"><h2>${esc(g)}</h2><ul class="mes-liste">${l.map(([n, t, k]) => `<li class="mes-ligne"><div class="row-between"><b>${esc(n)}</b>${k ? `<button type="button" class="btn small" data-aller="${k}" aria-label="Ouvrir : ${esc(n)}">Ouvrir</button>` : ''}</div><p class="small">${esc(t)}</p></li>`).join('')}</ul></section>`).join('')}
    <section class="card"><h2>Les mots de la console</h2><dl class="mots">${MOTS.map(([m, t]) => `<dt><b>${esc(m)}</b></dt><dd class="small">${esc(t)}</dd>`).join('')}</dl></section>`;
  el.onclick = (e) => { const b = e.target.closest('[data-aller]'); if (b) go(b.dataset.aller); };
}
