// Tâches : ce qu'Aura fait seule, à l'heure dite ou en plusieurs parties. Le travail a lieu sur le serveur, pas sur le téléphone.
import { esc } from './markdown.js';
import { activerNotifications, couperNotifications, etatNotifications } from './notifications.js';

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const EXEMPLES = ['Tous les lundis à 8 h, donne-moi trois idées de publication pour ma boutique', 'Fais une recherche approfondie sur ', 'Mon objectif est de '];
// Revue de presse : ce qui est demandé à Aura, mot pour mot.
const REGIONS = { 'Le plus demandé': { 'Le monde entier': 'du monde entier', 'Mon pays': 'de mon pays', 'Côte d’Ivoire': 'de la Côte d’Ivoire', 'Occident': 'de l’Occident', 'États-Unis': 'des États-Unis', 'Canada': 'du Canada' },
  'Par sujet': { 'Sport': 'du sport', 'Économie': 'de l’économie', 'Santé': 'de la santé', 'Sciences et technologie': 'de la science et de la technologie', 'Culture': 'de la culture' },
  'Autres sujets': { 'Football': 'du football', 'Environnement et climat': 'de l’environnement', 'Société': 'de la société', 'Justice et faits divers': 'de la justice et des faits divers', 'Éducation': 'de l’éducation', 'Agriculture': 'de l’agriculture', 'Argent et vie pratique': 'de l’argent', 'Cryptomonnaies': 'des cryptomonnaies', 'Espace': 'de l’espace', 'Cinéma, séries et célébrités': 'du cinéma', 'Musique': 'de la musique', 'Livres': 'des livres', 'Arts et patrimoine': 'des arts', 'Jeux vidéo': 'des jeux vidéo', 'Automobile': 'de l’automobile', 'Mode et beauté': 'de la mode', 'Cuisine': 'de la cuisine', 'Voyage et transport': 'des voyages', 'Religions': 'des religions', 'Insolite et découvertes': 'des insolites' },
  Afrique: { 'Toute l’Afrique': 'de l’Afrique', 'Afrique du Nord': 'de l’Afrique du Nord', 'Afrique de l’Ouest': 'de l’Afrique de l’Ouest', 'Afrique centrale': 'de l’Afrique centrale', 'Afrique de l’Est': 'de l’Afrique de l’Est', 'Afrique australe (Sud)': 'de l’Afrique australe' },
  Amérique: { 'Toute l’Amérique': 'de l’Amérique', 'Amérique du Nord': 'de l’Amérique du Nord', 'Amérique centrale et Caraïbes': 'de l’Amérique centrale', 'Amérique du Sud': 'de l’Amérique du Sud' },
  Europe: { 'Toute l’Europe': 'de l’Europe', 'Europe du Nord': 'de l’Europe du Nord', 'Europe de l’Ouest': 'de l’Europe de l’Ouest', 'Europe centrale': 'de l’Europe centrale', 'Europe de l’Est': 'de l’Europe de l’Est', 'Europe du Sud': 'de l’Europe du Sud' },
  'Asie et Océanie': { 'Toute l’Asie': 'de l’Asie', 'Asie du Nord et de l’Est': 'de l’Asie du Nord', 'Asie du Sud-Est': 'de l’Asie du Sud-Est', 'Asie du Sud': 'de l’Asie du Sud', 'Asie centrale': 'de l’Asie centrale', 'Moyen-Orient (Asie de l’Ouest)': 'du Moyen-Orient', 'Océanie': 'de l’Océanie' } };
