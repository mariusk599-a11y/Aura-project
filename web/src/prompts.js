// Prompts et rôles réutilisables : modèles prêts à l'emploi et textes enregistrés par la personne.
// Un mot entre crochets, comme [sujet], devient un champ à remplir avant l'utilisation.
import { esc } from './markdown.js';

export const MODELES = [
  { type: 'role', titre: 'Recruteur', contenu: 'Agis comme un recruteur. Fais-moi passer un entretien pour le poste de [poste], une question à la fois, puis donne-moi un avis honnête.' },
  { type: 'role', titre: 'Professeur patient', contenu: 'Agis comme un professeur patient. Explique-moi [notion] au niveau [classe], avec un exemple, puis pose-moi une question pour vérifier.' },
  { type: 'role', titre: 'Client difficile', contenu: 'Joue le rôle d’un client difficile qui veut acheter [produit]. Je m’entraîne à vendre : réponds court, puis dis-moi quoi améliorer.' },
  { type: 'role', titre: 'Correcteur exigeant', contenu: 'Agis comme un correcteur exigeant. Corrige ce texte, explique chaque faute, puis donne la version propre :\n[texte]' },
  { type: 'role', titre: 'Partenaire de langue', contenu: 'Agis comme un partenaire de conversation en [langue], niveau [niveau]. Parle simplement et corrige mes erreurs après chaque réponse.' },
  { type: 'prompt', titre: 'Résumer un texte', contenu: 'Résume ce texte en cinq points clairs, puis dis ce qui reste incertain :\n[texte]' },
  { type: 'prompt', titre: 'Lettre officielle', contenu: 'Écris une lettre courtoise et ferme à [destinataire] pour demander [demande]. Faits : [faits]. Laisse entre crochets ce qui manque.' },
  { type: 'prompt', titre: 'Plan sur 30 jours', contenu: 'Fais un plan sur 30 jours pour [objectif]. J’ai [temps] par jour et un budget de [budget]. Présente-le par semaine dans un tableau.' },
  { type: 'prompt', titre: 'Comparer avant de choisir', contenu: 'Compare [option A] et [option B] pour [usage], dans un tableau de trois critères. Donne une recommandation et ce qui la changerait.' },
  { type: 'prompt', titre: 'Vérifier une information', contenu: 'Vérifie cette information avec des sources datées. Dis si elle est vraie, fausse ou incertaine, et pourquoi :\n[information]' },
  { type: 'prompt', titre: 'Écrire un script', contenu: 'Écris un script en [langage] qui [tâche]. Gère les erreurs, explique comment le lancer et donne un exemple de test.' },
  { type: 'prompt', titre: 'Projet de code complet', contenu: 'Crée un projet en [langage] qui [tâche]. Donne chaque fichier avec son nom, puis explique comment le lancer.' },
  { type: 'prompt', titre: 'Fichier de données', contenu: 'Crée un fichier [JSON, CSV, XML ou YAML] avec [contenu]. Utilise des données d’exemple clairement fictives.' },
  { type: 'prompt', titre: 'Objet en 3D', contenu: 'Crée un objet 3D à imprimer : [objet]. Dimensions : [dimensions] en millimètres.' },
  { type: 'prompt', titre: 'Musique', contenu: 'Compose une musique [ambiance] de [durée] secondes avec [instruments].' },
  { type: 'prompt', titre: 'Dessin vectoriel', contenu: 'Crée en SVG [dessin], avec les couleurs [couleurs].' },
  { type: 'prompt', titre: 'Vérifier la sécurité d’un code', contenu: 'Relis ce code. Liste les failles par gravité, explique le risque, puis donne la version corrigée :\n[code]' },
  { type: 'prompt', titre: 'Créer un bon prompt', contenu: 'Écris un prompt réutilisable pour qu’une IA fasse ceci : [tâche]. Précise rôle, contexte, étapes, format attendu et limites.' },
];

export const champs = (contenu) => [...new Set([...contenu.matchAll(/\[([^\[\]\n]{1,40})\]/g)].map((m) => m[1].trim()))].slice(0, 12);
export const remplir = (contenu, valeurs) => contenu.replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => (valeurs[n.trim()] ?? '').trim() || m);

