// Rapports et courriers : la personne remplit, le document se fait sur l'appareil (aucun modèle, aucun quota). Aura ne reçoit le texte que si la personne le demande.
import { esc, renderMarkdown } from './markdown.js';
import { donner } from './creer/fichiers.js';
import { pdfPossible, versDocx, versPdf } from './creer/documents.js';
import { texteSimple } from './facture.js';

// Un champ : [clé, nom, genre, obligatoire, exemple]. Genres : court, date, long, ou tableau (colonnes [clé, nom, genre]).
const ACTIONS = ['actions', 'Actions à mener', [['quoi', 'Action'], ['qui', 'Responsable'], ['quand', 'Échéance', 'date']]];
export const MODELES = [
  { id: 'activite', nom: 'Rapport d’activité', detail: 'Travail réalisé sur une période, résultats et suite.', champs: [['periode', 'Période', 'court', 1, 'Ex. : décembre 2026'], ['service', 'Service ou projet', 'court'], ['fait', 'Travaux réalisés', 'long', 1], ['resultats', 'Résultats', 'long'], ['difficultes', 'Difficultés rencontrées', 'long'], ['suite', 'Suite prévue', 'long'], ACTIONS] },
  { id: 'intervention', nom: 'Rapport d’intervention', detail: 'Panne ou entretien : constat, travaux, pièces, essais.', champs: [['quand', 'Date de l’intervention', 'date', 1], ['horaires', 'Horaires', 'court', 0, 'Ex. : 8 h 30 à 11 h'], ['lieu', 'Lieu ou client', 'court', 1], ['equipement', 'Équipement et repère', 'court', 1, 'Ex. : pompe P-102'], ['constat', 'Constat à l’arrivée', 'long', 1], ['cause', 'Cause (précisez si elle est seulement probable)', 'long'], ['travaux', 'Travaux effectués', 'long', 1], ['pieces', 'Pièces utilisées', [['quoi', 'Désignation'], ['ref', 'Référence'], ['q', 'Quantité']]], ['essais', 'Essais et état à la fin', 'long'], ['conseils', 'Recommandations', 'long']] },
  { id: 'reunion', nom: 'Compte rendu de réunion', detail: 'Présents, échanges, décisions et actions.', champs: [['quand', 'Date de la réunion', 'date', 1], ['lieu', 'Lieu', 'court'], ['objet', 'Objet de la réunion', 'court', 1], ['presents', 'Personnes présentes', 'long', 1], ['absents', 'Absents ou excusés', 'court'], ['echanges', 'Points abordés', 'long', 1], ['decisions', 'Décisions prises', 'long'], ACTIONS, ['prochaine', 'Prochaine réunion', 'court']] },
  { id: 'incident', nom: 'Rapport d’incident', detail: 'Faits, conséquences, mesures prises et prévention.', champs: [['quand', 'Date de l’incident', 'date', 1], ['heure', 'Heure', 'court'], ['lieu', 'Lieu', 'court', 1], ['faits', 'Faits constatés, dans l’ordre', 'long', 1], ['consequences', 'Conséquences (personnes, matériel, production)', 'long', 1], ['mesures', 'Mesures immédiates', 'long', 1], ['cause', 'Cause (précisez si elle est seulement probable)', 'long'], ACTIONS] },
  { id: 'releve', nom: 'Rapport de quart', detail: 'Passage de relais entre deux équipes : état, relevés, consignes.', champs: [['quand', 'Date', 'date', 1], ['poste', 'Poste ou équipe', 'court', 1, 'Ex. : 6 h à 14 h'], ['site', 'Site ou installation', 'court', 1], ['etat', 'État de l’installation', 'long', 1], ['evenements', 'Événements du poste', 'long'], ['mesures', 'Relevés', [['quoi', 'Instrument ou paramètre'], ['valeur', 'Valeur'], ['unite', 'Unité'], ['heure', 'Heure']]], ['consignes', 'Consignes pour l’équipe suivante', 'long', 1]] },
  { id: 'note', nom: 'Note de service', detail: 'Une information ou une consigne pour une équipe.', champs: [['pour', 'Destinataires', 'court', 1], ['objet', 'Objet', 'court', 1], ['texte', 'Texte de la note', 'long', 1], ['effet', 'Applicable à partir du', 'date']] },
  { id: 'courrier', nom: 'Courrier', detail: 'Lettre à une administration, un client ou un fournisseur.', champs: [['ville', 'Votre ville', 'court', 1], ['pour', 'Destinataire et adresse', 'long', 1], ['objet', 'Objet', 'court', 1], ['appel', 'Formule d’appel', 'court', 1], ['texte', 'Texte du courrier', 'long', 1], ['jointes', 'Pièces jointes', 'long']], base: { appel: 'Madame, Monsieur,' } },
];
const AUTEUR = [['nom', 'Votre nom', 'name'], ['fonction', 'Fonction (facultatif)', 'organization-title'], ['organisation', 'Entreprise ou service (facultatif)', 'organization'], ['contact', 'Adresse et téléphone (facultatif)', 'off']];