const HEURES = ['minuit', ...Array.from({ length: 23 }, (_, i) => `${i + 1} h`)];
const formulaire = () => `<div class="item" style="display:block;margin-bottom:12px"><div class="t">Recevoir l’actualité chaque jour</div>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) 112px;gap:10px;margin-top:10px"><label class="small">Région ou sujet<select id="tRegion" class="select">${Object.entries(REGIONS).map(([g, l]) => `<optgroup label="${esc(g)}">${Object.entries(l).map(([n, v]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select></label>
  <label class="small">Heure<select id="tHeure" class="select">${HEURES.map((h) => `<option${h === '6 h' ? ' selected' : ''}>${h}</option>`).join('')}</select></label></div>
  <button type="button" class="btn small" data-t="actualite" style="margin-top:10px">Préparer la demande</button></div>`;
const quand = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const heure = (m) => `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
export function etatTache(t) {
  const plan = t.donnees?.plan ?? [], faites = plan.filter((p) => p.etat !== 'a_faire').length;
  if (t.genre === 'longue') {
    if (t.etat === 'finie') return `Terminée ${quand(t.derniere)} · ${t.resultat ?? ''}`;
    if (t.etat === 'echec') return `Non aboutie · ${t.resultat ?? ''}`;
    const avance = plan.length ? `${faites} partie${faites > 1 ? 's' : ''} sur ${plan.length}` : 'préparation du plan';
    return t.etat === 'pause' ? `En pause · ${avance}` : `En cours · ${avance}`;
  }
  const rythme = t.cadence === 'jour' ? `Chaque jour à ${heure(t.minutes)}` : t.cadence === 'semaine' ? `Chaque ${JOURS[t.jour_semaine]} à ${heure(t.minutes)}` : 'Une seule fois';
  if (t.etat === 'finie') return `Faite ${quand(t.derniere)}`;
  if (t.etat === 'echec') return `Non aboutie · ${t.resultat ?? ''}`;
  return `${rythme} · ${t.etat === 'pause' ? 'en pause' : `prochaine fois : ${quand(t.prochaine)}`}`;
}
export async function renderTaches(body, { backend, toast, ouvrir, ecrire }) {
  const [liste, notif] = await Promise.all([backend.taches(), etatNotifications()]);
  body.innerHTML = `<p class="small muted">Aura travaille même quand votre téléphone est éteint, et dépose le résultat dans votre conversation. Pour ajouter une tâche ou un rappel, demandez-le simplement à Aura : c’est compris dans Aura Premium.</p>
    <div class="item" style="display:block;margin-bottom:12px"><div class="t">Être prévenu téléphone fermé</div><div class="s">${{ impossible: 'Ce navigateur ne permet pas les notifications. Sur iPhone, ajoutez d’abord Aura à l’écran d’accueil.', refuse: 'Vous avez refusé les notifications. Autorisez-les dans les réglages du navigateur, puis revenez ici.', oui: 'Notifications activées sur cet appareil. Elles ne montrent jamais le contenu de vos conversations.', non: 'Aura vous signale un résultat prêt, sans montrer son contenu.' }[notif]}</div>
      ${notif === 'oui' ? '<button type="button" class="btn small" data-t="couper" style="margin-top:10px">Couper les notifications</button>' : notif === 'non' ? '<button type="button" class="btn small primary" data-t="activer" style="margin-top:10px">Activer les notifications</button>' : ''}</div>
    ${formulaire()}
    ${liste.length ? `<ul class="list">${liste.map((t) => `<li class="item" data-tache="${esc(t.id)}"><div class="grow"><div class="t">${esc(t.titre)}</div><div class="s">${esc(etatTache(t))}</div>
      <div class="row-gap" style="margin-top:8px">${t.conversation_id && t.derniere ? '<button type="button" class="btn small" data-t="ouvrir">Voir le résultat</button>' : ''}${t.etat === 'active' ? '<button type="button" class="btn small" data-t="pause">Mettre en pause</button>' : t.etat === 'pause' ? '<button type="button" class="btn small" data-t="reprendre">Reprendre</button>' : ''}<button type="button" class="btn small" data-t="supprimer">Supprimer</button></div></div></li>`).join('')}</ul>`
    : '<p><strong>Aucune tâche pour le moment.</strong></p>'}
    <p class="small muted" style="margin-top:14px">Exemples à essayer :</p><div class="row-gap">${EXEMPLES.map((x, i) => `<button type="button" class="btn small" data-ex="${i}">${esc(x.trim())}${/ $/.test(x) ? '…' : ''}</button>`).join('')}</div>`;
  body.onclick = async (e) => {
    const ex = e.target.closest('[data-ex]'); if (ex) return ecrire(EXEMPLES[Number(ex.dataset.ex)]);
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'activer' || b.dataset.t === 'couper') {
      const oui = b.dataset.t === 'activer'; b.disabled = true;
      try { await (oui ? activerNotifications : couperNotifications)(backend); toast(oui ? 'Notifications activées.' : 'Notifications coupées.'); await renderTaches(body, { backend, toast, ouvrir, ecrire }); } catch (err) { b.disabled = false; toast(err.message, true); }
      return;
    }
    if (b.dataset.t === 'actualite') return ecrire(`Chaque jour à ${body.querySelector('#tHeure').value}, résume-moi toute l’actualité ${body.querySelector('#tRegion').value}`);
    const t = liste.find((x) => x.id === b.closest('[data-tache]').dataset.tache), quoi = b.dataset.t;
    if (quoi === 'ouvrir') return ouvrir(t.conversation_id);
    if (quoi === 'supprimer' && b.dataset.sur !== '1') { b.dataset.sur = '1'; b.textContent = 'Confirmer la suppression'; return; }
    b.disabled = true;
    try { if (quoi === 'supprimer') await backend.supprimerTache(t.id); else await backend.pauseTache(t.id, quoi === 'pause'); toast(quoi === 'supprimer' ? 'Tâche supprimée.' : quoi === 'pause' ? 'Tâche en pause.' : 'Tâche reprise.'); await renderTaches(body, { backend, toast, ouvrir, ecrire }); }
    catch (err) { b.disabled = false; toast(err.message, true); }
  };
}
/** Résultats arrivés depuis la dernière visite : annoncés une fois. */
export function nouveaux(liste, vu) { return liste.filter((t) => t.derniere && t.derniere > vu); }