export async function renderPrompts(body, { backend, toast, utiliser, dernier }) {
  let miens = [];
  try { miens = await backend.prompts(); } catch (e) { toast(e.message, true); }
  // Le titre d'abord, une ligne de texte, et le prompt entier seulement quand on ouvre l'aperçu.
  const carte = (p, i, perso) => { const id = `pr-${perso ? 'm' : 'b'}${i}`; return `<li class="item prompt-item"><div class="grow"><div class="t">${esc(p.titre)}</div><div class="s" data-court>${p.type === 'role' ? 'Rôle' : 'Prompt'} · ${esc(p.contenu.replace(/\s+/g, ' ').slice(0, 140))}</div></div>
    <div class="row-gap"><button type="button" class="btn small" data-voir aria-expanded="false" aria-controls="${id}" aria-label="Aperçu : ${esc(p.titre)}">Aperçu</button><button type="button" class="btn small primary" data-use="${perso ? 'm' : 'b'}${i}" aria-label="Utiliser : ${esc(p.titre)}">Utiliser</button></div>
    <div class="prompt-entier" id="${id}" hidden><p>${esc(p.contenu)}</p><div class="row-gap">${perso ? `<button type="button" class="btn small" data-edit="${i}">Modifier</button><button type="button" class="btn small" data-del="${i}">Supprimer</button>` : `<button type="button" class="btn small" data-copie="${i}">Personnaliser</button>`}</div></div></li>`; };
  const liste = (q = '') => {
    const ok = (p) => !q || `${p.titre} ${p.contenu}`.toLowerCase().includes(q.toLowerCase());
    const l = (ps, perso) => ps.map((p, i) => (ok(p) ? carte(p, i, perso) : '')).join('');
    return `<h3>Les vôtres</h3><ul class="list">${l(miens, true) || `<li class="muted small">${miens.length ? 'Aucun résultat.' : 'Rien pour l’instant. Personnalisez un modèle ou créez le vôtre.'}</li>`}</ul><h3>Modèles prêts à l’emploi</h3><ul class="list">${l(MODELES, false) || '<li class="muted small">Aucun résultat.</li>'}</ul>`;
  };
  body.innerHTML = `<p class="small muted">Un <strong>rôle</strong> reste actif pendant toute la conversation. Un <strong>prompt</strong> est une demande toute prête. Les mots entre crochets sont à remplir.</p>
    <div class="row-gap" style="margin:12px 0"><input class="input grow" id="prQ" type="search" placeholder="Rechercher" aria-label="Rechercher un prompt"><button type="button" class="btn primary" id="prNew">+ Nouveau</button>${dernier ? '<button type="button" class="btn" id="prLast">Enregistrer ma dernière demande</button>' : ''}</div>
    <div id="prZone"></div><div id="prListe">${liste()}</div>`;
  const $ = (s) => body.querySelector(s), zone = $('#prZone');
  const formulaire = (p = {}) => {
    zone.innerHTML = `<form class="card-form"><label class="field">Titre<input class="input" name="titre" required minlength="2" maxlength="80" value="${esc(p.titre ?? '')}"></label>
      <label class="field">Type<select class="input" name="type"><option value="prompt">Prompt</option><option value="role" ${p.type === 'role' ? 'selected' : ''}>Rôle</option></select></label>
      <label class="field">Texte<textarea class="input" name="contenu" rows="6" required minlength="3" maxlength="4000" placeholder="Ex. : Agis comme un guide et présente-moi [ville] en trois étapes.">${esc(p.contenu ?? '')}</textarea></label>
      <div class="row-gap"><button class="btn primary">Enregistrer</button><button type="button" class="btn" data-annuler>Annuler</button></div></form>`;
    zone.querySelector('input').focus();
    zone.querySelector('[data-annuler]').onclick = () => { zone.innerHTML = ''; };
    zone.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      try { await backend.savePrompt({ id: p.id, titre: f.titre.trim(), type: f.type, contenu: f.contenu.trim() }); toast('Enregistré.'); renderPrompts(body, { backend, toast, utiliser, dernier }); } catch (err) { toast(err.message, true); }
    };
  };
  const lancer = (p) => {
    const cs = champs(p.contenu);
    if (!cs.length) return utiliser(p.contenu);
    zone.innerHTML = `<form class="card-form"><h3>${esc(p.titre)}</h3>${cs.map((c, i) => `<label class="field">${esc(c[0].toUpperCase() + c.slice(1))}<textarea class="input" rows="${/texte|information|faits/i.test(c) ? 4 : 1}" name="c${i}" maxlength="6000"></textarea></label>`).join('')}<div class="row-gap"><button class="btn primary">Continuer</button><button type="button" class="btn" data-annuler>Annuler</button></div></form>`;
    zone.querySelector('textarea').focus(); zone.scrollIntoView({ block: 'nearest' });
    zone.querySelector('[data-annuler]').onclick = () => { zone.innerHTML = ''; };
    zone.querySelector('form').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); utiliser(remplir(p.contenu, Object.fromEntries(cs.map((c, i) => [c, String(f.get(`c${i}`))])))); };
  };
  $('#prQ').oninput = (e) => { $('#prListe').innerHTML = liste(e.target.value.trim()); };
  $('#prNew').onclick = () => formulaire();
  if (dernier) $('#prLast').onclick = () => formulaire({ titre: dernier.slice(0, 50), contenu: dernier.slice(0, 4000) });
  $('#prListe').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('voir' in d) { const li = b.closest('li'), z = li.querySelector('.prompt-entier'); z.hidden = !z.hidden; li.querySelector('[data-court]').hidden = !z.hidden; b.setAttribute('aria-expanded', String(!z.hidden)); b.textContent = z.hidden ? 'Aperçu' : 'Replier'; return; }
    if (d.use) lancer(d.use[0] === 'm' ? miens[d.use.slice(1)] : MODELES[d.use.slice(1)]);
    if (d.edit) { formulaire(miens[d.edit]); zone.scrollIntoView({ block: 'nearest' }); }
    if (d.copie) { const { titre, contenu, type } = MODELES[d.copie]; formulaire({ titre, contenu, type }); zone.scrollIntoView({ block: 'nearest' }); }
    if (d.del && confirm(`Supprimer « ${miens[d.del].titre} » ?`)) { try { await backend.deletePrompt(miens[d.del].id); renderPrompts(body, { backend, toast, utiliser, dernier }); } catch (err) { toast(err.message, true); } }
  };
}