const net = (s) => String(s ?? '').replace(/[|*`<>#[\]\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Texte sur plusieurs lignes : les tirets restent des listes, le reste ne peut devenir ni titre, ni tableau, ni code. */
const paragraphes = (s) => String(s ?? '').split(/\r?\n/).map((l) => (/^\s*[-•*]\s+/.test(l) ? `- ${net(l.replace(/^\s*[-•*]\s+/, ''))}` : net(l).replace(/^(-{2,}|_{3,})$/, ''))).join('\n').replace(/\n{3,}/g, '\n\n').trim();
export const enDate = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d ?? ''); return m ? new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : net(d); };
const remplies = (l) => (l ?? []).filter((x) => Object.values(x).some((v) => String(v).trim()));
const vide = (c, v) => (Array.isArray(c[2]) ? !remplies(v).length : !String(v ?? '').trim());
export const manquants = (m, v, obligatoires) => m.champs.filter((c) => Boolean(c[3]) === obligatoires && vide(c, v[c[0]])).map((c) => c[1]);
/** Le document en texte mis en forme : aperçu, PDF, Word, partage. Un champ vide n'apparaît pas, rien n'est complété à la place de la personne. */
export function rediger(m, v, auteur, jour = new Date()) {
  const date = jour.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), signe = [net(auteur.nom), net(auteur.fonction)].filter(Boolean).join('\n');
  if (m.id === 'courrier') return [[auteur.nom, auteur.fonction, auteur.organisation, auteur.contact].map(net).filter(Boolean).join('\n'), paragraphes(v.pour), `${net(v.ville)}, le ${date}`, `**Objet :** ${net(v.objet)}`, net(v.appel), paragraphes(v.texte), `Veuillez agréer, ${net(v.appel).replace(/,$/, '')}, l’expression de mes salutations distinguées.`, signe, vide(['', '', 'long'], v.jointes) ? '' : `**Pièces jointes :**\n${paragraphes(v.jointes)}`].filter(Boolean).join('\n\n');
  const pleins = m.champs.filter((c) => !vide(c, v[c[0]])), nom = (c) => c[1].replace(/ \(précisez.*\)$/, ''), tete = pleins.filter((c) => c[2] === 'court' || c[2] === 'date');
  const corps = pleins.filter((c) => !tete.includes(c)).map((c) => `## ${nom(c)}\n\n${Array.isArray(c[2]) ? `| ${c[2].map((k) => k[1]).join(' | ')} |\n|${c[2].map(() => '---').join('|')}|\n${remplies(v[c[0]]).map((l) => `| ${c[2].map((k) => (k[2] === 'date' ? enDate(l[k[0]]) : net(l[k[0]])) || '-').join(' | ')} |`).join('\n')}` : paragraphes(v[c[0]])}`);
  return [`# ${m.nom}`, [net(auteur.organisation) && `**${net(auteur.organisation)}**`, ...tete.map((c) => `**${nom(c)} :** ${c[2] === 'date' ? enDate(v[c[0]]) : net(v[c[0]])}`)].filter(Boolean).join('\n'), ...corps, `Rédigé le ${date} par :\n${signe}`].filter(Boolean).join('\n\n');
}
/** Demande envoyée à Aura quand la personne veut une meilleure rédaction. */
export const demandeAura = (md) => `Améliore la rédaction de ce document et donne-le en Word. Garde tous les faits, noms, dates et chiffres exactement ; n’ajoute aucune information.\n\n${md}`;

const CLE = 'aura-rapports'; let brouillons = {};
const garde = () => { try { return JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { return {}; } };
export const oublierRapports = () => { brouillons = {}; try { localStorage.removeItem(CLE); } catch { /* stockage fermé */ } };

export function renderRapports(body, { toast, partager, demander, ecrire, backend, projet = null, depart = null }) {
  let m = null, v = {}, md = '', auteur = { ...garde() };
  const champ = ([k, nom, genre, requis, ex]) => {
    const marque = requis ? '' : ' (facultatif)', id = `ra_${k}`;
    if (Array.isArray(genre)) return `<fieldset class="ra-table"><legend>${esc(nom)}${marque}</legend>${v[k].map((l, i) => `<div class="ra-ligne" role="group" aria-label="Ligne ${i + 1}">${genre.map(([c, n, t]) => `<label>${esc(n)}<input class="input" type="${t === 'date' ? 'date' : 'text'}" maxlength="160" data-t="${k}" data-i="${i}" data-c="${c}" value="${esc(l[c] ?? '')}"></label>`).join('')}${v[k].length > 1 ? `<button type="button" class="btn small" data-r="oter" data-k="${k}" data-i="${i}" aria-label="Retirer la ligne ${i + 1}">Retirer</button>` : ''}</div>`).join('')}<button type="button" class="btn small" data-r="ligne" data-k="${k}">Ajouter une ligne</button></fieldset>`;
    return `<div class="field"><label for="${id}">${esc(nom)}${marque}</label>${genre === 'long' ? `<textarea id="${id}" class="textarea" rows="3" maxlength="4000" data-v="${k}">${esc(v[k] ?? '')}</textarea>` : `<input id="${id}" class="input" type="${genre === 'date' ? 'date' : 'text'}" maxlength="200" data-v="${k}" value="${esc(v[k] ?? '')}" ${ex ? `placeholder="${esc(ex)}"` : ''}>`}</div>`;
  };
  const choix = () => { m = null; body.innerHTML = `<div class="espace"><p>Choisissez un modèle et remplissez-le : le document est prêt en Word et en PDF. Rien ne quitte votre appareil sans votre demande.</p><div class="es-grille">${MODELES.map((x) => `<section class="es-carte"><h2>${esc(x.nom)}</h2><div><p>${esc(x.detail)}</p><button type="button" class="btn small" data-r="modele" data-k="${x.id}">${brouillons[x.id] ? 'Reprendre' : 'Commencer'}<span class="sr-only"> : ${esc(x.nom)}</span></button></div></section>`).join('')}<section class="es-carte"><h2>Autre document</h2><div><p>Décrivez-le dans la discussion, Aura le rédige.</p><button type="button" class="btn small" data-r="autre">Décrire</button></div></section></div></div>`; body.scrollTop = 0; };
  const formulaire = () => {
    body.innerHTML = `<div class="espace ra-form"><button type="button" class="link-btn" data-r="choix">‹ Tous les modèles</button><h3 class="es-titre">${esc(m.nom)}</h3><p class="es-vide">Une idée par ligne. Commencez une ligne par un tiret pour faire une liste.</p>${m.champs.map(champ).join('')}
      <h3>Vous</h3>${AUTEUR.map(([k, n, a]) => `<div class="field"><label for="raA_${k}">${n}</label><input id="raA_${k}" class="input" maxlength="160" autocomplete="${a}" data-a="${k}" value="${esc(auteur[k] ?? '')}"></div>`).join('')}
      <p id="raErreur" class="small" role="alert" style="color:var(--danger)"></p><button type="button" class="btn primary big" data-r="creer">Créer le document</button></div>`;
  };
  const titre = () => { const c = v.objet || v.equipement || v.site || v.periode || v.lieu || ''; return `${m.nom}${c ? ` - ${net(c)}` : ''}`.slice(0, 100); };
  const actions = () => remplies(v.actions).filter((a) => String(a.quoi ?? '').trim().length > 1);
  const apercu = async () => {
    const vides = manquants(m, v, false), n = actions().length;
    body.innerHTML = `<div class="espace"><div class="body fa-doc">${renderMarkdown(md).html}</div>${vides.length ? `<p class="notice">Non rempli, donc absent du document : ${vides.map((x) => esc(x.replace(/ \(précisez.*\)$/, ''))).join(', ')}.</p>` : ''}
      <div class="row-gap"><button type="button" class="btn primary" data-r="word">Word</button><button type="button" class="btn" data-r="pdf">PDF</button><button type="button" class="btn" data-r="partager">Partager</button><button type="button" class="btn" data-r="modifier">Modifier</button><button type="button" class="btn" data-r="aura">Améliorer avec Aura</button></div>
      <p class="es-vide">« Améliorer avec Aura » envoie ce texte dans une nouvelle discussion.</p><div id="raProjet"></div></div>`; body.scrollTop = 0;
    const projets = await backend.projects().catch(() => []), z = body.querySelector('#raProjet'); if (!z || !projets.length) return;
    z.innerHTML = `<section class="es-carte"><h2>Garder dans un projet</h2><div><label>Projet<select class="select" id="raChoix">${projets.map((p) => `<option value="${p.id}" ${p.id === projet?.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>${n ? `<label class="ra-case"><input type="checkbox" id="raTaches" checked><span>${n > 1 ? `Ajouter les ${n} actions aux étapes du projet` : 'Ajouter l’action aux étapes du projet'}</span></label>` : ''}<button type="button" class="btn" data-r="garder">Enregistrer</button></div></section>`;
  };
  const garder = async (b) => {
    const projectId = body.querySelector('#raChoix').value, taches = body.querySelector('#raTaches')?.checked ? actions() : []; b.disabled = true; let faites = 0;
    try {
      await backend.createDocument({ kind: 'document', language: 'markdown', title: titre(), content: md, projectId, conversationId: null, author: 'user', note: 'Rapport' });
      b.textContent = 'Enregistré';   // le bouton reste fermé : pas de second exemplaire
      for (const a of taches) { await backend.addElement({ projectId, genre: 'tache', texte: net(`${a.quoi}${a.qui ? ` (${a.qui})` : ''}`).slice(0, 200), echeance: a.quand || null }); faites++; }
      toast(faites ? `Document enregistré, ${faites} étape${faites > 1 ? 's ajoutées' : ' ajoutée'}.` : 'Document enregistré dans le projet.');
    } catch (e) { if (b.textContent !== 'Enregistré') { b.disabled = false; return toast(e.message, true); } toast(`Document enregistré, mais ${taches.length - faites} étape(s) sur ${taches.length} n’ont pas pu être ajoutées.`, true); }
  };
  /** Des valeurs déjà connues (relevés d'un site) remplacent les anciennes ; le reste du brouillon est gardé. */
  const ouvrir = (k, valeurs = {}) => { m = MODELES.find((x) => x.id === k); v = Object.assign(brouillons[k] ?? { ...m.base, ...Object.fromEntries(m.champs.filter((c) => Array.isArray(c[2])).map((c) => [c[0], [{}]])) }, valeurs); formulaire(); body.scrollTop = 0; body.querySelector('[data-v]').focus({ preventScroll: true }); };
  body.oninput = (e) => { const d = e.target.dataset; if (d.v) v[d.v] = e.target.value; else if (d.t) v[d.t][Number(d.i)][d.c] = e.target.value; else if (d.a) auteur[d.a] = e.target.value; else return; brouillons[m.id] = v; };
  body.onclick = (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r, k = b.dataset.k;
    if (a === 'autre') return ecrire();
    if (a === 'choix') return choix();
    if (a === 'modele') return ouvrir(k);
    if (a === 'ligne') { if (v[k].length >= 40) return toast('40 lignes au maximum.', true); v[k].push({}); formulaire(); return body.querySelector(`[data-t="${k}"][data-i="${v[k].length - 1}"]`).focus(); }
    if (a === 'oter') { v[k].splice(Number(b.dataset.i), 1); return formulaire(); }
    if (a === 'modifier') { formulaire(); body.scrollTop = 0; return; }
    if (a === 'creer') {
      const manque = [...manquants(m, v, true), ...(String(auteur.nom ?? '').trim() ? [] : ['Votre nom'])]; if (manque.length) { body.querySelector('#raErreur').textContent = `À remplir : ${manque.join(', ')}.`; return; }
      try { localStorage.setItem(CLE, JSON.stringify(auteur)); } catch { /* stockage fermé : le document reste utilisable */ }
      md = rediger(m, v, auteur); return apercu();
    }
    if (a === 'pdf') { if (!pdfPossible(md)) return toast('Cette écriture n’est pas possible en PDF : choisissez Word.', true); return donner(versPdf(md, titre(), true), `${titre()}.pdf`, 'application/pdf'); }
    if (a === 'word') return donner(versDocx(md, true), `${titre()}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    if (a === 'partager') return partager(texteSimple(md));
    if (a === 'aura') return demander(demandeAura(md));
    if (a === 'garder') return garder(b);
  };
  if (depart) ouvrir(depart.modele, depart.valeurs); else choix();
}
